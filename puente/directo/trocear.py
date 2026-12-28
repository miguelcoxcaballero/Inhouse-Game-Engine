"""Trocea el Android base para la rama android-base: grupos de ocho bloques en gzip.

    python -m directo.trocear carpeta_con_base.ext4_y_nucleo.wasm salida

Solo admite la imagen original, sin aplicaciones ni cuentas. Escribe también
los tamaños en catalogo.js, que usa la página para mostrar el avance.
"""
import gzip
import hashlib
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

CATALOGO = Path(__file__).with_name('catalogo.js')


def grupo(tarea):
    base, salida, n, lista, paso = tarea
    datos = bytearray()
    with open(base, 'rb') as f:
        for k, h in lista:
            f.seek(k * paso)
            b = f.read(paso)
            if hashlib.sha256(b).hexdigest() != h:
                raise ValueError(f'El bloque {k} no es el original.')
            datos += b
    c = gzip.compress(bytes(datos), 9, mtime=0)
    (salida / f'{n:03d}.gz').write_bytes(c)
    return len(c)


def main():
    origen, salida = map(Path, sys.argv[1:3])
    texto = CATALOGO.read_text('utf-8')
    i = json.loads(texto[texto.index('{'):texto.rindex('}') + 1])
    nucleo = (origen / 'nucleo.wasm').read_bytes()
    if hashlib.sha256(nucleo).hexdigest() != i['nucleo'][1]:
        raise ValueError('El núcleo no es el original.')
    salida.mkdir(parents=True, exist_ok=True)
    (salida / 'nucleo.gz').write_bytes(gzip.compress(nucleo, 9, mtime=0))
    lista = [(k, h) for k, h in enumerate(i['bloques']) if h]
    tareas = [(origen / 'base.ext4', salida, n, lista[n * 8:n * 8 + 8], i['paso']) for n in range(-(-len(lista) // 8))]
    with ProcessPoolExecutor(3) as ej:
        i['grupos'] = list(ej.map(grupo, tareas))
    CATALOGO.write_text(texto[:texto.index('{')] + json.dumps(i, indent=1) + ';\n', 'utf-8')
    print(len(tareas), 'grupos', round(sum(i['grupos']) / 1e6), 'MB')


if __name__ == '__main__':
    main()
