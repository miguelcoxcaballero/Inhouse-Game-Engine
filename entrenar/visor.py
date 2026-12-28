"""Visor local de solo lectura para carril.onnx. Cada archivo se sirve por nombre."""

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
from urllib.parse import urlsplit
import webbrowser
from rutas import AQUI, DATOS, RAIZ, ENTRENO, MODELO

# Solo ejemplos de entrenamiento del simulador. Ni el vídeo, ni la reserva,
# ni las etiquetas, ni un listado del disco forman parte del servidor.
EJEMPLOS = ((7, 0), (7, 19), (7, 12), (11, 258), (7, 105), (7, 4), (7, 48), (11, 358))
TIPOS = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".jpg": "image/jpeg",
    ".wasm": "application/wasm",
    ".onnx": "application/octet-stream",
}


def catalogo(modelo, dist):
    modelo = Path(modelo)
    if modelo.suffix != ".onnx" or not modelo.is_file():
        raise FileNotFoundError(f"Falta el modelo ONNX en {modelo}. Entrena primero o usa --destino.")
    archivos = {"/entrenar/" + n: AQUI / n for n in ("visor.html", "visor.css", "visor.js", "leer.js")}
    archivos["/recursos/modelos/carril.onnx"] = modelo
    for prefijo, carpeta in (("/lib/ort/", RAIZ / "lib/ort"), ("/ort-local/", Path(dist))):
        for f in carpeta.glob("ort*"):
            if f.suffix in (".mjs", ".wasm") and f.is_file() and not f.is_symlink():
                archivos[prefijo + f.name] = f
    ejemplos = []
    for sem, i in EJEMPLOS:
        if sem not in ENTRENO:
            continue
        f = DATOS / "sim/entreno" / str(sem) / f"{i:05}.jpg"
        if f.is_file() and not f.is_symlink():
            ruta = f"/ejemplos/{sem}-{i}.jpg"
            archivos[ruta] = f
            ejemplos.append(dict(url=ruta, nombre=f"Semilla {sem} · Imagen {i}"))
    if not ejemplos:
        # La edición portátil puede traer un pequeño juego de escenas
        # renderizadas aparte. Los nombres siempre pertenecen a esta lista.
        for i in range(1, 9):
            f = AQUI / "ejemplos" / f"escena-{i}.jpg"
            if f.is_file() and not f.is_symlink():
                ruta = f"/ejemplos/escena-{i}.jpg"
                archivos[ruta] = f
                ejemplos.append(dict(url=ruta, nombre=f"Simulador · Escena {i}"))
    local = all(f"/ort-local/ort.{p}.min.mjs" in archivos for p in ("wasm", "webgpu"))
    return archivos, json.dumps(dict(ejemplos=ejemplos, local=local)).encode()


@contextmanager
def servidor(modelo, dist):
    archivos, info = catalogo(modelo, dist)

    class Visor(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            origen = f"127.0.0.1:{self.server.server_port}"
            if self.headers.get("Host") != origen or self.headers.get("Origin") not in (None, "http://" + origen):
                return self.send_error(403)
            ruta = urlsplit(self.path).path
            if ruta == "/entrenar/visor.json":
                f, tipo, longitud = None, "application/json", len(info)
            elif ruta in archivos:
                f = archivos[ruta]
                tipo, longitud = TIPOS[f.suffix], f.stat().st_size
            else:
                return self.send_error(404)
            self.send_response(200)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(longitud))
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cross-Origin-Resource-Policy", "same-origin")
            self.send_header("Cache-Control", "no-store")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; "
                "worker-src 'self' blob:; img-src 'self' blob: data:; media-src blob:; "
                "connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
            )
            self.end_headers()
            if f is None:
                self.wfile.write(info)
            else:
                with f.open("rb") as fp:
                    shutil.copyfileobj(fp, self.wfile)

    with ThreadingHTTPServer(("127.0.0.1", 0), Visor) as s:
        yield s


def abrir(modelo, dist):
    with servidor(modelo, dist) as s:
        url = f"http://127.0.0.1:{s.server_port}/entrenar/visor.html?local"
        print(f"Visor en {url}. Ctrl+C para terminar.", flush=True)
        webbrowser.open(url)
        s.serve_forever()


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--visor", action="store_true", help=argparse.SUPPRESS)
    p.add_argument("--destino", type=Path, default=MODELO)
    p.add_argument("--dist", type=Path, default=DATOS / "web/node_modules/onnxruntime-web/dist")
    a = p.parse_args()
    try:
        abrir(a.destino, a.dist)
    except KeyboardInterrupt:
        pass
    except OSError as e:
        p.exit(1, str(e) + "\n")
