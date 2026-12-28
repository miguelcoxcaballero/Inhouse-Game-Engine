"""Conexión privada entre el navegador que ejecuta Android y el WS v1."""

import asyncio
import json
import re
from secrets import compare_digest, token_hex

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

from dispositivo import Dispositivo
from navegador.red import red_android

ANCHO, ALTO = 1440, 3120
ESPERA = "Abre la pestaña de Android y selecciona el paquete de Waze."


class Navegador(Dispositivo):
    fps = 30

    def __init__(self, origen, red=True):
        super().__init__()
        self.origen = origen
        self.red = red
        self.token = token_hex(24)
        self.llave_red = None
        self.ws = self.internet = None
        self.ultima = None
        self.nueva = asyncio.Event()
        self.cantidad = lambda: 0
        self.transmitiendo = False
        self.actualizar(ancho=ANCHO, alto=ALTO, error=ESPERA)

    def autorizar(self, ws, req):
        if req.headers.get_all("Origin") != [self.origen]:
            return ws.respond(403, "Origen no permitido\n")
        if req.headers.get_all("Host") != [f"127.0.0.1:{ws.local_address[1]}"]:
            return ws.respond(403, "Host no permitido\n")
        prefijo, _, token = req.path.rpartition("/")
        esperado = {"/telefono": self.token, "/red": self.llave_red}.get(prefijo)
        if not esperado or not compare_digest(token.encode(), esperado.encode()):
            return ws.respond(403, "Ruta no permitida\n")
        if prefijo == "/red" and not self.red:
            return ws.respond(403, "Red desactivada\n")

    def interno(self, puerto):
        return serve(
            self.conectar,
            "127.0.0.1",
            puerto,
            origins=[self.origen],
            process_request=self.autorizar,
            server_header=None,
            compression=None,
            max_size=768 * 1024,
            max_queue=8,
            write_limit=32768,
            close_timeout=2,
            ping_timeout=80,
        )

    async def conectar(self, ws):
        if ws.request.path.startswith("/red/"):
            if (
                self.internet is not None
                or not self.red
                or not self.llave_red
                or ws.request.path != "/red/" + self.llave_red
            ):
                await ws.close(1008, "Red ocupada")
                return
            self.internet = ws
            try:
                await red_android(ws)
            finally:
                self.internet = None
            return
        if self.ws is not None:
            await ws.close(1008, "Ya hay una pestaña de Android activa")
            return
        self.ws = ws
        self.transmitiendo = False
        try:
            await ws.send('{"k":"listo"}')
            async for datos in ws:
                if isinstance(datos, bytes):
                    if not datos.startswith(b"\xff\xd8") or not datos.endswith(
                        b"\xff\xd9"
                    ):
                        raise ValueError
                    if self.cantidad() and self.estado["emulador"]:
                        self.ultima = datos
                        self.nueva.set()
                    await ws.send('{"k":"recibido"}')
                else:
                    if len(datos) > 1024:
                        raise ValueError
                    estado = json.loads(datos)
                    match estado:
                        case {"k": "red", "id": str(llave)} if (
                            self.red and self.llave_red is None
                        ):
                            # El trabajador de Android conserva su URL durante toda la
                            # sesión. Solo el teléfono conectado puede reservarla.
                            if not re.fullmatch(r"[a-f0-9]{48}", llave):
                                raise ValueError
                            self.llave_red = llave
                        case {
                            "k": "estado",
                            "emulador": bool() as activo,
                            "waze": bool() as waze,
                            "error": error,
                        }:
                            if error is not None and (
                                not isinstance(error, str)
                                or not error.isprintable()
                                or len(error) > 190
                            ):
                                raise ValueError
                            if not activo:
                                self.ultima = None
                            self.actualizar(
                                emulador=activo, waze=activo and waze, error=error
                            )
                        case _:
                            raise ValueError
        except ConnectionClosed:
            pass
        except (ValueError, RecursionError):
            await ws.close(1008, "Datos del teléfono no válidos")
        finally:
            self.llave_red = self.ultima = None
            if self.internet is not None:
                await self.internet.close(1001, "Teléfono desconectado")
            self.ws = None
            self.nueva.set()
            self.actualizar(emulador=False, waze=False, error=ESPERA)

    async def vigilar(self):
        while True:
            activo = bool(self.cantidad())
            if self.ws is not None and activo != self.transmitiendo:
                self.transmitiendo = activo
                if not activo:
                    self.ultima = None
                await self.enviar(dict(k="video", activo=activo))
            await asyncio.sleep(0.2)

    async def enviar(self, orden):
        ws = self.ws
        if ws is None:
            return
        try:
            await asyncio.wait_for(ws.send(json.dumps(orden)), 2)
        except TimeoutError:
            await ws.close(1011, "La pestaña no responde")
        except ConnectionClosed:
            pass

    async def gps(self, posicion):
        await self.enviar(posicion)

    async def imagen(self):
        await self.nueva.wait()
        self.nueva.clear()
        ultima, self.ultima = self.ultima, None
        return ultima
