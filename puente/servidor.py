"""Servidor local del puente. Un único productor por teléfono."""

import argparse
import asyncio
import json
import logging
from pathlib import Path
from time import monotonic

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

from dispositivo import Falso
from protocolo import ORIGENES, leer

PUERTO = 8765
FPS = 25
HZ_GPS = 4
# Compilar los sombreadores de la primera calle puede bloquear temporalmente la
# pestaña. Este plazo solo afecta al transporte. El GPS se detiene a los 1,5 s.
PLAZO_CARGA = 75


def pagina(ws, peticion):
    if peticion.path == "/" and "Upgrade" in peticion.headers:
        return None
    if peticion.path != "/prueba.html" or "Upgrade" in peticion.headers:
        return ws.respond(404, "Usa /prueba.html\n")
    if peticion.headers.get_all("Host") not in (
        [f"127.0.0.1:{PUERTO}"],
        [f"localhost:{PUERTO}"],
    ):
        return ws.respond(403, "Host no permitido\n")
    resp = ws.respond(
        200, Path(__file__).with_name("prueba.html").read_text(encoding="utf-8")
    )
    del resp.headers["Content-Type"]
    resp.headers["Content-Type"] = "text/html; charset=utf-8"
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["Content-Security-Policy"] = (
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "
        "connect-src ws://127.0.0.1:8765; img-src blob: data:; frame-ancestors 'none'"
    )
    return resp


class Cliente:
    def __init__(self, ws):
        self.ws = ws
        self.estados = asyncio.Queue(maxsize=16)
        self.novedad = asyncio.Event()
        self.ultima = None
        self.dedos = {}

    def estado(self, estado):
        if self.estados.full():
            # Un cliente bloqueado no puede frenar al resto.
            self.estados.get_nowait()
        self.estados.put_nowait(estado)
        self.novedad.set()

    def imagen(self, imagen):
        self.ultima = imagen
        self.novedad.set()

    async def escribir(self):
        while True:
            await self.novedad.wait()
            self.novedad.clear()
            while not self.estados.empty():
                await self.ws.send(self.estados.get_nowait())
            if self.ultima is not None:
                imagen, self.ultima = self.ultima, None
                await self.ws.send(imagen)
                # Control WebSocket estándar. Como máximo un JPEG en vuelo y
                # uno reemplazable, incluso si el búfer de TCP es muy grande.
                pong = await self.ws.ping()
                try:
                    await asyncio.wait_for(pong, PLAZO_CARGA)
                except TimeoutError:
                    await self.ws.close(1011, "Sin respuesta")
                    return


class Puente:
    def __init__(self, movil):
        self.movil = movil
        movil.al_cambiar = self.cambio
        self.clientes = set()
        self.posicion = self.conductor = None
        self.recibido = 0

    def cambio(self):
        estado = json.dumps(self.movil.estado)
        print(estado, flush=True)
        for cliente in self.clientes:
            cliente.estado(estado)

    async def mensaje(self, cliente, m):
        if m["k"] == "hola":
            raise ValueError
        if m["k"] == "gps":
            self.posicion, self.conductor, self.recibido = m, cliente, monotonic()
            return
        if m["k"] == "toque":
            dedo = m["id"]
            if m["fase"] == "baja":
                if (
                    dedo in cliente.dedos
                    or sum(len(c.dedos) for c in self.clientes) >= 10
                ):
                    raise ValueError
                # Los navegadores pueden reutilizar el mismo pointerId.
                ocupados = {t["id"] for c in self.clientes for t in c.dedos.values()}
                if dedo in ocupados:
                    m = dict(m, id=next(i for i in range(10) if i not in ocupados))
            elif dedo not in cliente.dedos:
                raise ValueError
            else:
                m = dict(m, id=cliente.dedos[dedo]["id"])
            if m["fase"] == "sube":
                del cliente.dedos[dedo]
            else:
                cliente.dedos[dedo] = m
        await self.movil.enviar(m)

    async def conectar(self, ws):
        cliente = Cliente(ws)
        escritor = None
        try:
            inicial = json.dumps(self.movil.estado)
            await ws.send(inicial)
            if leer(await asyncio.wait_for(ws.recv(), PLAZO_CARGA))["k"] != "hola":
                raise ValueError
            self.clientes.add(cliente)
            actual = json.dumps(self.movil.estado)
            if actual != inicial:
                cliente.estado(actual)
            escritor = asyncio.create_task(cliente.escribir())
            async for datos in ws:
                await self.mensaje(cliente, leer(datos))
        except (ValueError, TimeoutError):
            await ws.close(1008, "Mensaje v1 no válido")
        except ConnectionClosed:
            pass
        finally:
            if self.conductor is cliente:
                self.conductor = None
            if escritor:
                escritor.cancel()
                await asyncio.gather(escritor, return_exceptions=True)
            for toque in list(cliente.dedos.values()):
                await self.movil.enviar(dict(toque, fase="sube"))
            self.clientes.discard(cliente)

    async def gps(self):
        while True:
            if self.posicion is not None:
                posicion = self.posicion
                if self.conductor is None or monotonic() - self.recibido > 1.5:
                    posicion = dict(posicion, vel=0)
                await self.movil.gps(posicion)
            await asyncio.sleep(1 / HZ_GPS)

    async def video(self):
        periodo = 1 / getattr(self.movil, "fps", FPS)
        while True:
            inicio = monotonic()
            if self.clientes:
                imagen = await self.movil.imagen()
                if imagen:
                    for cliente in self.clientes:
                        cliente.imagen(imagen)
            await asyncio.sleep(max(0, periodo - (monotonic() - inicio)))

    def servidor(self, puerto=PUERTO):
        return serve(
            self.conectar,
            "127.0.0.1",
            puerto,
            origins=ORIGENES,
            process_request=pagina,
            max_size=4096,
            max_queue=8,
            compression=None,
            write_limit=16384,
            ping_timeout=PLAZO_CARGA,
            close_timeout=2,
            server_header=None,
        )

    async def ejecutar(self):
        async with self.servidor(), asyncio.TaskGroup() as grupo:
            print("Prueba local: http://127.0.0.1:8765/prueba.html", flush=True)
            grupo.create_task(self.movil.vigilar())
            grupo.create_task(self.gps())
            grupo.create_task(self.video())


def main():
    parser = argparse.ArgumentParser(
        description="Puente local del simulador para Android"
    )
    modo = parser.add_mutually_exclusive_group()
    modo.add_argument(
        "--falso", action="store_true", help="Enseñar solo telemetría sintética"
    )
    modo.add_argument("--waze", type=Path, help="Paquete .apkm o .xapk de Waze")
    modo.add_argument(
        "--play", action="store_true", help="Instalar manualmente con Google Play"
    )
    parser.add_argument(
        "--ventana", action="store_true", help="Mostrar la ventana del emulador"
    )
    parser.add_argument(
        "--software", action="store_true", help="Usar renderizado por software"
    )
    args = parser.parse_args()
    logging.getLogger("websockets.server").setLevel(logging.CRITICAL)
    if args.falso:
        movil = Falso()
    else:
        from android import Android

        if args.waze and (
            args.waze.suffix.lower() not in (".apkm", ".xapk")
            or not args.waze.is_file()
        ):
            parser.error("Indica la ruta de un archivo .apkm o .xapk existente")
        movil = Android(args)
    try:
        asyncio.run(Puente(movil).ejecutar())
    except KeyboardInterrupt:
        pass
    except OSError as error:
        raise SystemExit(f"No se pudo iniciar el puente en 127.0.0.1:{PUERTO}: {error}")


if __name__ == "__main__":
    main()
