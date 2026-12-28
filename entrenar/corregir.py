"""Editor local. Solo expone el conjunto aislado y solo permite guardar su anotación."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import re
from threading import Lock
from comun import DATOS, AQUI, leer, guardar
from evaluar import ESCENAS
from video import prueba


def validar(m):
    if not isinstance(m, dict) or set(m) != {
        "lineas",
        "etiquetas",
        "horizonte",
        "sinCarril",
    }:
        raise ValueError
    h = m["horizonte"]
    if h is not None and (type(h) not in (int, float) or not 45 <= h <= 310):
        raise ValueError
    if not isinstance(m["etiquetas"], list) or not set(m["etiquetas"]).issubset(
        ESCENAS
    ):
        raise ValueError
    if not isinstance(m["lineas"], list) or len(m["lineas"]) != 4:
        raise ValueError
    if type(m["sinCarril"]) is not bool:
        raise ValueError
    if m["sinCarril"] != all(not l for l in m["lineas"]):
        raise ValueError
    for linea in m["lineas"]:
        if not isinstance(linea, list) or len(linea) == 1 or len(linea) > 360:
            raise ValueError
        filas = set()
        for punto in linea:
            if not isinstance(punto, list) or len(punto) != 3:
                raise ValueError
            x, y, t = punto
            if (
                not all(type(v) is int for v in punto)
                or not (0 <= x < 640 and 0 <= y < 360 and 0 <= t < 4)
                or y in filas
            ):
                raise ValueError
            filas.add(y)
    return m


def servidor(puerto=8767):
    info = leer(DATOS / "video.json")
    ids = prueba(info["total"])
    if info["prueba"] != ids:
        raise ValueError("Índice de test alterado")
    d = DATOS / "reserva"
    cerrojo = Lock()

    def archivo(i, ext):
        return d / f"{ids[i]:08}.{ext}"

    if not all(archivo(i, "jpg").exists() for i in range(len(ids))):
        raise ValueError("Completa primero la extracción de los 300 fotogramas")

    class Pagina(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def enviar(self, tipo, data):
            self.send_response(200)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header(
                "Content-Security-Policy",
                "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'",
            )
            self.end_headers()
            self.wfile.write(data)

        def json(self, m):
            self.enviar("application/json", json.dumps(m).encode())

        def local(self):
            return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

        def do_GET(self):
            if not self.local():
                return self.send_error(403)
            if self.path == "/":
                return self.enviar(
                    "text/html; charset=utf-8", (AQUI / "corregir.html").read_bytes()
                )
            if self.path == "/indice":
                return self.json(
                    dict(
                        ids=ids,
                        fps=info["fps"],
                        listos=[
                            j for j in range(len(ids)) if archivo(j, "json").exists()
                        ],
                    )
                )
            m = re.fullmatch(r"/(\d{1,3})\.(jpg|json)", self.path)
            if not m or int(m[1]) >= len(ids):
                return self.send_error(404)
            ruta = archivo(int(m[1]), m[2])
            if m[2] == "jpg":
                return self.enviar("image/jpeg", ruta.read_bytes())
            self.json(leer(ruta) if ruta.is_file() else None)

        def do_POST(self):
            if (
                not self.local()
                or self.headers.get("Origin")
                != f"http://127.0.0.1:{self.server.server_port}"
                or self.headers.get_content_type() != "application/json"
            ):
                return self.send_error(403)
            m = re.fullmatch(r"/(\d{1,3})\.json", self.path)
            if not m or int(m[1]) >= len(ids):
                return self.send_error(404)
            try:
                n = int(self.headers.get("Content-Length", "0"))
                if not 0 < n <= 32768:
                    raise ValueError
                entrada = validar(json.loads(self.rfile.read(n)))
                with cerrojo:
                    guardar(archivo(int(m[1]), "json"), entrada)
            except (TypeError, ValueError, RecursionError):
                return self.send_error(400)
            self.json({"ok": True})

    return ThreadingHTTPServer(("127.0.0.1", puerto), Pagina)


if __name__ == "__main__":
    with servidor() as http:
        print("Editor de prueba en http://127.0.0.1:8767/", flush=True)
        try:
            http.serve_forever()
        except KeyboardInterrupt:
            pass
