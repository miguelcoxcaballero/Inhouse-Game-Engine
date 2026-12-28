"""Cliente local del servicio EmulatorController del SDK. Nunca expone gRPC a la web."""

import asyncio
import os
from pathlib import Path
import tempfile

import grpc
from google.protobuf.empty_pb2 import Empty
from PIL import Image

import mensajes_pb2 as pb
from dispositivo import VIDEO, jpeg
from entorno import AVDS, USUARIO, PUERTO_AVD

SERVICIO = "/android.emulation.control.EmulatorController/"
# En Emulator 37.3.10, setGps pasa el valor sin convertir al generador
# NMEA. Android recibe nudos × 1852/3600 en Location.getSpeed() (m/s).
NUDOS_POR_MS = 3600 / 1852


def directorios():
    bases = [USUARIO, AVDS, Path.home() / ".android", Path(tempfile.gettempdir())]
    if "LOCALAPPDATA" in os.environ:
        bases.append(Path(os.environ["LOCALAPPDATA"]) / "Temp")
    if os.name == "posix":
        bases.append(
            Path(os.environ.get("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}"))
        )
    return [d / "avd" / "running" for d in bases]


def descubrir(nombre):
    for carpeta in directorios():
        for archivo in carpeta.glob("pid_*.ini"):
            try:
                lineas = archivo.read_text(encoding="utf-8").splitlines()
            except (OSError, UnicodeError):
                continue
            campos = {
                k.strip(): v.strip() for k, _, v in (l.partition("=") for l in lineas)
            }
            if campos.get("avd.name", campos.get("avd.id")) != nombre:
                continue
            if campos.get("port.serial") != str(PUERTO_AVD):
                continue
            puerto = campos.get("grpc.port", "")
            token = campos.get("grpc.token")
            if puerto.isdecimal() and 0 < int(puerto) <= 65535 and token:
                return int(puerto), token
    return None


def convertir(captura):
    w, h = captura.format.width, captura.format.height
    if not w or not h or len(captura.image) != w * h * 3:
        raise ValueError("El emulador todavía no ha publicado una pantalla RGB.")
    return jpeg(Image.frombytes("RGB", (w, h), captura.image))


class Control:
    def __init__(self, puerto, token):
        self.canal = grpc.aio.insecure_channel(
            f"localhost:{puerto}", options=(("grpc.enable_http_proxy", 0),)
        )
        self.cabeceras = (("authorization", "Bearer " + token),)
        self.orden = asyncio.Lock()

    async def llamar(self, metodo, mensaje, respuesta=Empty):
        funcion = self.canal.unary_unary(
            SERVICIO + metodo,
            request_serializer=type(mensaje).SerializeToString,
            response_deserializer=respuesta.FromString,
        )
        return await funcion(mensaje, metadata=self.cabeceras, timeout=3)

    async def cerrar(self):
        await self.canal.close(grace=0.3)

    async def gps(self, m):
        await self.llamar(
            "setGps",
            pb.Gps(
                latitude=m["lat"],
                longitude=m["lon"],
                altitude=m["alt"],
                speed=m["vel"] * NUDOS_POR_MS,
                bearing=m["rumbo"],
                satellites=10,
            ),
        )

    async def imagen(self):
        captura = await self.llamar(
            "getScreenshot",
            pb.Formato(format=2, width=VIDEO[0], height=VIDEO[1]),
            pb.Captura,
        )
        return await asyncio.to_thread(convertir, captura)

    async def enviar(self, m, ancho, alto, adb):
        async with self.orden:
            if m["k"] == "toque":
                dedo = pb.Dedo(
                    x=round(m["x"] * (ancho - 1)),
                    y=round(m["y"] * (alto - 1)),
                    identifier=m["id"],
                    pressure=0 if m["fase"] == "sube" else 512,
                )
                await self.llamar("sendTouch", pb.Toque(touches=[dedo]))
            elif m["k"] == "tecla":
                tecla = {"atras": "GoBack", "inicio": "GoHome"}[m["v"]]
                await self.llamar("sendKey", pb.Tecla(eventType=2, key=tecla))
            elif m["k"] == "texto":
                # sendKey(text) pierde acentos. El texto solo viaja como UTF-8
                # en protobuf. ADB recibe una tecla fija, nunca texto del cliente.
                await self.llamar("setClipboard", pb.Portapapeles(text=m["v"]))
                await asyncio.sleep(0.15)
                await adb("shell", "input", "keyevent", "KEYCODE_PASTE")
