"""Arranque y transporte ADB para el AVD dedicado."""

import asyncio
from contextlib import suppress
import os
from time import monotonic

from control import descubrir
from entorno import ADB, EMULADOR, PUERTO_AVD, SERIE, entorno

TCG = os.name == "posix" and os.environ.get("ANDROID_I_WANT_MY_TCG") == "yes"


class ErrorAndroid(Exception):
    pass


async def ejecutar(*args, timeout=12):
    proceso = await asyncio.create_subprocess_exec(
        *args,
        env=entorno(),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
    )
    try:
        datos, _ = await asyncio.wait_for(proceso.communicate(), timeout)
    except (TimeoutError, asyncio.CancelledError):
        if proceso.returncode is None:
            with suppress(ProcessLookupError):
                proceso.kill()
            await proceso.wait()
        raise
    return datos.decode("utf-8", errors="replace").strip()


async def adb(*args, timeout=12):
    if TCG:
        # La instalación de splits grandes puede durar más de 16 minutos sin KVM.
        if args[0] == "install-multiple":
            timeout = max(timeout, 10800)
        elif args[0] == "shell":
            timeout *= 4
    return await ejecutar(ADB, "-s", SERIE, *args, timeout=timeout)


async def es_nuestro(nombre):
    salida = await adb("emu", "avd", "name", timeout=6)
    return nombre in salida.splitlines()


async def arrancar(nombre, opciones):
    args = [
        EMULADOR,
        "-avd",
        nombre,
        "-port",
        str(PUERTO_AVD),
        "-grpc",
        "8554",
        "-grpc-use-token",
        "-no-location-ui",
        "-no-snapshot",
        "-no-boot-anim",
        "-no-metrics",
        "-gpu",
        "swiftshader" if TCG else ("software" if opciones.software else "host"),
    ]
    if not opciones.ventana:
        args.append("-no-window")
    if TCG:
        # Solo para ensayos sin KVM en Linux. El reloj virtual más lento evita
        # que Android reinicie sus servicios antes de terminar el arranque.
        args += [
            "-accel",
            "off",
            "-no-audio",
            "-cores",
            "2",
            "-memory",
            "3072",
            "-qemu",
            "-icount",
            "shift=1,align=off,sleep=on",
        ]
    return await asyncio.create_subprocess_exec(*args, env=entorno())


async def esperar(nombre, proceso):
    inicio = monotonic()
    while monotonic() - inicio < 900:
        if proceso and proceso.returncode is not None:
            raise ErrorAndroid(
                f"El emulador terminó ({proceso.returncode}). Revisa la aceleración o usa --software."
            )
        if await adb("shell", "getprop", "sys.boot_completed") == "1":
            if not await es_nuestro(nombre):
                raise ErrorAndroid(f"El puerto {PUERTO_AVD} pertenece a otro emulador.")
            conexion = descubrir(nombre)
            if conexion:
                return conexion
            if monotonic() - inicio > 45:
                raise ErrorAndroid(
                    "No se encontró gRPC autenticado. Cierra el AVD y reinicia el puente."
                )
        await asyncio.sleep(2)
    raise ErrorAndroid("Android no ha completado el arranque en 15 minutos.")
