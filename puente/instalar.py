"""Prepara un AVD sin borrar instalaciones existentes ni aceptar licencias a ciegas."""

import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from zipfile import ZipFile

from entorno import AVDS, BASE, BIN, EMULADOR, SDK, SELECCION, WINDOWS, entorno

HERRAMIENTAS = {
    "win": "98b565cb657b012dae6794cefc0f66ae1efb4690c699b78a614b4a6a3505b003",
    "linux": "7ec965280a073311c339e571cd5de778b9975026cfcbe79f2b1cdcb1e15317ee",
}


def herramienta(nombre):
    return BIN / (nombre + (".bat" if WINDOWS else ""))


def sdk():
    if herramienta("sdkmanager").is_file():
        return
    os_id = "win" if WINDOWS else "linux"
    url = f"https://dl.google.com/android/repository/commandlinetools-{os_id}-13114758_latest.zip"
    print("Descargando Android Command-line Tools 19.0...", flush=True)
    with tempfile.TemporaryDirectory(dir=BASE) as carpeta:
        archivo = Path(carpeta) / "tools.zip"
        with (
            urllib.request.urlopen(url, timeout=120) as entrada,
            archivo.open("wb") as salida,
        ):
            shutil.copyfileobj(entrada, salida)
        with archivo.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != HERRAMIENTAS[os_id]:
                raise SystemExit("La descarga del SDK no coincide con su SHA-256.")
        with ZipFile(archivo) as paquete:
            paquete.extractall(carpeta)
        BIN.parent.parent.mkdir(parents=True, exist_ok=True)
        Path(carpeta, "cmdline-tools").rename(BIN.parent)
        if not WINDOWS:
            for programa in BIN.iterdir():
                programa.chmod(0o755)


def java():
    env = entorno()
    if WINDOWS:
        raiz = Path(os.environ.get("ProgramFiles", r"C:\Program Files"))
        opciones = [
            raiz / "Android/Android Studio/jbr",
            *sorted((raiz / "Eclipse Adoptium").glob("jdk-21*")),
        ]
        if "JAVA_HOME" in env:
            opciones.insert(0, Path(env["JAVA_HOME"]))
        for ruta in opciones:
            if (ruta / "bin/java.exe").is_file():
                env["JAVA_HOME"] = str(ruta)
                return env
    if not shutil.which("java") and not env.get("JAVA_HOME"):
        if (
            WINDOWS
            and shutil.which("winget")
            and confirmar("Hace falta Java. ¿Instalar Temurin 21 con WinGet?")
        ):
            subprocess.run(
                [
                    "winget",
                    "install",
                    "-e",
                    "--id",
                    "EclipseAdoptium.Temurin.21.JDK",
                    "--source",
                    "winget",
                ],
                check=True,
            )
            opciones = list((raiz / "Eclipse Adoptium").glob("jdk-21*"))
            if opciones:
                env["JAVA_HOME"] = str(opciones[0])
                return env
        raise SystemExit("Instala JDK 21, configura JAVA_HOME y repite instalar.")
    return env


def confirmar(mensaje):
    return input(mensaje + " [s/N] ").strip().lower() in {"s", "si", "sí"}


def crear_avd(api, play, env):
    nombre = f"PuenteWaze{api}" + ("Play" if play else "Apis")
    paquete = (
        f"system-images;android-{api};"
        + ("google_apis_playstore" if play else "google_apis")
        + ";x86_64"
    )
    AVDS.mkdir(parents=True, exist_ok=True)
    config = AVDS / f"{nombre}.avd" / "config.ini"
    if not (AVDS / f"{nombre}.ini").exists():
        subprocess.run(
            [
                herramienta("avdmanager"),
                "create",
                "avd",
                "--name",
                nombre,
                "--package",
                paquete,
                "--device",
                "pixel_5",
            ],
            input="no\n",
            text=True,
            check=True,
            env=env,
        )
    if not config.is_file():
        raise SystemExit(
            f"No se encuentra el dispositivo en {config}. Revisa la salida de avdmanager."
        )
    ajustes = {
        "PlayStore.enabled": "yes" if play else "no",
        "hw.lcd.width": "1080",
        "hw.lcd.height": "2340",
        "hw.lcd.density": "440",
        "hw.gps": "yes",
        "hw.keyboard": "yes",
        "hw.gpu.enabled": "yes",
        "hw.gpu.mode": "host",
        "hw.ramSize": "4096",
        "hw.cpu.ncore": "4",
        "hw.initialOrientation": "Portrait",
        "skin.name": "1080x2340",
        "skin.path": "1080x2340",
        "showDeviceFrame": "no",
        "disk.dataPartition.size": "6G",
    }
    lineas = [
        l
        for l in config.read_text(encoding="utf-8").splitlines()
        if l.partition("=")[0].strip() not in ajustes
    ]
    lineas.extend(f"{k}={v}" for k, v in ajustes.items())
    config.write_text("\n".join(lineas) + "\n", encoding="utf-8")
    SELECCION.write_text(nombre, encoding="utf-8")
    print(f"Dispositivo seleccionado: {nombre} ({paquete})")


def comprobar_imagen(carpeta):
    if not (carpeta / "system.img").is_file():
        raise SystemExit(
            "No se instaló la imagen. Revisa las licencias y el espacio disponible."
        )
    propiedades = carpeta / "build.prop"
    if not propiedades.is_file():
        return  # En otras revisiones solo se podrá confirmar con getprop al arrancar.
    valores = {}
    for linea in propiedades.read_text(encoding="utf-8").splitlines():
        if linea and not linea.startswith("#") and "=" in linea:
            clave, valor = linea.split("=", 1)
            valores[clave.strip()] = valor.strip()
    abis = valores.get("ro.system.product.cpu.abilist")
    if valores.get("ro.dalvik.vm.native.bridge") == "0" or (
        abis and "arm64-v8a" not in abis.split(",")
    ):
        raise SystemExit(
            "La imagen descargada no anuncia traducción ARM64. No se ha cambiado el AVD seleccionado. "
            "Prueba instalar --api 34 o instalar --api 34 --play."
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--api", type=int, choices=[33, 34, 35], default=34)
    imagen = parser.add_mutually_exclusive_group()
    imagen.add_argument("--play", action="store_true", help="Incluir Play Store")
    imagen.add_argument(
        "--sin-play",
        action="store_false",
        dest="play",
        help="Usar Google APIs sin Play Store (por defecto)",
    )
    parser.set_defaults(play=False)
    parser.add_argument("--falso", action="store_true", help="Preparar solo Python")
    args = parser.parse_args()
    if args.falso:
        print("Listo. Ejecuta arrancar --falso")
        return
    if not WINDOWS and not sys.platform.startswith("linux"):
        raise SystemExit("Este instalador admite Windows x64 y Linux x86_64.")
    print("Licencia del SDK de Android: https://developer.android.com/studio/terms")
    if not confirmar(
        "¿Aceptas la licencia para descargar e instalar el SDK de Android y la imagen?"
    ):
        raise SystemExit(
            "Instalación de Android cancelada. Puedes ejecutar arrancar --falso."
        )
    env = java()
    BASE.mkdir(parents=True, exist_ok=True)
    sdk()
    tipo = "google_apis_playstore" if args.play else "google_apis"
    paquete = f"system-images;android-{args.api};{tipo};x86_64"
    print(
        "Si el SDK muestra condiciones, léelas y contesta en esta consola.", flush=True
    )
    subprocess.run(
        [
            herramienta("sdkmanager"),
            f"--sdk_root={SDK}",
            "--install",
            "platform-tools",
            "emulator",
            paquete,
        ],
        check=True,
        env=env,
    )
    comprobar_imagen(SDK / "system-images" / f"android-{args.api}" / tipo / "x86_64")
    crear_avd(args.api, args.play, env)
    if subprocess.run([EMULADOR, "-accel-check"], env=env).returncode:
        print(
            "Activa la virtualización y Plataforma de hipervisor de Windows."
            if WINDOWS
            else "Comprueba la disponibilidad de KVM para el usuario actual."
        )
    print("Listo. Ejecuta arrancar --waze con la ruta del APKM.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(f"Instalación incompleta: {error}")
