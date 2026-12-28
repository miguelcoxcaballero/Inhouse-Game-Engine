"""Instala exclusivamente los cuatro APK seleccionados, sin modificar su contenido."""

from pathlib import Path
import shutil
import tempfile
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
    disponibles = [d for d in DENSIDADES if f"split_config.{d}.apk" in nombres]
    if not disponibles:
        raise ErrorPaquete("El APKM no contiene un split de densidad.")
    dpi = min(disponibles, key=lambda d: abs(DENSIDADES[d] - densidad))
    elegidos = [
        "base.apk",
        "split_config.arm64_v8a.apk",
        f"split_config.{dpi}.apk",
        "split_config.es.apk",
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
            "No se pudo leer el APKM. Comprueba el ZIP y el espacio disponible."
        ) from error


async def instalar(ruta, densidad, adb):
    import asyncio

    with tempfile.TemporaryDirectory(prefix="puente-waze-") as tmp:
        archivos = await asyncio.to_thread(extraer, ruta, Path(tmp), densidad)
        salida = await adb("install-multiple", "-r", *archivos, timeout=240)
        if "Success" not in salida:
            import re

            motivo = re.search(r"INSTALL_[A-Z_]+", salida)
            raise ErrorPaquete(
                "No se pudo instalar Waze: "
                + (motivo[0] if motivo else "revisa el APKM y la versión de Android.")
            )
