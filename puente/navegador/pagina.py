"""Sirve el teléfono solo en bucle local. No existe un directorio navegable."""

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import threading
from urllib.parse import urlsplit

from navegador.recursos import ARCHIVOS, DISCO, ETAG, MEMORIA, ORIGEN

INICIO = Path(__file__).resolve().parent
PAGINAS = {
    "/": "index.html",
    "/index.html": "index.html",
    "/estilos.css": "estilos.css",
    "/app.mjs": "app.mjs",
    "/android.mjs": "android.mjs",
    "/enlace.mjs": "enlace.mjs",
    "/entrada.mjs": "entrada.mjs",
    "/serie.mjs": "serie.mjs",
    "/instalacion.mjs": "instalacion.mjs",
    "/paquete.mjs": "paquete.mjs",
    "/pantalla.mjs": "pantalla.mjs",
    # El módulo SDK de la distribución importa solo el adaptador de precarga
    # de Vite en esta ruta. El sitio de demostración no se ejecuta en el visor.
    "/assets/index-BHfvaiQu.js": "precarga.mjs",
}
TIPOS = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".wasm": "application/wasm",
}


def limites(cabecera, largo):
    if cabecera is None:
        return 0, largo - 1
    m = re.fullmatch(r"bytes=([0-9]{1,14})-([0-9]{0,14})", cabecera)
    if not m:
        raise ValueError
    ini = int(m[1])
    fin = min(int(m[2]), largo - 1) if m[2] else largo - 1
    if ini > fin:
        raise ValueError
    return ini, fin


class Local(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 100
    # En Unix permite volver a arrancar con sockets en TIME_WAIT. En
    # Windows SO_REUSEADDR también admitiría otro servidor en el puerto.
    allow_reuse_address = os.name == "posix"


class Pagina(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    timeout = 20

    def log_message(self, *_):
        pass

    def end_headers(self):
        for cabecera, valor in [
            ("Cross-Origin-Opener-Policy", "same-origin"),
            ("Cross-Origin-Embedder-Policy", "require-corp"),
            ("Cross-Origin-Resource-Policy", "same-origin"),
            ("X-Content-Type-Options", "nosniff"),
            ("Referrer-Policy", "no-referrer"),
            ("Permissions-Policy", "camera=(),geolocation=(),microphone=(),usb=()"),
            ("Cache-Control", "no-store"),
            (
                "Content-Security-Policy",
                "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; "
                "worker-src 'self' blob:; img-src 'self' data:; "
                f"connect-src 'self' {self.server.ws}; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
            ),
        ]:
            self.send_header(cabecera, valor)
        super().end_headers()

    def do_GET(self):
        try:
            self.entregar()
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True

    do_HEAD = do_GET

    def entregar(self):
        if self.headers.get_all("Host") != [f"127.0.0.1:{self.server.server_port}"]:
            return self.send_error(403)
        if self.headers.get("Sec-Fetch-Site") not in (None, "none", "same-origin"):
            return self.send_error(403)
        recurso = urlsplit(self.path).path
        if recurso == "/sesion.json":
            if self.headers.get("X-Puente") != "1":
                return self.send_error(403)
            datos = json.dumps(self.server.sesion).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(datos)))
            self.end_headers()
            if self.command == "GET":
                self.wfile.write(datos)
            return
        if recurso in PAGINAS:
            archivo = INICIO / PAGINAS[recurso]
        elif recurso.startswith("/") and recurso[1:] in ARCHIVOS:
            archivo = self.server.carpeta / recurso[1:]
        else:
            return self.send_error(404)
        if not archivo.is_file():
            return self.send_error(404)
        largo = archivo.stat().st_size
        rango = self.headers.get("Range")
        try:
            ini, fin = limites(rango, largo)
        except ValueError:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{largo}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.send_response(206 if rango else 200)
        self.send_header(
            "Content-Type", TIPOS.get(archivo.suffix, "application/octet-stream")
        )
        self.send_header("Content-Length", str(fin - ini + 1))
        self.send_header("Accept-Ranges", "bytes")
        if rango:
            self.send_header("Content-Range", f"bytes {ini}-{fin}/{largo}")
        if recurso == "/" + DISCO:
            self.send_header("ETag", ETAG)
        self.end_headers()
        if self.command == "GET":
            with archivo.open("rb") as f:
                self.connection.sendfile(f, offset=ini, count=fin - ini + 1)


@contextmanager
def pagina(puerto, privado, token, carpeta, red):
    with Local(("127.0.0.1", puerto), Pagina) as servidor:
        servidor.carpeta = carpeta
        servidor.ws = f"ws://127.0.0.1:{privado}"
        servidor.sesion = {
            "canal": f"{servidor.ws}/telefono/{token}",
            "internet": f"{servidor.ws}/red/" if red else None,
            "disco": "/" + DISCO,
            "origen": ORIGEN + DISCO,
            "longitud": ARCHIVOS[DISCO][0],
            "etag": ETAG,
            "memoria": "/" + MEMORIA,
            "comprimido": ARCHIVOS[MEMORIA][0],
            "bytes": 2087515672,
        }
        hilo = threading.Thread(target=servidor.serve_forever, daemon=True)
        hilo.start()
        try:
            yield servidor.server_port
        finally:
            servidor.shutdown()
            hilo.join()
