"""Genera un ZIP .android a partir de los dos ficheros originales, sin apps del usuario."""
import argparse
import hashlib
from pathlib import Path
import zipfile

from directo.sistema import BLOQUE, DISCO, SISTEMA

NUCLEO = 'assets/unkernel-LNvgrJy9.wasm'
CREDITOS = """Android on WebAssembly by codefather.dev
https://codefather.dev
Android 16 ARM64 sin modificar, sin la aplicación Waze ni cuentas de usuario.
Archivo local para el móvil del simulador. Se recomponen los bloques de ceros al leer.

Procedencia
https://android-wasm.dev/image/android-bl-30fe613b.ext4
https://android-wasm.dev/assets/unkernel-LNvgrJy9.wasm

Fuentes, licencias e instrucciones de compilación
https://github.com/codefather-labs/android-wasm/tree/ce3e70178dfe6d064a462acf9ac002191ee35c6b
https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/docs/DEPLOY.md
https://github.com/pithings/unkernel/tree/7bd38d8
https://github.com/remote-android/redroid-doc
https://source.android.com/
https://github.com/miguelcoxcaballero/Inhouse-Game-Engine/tree/puente-waze/puente/directo

Copyright 2026 Vladislav Benkovskiy. Android on WebAssembly bajo AGPL-3.0 con atribución.
Núcleo Linux bajo GPL-2.0. SDK unkernel bajo MIT. Los componentes de Android
conservan sus propias licencias y avisos en la imagen original.
"""


def preparar(origen, salida):
    base = origen / DISCO
    nucleo = origen / NUCLEO
    if base.stat().st_size != SISTEMA[DISCO][0] or nucleo.stat().st_size != SISTEMA[NUCLEO][0]:
        raise ValueError('Tamaño incorrecto.')
    motor = nucleo.read_bytes()
    if hashlib.sha256(motor).hexdigest() != SISTEMA[NUCLEO][1]:
        raise ValueError('No corresponde al núcleo original.')
    tmp = salida.with_suffix('.android.parcial')
    if salida.exists():
        raise FileExistsError(salida)
    suma = hashlib.sha256()
    with zipfile.ZipFile(tmp, 'x', zipfile.ZIP_DEFLATED, compresslevel=4) as z, base.open('rb') as f:
        z.writestr('LEEME.txt', CREDITOS)
        z.writestr('nucleo.wasm', motor)
        ceros = bytes(BLOQUE)
        for n in range(SISTEMA[DISCO][0] // BLOQUE):
            b = f.read(BLOQUE)
            suma.update(b)
            if b != ceros:
                z.writestr('base/' + str(n), b)
        if suma.hexdigest() != SISTEMA[DISCO][1]:
            raise ValueError('Solo se admite el Android original. No se puede empaquetar un disco personal.')
    tmp.rename(salida)
    print(salida.name, salida.stat().st_size, 'bytes')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('origen', type=Path)
    p.add_argument('salida', type=Path)
    args = p.parse_args()
    preparar(args.origen, args.salida)
