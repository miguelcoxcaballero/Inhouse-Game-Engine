"""Descarga reanudable del sistema Android. Ningún APK pasa por aquí."""

import hashlib
import http.client
import shutil
import time
import urllib.request

from entorno import BASE

ORIGEN = "https://android-wasm.dev/"
CARPETA = BASE / "web" / "android-7768a533"
DISCO = "image/android-home-7768a533.ext4"
MEMORIA = "image/android-home-1d0b95a7.kwsnap.gz"
ETAG = '"6b26852c-100000000"'
TROZO = 16 * 1024**2
# Tamaño y SHA-256 del conjunto que se probó. Un cambio en el servidor
# requiere comprobar la nueva imagen antes de cambiar esta lista.
ARCHIVOS = {
    DISCO: (
        4294967296,
        "7768a533a1337a19bc756be270c3234b3c2d9fae8303c9e90085c985d5ce1b9a",
    ),
    MEMORIA: (
        415188233,
        "1d0b95a7b29913ed0ebdf5768a9e0838561acf01833252e18b88646a4c66649a",
    ),
    "assets/client-HbCT8rMl.js": (
        103654,
        "705baae1d7e1a053329e46128dfc78be147571d2d2268fd870ce9f718a453c4d",
    ),
    "assets/unkernel-LNvgrJy9.wasm": (
        16682715,
        "92d51a0e6578d6bab25db0943e8ce63220f53bd4f910cbc7874efd6c03050118",
    ),
    "assets/virgl-CVI3ncip.wasm": (
        490165,
        "8d0fa5ff9ac7c9360f82fd3d88b530e2d9510076d0d6fef0a7ff2cb344d35979",
    ),
    "assets/vk-host-Cze6tRos.js": (
        99010,
        "0e9c589853ef6abd80d1a3b1341e94741889a157af9768907269feb5dfd72967",
    ),
    "assets/vk-shader-zLsIG8QU.js": (
        2546,
        "b52463b0436dbf7ea8ca011f29c1fe933110a32031e5492e5f3fe485caa6354f",
    ),
    "assets/web-B3CKuBQ_.js": (
        665622,
        "54b82e6f981b47833887e0afbc1b7488e00e2c7540ade1a4fe945b5a3d97c647",
    ),
    "assets/web-cpu-entry-B5NsP86H.js": (
        13577,
        "061478cf92fefda650b8e78234790a15f34f07606ed01e268088f3bac02c13c5",
    ),
    "assets/web-wasi-entry-B3A3B82w.js": (
        14608,
        "3579749e3c43b4d5172e5e568f6483b3f37ede7bf6836c4fc498237396424e9a",
    ),
    "assets/web-worker-entry-Bp_oDjhe.js": (
        543989,
        "99449cffb11d4a6e33931cf1a3ac9586917f52452596647d8e7650debe264c7b",
    ),
}


def valido(ruta, tam, esperado):
    if not ruta.is_file() or ruta.stat().st_size != tam:
        return False
    with ruta.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() == esperado


def bloque(nombre, pos, fin, total):
    cabeceras = {"Accept-Encoding": "identity", "User-Agent": "PuenteWeb/1.0"}
    parcial = pos > 0 or fin + 1 < total
    if parcial:
        cabeceras["Range"] = f"bytes={pos}-{fin}"
    req = urllib.request.Request(ORIGEN + nombre, headers=cabeceras)
    with urllib.request.urlopen(req, timeout=120) as r:
        if not r.url.startswith(ORIGEN):
            raise OSError("Se ha redirigido la descarga a otro dominio.")
        if parcial and (
            r.status != 206
            or r.headers.get("Content-Range") != f"bytes {pos}-{fin}/{total}"
        ):
            raise OSError("El servidor no ha devuelto el tramo solicitado.")
        datos = r.read(fin - pos + 2)
        if len(datos) != fin - pos + 1:
            raise OSError("Tamaño incorrecto en una descarga.")
        return datos


def descargar(nombre, carpeta, archivos=None):
    tam, esperado = (ARCHIVOS if archivos is None else archivos)[nombre]
    destino = carpeta / nombre
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporal = destino.with_name(destino.name + ".parte")
    inicio = temporal.stat().st_size if temporal.exists() else 0
    if inicio > tam:
        inicio = 0
    if inicio != tam:
        inicio -= inicio % TROZO
    if shutil.disk_usage(carpeta).free < tam - inicio + 32 * 1024**2:
        raise OSError(f"Falta espacio en {carpeta}. Reserva unos 5 GB.")
    print(f"Descargando {nombre} ({tam / 1024**2:.1f} MiB)")
    with temporal.open("a+b") as f:
        f.truncate(inicio)
        for pos in range(inicio, tam, TROZO):
            fin = min(pos + TROZO, tam) - 1
            for intento in range(4):
                try:
                    datos = bloque(nombre, pos, fin, tam)
                    break
                except (OSError, http.client.HTTPException) as e:
                    if intento == 3:
                        raise OSError(
                            f"No se pudo descargar {nombre}. Repite el comando para reanudar. {e}"
                        ) from e
                    time.sleep(2**intento)
            f.write(datos)
            print(f"\r{100 * (fin + 1) / tam:5.1f} %", end="", flush=True)
    print()
    if not valido(temporal, tam, esperado):
        # El siguiente arranque descargará de nuevo este archivo concreto.
        temporal.unlink()
        raise OSError(
            f"No coincide el resumen SHA-256 de {nombre}. No se ha ejecutado."
        )
    temporal.replace(destino)


def preparar(carpeta=CARPETA, confirmar=True):
    print("Comprobando los componentes de Android para navegador…", flush=True)
    pendientes = [
        n for n, (tam, sha) in ARCHIVOS.items() if not valido(carpeta / n, tam, sha)
    ]
    if not pendientes:
        return
    total = sum(ARCHIVOS[n][0] for n in pendientes)
    print(
        f"Android 16 ARM64 y WebAssembly desde {ORIGEN} (hasta {total / 1024**2:.1f} MiB)."
    )
    print("Android on WebAssembly by codefather.dev · https://codefather.dev")
    print("Licencias y fuentes en https://github.com/codefather-labs/android-wasm")
    print(f"Carpeta privada del equipo: {carpeta}")
    if confirmar and input("¿Descargar estos archivos? [s/N] ").strip().lower() not in (
        "s",
        "si",
        "sí",
    ):
        raise SystemExit("Descarga cancelada.")
    for nombre in pendientes:
        descargar(nombre, carpeta)
