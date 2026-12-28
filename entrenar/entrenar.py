"""Orquestación del entrenamiento, exportación y evaluación local."""

import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import webbrowser
from comun import DATOS, SALIDAS, MODELO, guardar, leer
from video import obtener, preparar, calibrar, N_TEST


def argumentos():
    ap = argparse.ArgumentParser(description=__doc__)
    fase = ap.add_mutually_exclusive_group()
    fase.add_argument(
        "--visor", action="store_true", help="Ver las líneas sobre fotos o vídeos locales"
    )
    fase.add_argument(
        "--corregir", action="store_true", help="Abrir el editor en el navegador"
    )
    fase.add_argument(
        "--evaluar", action="store_true", help="Medir el modelo existente sin entrenar"
    )
    fase.add_argument(
        "--preparar-video",
        action="store_true",
        help="Extraer el vídeo antes de entrenar",
    )
    origen = ap.add_mutually_exclusive_group()
    origen.add_argument(
        "--descargar",
        action="store_true",
        help="Si falta video.mp4, intentar la descarga de la pista de vídeo",
    )
    origen.add_argument("--sin-video", action="store_true", help="Solo simulador")
    ap.add_argument(
        "--camara", nargs=3, type=float, metavar=("FOCAL", "ALTURA", "HORIZONTE")
    )
    ap.add_argument("--cpu", action="store_true", help="Diagnóstico sin CUDA")
    ap.add_argument(
        "--software", action="store_true", help="Usar SwiftShader en Chromium"
    )
    ap.add_argument(
        "--motor",
        choices=["gl", "gpu"],
        default="gl",
        help="Renderizado de las capturas",
    )
    ap.add_argument("--lote", type=int, default=64)
    ap.add_argument("--trabajadores", type=int, default=2)
    ap.add_argument(
        "--dist", type=Path, default=DATOS / "web/node_modules/onnxruntime-web/dist"
    )
    ap.add_argument("--destino", type=Path, default=MODELO)
    a = ap.parse_args()
    if a.sin_video and (a.corregir or a.preparar_video or a.camara):
        ap.error("Las opciones de vídeo necesitan un vídeo")
    if a.lote < 2 or a.trabajadores < 0:
        ap.error("El lote debe ser al menos 2. Usa 0 o más trabajadores")
    return a


def equipo(cpu):
    import torch

    if cpu:
        print("Diagnóstico en CPU. CUDA desactivado expresamente.")
        return dict(motor="CPU", torch=str(torch.__version__))
    if not torch.cuda.is_available():
        raise SystemExit(
            "CUDA no disponible. Revisa nvidia-smi, el controlador y el paquete de PyTorch con CUDA 12.6."
        )
    gpu = torch.cuda.get_device_properties(0)
    # La identificación del dispositivo no garantiza que el controlador ejecute kernels.
    x = torch.eye(16, device="cuda")
    assert float((x @ x).sum()) == 16
    info = dict(
        motor=gpu.name,
        memoria_MiB=gpu.total_memory // 2**20,
        cuda=torch.version.cuda,
        torch=str(torch.__version__),
    )
    print(info, flush=True)
    return info


def editor():
    from corregir import servidor

    if not (DATOS / "video.json").exists():
        raise SystemExit(
            "Primero usa --preparar-video o ejecuta el entrenamiento con el vídeo"
        )
    with servidor() as http:
        url = f"http://127.0.0.1:{http.server_port}/"
        print(f"Editor en {url}. Ctrl+C para terminar.", flush=True)
        webbrowser.open(url)
        http.serve_forever()


def contar():
    from evaluar import anotaciones

    i = DATOS / "video.json"
    if not i.is_file():
        return 0
    return sum(1 for _ in anotaciones())


def comprobar(a):
    if not shutil.which("node"):
        raise SystemExit("Se necesita Node.js 22 o superior para comparar con Carril")
    if not all((a.dist / f"ort.{p}.min.mjs").exists() for p in ("wasm", "webgpu")):
        raise SystemExit(
            f"Falta onnxruntime-web 1.27.0 en {a.dist}. Revisa la instalación npm."
        )
    pkg = a.dist.parent / "package.json"
    if not pkg.exists() or leer(pkg).get("version") != "1.27.0":
        raise SystemExit("El banco requiere onnxruntime-web 1.27.0")


def entrenar(a, con_video):
    from ajustar import ajustar
    from autoetiquetas import etiquetar
    from simulador import capturar

    print("Preparando 20.000 imágenes y 600 de evaluación", flush=True)
    capturar(20000, 600, a.motor, a.software)
    previo = None
    for ronda in range(3 if con_video else 1):
        if ronda:
            etiquetar(ronda, previo)
        previo = SALIDAS / f"ronda-{ronda}.onnx"
        ajustar(
            epocas=24 if ronda == 0 else 8,
            lote=a.lote,
            trabajadores=a.trabajadores,
            cpu=a.cpu,
            ronda=ronda,
            destino=previo,
        )
    # No sustituir el modelo anterior si se interrumpe una ronda o falla ONNX.
    destino = a.destino.resolve()
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_suffix(".onnx.tmp")
    shutil.copyfile(previo, tmp)
    tmp.replace(destino)
    print("Modelo exportado en", destino, flush=True)


def medir(a, con_video):
    from banco import medir as navegador
    from evaluar import evaluar
    import hashlib

    if not a.destino.is_file():
        raise SystemExit(f"No existe {a.destino}")
    comparacion = dict(sha256=hashlib.sha256(a.destino.read_bytes()).hexdigest())
    comparacion["sim"] = evaluar(a.destino)
    if con_video:
        n = contar()
        comparacion["correcciones"] = n
        if n == N_TEST:
            comparacion["video"] = evaluar(a.destino, video=True)
        else:
            print(
                f"Hay {n} de {N_TEST} revisados. Usa entrenar.cmd --corregir y luego entrenar.cmd --evaluar."
            )
            print("Las métricas finales del vídeo quedan pendientes.")
    comparacion["navegador"] = navegador(a.destino, a.dist, a.software)
    guardar(SALIDAS / "informe.json", comparacion)
    print("Resultados y capturas en", SALIDAS)
    for r in comparacion["navegador"]:
        if r.get("error"):
            print("No se pudo completar la medición", r["proveedor"], r["origen"])
        elif r["proveedor"] == "wasm" and r["media_ms"] >= 15:
            print("WASM supera el objetivo de 15 ms de media en", r["origen"])


def preparar_prueba(a):
    """Una instalación nueva puede evaluar el ONNX sin generar el entrenamiento."""
    from simulador import capturar, lotes

    if not a.destino.is_file():
        raise SystemExit(f"No existe {a.destino}")
    pendientes = sum(len(lote[-1]) for lote in lotes(0, 600))
    if pendientes:
        print(f"Faltan {pendientes} de las 600 vistas reservadas. Generando solo la prueba.", flush=True)
        capturar(0, 600, a.motor, a.software)
        if next(lotes(0, 600), None) is not None:
            raise ValueError("Prueba incompleta. Repite --evaluar para reanudar.")


def ejecutar(a):
    if a.visor:
        from visor import abrir

        return abrir(a.destino, a.dist)
    if a.corregir:
        return editor()
    if a.preparar_video:
        return calibrar(preparar(a.descargar), a.camara)
    comprobar(a)
    if a.evaluar:
        preparar_prueba(a)
        return medir(a, not a.sin_video)
    guardar(SALIDAS / "equipo.json", equipo(a.cpu))
    con_video = not a.sin_video
    fallo = None
    if con_video:
        try:
            obtener(a.descargar)
        except (FileNotFoundError, subprocess.CalledProcessError) as e:
            fallo = e
            con_video = False
            print(
                f"No se pudo obtener el vídeo. Puedes colocar tu copia en {DATOS / 'video.mp4'}. Se conserva el progreso del simulador.",
                flush=True,
            )
        if con_video:
            calibrar(preparar(), a.camara)
            print(
                "Ya puedes revisar la reserva en otra consola con entrenar.cmd --corregir.",
                flush=True,
            )
    entrenar(a, con_video)
    medir(a, con_video)
    if fallo is not None:
        raise SystemExit(
            "Entrenamiento parcial. Falta el vídeo. Repite el comando con video.mp4 disponible o usa --descargar."
        )


if __name__ == "__main__":
    try:
        ejecutar(argumentos())
    except KeyboardInterrupt:
        sys.exit("Interrumpido. Repite el comando para continuar.")
    except (ValueError, OSError) as exc:
        sys.exit(str(exc))
