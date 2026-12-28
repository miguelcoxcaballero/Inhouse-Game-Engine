"""Sirve el simulador y Android. El navegador conserva el APK y el disco privado.

Ejecutar tras autenticación HTTPS para un usuario. Por defecto solo escucha
en el bucle local y el Android no tiene salida de red.
"""

import argparse
import asyncio
import base64
import hashlib
import hmac
from pathlib import Path
import os
import re
import secrets
import time
from urllib.parse import urlsplit

from aiohttp import web, WSMsgType

from directo.sistema import DISCO, SISTEMA, verificar, preparar
from entorno import BASE
from navegador.red import red_android

RAIZ = Path(__file__).resolve().parent
DIRECTO = RAIZ / "directo"
PAGINAS = {
    "/": DIRECTO / "inicio.html",
    "/assets/index-BHfvaiQu.js": RAIZ / "navegador" / "precarga.mjs",
    **{"/" + n: DIRECTO / n for n in (
        "aislar.js", "estilo.css", "inicio.mjs", "terminal.mjs", "motor.mjs",
        "almacen.mjs", "cuadros.mjs", "panel.mjs", "ruta.mjs", "icono.svg",
    )},
    **{"/navegador/" + n: RAIZ / "navegador" / n for n in (
        "serie.mjs", "entrada.mjs", "instalacion.mjs", "paquete.mjs",
    )},
}
MAPAS = " ".join("https://" + s for s in (
    "s3.amazonaws.com", "servicios.idee.es", "stac.overturemaps.org",
    "tiles.mapterhorn.com", "tiles.openfreemap.org", "tiles.overturemaps.org",
    "wmts-mapa-lidar.idee.es", "xyz-mdt.idee.es",
))
EXTENSIONES = {
    ".bin", ".css", ".glb", ".jpg", ".js", ".json", ".mjs", ".onnx",
    ".png", ".wasm", ".webp", ".woff2",
}
TIPOS = {
    ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html",
    ".wasm": "application/wasm", ".css": "text/css", ".svg": "image/svg+xml",
    ".webp": "image/webp", ".glb": "model/gltf-binary", ".woff2": "font/woff2",
    ".json": "application/json",
}


def origen_valido(origen):
    u = urlsplit(origen)
    try:
        if not u.hostname or not u.port and u.netloc.endswith(":"):
            return False
    except ValueError:
        return False
    return (re.fullmatch(r"[a-z0-9][a-z0-9.-]*(?::[0-9]{1,5})?", u.netloc) is not None
            and origen == f"{u.scheme}://{u.netloc}"
            and (u.scheme == "https" or (
                u.scheme == "http" and u.hostname in ("127.0.0.1", "localhost"))))


def archivos_juego(juego):
    """El único árbol adicional es una copia de la web pública del juego."""
    if not juego:
        return {}, ""
    raiz = Path(juego).resolve()
    paginas = {}
    inicio = raiz / "index.html"
    if inicio.is_symlink() or not inicio.is_file():
        raise ValueError("No se encuentra el inicio del simulador")
    html = inicio.read_bytes()
    # Solo se autoriza el mapa de módulos que viene en el HTML.
    etiquetas = re.findall(rb'<script type="importmap">(.*?)</script>', html, re.S)
    integridad = " ".join(
        "'sha256-" + base64.b64encode(hashlib.sha256(e).digest()).decode() + "'"
        for e in etiquetas
    )
    paginas["/juego/"] = paginas["/juego/index.html"] = inicio
    for directorio in ("lib", "src", "recursos", "modelos"):
        base = raiz / directorio
        if base.is_symlink():
            continue
        for fichero in base.rglob("*"):
            relativo = fichero.relative_to(raiz)
            if (fichero.suffix not in EXTENSIONES or fichero.is_symlink()
                    or not fichero.is_file() or any(p.startswith(".") for p in relativo.parts)
                    or not fichero.resolve().is_relative_to(raiz)):
                continue
            paginas["/juego/" + relativo.as_posix()] = fichero
    css = raiz / "estilo.css"
    if css.is_file() and not css.is_symlink():
        paginas["/juego/estilo.css"] = css
    # Solo se cambia la respuesta HTTP. La copia del juego queda intacta.
    paginas["/juego/src/movil.js"] = DIRECTO / "panel.mjs"
    return paginas, integridad


class Canal:
    """Adaptador para el mismo transporte restringido que usa la versión local."""
    def __init__(self, ws):
        self.ws = ws

    async def send(self, datos):
        await self.ws.send_bytes(datos)

    async def __aiter__(self):
        async for mensaje in self.ws:
            if mensaje.type != WSMsgType.BINARY:
                return
            yield mensaje.data


class Sitio:
    def __init__(self, recursos, origen, juego=None, red=False):
        if not origen_valido(origen):
            raise ValueError("Se necesita un origen HTTPS exacto o un servidor en 127.0.0.1")
        self.recursos = Path(recursos).resolve()
        self.origen = origen
        self.host = urlsplit(origen).netloc
        self.seguro = origen.startswith("https:")
        self.ws = ("wss://" if self.seguro else "ws://") + self.host
        self.red = red
        self.clave = secrets.token_bytes(32)
        self.cookie = "__Host-telefono" if self.seguro else "telefono"
        self.conexiones = 0
        self.juego, self.mapa = archivos_juego(juego)
        self.indice = None
        self.fallo = False

    def autorizar(self):
        dato = f"{int(time.time()) + 8 * 3600}.{secrets.token_hex(18)}"
        sello = hmac.digest(self.clave, dato.encode(), "sha256").hex()
        return dato + "." + sello

    def autenticado(self, valor):
        if not re.fullmatch(r"[0-9]{1,12}\.[a-f0-9]{36}\.[a-f0-9]{64}", valor):
            return False
        dato, sello = valor.rsplit(".", 1)
        esperado = hmac.digest(self.clave, dato.encode(), "sha256").hex()
        return hmac.compare_digest(sello, esperado) and int(dato.split(".")[0]) > time.time()

    async def cabeceras(self, req, respuesta):
        juego = req.path.startswith("/juego/")
        origen = "'self'" if juego else "'none'"
        red = MAPAS if juego else self.ws
        mapa = self.mapa if juego else ""
        respuesta.headers.update({
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cross-Origin-Embedder-Policy": "require-corp",
            "Cross-Origin-Resource-Policy": "same-origin",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Permissions-Policy": "camera=(),geolocation=(),microphone=(),usb=()",
            "Content-Security-Policy": (
                f"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' {mapa}; "
                "worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; "
                "font-src 'self'; img-src 'self' blob: data:; frame-src 'self'; "
                f"connect-src 'self' blob: {red}; frame-ancestors {origen}; "
                "base-uri 'none'; form-action 'none'; object-src 'none'"
            ),
        })
        respuesta.headers.setdefault("Cache-Control", "no-store")
        if req.path == "/" + DISCO and respuesta.status in (200, 206):
            respuesta.headers["ETag"] = '"' + SISTEMA[DISCO][1] + '"'

    async def internet(self, req):
        if (not self.red or req.method != "GET" or req.headers.get("Origin") != self.origen
                or not self.autenticado(req.cookies.get(self.cookie, ""))):
            raise web.HTTPForbidden()
        if self.conexiones >= 3:
            raise web.HTTPTooManyRequests()
        self.conexiones += 1
        try:
            ws = web.WebSocketResponse(max_msg_size=65541, compress=False, heartbeat=25)
            await ws.prepare(req)
            try:
                await red_android(Canal(ws))
            except (ConnectionError, asyncio.TimeoutError):
                pass
            finally:
                await ws.close()
            return ws
        finally:
            self.conexiones -= 1

    async def responder(self, req):
        if req.headers.getall("Host", []) != [self.host]:
            raise web.HTTPForbidden()
        ruta = req.path
        if ruta in ("/waze", "/waze/", "/index.html"):
            raise web.HTTPFound("/")
        if ruta != "/" and req.headers.get("Sec-Fetch-Site") not in (None, "none", "same-origin"):
            raise web.HTTPForbidden()
        if ruta == "/red/":
            return await self.internet(req)
        if ruta == "/config.json":
            if req.headers.get("X-Android") != "1":
                raise web.HTTPForbidden()
            res = web.json_response({
                "listo": self.indice is not None, "error": self.fallo,
                "disco": "/" + DISCO, "juego": bool(self.juego),
                "internet": self.ws + "/red/" if self.red else None,
            })
            if self.red:
                res.set_cookie(self.cookie, self.autorizar(), secure=self.seguro,
                               httponly=True, samesite="Strict", max_age=28800, path="/")
            return res
        nombre = ruta[1:]
        bloque = re.fullmatch(r"/sistema/([0-9]{1,4})", ruta)
        if ruta == "/sistema/indice.json" or bloque or nombre in SISTEMA:
            if not self.indice:
                raise web.HTTPServiceUnavailable()
            if ruta == "/sistema/indice.json":
                return web.json_response(self.indice)
            if bloque:
                n = int(bloque[1])
                if n >= len(self.indice["bloques"]) or not self.indice["bloques"][n]:
                    raise web.HTTPNotFound()
                tam = self.indice["paso"]

                def leer():
                    with (self.recursos / DISCO).open("rb") as f:
                        f.seek(n * tam)
                        return f.read(tam)
                datos = await asyncio.to_thread(leer)
                res = web.Response(body=datos, content_type="application/octet-stream")
                res.headers["Cache-Control"] = "private, no-store"
                return res
            archivo = self.recursos / nombre
        else:
            archivo = PAGINAS.get(ruta) or self.juego.get(ruta)
        if not archivo or not archivo.is_file() or archivo.is_symlink():
            raise web.HTTPNotFound()
        res = web.FileResponse(archivo)
        if archivo.suffix in TIPOS:
            res.content_type = TIPOS[archivo.suffix]
        if nombre in SISTEMA and nombre != DISCO:
            res.headers["Cache-Control"] = "private, max-age=31536000, immutable"
        elif ruta.startswith("/juego/"):
            res.headers["Cache-Control"] = "private, no-cache"
        return res

    async def comprobar(self):
        try:
            self.indice = await asyncio.to_thread(verificar, self.recursos)
            print("Android verificado y disponible.", flush=True)
        except OSError as e:
            self.fallo = True
            print(f"No se servirá Android. {e}. Revisa --preparar.", flush=True)

    async def servicio(self, _):
        tarea = asyncio.create_task(self.comprobar())
        yield
        tarea.cancel()
        await asyncio.gather(tarea, return_exceptions=True)

    def app(self):
        app = web.Application(client_max_size=65541)
        app.on_response_prepare.append(self.cabeceras)
        app.router.add_get("/{ruta:.*}", self.responder)
        app.cleanup_ctx.append(self.servicio)
        return app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--preparar", action="store_true", help="Descarga y verifica el sistema, después termina")
    parser.add_argument("--recursos", type=Path, default=BASE / "web" / "directo-30fe613b")
    parser.add_argument("--juego", type=Path, help="Directorio de publicación del simulador")
    parser.add_argument("--puerto", type=int, default=3000)
    parser.add_argument("--origen", help="Origen HTTPS del servidor autenticado")
    parser.add_argument("--red", action="store_true", help="Permite al Android conexiones limitadas de Waze")
    opts = parser.parse_args()
    if opts.preparar:
        preparar(opts.recursos)
        return
    host = os.environ.get("CODEX_PREVIEW_HOST")
    origen = opts.origen or (f"https://{host}" if host else f"http://127.0.0.1:{opts.puerto}")
    interfaz = "0.0.0.0" if host and origen == f"https://{host}" else "127.0.0.1"
    sitio = Sitio(opts.recursos, origen, opts.juego, opts.red)
    web.run_app(sitio.app(), host=interfaz, port=opts.puerto, access_log=None)


if __name__ == "__main__":
    main()
