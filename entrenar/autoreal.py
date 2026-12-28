"""Autoetiquetas de fotos reales sueltas en ráfagas de diez. Una línea entra solo si dos fuentes la sostienen.

Fuentes: la red anterior vista en varios encuadres (acuerdo consigo misma), la
cresta de pintura en la foto y los fotogramas vecinos del mismo viaje. Las
secuencias de examen no se abren aquí: están en kv/examen-secuencias.json.
"""

import argparse
import cv2
import numpy as np
from comun import DATOS, FILAS, leer
from evaluar import Clasico, Motor
from horizonte import a_640, encuadrar, fila_horizonte, ultima_fila, FOCAL_REL
from autoetiquetas import centros, ajustar_linea

VISTAS = [(1.0, 0, False), (1.0, 0, True), (1.18, 6, False), (0.88, -6, True)]


def opinion(motor, im):
    """Media y dispersión de la red en cuatro encuadres, devueltas al original."""
    xs, ps, ts = [], [], []
    for z, dy, esp in VISTAS:
        M = np.float32([[z, 0, 320 * (1 - z)], [0, z, 180 * (1 - z) + dy]])
        v = cv2.warpAffine(im, M, (640, 360), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if esp:
            v = v[:, ::-1].copy()
        y, _ = motor.detectar(v)
        if esp:
            y = y[::-1].copy()
            y[:, :, 0] = 639 - y[:, :, 0]
        f = 180 + (FILAS - 180 - dy) / z
        x = 320 + (y[:, :, 0] - 320) / z
        xs.append(np.stack([np.interp(FILAS, f, q) for q in x]))
        ps.append(np.stack([np.interp(FILAS, f, q) for q in y[:, :, 1]]))
        ts.append(y[:, :, 2:])
    xs, ps = np.stack(xs), np.stack(ps)
    return np.median(xs, 0), xs.std(0), ps.mean(0), np.mean(ts, 0)


F = 640 * FOCAL_REL


def opinion(motor, im):
    """Media y dispersión de la red en cuatro encuadres, devueltas al original."""
    xs, ps, ts = [], [], []
    for z, dy, esp in VISTAS:
        M = np.float32([[z, 0, 320 * (1 - z)], [0, z, 180 * (1 - z) + dy]])
        v = cv2.warpAffine(im, M, (640, 360), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if esp:
            v = v[:, ::-1].copy()
        y, _ = motor.detectar(v)
        if esp:
            y = y[::-1].copy()
            y[:, :, 0] = 639 - y[:, :, 0]
        f = 180 + (FILAS - 180 - dy) / z
        x = 320 + (y[:, :, 0] - 320) / z
        xs.append(np.stack([np.interp(FILAS, f, q) for q in x]))
        ps.append(np.stack([np.interp(FILAS, f, q) for q in y[:, :, 1]]))
        ts.append(y[:, :, 2:])
    xs, ps = np.stack(xs), np.stack(ps)
    return np.median(xs, 0), xs.std(0), ps.mean(0), np.mean(ts, 0)


F = 640 * FOCAL_REL


def metros(x, alt=1.3):
    return x * alt / np.maximum(FILAS - 180, 4)


def soporte(picos, r, util):
    """Contraste medio de pintura a lo largo de la línea; una discontinua cuenta por sus trazos."""
    m = (r[:, 1] > 0) & util
    if m.sum() < 5:
        return 0.0
    v = picos[np.flatnonzero(m), np.clip(np.rint(r[m, 0]), 1, 638).astype(int)]
    return float(np.clip(v, 0, 40).mean() * min(1, m.sum() / 14))


def proponer(motor, im, fin, clas):
    x, s, p, t = opinion(motor, im)
    picos = centros(im)
    picos[FILAS >= fin - 3] = 0
    y = np.zeros((4, 36, 3), np.float32)
    apoyo = np.zeros(4, int)  # 3 dos detectores y pintura, 2 uno y pintura, 1 solo red estable
    util = (FILAS >= 186) & (FILAS < fin - 2)
    for l in range(4):
        ok = util & (p[l] > 0.5) & (x[l] > 1) & (x[l] < 638)
        cok = util & (clas[l, :, 1] > 0.5)
        tipo = t[l].argmax(-1)
        cand = []
        for q, vale in ((x[l], ok), (clas[l, :, 0], cok)):
            if vale.sum() < 6:
                continue
            rec = np.interp(FILAS, FILAS[vale], q[vale])
            r = ajustar_linea(picos, rec.astype(np.float64), 180)
            if r is None:
                continue
            m = (r[:, 1] > 0) & util & vale
            if m.sum() >= 5 and np.median(np.abs(r[m, 0] - rec[m])) < 10:
                cand.append((soporte(picos, r, util), r, rec, vale))
        if cand:
            cand.sort(key=lambda c: -c[0])
            sop, r, rec, vale = cand[0]
            acuerdo = False
            if len(cand) == 2:
                m = (cand[0][1][:, 1] > 0) & (cand[1][1][:, 1] > 0) & util
                acuerdo = m.sum() >= 5 and np.median(np.abs(cand[0][1][m, 0] - cand[1][1][m, 0]) / (FILAS[m] - 175)) < 0.08
                if not acuerdo and cand[1][0] > 0.6 * sop:
                    continue  # Dos marcas distintas igual de creíbles: no se decide.
            m = (r[:, 1] > 0) & util
            y[l, m, 0], y[l, m, 1] = r[m, 0], 1
            q = vale & ~m
            desvio = np.interp(FILAS, FILAS[m], r[m, 0] - rec[m])
            q &= np.abs(desvio) < 6
            y[l, q, 0], y[l, q, 1] = rec[q] + desvio[q], 1
            y[l, :, 2] = np.where(tipo == 3, r[0, 2], tipo)
            apoyo[l] = 3 if acuerdo else 2
            continue
        q = ok & (s[l] < 3.5 + 0.02 * (FILAS - 180)) & (p[l] > 0.75)
        if q.sum() >= 8:
            y[l, q, 0], y[l, q, 1], y[l, :, 2] = x[l, q], 1, tipo
            apoyo[l] = 1
    y[:, :, 1] *= (y[:, :, 0] >= 0) & (y[:, :, 0] < 640)
    return y, apoyo


def anchura(y):
    m = (y[1, :, 1] > 0) & (y[2, :, 1] > 0) & (FILAS > 195)
    if m.sum() < 4:
        return None
    a = (y[2, m, 0] - y[1, m, 0]) * 1.3 / (FILAS[m] - 180)
    return float(np.median(a)), float(a.std())


def etiquetar(modelo, ronda):
    motor = Motor(modelo)
    C = Clasico().__enter__()
    hz = leer(DATOS / "kv/horizontes.json")
    examen = set(leer(DATOS / "kv/examen-secuencias.json"))
    jp, ys, pesos, ids, vistas, motivos = [], [], [], [], 0, {}
    for s, c in hz.items():
        if s in examen or c.get("no"):
            continue
        d = DATOS / "kv/fotos" / s
        fs = [f for f in sorted(d.glob("*.jpg")) if fila_horizonte(s, f.name, hz)]
        if len(fs) < 5:
            continue
        # La altura de esta cámara es desconocida: la que más veces convence al detector clásico.
        muestra = [encuadrar(a_640(f), fila_horizonte(s, f.name, hz)) for f in fs[:: max(1, len(fs) // 8)]]
        alt = max((1.3, 1.1, 1.5, 1.8), key=lambda h: sum(C.detectar(i, (F, h))[0][1:3, :, 1].any() for i in muestra))
        prop = []
        for f in fs:
            im = a_640(f)
            h = fila_horizonte(s, f.name, hz)
            fin = ultima_fila(im.shape[0], h)
            im = encuadrar(im, h)
            prop.append((int(f.stem), im, *proponer(motor, im, fin, C.detectar(im, (F, alt))[0])))
        vistas += len(fs)
        # La anchura de carril en metros supuestos debe ser estable en el viaje.
        an = [anchura(q[2]) for q in prop]
        buenos = [a[0] for a, q in zip(an, prop) if a and min(q[3][1:3]) >= 2]
        medio = np.median(buenos) if len(buenos) >= 4 else None
        for i, (n, im, y, ap) in enumerate(prop):
            motivo = None
            if min(ap[1:3]) == 0:
                motivo = "falta una línea propia"
            elif an[i] is None or an[i][1] > 0.5 or not 1.9 < an[i][0] < 6.5:
                motivo = "anchura irregular"
            elif medio is not None and abs(an[i][0] / medio - 1) > 0.22:
                motivo = "anchura distinta del viaje"
            else:
                # Vecinos a un paso: las líneas no saltan de lado entre fotos seguidas.
                v = [prop[j] for j in (i - 1, i + 1) if 0 <= j < len(prop) and abs(prop[j][0] - n) <= 2]
                acuerdo = 0
                for q in v:
                    e = []
                    for l in (1, 2):
                        m = (q[2][l, :, 1] > 0) & (y[l, :, 1] > 0) & (FILAS > 195) & (FILAS < 285)
                        e.append(np.median(np.abs(q[2][l, m, 0] - y[l, m, 0]) / (FILAS[m] - 175) * 60) if m.sum() > 3 else 99)
                    acuerdo += max(e) < 24
                if not acuerdo:
                    motivo = "sin apoyo de los vecinos"
                elif min(ap[1:3]) == 1 and (acuerdo < 2 or max(ap[1:3]) < 2):
                    motivo = "línea sin pintura y poco apoyo"
            motivos[motivo or "aceptada"] = motivos.get(motivo or "aceptada", 0) + 1
            if motivo:
                continue
            for l in (0, 3):  # Las ajenas, solo con pintura.
                if ap[l] < 2:
                    y[l] = 0
            jp.append(cv2.imencode(".jpg", cv2.resize(im, (320, 180), interpolation=cv2.INTER_AREA), [1, 95])[1].ravel())
            ys.append(y)
            pesos.append((0.85 if min(ap[1:3]) == 3 else 0.65 if min(ap[1:3]) == 2 else 0.4) * (0.8 if ronda == 1 else 1))
            ids.append(f"{s}/{n:06}.jpg")
    np.savez(DATOS / "kv" / f"auto-{ronda}.npz", jpg=np.concatenate(jp), largo=np.array([len(j) for j in jp]), y=np.stack(ys), peso=np.array(pesos), ids=np.array(ids))
    print(f"Ronda {ronda}: {len(ids)} de {vistas} fotos.", motivos, flush=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("modelo")
    a.add_argument("ronda", type=int)
    o = a.parse_args()
    cv2.setNumThreads(1)
    etiquetar(o.modelo, o.ronda)
