"""Evalúa sin seleccionar el modelo con el test. Imágenes, tiempos y errores se quedan locales."""

import argparse
import json
from pathlib import Path
import struct
import subprocess
from time import perf_counter_ns
import cv2
import numpy as np
import onnxruntime as ort
from comun import (
    AQUI,
    DATOS,
    MODELO,
    SALIDAS,
    FILAS,
    DISTANCIAS,
    ESCENAS,
    DESARROLLO,
    PRUEBA,
    leer,
    guardar,
)
from geometria import proyectar_detallado, ocultacion_control, a_filas, dibujar
from lote import imagen, lluvia, sombra


GRUPOS = ("total", *ESCENAS, "mediodia", "tarde", "anochecer",
          "cola", "cruce", "variable", "despejada_15", "tapada_15",
          "A", "V", "S", "C")


def cargar_sim(semillas=PRUEBA):
    for sem in semillas:
        d = DATOS / "sim" / "prueba" / str(sem)
        for f in sorted(d.glob("*.json")):
            m = leer(f)
            if m["semilla"] != sem or m["indice"] != int(f.stem):
                raise ValueError("Semilla o índice de prueba incorrecto")
            y, control, tapa = proyectar_detallado(m)
            etiquetas = [m["via"], m.get("hora", "mediodia")]
            for campo in ("trafico", "cola", "cruce", "variable"):
                if m.get(campo):
                    etiquetas.append(campo)
            j = DISTANCIAS.index(15)
            if "obstaculos" in m and np.isfinite(control[1:3, j]).all():
                bloqueada = ocultacion_control(m, control)[1:3, j].any()
                etiquetas.append("tapada_15" if bloqueada else "despejada_15")
            n = m["indice"]
            if n % 7 == 3:
                etiquetas.append("lluvia")
            if n % 7 == 5:
                etiquetas.append("sombra")
            yield dict(
                id=f"s{sem}-{n}",
                origen_sim=sem,
                archivo=f.with_suffix(".jpg"),
                y=y,
                tapa=tapa if "obstaculos" in m else None,
                control=control,
                etiquetas=etiquetas,
                f=m["f"],
                cam=(m["f"], m["altura"]),
                efecto=n % 7,
                semilla=sem * 10000 + n,
            )


def anotaciones():
    from corregir import validar
    from video import prueba

    info = leer(DATOS / "video.json")
    if info["prueba"] != prueba(info["total"]):
        raise ValueError("El índice de la reserva de vídeo es incorrecto")
    for n in info["prueba"]:
        f = DATOS / "reserva" / f"{n:08}.json"
        if not f.exists():
            continue
        try:
            muestra = validar(leer(f))
        except (ValueError, TypeError) as e:
            raise ValueError(f"Anotación inválida en {f}") from e
        if not f.with_suffix(".jpg").is_file():
            raise ValueError(f"Falta la imagen de {f}")
        yield n, f, muestra


def cargar_video():
    cam = leer(DATOS / "camara.json")
    for n, f, muestra in anotaciones():
        lineas = muestra["lineas"]
        y = np.stack([a_filas(l) for l in lineas])
        control = np.full((4, 4, 2), np.nan)
        h = muestra.get("horizonte") or cam["horizonte"]
        for j, d in enumerate(DISTANCIAS):
            v = h + cam["f"] * cam["altura"] / d
            for l, puntos in enumerate(lineas):
                if len(puntos) < 2:
                    continue
                a = np.array(sorted(puntos, key=lambda p: p[1]))
                if a[0, 1] <= v <= a[-1, 1]:
                    control[l, j] = (np.interp(v, a[:, 1], a[:, 0]), v)
        yield dict(
            id=f"v{n}",
            archivo=f.with_suffix(".jpg"),
            y=y,
            control=control,
            etiquetas=muestra["etiquetas"],
            f=cam["f"],
            cam=(cam["f"], cam["altura"]),
        )


def abrir(m):
    img = imagen(m["archivo"])
    efecto = m.get("efecto")
    if efecto in (3, 5):
        img = (lluvia if efecto == 3 else sombra)(
            img, np.random.default_rng(m["semilla"])
        )
    return img


class Motor:
    def __init__(self, modelo):
        op = ort.SessionOptions()
        op.intra_op_num_threads = 1
        self.s = ort.InferenceSession(
            str(modelo), op, providers=["CPUExecutionProvider"]
        )

    def detectar(self, bgr):
        x = cv2.resize(bgr, (320, 180), interpolation=cv2.INTER_AREA)
        x = (
            cv2.cvtColor(x, cv2.COLOR_BGR2RGB)
            .transpose(2, 0, 1)
            .astype("float32")[None]
            / 255
        )
        antes = perf_counter_ns()
        y = self.s.run(None, {"imagen": x})[0][0]
        return y, (perf_counter_ns() - antes) / 1e6


class Clasico:
    def __enter__(self):
        self.p = subprocess.Popen(
            ["node", str(AQUI / "clasico.mjs")],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
        )
        return self

    def detectar(self, img, cam):
        self.p.stdin.write(struct.pack("<ff", *cam))
        self.p.stdin.write(cv2.cvtColor(img, cv2.COLOR_BGR2RGBA).tobytes())
        self.p.stdin.flush()
        resp = json.loads(self.p.stdout.readline())
        return np.array(resp["lineas"]), resp["ms"]

    def __exit__(self, *args):
        self.p.stdin.close()
        self.p.stdout.close()
        try:
            self.p.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.p.kill()
            self.p.wait()


def estimar(linea, v):
    if not FILAS[0] <= v <= FILAS[-1]:
        return None
    i = min(34, int((v - FILAS[0]) / 5))
    t = (v - FILAS[i]) / 5
    if (t < 1 and linea[i, 1] < 0.5) or (t > 0 and linea[i + 1, 1] < 0.5):
        return None
    x, p = (1 - t) * linea[i, :2] + t * linea[i + 1, :2]
    return float(x) if p >= 0.5 and 0 <= x < 640 else None


def errores(y, m):
    salida = {}
    for i, d in enumerate(DISTANCIAS):
        e = []
        for l in (1, 2):
            x, v = m["control"][l, i]
            if not np.isfinite(x):
                e.append(None)
                continue
            u = estimar(y[l], v)
            e.append(
                [] if u is None else [float(abs(x - u)), float(abs(x - u) * d / m["f"])]
            )
        salida[d] = e
    return salida


def correcta(e):
    if any(v is None for v in e[15]):
        return None
    return all(bool(v) and v[1] < 0.2 for v in e[15])


def detalle_15(e):
    """Solo una respuesta medible puede tener error en metros."""
    par = e[15]
    return {
        "referencias15": sum(v is not None for v in par),
        "omitidas15": sum(v == [] for v in par),
        "error15": max((v[1] for v in par if v), default=None),
    }


def elegir_capturas(informes):
    """Peores decisiones, mayor desviación al responder y muestra del resto."""
    completos = [i for i, d in enumerate(informes) if d["referencias15"] == 2]

    def orden(i):
        d = informes[i]
        e = d["error15"]
        return d["omitidas15"], -1 if e is None else e

    peores = sorted(completos, key=orden, reverse=True)[:10]
    vistas = set(peores)
    contestadas = [i for i in completos if i not in vistas and not informes[i]["omitidas15"]]
    desvio = sorted(contestadas, key=orden, reverse=True)[:10]
    vistas.update(desvio)
    otras = [i for i in range(len(informes)) if i not in vistas]
    n = min(len(otras), 30 - len(vistas))
    muestra = [otras[j] for j in np.linspace(0, len(otras) - 1, n, dtype=int)]
    return (
        [(i, "peores") for i in peores]
        + [(i, "desviacion") for i in desvio]
        + [(i, "muestra") for i in muestra]
    )


def cruces_15(datos):
    """Dónde hay ganancia y dónde se perdería un acierto del clásico."""
    por_semilla = sorted({r["origen_sim"] for r in datos if r.get("origen_sim") is not None})
    resultado = {
        (None, None): "sin_referencia",
        (False, False): "ninguno",
        (False, True): "solo_clasico",
        (True, False): "solo_red",
        (True, True): "ambos",
    }
    campos = resultado.values()
    tabla = {k: dict.fromkeys(campos, 0) for k in GRUPOS}
    for sem in por_semilla:
        tabla[f"semilla_{sem}"] = dict.fromkeys(campos, 0)
    for r in datos:
        red, clasico = (correcta(r[k]) for k in ("red", "clasico"))
        if (red is None) != (clasico is None):
            raise ValueError("Referencias incompatibles a 15 m")
        campo = resultado[red, clasico]
        grupos = {"total"} | (set(r["etiquetas"]) & set(GRUPOS))
        if r.get("origen_sim") is not None:
            grupos.add(f"semilla_{r['origen_sim']}")
        for grupo in grupos:
            tabla[grupo][campo] += 1
    return tabla


def decisiones_15(datos, metodo):
    """Un par con una línea ausente no basta para decidir sobre el carril."""
    resultado = {}
    for grupo in ("total", "despejada_15", "tapada_15"):
        casos = [
            r[metodo] for r in datos
            if (grupo == "total" or grupo in r["etiquetas"])
            and correcta(r[metodo]) is not None
        ]
        completos = [e for e in casos if all(e[15])]
        aciertos = sum(correcta(e) for e in completos)
        resultado[grupo] = dict(
            casos=len(casos),
            con_respuesta=len(completos),
            abstenciones=len(casos)-len(completos),
            aciertos=aciertos,
            fallos_al_responder=len(completos)-aciertos,
        )
    return resultado


def percentiles(valores):
    if not valores:
        return None
    return [round(float(z), 4) for z in np.percentile(valores, [50, 95])]


def por_distancia(datos, metodos=("red", "clasico")):
    """Compara el mismo lado del mismo fotograma, sin mezclar coberturas."""
    salida = {}
    for d in DISTANCIAS:
        pares = [
            tuple(r[k][d][lado] for k in metodos)
            for r in datos for lado in (0, 1)
        ]
        if any(any(x is None for x in p) != all(x is None for x in p) for p in pares):
            raise ValueError(f"Referencias incompatibles a {d} m")
        medibles = [p for p in pares if p[0] is not None]
        comunes = [p for p in medibles if all(p)]
        tabla = dict(referencias=len(medibles), comunes=len(comunes))
        for i, nombre in enumerate(metodos):
            observadas = [p[i] for p in medibles if p[i]]
            tabla[nombre] = dict(
                predichas=len(observadas),
                px_comunes=percentiles([p[i][0] for p in comunes]),
                m_comunes=percentiles([p[i][1] for p in comunes]),
                sobre_1m_comunes=sum(p[i][1] > 1 for p in comunes),
                sobre_1m_total=sum(v[1] > 1 for v in observadas),
            )
        salida[f"{d}m"] = tabla
    return salida


def por_fila(referencias, salidas):
    """Error absoluto de las dos marcas propias en las 36 filas de la cámara."""
    ref = np.stack([r[1:3, :, :2] for r in referencias])
    real = ref[..., 1] > 0
    validas = {}
    for nombre, salida in salidas.items():
        x, p = np.moveaxis(np.stack([v[1:3, :, :2] for v in salida]), -1, 0)
        validas[nombre] = ((p >= 0.5) & (x >= 0) & (x < 640), abs(x - ref[..., 0]))
    # La intersección permite comparar errores incluso si un método se
    # abstiene en los casos difíciles. Las omisiones se cuentan por separado.
    comunes = real & validas["red"][0] & validas["clasico"][0]
    resumen = []
    for i, fila in enumerate(FILAS):
        hay, ambos = real[:, :, i], comunes[:, :, i]
        r = dict(fila=int(fila), referencias=int(hay.sum()), comunes=int(ambos.sum()))
        for nombre, (ok, error) in validas.items():
            visto, e = ok[:, :, i], error[:, :, i]
            r[nombre] = dict(
                ausencias=int((hay & ~visto).sum()),
                sin_referencia=int((~hay & visto).sum()),
                px=percentiles(e[hay & visto].tolist()),
                px_comunes=percentiles(e[ambos].tolist()),
            )
        resumen.append(r)
    return resumen


def confianza(lista, salidas):
    """Qué ocurre al exigir más confianza. Los denominadores incluyen las
    dos líneas propias, incluso si un método se abstiene en toda la foto.
    No se asume que las filas sin etiqueta manual estén tapadas.
    """
    if not lista or any(m.get("tapa") is None for m in lista):
        return None
    ref = np.stack([m["y"][1:3] for m in lista])
    hay = ref[..., 1] > 0
    tapa = np.stack([m["tapa"][1:3] for m in lista]) & hay
    visible = hay & ~tapa
    grupos = {"visibles": visible, "tapadas": tapa, "sin_trazado": ~hay}
    resumen = {"filas": {k: int(v.sum()) for k, v in grupos.items()}}
    for nombre, salida in salidas.items():
        x, p = np.moveaxis(np.stack([v[1:3, :, :2] for v in salida]), -1, 0)
        p = np.where((x >= 0) & (x < 640), p, 0.)
        error = np.abs(x - ref[..., 0])
        informe = dict(
            media={k: round(float(p[v].mean()), 5) if v.any() else None
                   for k, v in grupos.items()},
            brier_presencia=round(float(np.square(p - visible).mean()), 6),
            umbrales=[],
        )
        for u in (.25, .5, .75, .9, .95):
            responde = p >= u
            informe["umbrales"].append(dict(
                umbral=u,
                respuestas={k: int((v & responde).sum()) for k, v in grupos.items()},
                px_visibles=percentiles(error[visible & responde].tolist()),
            ))
        resumen[nombre] = informe
    return resumen


def panel(img, ref, resultado, color, titulo, error):
    vista = dibujar(dibujar(img, ref, (105, 245, 65)), resultado, color)
    vista = cv2.copyMakeBorder(vista, 39, 0, 0, 0, cv2.BORDER_CONSTANT, value=(31, 26, 22))
    cm = [
        "s/ref." if e is None else ("omitida" if not e else f"{100 * e[1]:.1f} cm")
        for e in error[15]
    ]
    cv2.putText(vista, titulo, (12, 25), cv2.FONT_HERSHEY_SIMPLEX, .58, color, 1, cv2.LINE_AA)
    cv2.putText(
        vista, "15 m   Izq. " + cm[0] + "   Der. " + cm[1],
        (305, 25), cv2.FONT_HERSHEY_SIMPLEX, .48, (222, 222, 222), 1, cv2.LINE_AA,
    )
    return vista


def resumir(datos, metodo):
    salida = {
        "n": len(datos),
        "tiempo_ms_p50_p95": percentiles([r[metodo + "_ms"] for r in datos]),
        "decisiones_15": decisiones_15(datos, metodo),
    }
    for d in DISTANCIAS:
        puntos = [v for r in datos for v in r[metodo][d] if v is not None]
        medidos = [v for v in puntos if v]
        salida[f"{d}m"] = dict(
            visibles=len(puntos),
            predichas=len(medidos),
            px=percentiles([v[0] for v in medidos]),
            m=percentiles([v[1] for v in medidos]),
        )
    for grupo in GRUPOS:
        serie = [
            correcta(r[metodo])
            for r in datos
            if grupo == "total" or grupo in r["etiquetas"]
        ]
        c = [x for x in serie if x is not None]
        salida[grupo] = dict(
            n=len(serie),
            evaluables=len(c),
            fallos=len(c) - sum(c),
            aciertos_pct=round(100 * sum(c) / len(c), 2) if c else None,
        )
    return salida


def comparador(d, conjunto, resumen, informes, elegidas):
    """Genera un informe para abrir con doble clic, sin servidor ni red."""
    fotos = [
        dict(motivo=motivo, **{k: informes[i][k] for k in ("id", "etiquetas", "red", "clasico")})
        for i, motivo in elegidas
    ]
    totales = {k: {"total": resumen[k]["total"], "n": resumen[k]["n"]} for k in ("red", "clasico")}
    totales["por_distancia"] = resumen["por_distancia"]
    datos = json.dumps(
        dict(conjunto=conjunto, resumen=totales, fotos=fotos),
        ensure_ascii=False, allow_nan=False, separators=(",", ":"),
    ).replace("<", "\\u003c")
    plantilla = (AQUI / "comparar.html").read_text(encoding="utf-8")
    marcador = 'id="datos">null</script>'
    if plantilla.count(marcador) != 1:
        raise ValueError("Falta el espacio para las medidas en comparar.html")
    pagina = plantilla.replace(marcador, 'id="datos">' + datos + '</script>')
    temporal = d / "comparar.html.tmp"
    temporal.write_text(pagina, encoding="utf-8")
    temporal.replace(d / "comparar.html")


def evaluar(modelo=MODELO, video=False, limite=0, desarrollo=False):
    if video and desarrollo:
        raise ValueError("El vídeo nunca se utiliza como desarrollo")
    conjunto = "video" if video else ("desarrollo" if desarrollo else "sim")
    lista = list(
        cargar_video() if video else cargar_sim(DESARROLLO if desarrollo else PRUEBA)
    )
    if limite:
        lista = lista[:limite]
    if not lista:
        raise ValueError(
            "Aún no hay imágenes de prueba corregidas"
            if video
            else "Faltan capturas de las semillas de prueba"
        )
    d = SALIDAS / conjunto
    d.mkdir(parents=True, exist_ok=True)
    red = Motor(modelo)
    informes = []
    salidas = {"red": [], "clasico": []}
    tipos = np.zeros((4, 5), np.int64)
    with Clasico() as clasico:
        for i in range(6):
            img = abrir(lista[0])
            red.detectar(img)
            clasico.detectar(img, lista[0]["cam"])
        for i, m in enumerate(lista):
            img = abrir(m)
            y, tr = red.detectar(img)
            # Columnas de tipo predicho, con una quinta para filas omitidas.
            presentes = m["y"][:, :, 1] > 0
            clase = np.where(y[:, :, 1] >= 0.5, np.argmax(y[:, :, 2:], axis=-1), 4)
            np.add.at(
                tipos, (m["y"][:, :, 2][presentes].astype(int), clase[presentes]), 1
            )
            c, tc = clasico.detectar(img, m["cam"])
            salidas["red"].append(y)
            salidas["clasico"].append(c)
            r = errores(y, m)
            b = errores(c, m)
            informes.append(
                dict(
                    id=m["id"],
                    origen_sim=m.get("origen_sim"),
                    red=r,
                    clasico=b,
                    red_ms=tr,
                    clasico_ms=tc,
                    etiquetas=m["etiquetas"],
                    **detalle_15(r),
                )
            )
            if (i + 1) % 100 == 0:
                print("Medidas", i + 1, flush=True)
    guardar(d / "por-fotograma.json", informes)
    resumen = {k: resumir(informes, k) for k in ("red", "clasico")}
    resumen["cruces_15"] = cruces_15(informes)
    resumen["por_distancia"] = por_distancia(informes)
    resumen["por_fila"] = por_fila([m["y"] for m in lista], salidas)
    resumen["confianza"] = confianza(lista, salidas)
    resumen["red"]["tipos_con_ausencias"] = tipos.tolist()
    resumen["reserva_completa"] = len(lista) == 300 if video else None
    guardar(d / "resumen.json", resumen)
    print(conjunto, len(lista), "imágenes", flush=True)
    for k in ("red", "clasico"):
        print(
            k, "ambas a 15m", resumen[k]["total"], "20m", resumen[k]["20m"], flush=True
        )
    elegidas = elegir_capturas(informes)
    for j, (i, motivo) in enumerate(elegidas, 1):
        m = lista[i]
        img = abrir(m)
        comparacion = np.hstack([
            panel(img, m["y"], salidas["red"][i], (27, 150, 255), "Red neuronal", informes[i]["red"]),
            panel(img, m["y"], salidas["clasico"][i], (255, 215, 54), "Carril", informes[i]["clasico"]),
        ])
        comparacion = cv2.copyMakeBorder(
            comparacion, 0, 35, 0, 0, cv2.BORDER_CONSTANT, value=(31, 26, 22)
        )
        cv2.putText(
            comparacion, f"{j:02}    {motivo}    /    {m['id']}    /    " + "   ".join(m["etiquetas"]),
            (12, 422), cv2.FONT_HERSHEY_SIMPLEX, .49, (215, 215, 215), 1, cv2.LINE_AA,
        )
        cv2.putText(
            comparacion, "Verde = referencia", (1095, 422),
            cv2.FONT_HERSHEY_SIMPLEX, .49, (105, 245, 65), 1, cv2.LINE_AA,
        )
        (d / f"{j:02}.jpg").write_bytes(
            cv2.imencode(".jpg", comparacion, [cv2.IMWRITE_JPEG_QUALITY, 94])[
                1
            ].tobytes()
        )
    guardar(
        d / "capturas.json",
        [
            dict(indice=j + 1, id=lista[i]["id"], motivo=motivo, **detalle_15(informes[i]["red"]))
            for j, (i, motivo) in enumerate(elegidas)
        ],
    )
    comparador(d, conjunto, resumen, informes, elegidas)
    return resumen


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--modelo", type=Path, default=MODELO)
    a.add_argument("--video", action="store_true")
    a.add_argument("--desarrollo", action="store_true")
    a.add_argument("--limite", type=int, default=0)
    evaluar(**vars(a.parse_args()))
