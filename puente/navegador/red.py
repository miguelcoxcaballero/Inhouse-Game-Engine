"""Salida de red Wisp v1 para la tarjeta virtual de Android en la pestaña.

Solo TCP a los servicios de la app y a la comprobación de red de Android.
El TLS viaja entre Android y el servidor. No termina en este programa.
"""

import asyncio
from contextlib import suppress
from ipaddress import ip_address
import re
import socket
import struct
from urllib.parse import urlsplit
from urllib.request import getproxies

from websockets.exceptions import ConnectionClosed

SERVICIOS = (
    "waze.com",
    "waze.co.il",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "ggpht.com",
    "accounts.google.com",
    "www.google.com",
    "maps.google.com",
    "play.google.com",
    "fonts.google.com",
    "maps.google.es",
    "android.clients.google.com",
    "connectivitycheck.android.com",
)
SONDAS = {
    "connectivitycheck.gstatic.com",
    "connectivitycheck.android.com",
    "www.google.com",
}
MAX_CANALES = 48
CREDITO = 24


def permitido(nombre, puerto):
    if len(nombre) > 253 or not re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)+", nombre):
        return False
    if puerto == 80:
        return nombre in SONDAS
    return puerto == 443 and any(
        nombre == d or nombre.endswith("." + d) for d in SERVICIOS
    )


def publica(valor):
    ip = ip_address(valor)
    return (
        ip.is_global
        and not ip.is_multicast
        and not ip.is_reserved
        and not ip.is_loopback
    )


async def conectar(nombre, puerto):
    if not permitido(nombre, puerto):
        raise OSError("Destino no permitido")
    # Se respeta el proxy HTTPS del equipo sin pedir ni almacenar credenciales.
    proxy = getproxies().get("https" if puerto == 443 else "http")
    if proxy:
        conf = urlsplit(proxy)
        if conf.scheme != "http" or not conf.hostname or conf.username or conf.password:
            raise OSError("Proxy incompatible")
        lector, escritor = await asyncio.open_connection(conf.hostname, conf.port or 80)
        try:
            destino = f"{nombre}:{puerto}"
            escritor.write(
                f"CONNECT {destino} HTTP/1.1\r\nHost: {destino}\r\n\r\n".encode("ascii")
            )
            await escritor.drain()
            cabecera = await lector.readuntil(b"\r\n\r\n")
            if not re.match(rb"^HTTP/1\.[01] 200[ \r]", cabecera):
                raise OSError("El proxy del equipo ha rechazado el destino")
            return lector, escritor
        except BaseException:
            escritor.close()
            raise
    # Fijar la dirección ya verificada evita una segunda resolución DNS.
    opciones = await asyncio.get_running_loop().getaddrinfo(
        nombre, puerto, type=socket.SOCK_STREAM
    )
    for familia, _, _, _, direccion in opciones:
        if not publica(direccion[0]):
            continue
        try:
            return await asyncio.wait_for(
                asyncio.open_connection(
                    direccion[0], puerto, family=familia, flags=socket.AI_NUMERICHOST
                ),
                5,
            )
        except OSError:
            continue
    raise OSError("No se pudo conectar con un destino público")


def paquete(tipo, canal, datos=b""):
    return struct.pack("<BI", tipo, canal) + datos


def credito(canal):
    return paquete(3, canal, struct.pack("<I", CREDITO))


async def red_android(ws, notificar=lambda _: None):
    canales = {}

    async def canal_tcp(numero, cola, nombre, puerto):
        escritor = None
        tareas = []
        motivo = 0x02
        try:
            lector, escritor = await asyncio.wait_for(conectar(nombre, puerto), 14)
            notificar(True)

            async def leer():
                while datos := await asyncio.wait_for(lector.read(65536), 180):
                    await ws.send(paquete(2, numero, datos))

            async def enviar():
                usados = 0
                while True:
                    datos = await cola.get()
                    escritor.write(datos)
                    await asyncio.wait_for(escritor.drain(), 30)
                    usados += 1
                    if usados == CREDITO // 2 and cola.empty():
                        await ws.send(credito(numero))
                        usados = 0
                    elif usados >= CREDITO:
                        await ws.send(credito(numero))
                        usados = 0

            tareas = [asyncio.create_task(leer()), asyncio.create_task(enviar())]
            hechas, _ = await asyncio.wait(tareas, return_when=asyncio.FIRST_COMPLETED)
            for tarea in hechas:
                tarea.result()
        except (
            OSError,
            ValueError,
            ConnectionClosed,
            asyncio.IncompleteReadError,
            asyncio.LimitOverrunError,
        ):
            motivo = 0x44
            if escritor is None:
                notificar(False)
        finally:
            for tarea in tareas:
                tarea.cancel()
            if escritor:
                escritor.close()
            await asyncio.gather(*tareas, return_exceptions=True)
            if numero in canales and canales[numero][0] is cola:
                del canales[numero]
                with suppress(ConnectionClosed):
                    await ws.send(paquete(4, numero, bytes([motivo])))

    try:
        await ws.send(credito(0))
        async for datos in ws:
            if not isinstance(datos, bytes) or not 5 <= len(datos) <= 65541:
                return
            tipo, numero = struct.unpack_from("<BI", datos)
            if tipo == 1:
                if numero == 0 or numero in canales or not 9 <= len(datos) <= 261:
                    return
                transporte, puerto = struct.unpack_from("<BH", datos, 5)
                try:
                    nombre = datos[8:].decode("ascii").lower()
                except UnicodeDecodeError:
                    return
                if (
                    transporte != 1
                    or not permitido(nombre, puerto)
                    or len(canales) >= MAX_CANALES
                ):
                    await ws.send(paquete(4, numero, b"\x48"))
                    continue
                cola = asyncio.Queue(maxsize=CREDITO)
                tarea = asyncio.create_task(canal_tcp(numero, cola, nombre, puerto))
                canales[numero] = (cola, tarea)
            elif numero in canales:
                cola, tarea = canales[numero]
                if tipo == 4:
                    tarea.cancel()
                    canales.pop(numero)
                    await asyncio.gather(tarea, return_exceptions=True)
                elif tipo == 2:
                    if cola.full():
                        return
                    cola.put_nowait(datos[5:])
    except ConnectionClosed:
        pass
    finally:
        tareas = [t for _, t in canales.values()]
        canales.clear()
        for tarea in tareas:
            tarea.cancel()
        await asyncio.gather(*tareas, return_exceptions=True)
