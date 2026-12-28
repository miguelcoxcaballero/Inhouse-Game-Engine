"""Instala exclusivamente los cuatro APK seleccionados, sin modificar su contenido."""

import asyncio
from contextlib import suppress
from pathlib import Path
import re
import shutil
import tempfile
from uuid import uuid4
from zipfile import ZipFile, BadZipFile

DENSIDADES = {
    "ldpi": 120,
    "mdpi": 160,
    "tvdpi": 213,
    "hdpi": 240,
    "xhdpi": 320,
    "xxhdpi": 480,
    "xxxhdpi": 640,
}


class ErrorPaquete(Exception):
    pass


def elegir(archivos, densidad):
    nombres = [f.filename for f in archivos]
    # APKMirror usa base.apk y split_config.*; XAPK usa com.waze.apk y config.*.
    base, prefijo = (
        ("base.apk", "split_config")
        if "base.apk" in nombres
        else ("com.waze.apk", "config")
    )
    disponibles = [d for d in DENSIDADES if f"{prefijo}.{d}.apk" in nombres]
    if not disponibles:
        raise ErrorPaquete("El paquete no contiene un split de densidad.")
    dpi = min(disponibles, key=lambda d: abs(DENSIDADES[d] - densidad))
    elegidos = [
        base,
        f"{prefijo}.arm64_v8a.apk",
        f"{prefijo}.{dpi}.apk",
        f"{prefijo}.es.apk",
    ]
    for nombre in elegidos:
        if nombres.count(nombre) != 1:
            raise ErrorPaquete(f"Falta {nombre} o está duplicado en el APKM.")
    return elegidos


def extraer(ruta, destino, densidad):
    try:
        with ZipFile(ruta) as paquete:
            nombres = elegir(paquete.infolist(), densidad)
            for nombre in nombres:
                if not 0 < paquete.getinfo(nombre).file_size <= 512 * 1024**2:
                    raise ErrorPaquete(f"Tamaño inesperado en {nombre}.")
                with (
                    paquete.open(nombre) as entrada,
                    (destino / nombre).open("xb") as salida,
                ):
                    shutil.copyfileobj(entrada, salida)
            return [str(destino / nombre) for nombre in nombres]
    except (OSError, BadZipFile, RuntimeError) as error:
        raise ErrorPaquete(
            "No se pudo leer el paquete. Comprueba el ZIP y el espacio disponible."
        ) from error


async def por_etapas(archivos, adb):
    """Alternativa para QEMU sin KVM, donde puede bloquearse el canal de instalación."""
    carpeta = "/data/local/tmp/puente-waze-" + uuid4().hex
    partes = [(Path(f), Path(f).stat().st_size) for f in archivos]
    respuesta = await adb("shell", "mkdir", carpeta)
    if respuesta:
        raise ErrorPaquete("No se pudo preparar el directorio temporal del AVD.")
    sesion = None
    copias = []
    try:
        for ruta, n in partes:
            # Los nombres pertenecen a la lista cerrada de elegir().
            remoto = carpeta + "/" + ruta.name
            copias.append(remoto)
            await adb("push", "-Z", str(ruta), remoto, timeout=900)
            if await adb("shell", "stat", "-c", "%s", remoto) != str(n):
                raise ErrorPaquete("No se ha podido copiar el paquete completo al AVD.")
        total = str(sum(n for _, n in partes))
        salida = await adb(
            "shell", "cmd", "package", "install-create", "-r", "-S", total
        )
        inicio = re.search(r"Success: created install session \[([0-9]+)\]", salida)
        if not inicio:
            raise ErrorPaquete("Android no ha creado la sesión de instalación.")
        sesion = inicio[1]
        for (ruta, n), remoto in zip(partes, copias):
            salida = await adb(
                "shell",
                "cmd",
                "package",
                "install-write",
                "-S",
                str(n),
                sesion,
                ruta.name,
                remoto,
                timeout=240,
            )
            if not salida.startswith("Success"):
                return salida
        salida = await adb(
            "shell", "cmd", "package", "install-commit", sesion, timeout=900
        )
        if salida.startswith("Success"):
            sesion = None
        return salida
    finally:
        if sesion:
            with suppress(OSError, TimeoutError):
                await adb("shell", "cmd", "package", "install-abandon", sesion)
        with suppress(OSError, TimeoutError):
            if copias:
                await adb("shell", "rm", "-f", *copias)
            await adb("shell", "rmdir", carpeta)


async def instalar(ruta, densidad, adb, *, etapas=False):
    with tempfile.TemporaryDirectory(prefix="puente-waze-") as tmp:
        archivos = await asyncio.to_thread(extraer, ruta, Path(tmp), densidad)
        if etapas:
            salida = await por_etapas(archivos, adb)
        else:
            salida = await adb("install-multiple", "-r", *archivos, timeout=240)
        if "Success" not in salida:
            motivo = re.search(r"INSTALL_[A-Z_]+", salida)
            raise ErrorPaquete(
                "No se pudo instalar Waze: "
                + (
                    motivo[0]
                    if motivo
                    else "revisa el paquete y la versión de Android."
                )
            )
