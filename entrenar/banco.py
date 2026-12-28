"""Prueba las bibliotecas web instaladas sin descargar código en la página."""

from pathlib import Path
import cv2
import numpy as np
from simulador import navegador
from comun import DATOS, ENTRENO, MODELO, SALIDAS, guardar
from lote import imagen
import onnxruntime as ort


def entrada_prueba():
    # Una sola vista de entrenamiento, sin abrir la reserva ni los metadatos.
    f = DATOS / "sim" / "entreno" / str(ENTRENO[0]) / "00000.jpg"
    if f.is_file():
        return cv2.cvtColor(imagen(f), cv2.COLOR_BGR2RGBA), "simulador"
    patron = np.arange(360 * 640 * 4, dtype=np.uint32).reshape(360, 640, 4)
    return ((patron * 37 + 13) % 251).astype(np.uint8), "patron"


def tiempos_ms(serie):
    a = np.asarray(serie)
    return dict(
        mediana_ms=round(float(np.median(a)), 3),
        p95_ms=round(float(np.percentile(a, 95)), 3),
        media_ms=round(float(a.mean()), 3),
    )


def medir(modelo=MODELO, dist=None, software=False, repeticiones=75):
    if repeticiones < 1:
        raise ValueError("Se necesita al menos una repetición")
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    rgba, origen = entrada_prueba()
    rgb = cv2.resize(rgba[:, :, :3], (320, 180), interpolation=cv2.INTER_AREA)
    entrada = rgb.transpose(2, 0, 1).astype("float32")[None] / 255
    s = ort.InferenceSession(str(modelo), o, providers=["CPUExecutionProvider"])
    ref = s.run(None, {"imagen": entrada})[0].ravel()
    resultados = []
    casos = [("wasm", None)]
    if dist:
        casos += [("wasm", dist), ("webgpu", dist)]
    for proveedor, ruta in casos:
        with navegador("gpu" if proveedor == "webgpu" else "gl", software) as (b, url):
            p = b.new_page()
            p.route(
                "**/camara-prueba.bin",
                lambda r: r.fulfill(body=rgba.tobytes(), content_type="application/octet-stream"),
            )
            p.route(
                "**/modelo-prueba.onnx",
                lambda r: r.fulfill(
                    path=str(modelo), content_type="application/octet-stream"
                ),
            )
            if ruta:

                def responder(route):
                    f = Path(ruta) / route.request.url.rsplit("/", 1)[1].split("?")[0]
                    if f.suffix not in (".mjs", ".wasm", ".js") or not f.is_file():
                        route.abort()
                    else:
                        route.fulfill(
                            path=str(f),
                            content_type="application/wasm"
                            if f.suffix == ".wasm"
                            else "text/javascript",
                        )

                p.route("**/ort-local/**", responder)
            p.goto(url + "/entrenar/leer.js")
            try:
                res = p.evaluate(
                    """async opts=> (await import('/entrenar/banco.js')).medir(opts)""",
                    dict(
                        proveedor=proveedor,
                        base="/ort-local/" if ruta else "/lib/ort/",
                        modelo="/modelo-prueba.onnx",
                        repeticiones=repeticiones,
                    ),
                )
                y = np.asarray(res.pop("muestra"))
                ms = np.array(res.pop("tiempos"))
                completos = res.pop("completos")
                if ms.size != repeticiones or len(completos) != repeticiones:
                    raise ValueError("Medición incompleta")
                if y.shape != ref.shape or not np.isfinite(y).all():
                    raise ValueError("Tensor de salida no válido")
                delta = abs(ref - y).reshape(-1, 6)
                res.update(
                    n=len(ms),
                    **tiempos_ms(ms),
                    con_preprocesado_y_lectura=tiempos_ms(completos),
                    max_diferencia=float(delta.max()),
                    diferencia_px=float(delta[:, 0].max()),
                    diferencia_probabilidad=float(delta[:, 1:].max()),
                    imagen=origen,
                )
            except Exception as e:
                res = dict(proveedor=proveedor, error=str(e)[:360])
            res.update(software=software, origen="externo" if ruta else "lib/ort")
            print(res, flush=True)
            resultados.append(res)
    guardar(SALIDAS / "navegador.json", resultados)
    return resultados


if __name__ == "__main__":
    import argparse

    a = argparse.ArgumentParser()
    a.add_argument("--modelo", type=Path, default=MODELO)
    a.add_argument("--dist", type=Path)
    a.add_argument("--software", action="store_true")
    a.add_argument("--repeticiones", type=int, default=75)
    medir(**vars(a.parse_args()))
