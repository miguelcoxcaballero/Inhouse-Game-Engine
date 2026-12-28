"""SDK y dispositivos privados del puente, separados de los de Android Studio."""

import os
import re
from pathlib import Path

WINDOWS = os.name == "nt"
BASE = Path(
    os.environ.get(
        "PUENTE_HOME", Path(os.environ.get("LOCALAPPDATA", Path.home())) / "PuenteWaze"
    )
).resolve()
SDK = BASE / "sdk"
USUARIO = BASE / "usuario"
AVDS = USUARIO / "avd"
SELECCION = BASE / "dispositivo.txt"
BIN = SDK / "cmdline-tools" / "19.0" / "bin"
ADB = SDK / "platform-tools" / ("adb.exe" if WINDOWS else "adb")
EMULADOR = SDK / "emulator" / ("emulator.exe" if WINDOWS else "emulator")
PUERTO_AVD = 5584
SERIE = f"emulator-{PUERTO_AVD}"


def entorno():
    return dict(
        os.environ,
        ANDROID_HOME=str(SDK),
        ANDROID_SDK_ROOT=str(SDK),
        ANDROID_USER_HOME=str(USUARIO),
        ANDROID_EMULATOR_HOME=str(USUARIO),
        ANDROID_AVD_HOME=str(AVDS),
    )


def seleccionado():
    nombre = SELECCION.read_text(encoding="utf-8").strip() if SELECCION.exists() else ""
    if not (
        re.fullmatch(r"PuenteWaze(33|34|35)(Play|Apis)", nombre)
        and (AVDS / f"{nombre}.ini").is_file()
        and EMULADOR.is_file()
        and ADB.is_file()
    ):
        raise SystemExit("Falta el emulador del puente. Ejecuta instalar primero.")
    return nombre
