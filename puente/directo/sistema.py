"""Fija la versión del Android de arranque normal y comprueba sus bloques."""

from hashlib import sha256
from pathlib import Path

from navegador.recursos import ARCHIVOS, descargar, valido

DISCO = "image/android-bl-30fe613b.ext4"
BLOQUE = 2 * 1024**2
RENDER = "assets/virgl-5a655ceba950b72c/"
SISTEMA = {
    **{n: v for n, v in ARCHIVOS.items() if n.startswith("assets/")},
    DISCO: (
        4294967296,
        "30fe613ba91c4621942dfc2faf7cf4d0b60efe16914aab913e1b4456abdd8383",
    ),
    RENDER + "virgl.mjs": (
        112812,
        "ab244c6bbd34b22a36a3042b01acb92412d109ef7f6ca61c41abc1b2d8276115",
    ),
    RENDER + "virgl.wasm": ARCHIVOS["assets/virgl-CVI3ncip.wasm"],
}


def preparar(carpeta: Path):
    print("Android on WebAssembly by codefather.dev · https://codefather.dev")
    print("Código y licencias en https://github.com/codefather-labs/android-wasm")
    for nombre, (largo, sha) in SISTEMA.items():
        if not valido(carpeta / nombre, largo, sha):
            descargar(nombre, carpeta, SISTEMA)


def indice(ruta: Path, largo: int, sha: str, paso=BLOQUE):
    huella = sha256()
    trozos = []
    ceros = bytes(paso)
    with ruta.open("rb") as f:
        while datos := f.read(paso):
            huella.update(datos)
            trozos.append(None if datos == ceros else sha256(datos).hexdigest())
        if f.tell() != largo or huella.hexdigest() != sha:
            raise OSError("Disco de Android incompleto o de otra versión.")
    return {"paso": paso, "largo": largo, "bloques": trozos, "sha": sha}


def verificar(carpeta):
    raiz = carpeta.resolve()
    for nombre, datos in SISTEMA.items():
        fichero = raiz / nombre
        if not fichero.resolve().is_relative_to(raiz) or not fichero.is_file():
            raise OSError(f"Falta {nombre}")
        if nombre != DISCO and not valido(fichero, *datos):
            raise OSError(f"No se ha podido validar {nombre}")
    return indice(raiz / DISCO, *SISTEMA[DISCO])
