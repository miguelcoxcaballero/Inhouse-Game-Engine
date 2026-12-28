"""Prueba las bibliotecas web instaladas sin descargar código en la página."""

from pathlib import Path
import numpy as np
from simulador import navegador
from comun import MODELO, SALIDAS, guardar
import onnxruntime as ort


def medir(modelo=MODELO, dist=None, software=False, repeticiones=75):
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    entrada = (
        ((np.arange(180 * 320 * 3) * 37 + 13) % 251).astype("float32") / 250
    ).reshape(1, 3, 180, 320)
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
                res.update(
                    n=len(ms),
                    mediana_ms=round(float(np.median(ms)), 3),
                    p95_ms=round(float(np.percentile(ms, 95)), 3),
                    media_ms=round(float(ms.mean()), 3),
                    max_diferencia=float(abs(ref - y).max()),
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
