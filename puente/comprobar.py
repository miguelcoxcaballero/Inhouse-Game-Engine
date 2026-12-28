"""Comprobación de lectura para el PC. No guarda vídeo, coordenadas ni texto."""

import asyncio
import json
from time import monotonic

import grpc
from google.protobuf.empty_pb2 import Empty
from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

from control import Control, descubrir
from emulador import adb, es_nuestro
from entorno import seleccionado
from mensajes_pb2 import Gps


async def medir():
    nombre = seleccionado()
    if not await es_nuestro(nombre) or not (conexion := descubrir(nombre)):
        raise SystemExit(
            "Usa el puente real y espera a que Android termine de arrancar."
        )
    print("AVD", nombre, "·", await adb("shell", "getprop", "ro.product.cpu.abilist"))
    waze = await adb("shell", "pidof", "com.waze")
    if not waze.split() or not all(p.isdecimal() for p in waze.split()):
        raise SystemExit("No se detecta el proceso de Waze.")
    async with connect(
        "ws://127.0.0.1:8765",
        origin="http://127.0.0.1:8765",
        proxy=None,
        open_timeout=4,
        close_timeout=2,
    ) as ws:
        estado = json.loads(await asyncio.wait_for(ws.recv(), 4))
        await ws.send('{"k":"hola","version":1}')
        if not estado.get("emulador"):
            raise SystemExit(estado.get("error") or "Android aún no está listo.")
        if not estado.get("waze"):
            raise SystemExit(estado.get("error") or "El puente todavía espera a Waze.")
        c = Control(*conexion)
        try:
            print(
                "Proceso com.waze activo. Midiendo vídeo y cambios del GPS durante 6 s…"
            )
            primero = await c.llamar("getGps", Empty(), Gps)
            inicio = monotonic()
            n = 0
            async with asyncio.timeout(12):
                while monotonic() - inicio < 6:
                    m = await ws.recv()
                    if isinstance(m, str):
                        estado = json.loads(m)
                        if not estado["waze"]:
                            raise SystemExit(
                                estado.get("error")
                                or "Waze se cerró durante la prueba."
                            )
                    elif m.startswith(b"\xff\xd8") and m.endswith(b"\xff\xd9"):
                        n += 1
            dt = monotonic() - inicio
            ultimo = await c.llamar("getGps", Empty(), Gps)
            cambio = (ultimo.latitude, ultimo.longitude) != (
                primero.latitude,
                primero.longitude,
            )
            print(f"{n} JPEG en {dt:.1f} s · {n / dt:.1f} fps")
            print(
                "El GPS del emulador ha cambiado."
                if cambio
                else "GPS sin cambios. Inicia la ruta y repite la prueba."
            )
            print(
                "Verifica tú en Waze que el marcador se mueve y que el mapa responde a un toque."
            )
            return 0 if n and cambio else 1
        finally:
            await c.cerrar()


if __name__ == "__main__":
    try:
        raise SystemExit(asyncio.run(medir()))
    except (OSError, TimeoutError, WebSocketException, grpc.RpcError):
        raise SystemExit(
            "No se pudo completar la medición. Comprueba el puente y el emulador."
        )
