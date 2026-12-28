"""Examen con fotos reales etiquetadas a mano. Misma foto y mismo encuadre para el detector actual y para cada red.

python examinar.py informe.json nombre=modelo.onnx ... [--hoja destino.jpg nombre]
Al detector actual se le da la altura de cámara de cada viaje, deducida de las
propias etiquetas con carriles de 3,5 m (3,2 en calle). Es una ayuda que la red no recibe.
"""
import os
import sys
import numpy as np
from autoetiquetas import ajustar_linea, centros
from comun import DATOS, FILAS, guardar, leer
from evaluar import Clasico, Motor
from geometria import a_filas
from horizonte import fila_horizonte
from hoja_real import cargar, par, pegar, F

BIEN = 0.30  # metros de error lateral mediano para dar una línea por encontrada


def examen():
    hz, ex = leer(DATOS / "kv/horizontes.json"), leer(DATOS / f"kv/examen{os.environ.get('EXAMEN', '')}.json")
    alt = {}
    for q, e in ex.items():
        dy = fila_horizonte(*q.split("/"), hz) - 180
        y = np.stack([a_filas([(a, b - dy, 0) for a, b in l]) for l in e["fuente"]])
        y[:, FILAS < 188, 1] = 0
        m = (y[1, :, 1] > 0) & (y[2, :, 1] > 0)
        if m.sum() >= 4:
            w = 3.2 if "calle" in e["etiquetas"] else 3.5
            alt.setdefault(q.split("/")[0], []).append(np.median(w * (FILAS[m] - 180) / (y[2, m, 0] - y[1, m, 0])))
        e["y"] = y
    alt = {k: float(np.clip(np.median(v), 0.8, 2.4)) for k, v in alt.items()}
    return [dict(e, id=q, alt=alt.get(q.split("/")[0], 1.3)) for q, e in ex.items()]


def ceñir(im, y):
    """Lleva cada línea de la red a la cresta de pintura más cercana, si la hay. Sin pintura, queda la red."""
    picos, y = centros(im), y.copy()
    for l in range(4):
        v = (y[l, :, 1] >= 0.5) & (FILAS >= 186)
        if v.sum() < 6:
            continue
        r = ajustar_linea(picos, np.interp(FILAS, FILAS[v], y[l, v, 0]).astype(float), 180)
        if r is None:
            continue
        m = (r[:, 1] > 0) & v
        if m.sum() >= 5 and np.median(np.abs(r[m, 0] - y[l, m, 0])) < 12:
            d = np.interp(FILAS, FILAS[m], r[m, 0] - y[l, m, 0])
            y[l, v, 0] += d[v]
    return y


def medir(e, pred):
    """Por línea: estado, hallada, equivocada, ausente y errores por fila."""
    out = []
    for l in range(4):
        m = e["y"][l, :, 1] > 0
        if m.sum() < 3 or e["estado"][l] == "-":
            continue
        v = pred[l, :, 1] >= 0.5
        r = dict(l=l, estado=e["estado"][l], filas=int(m.sum()))
        c = m & v
        if c.sum() < max(2, 0.4 * m.sum()):
            r["res"] = "ausente"
        else:
            px = np.abs(pred[l, c, 0] - e["y"][l, c, 0])
            mt = px * e["alt"] / (FILAS[c] - 180)
            r.update(res="bien" if np.median(mt) < BIEN else "mal", px=float(np.median(px)), m=float(np.median(mt)))
        out.append(r)
    return out


def resumen(rs, filtro=lambda e, r: True):
    ls = [r for e, rr in rs for r in rr if filtro(e, r)]
    n = len(ls)
    if not n:
        return dict(n=0)
    ok = [r for r in ls if r["res"] == "bien"]
    vis = [r for r in ls if r["res"] != "ausente"]
    p = lambda k, c, s: round(float(np.quantile([r[k] for r in c], s)), 2) if c else None
    return dict(n=n, halladas=round(100 * len(ok) / n, 1), equivocadas=round(100 * (len(vis) - len(ok)) / n, 1), ausentes=round(100 * (n - len(vis)) / n, 1), px_mediana_halladas=p("px", ok, 0.5), m_mediana_halladas=p("m", ok, 0.5), px_mediana_todas=p("px", vis, 0.5), m_p90_todas=p("m", vis, 0.9))


def ambas(rs):
    v = [all(r["res"] == "bien" for r in rr if r["l"] in (1, 2)) for _, rr in rs if sum(r["l"] in (1, 2) for r in rr) == 2]
    return dict(fotos=len(v), ambas_propias_pct=round(100 * float(np.mean(v)), 1))


if __name__ == "__main__":
    a = sys.argv[2:]
    hoja = None
    if "--hoja" in a:
        i = a.index("--hoja")
        hoja = a[i + 1], a[i + 2]
        a = a[:i]
    ex = examen()
    ims = [cargar(*e["id"].split("/")) for e in ex]
    preds = {}
    with Clasico() as C:
        preds["actual"] = [np.asarray(C.detectar(im, (F, e["alt"]))[0]) for e, im in zip(ex, ims)]
    for q in a:
        n, r = q.split("=")
        M = Motor(r)
        preds[n] = [M.detectar(im)[0] for im in ims]
        preds[n + "+cresta"] = [ceñir(im, y) for im, y in zip(ims, preds[n])]
        # Reparto propuesto: manda el detector actual y la red solo entra cuando él calla.
        preds["actual y si calla " + n] = [a if (a[1:3, :, 1] >= 0.5).any() else b for a, b in zip(preds["actual"], preds[n + "+cresta"])]
    inf, por_viaje = {}, {}
    for n, ps in preds.items():
        rs = [(e, medir(e, p)) for e, p in zip(ex, ps)]
        propia = lambda e, r: r["l"] in (1, 2)
        for e, r in rs:
            v = por_viaje.setdefault(n, {}).setdefault(e["id"].split("/")[0], [])
            v += [q["res"] == "bien" for q in r if q["l"] in (1, 2)]
        vacias = [p[l] for e, p in zip(ex, ps) for l in (1, 2) if e["estado"][l] == "-"]
        inf[n] = dict(
            sin_linea=dict(n=len(vacias), dibuja_algo=sum(int((v[:, 1] >= 0.5).sum() >= 3) for v in vacias)),
            total=ambas(rs),
            propias=resumen(rs, propia),
            buenas=resumen(rs, lambda e, r: propia(e, r) and r["estado"] == "b"),
            gastadas=resumen(rs, lambda e, r: propia(e, r) and r["estado"] == "g"),
            sin_pintura=resumen(rs, lambda e, r: propia(e, r) and r["estado"] == "s"),
            ajenas=resumen(rs, lambda e, r: not propia(e, r)),
            escenas={t: ambas([x for x in rs if t in x[0]["etiquetas"]]) for t in sorted({t for e in ex for t in e["etiquetas"]}) if sum(t in e["etiquetas"] for e in ex) >= 4},
        )
        print(f"== {n}", inf[n]["total"])
        for k in ("propias", "buenas", "gastadas", "sin_pintura", "ajenas"):
            print("  ", k, inf[n][k])
        print("   escenas", {t: (v["ambas_propias_pct"], v["fotos"]) for t, v in inf[n]["escenas"].items()})
        print("   sin línea que ver:", inf[n]["sin_linea"])
    # Margen de la diferencia con el detector actual: se remuestrean viajes enteros, no fotos sueltas.
    r, S = np.random.default_rng(5), sorted(por_viaje["actual"])
    for n in list(inf)[1:]:
        ds = []
        for _ in range(2000):
            k = r.choice(S, len(S))
            ds.append(np.mean(sum((por_viaje[n][s] for s in k), [])) - np.mean(sum((por_viaje["actual"][s] for s in k), [])))
        inf[n]["diferencia_halladas_90"] = [round(100 * float(q), 1) for q in np.quantile(ds, (0.05, 0.95))]
        print(n, "- actual, líneas halladas, intervalo 90 %:", inf[n]["diferencia_halladas_90"])
    guardar(DATOS / "kv" / sys.argv[1], inf)
    if hoja:
        def nota(e, p):
            r = {q["l"]: q for q in medir(e, p)}
            t = []
            for l, w in ((1, "izq"), (2, "der")):
                if l in r:
                    t.append(f"{w} " + ("no la ve" if r[l]["res"] == "ausente" else f"{'BIEN' if r[l]['res'] == 'bien' else 'MAL'} {100 * r[l]['m']:.0f} cm") + (" (gastada)" if r[l]["estado"] == "g" else ""))
            return "  ".join(t), sum(q["res"] == "bien" for q in r.values() if q["l"] in (1, 2)) - sum(1 for q in r.values() if q["l"] in (1, 2))
        n = hoja[1]
        v = [(nota(e, preds["actual"][i]), nota(e, preds[n][i]), i) for i, e in enumerate(ex)]
        fallos = [i for c, r, i in v if r[1] < 0]
        gana = [i for c, r, i in v if r[1] == 0 and c[1] < 0]
        empate = [i for c, r, i in v if r[1] == 0 and c[1] == 0]
        g = [i for i in gana if "g" in ex[i]["estado"][1:3]] + [i for i in gana if "g" not in ex[i]["estado"][1:3]]
        paso = lambda l, k: [l[int(j)] for j in np.linspace(0, len(l) - 1, min(k, len(l)))] if l else []
        sel = g[:6] + paso(empate, 4)
        sel += paso(fallos, 16 - len(sel))
        pegar([par(ims[i], preds["actual"][i], preds[n][i], ("Red" if n not in preds or "calla" not in n else "Actual; si calla, red"), (v[i][0][0], v[i][1][0])) for i in sel], hoja[0], titulo="Examen con fotos reales de Espana, KartaView CC BY-SA 4.0 (no son del video de YouTube). Error lateral mediano aproximado")
