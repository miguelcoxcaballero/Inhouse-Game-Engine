"""Supervisor de Android y de Waze. Las acciones de cuenta son manuales."""

import asyncio
from contextlib import suppress
import re
from time import monotonic

import grpc
from google.protobuf.empty_pb2 import Empty

from apkm import ErrorPaquete, instalar
from control import Control
from dispositivo import Dispositivo
from emulador import (
    ErrorAndroid,
    TCG,
    adb,
    arrancar,
    ejecutar,
    es_nuestro,
    esperar,
    usuario_listo,
)
from entorno import ADB, SERIE, seleccionado


class Android(Dispositivo):
    def __init__(self, opciones):
        super().__init__()
        self.opciones = opciones
        self.nombre = seleccionado()
        self.proceso = self.control = None
        self.instalado = False
        self.perdido = asyncio.Event()
        self.fallos = 0

    async def conectar(self):
        lista = await ejecutar(ADB, "devices")
        existe = any(linea.startswith(SERIE + "\t") for linea in lista.splitlines())
        if not existe and (self.proceso is None or self.proceso.returncode is not None):
            self.actualizar(error="Iniciando emulador")
            self.proceso = await arrancar(self.nombre, self.opciones)
        if existe and not await es_nuestro(self.nombre):
            raise ErrorAndroid(
                f"{SERIE} ocupado o aún sin conexión. Esperando al AVD del puente."
            )
        puerto, token = await esperar(self.nombre, self.proceso)
        self.control = Control(puerto, token)
        await self.control.llamar("getStatus", Empty())
        self.perdido.clear()
        medidas = re.findall(r"(\d+)x(\d+)", await adb("shell", "wm", "size"))
        if not medidas:
            raise ErrorAndroid("No se pudo leer la resolución del emulador.")
        ancho, alto = map(int, medidas[-1])
        await adb("shell", "settings", "put", "system", "accelerometer_rotation", "0")
        await adb("shell", "settings", "put", "system", "user_rotation", "0")
        # Evita arrancar otra máquina virtual de Java con svc power.
        await adb("shell", "settings", "put", "global", "stay_on_while_plugged_in", "7")
        await adb("shell", "cmd", "input", "keyevent", "KEYCODE_WAKEUP")
        self.actualizar(
            emulador=True, ancho=ancho, alto=alto, error="Comprobando Android"
        )

    async def preparar(self):
        abis = (await adb("shell", "getprop", "ro.product.cpu.abilist")).split(",")
        traduccion = await adb("shell", "getprop", "ro.dalvik.vm.native.bridge")
        print(
            f"AVD {self.nombre}. ABI: {', '.join(abis)}. Traducción: {traduccion or 'sin declarar'}",
            flush=True,
        )
        if "arm64-v8a" not in abis or traduccion in ("", "0"):
            raise ErrorPaquete(
                "Esta imagen no anuncia traducción ARM64. Prueba instalar --api 34 o instalar --api 34 --play."
            )
        if self.opciones.waze and not self.instalado:
            self.actualizar(error="Instalando el APKM de Waze")
            densidades = re.findall(r":\s*(\d+)", await adb("shell", "wm", "density"))
            await instalar(
                self.opciones.waze,
                int(densidades[-1]) if densidades else 440,
                adb,
                etapas=TCG,
            )
            self.instalado = True
        if not await self.hay_waze():
            if self.opciones.play:
                if not (
                    await adb("shell", "pm", "path", "com.android.vending")
                ).startswith("package:"):
                    raise ErrorPaquete(
                        "El AVD no incluye Play Store. Repite instalar con --play."
                    )
                await adb(
                    "shell",
                    "am",
                    "start",
                    "-a",
                    "android.intent.action.VIEW",
                    "-d",
                    "market://details?id=com.waze",
                    "-p",
                    "com.android.vending",
                )
            self.actualizar(
                error="Instala com.waze en Google Play o inicia con --waze y tu APKM."
            )
            while not await self.hay_waze():
                await self.pausa(4)
        datos = await adb("shell", "dumpsys", "package", "com.waze")
        version = re.search(r"versionCode=(\d+)", datos)
        if version:
            print("Waze instalado. versionCode:", version[1], flush=True)

    async def hay_waze(self):
        return (await adb("shell", "pm", "path", "com.waze")).startswith("package:")

    async def pausa(self, segundos):
        try:
            await asyncio.wait_for(self.perdido.wait(), segundos)
        except TimeoutError:
            if await adb("get-state") == "device" and await es_nuestro(self.nombre):
                return
        raise ErrorAndroid("Se perdió la conexión con Android. Reconectando…")

    async def lanzar(self):
        # MAIN + LAUNCHER con solo "-p" falla en Android 14 cuando el filtro no
        # incluye DEFAULT. Resolver el icono activo también respeta sus alias.
        intent = (
            "-a",
            "android.intent.action.MAIN",
            "-c",
            "android.intent.category.LAUNCHER",
        )
        respuesta = await adb(
            "shell",
            "cmd",
            "package",
            "resolve-activity",
            "--brief",
            *intent,
            "-p",
            "com.waze",
            timeout=30,
        )
        nombre = respuesta.splitlines()[-1].strip() if respuesta else ""
        if not re.fullmatch(r"com\.waze/(?:com\.waze)?\.[a-zA-Z0-9_.]+", nombre):
            return "Android no encuentra el icono de Waze."
        salida = await adb("shell", "am", "start", "-n", nombre, *intent, timeout=30)
        if "Error" in salida or "Exception" in salida:
            return "Android no pudo abrir Waze."
        return None

    async def mantener_waze(self):
        demora = 2
        inicio = monotonic()
        abrir = True
        while True:
            if abrir:
                if not await usuario_listo():
                    self.actualizar(
                        waze=False,
                        error="Android está iniciando el perfil del emulador.",
                    )
                    await self.pausa(4)
                    continue
                self.actualizar(
                    waze=False,
                    error="Abriendo Waze"
                    if demora == 2
                    else "Waze se cerró. Reabriendo…",
                )
                fallo = await self.lanzar()
                if fallo:
                    self.actualizar(
                        waze=False, error=f"{fallo} Reintento en {demora} s."
                    )
                    await self.pausa(demora)
                    demora = min(60, demora * 2)
                    continue
                await self.pausa(2)
                abrir = False
            if re.fullmatch(r"\d+(?: +\d+)*", await adb("shell", "pidof", "com.waze")):
                self.actualizar(waze=True, error=None)
                if monotonic() - inicio > 30:
                    demora = 2
                await self.pausa(2)
            else:
                self.actualizar(
                    waze=False,
                    error=f"Waze no está en ejecución. Nuevo intento en {demora} s.",
                )
                await self.pausa(demora)
                demora = min(60, demora * 2)
                inicio = monotonic()
                abrir = True

    async def ciclo(self):
        await self.conectar()
        try:
            await self.preparar()
        except ErrorPaquete as exc:
            self.actualizar(waze=False, error=str(exc))
            while True:
                await self.pausa(5)
        await self.mantener_waze()

    async def vigilar(self):
        try:
            while True:
                try:
                    await self.ciclo()
                except (ErrorAndroid, TimeoutError, OSError, grpc.RpcError) as exc:
                    error = (
                        str(exc)
                        if isinstance(exc, ErrorAndroid)
                        else "Error de ADB o gRPC. Reintentando…"
                    )
                    self.actualizar(emulador=False, waze=False, error=error)
                finally:
                    if self.control:
                        control, self.control = self.control, None
                        await control.cerrar()
                await asyncio.sleep(4)
        finally:
            if self.proceso and self.proceso.returncode is None:
                with suppress(TimeoutError, OSError):
                    if await es_nuestro(self.nombre):
                        await adb("emu", "kill")
                        await asyncio.wait_for(self.proceso.wait(), 10)

    async def usar(self, metodo, *args):
        control = self.control
        if control and self.estado["emulador"] and not self.perdido.is_set():
            try:
                resultado = await getattr(control, metodo)(*args)
                if metodo == "imagen":
                    self.fallos = 0
                return resultado
            except (
                grpc.RpcError,
                TimeoutError,
                OSError,
                ValueError,
                asyncio.CancelledError,
            ):
                if asyncio.current_task().cancelling():
                    raise
                if control is self.control:
                    self.fallos += 1
                    if self.fallos >= 3 or metodo != "imagen":
                        self.perdido.set()
                await asyncio.sleep(0.2)

    async def imagen(self):
        return await self.usar("imagen")

    async def gps(self, m):
        await self.usar("gps", m)

    async def enviar(self, m):
        await self.usar("enviar", m, self.estado["ancho"], self.estado["alto"], adb)
