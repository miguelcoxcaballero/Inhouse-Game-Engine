"""Genera lecturas independientes de 2 MiB sin cambiar el contenido del disco.

Desde puente, ejecuta python -m directo.trocear_partes origen destino.
El origen debe contener los originales base.ext4 y nucleo.wasm.
Crea un directorio nuevo. No publica ni cambia el catálogo utilizado por la página.
"""

import argparse
import gzip
import tempfile
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from pathlib import Path

from directo.catalogo import catalogo
from directo.sistema import DISCO, SISTEMA, indice

NUCLEO = "assets/unkernel-LNvgrJy9.wasm"


def comprimir(datos, huella):
    if sha256(datos).hexdigest() != huella:
        raise ValueError("Ha cambiado el contenido de un bloque de Android.")
    return gzip.compress(datos, compresslevel=9, mtime=0)


def partes(base, lista, paso):
    """Cada entrada es un gzip entero que se puede abrir con blob.slice."""
    with base.open("rb") as f:
        for numero, huella in lista:
            f.seek(numero * paso)
            datos = f.read(paso)
            if len(datos) != paso:
                raise ValueError(f"Bloque de Android incompleto en la posición {numero}.")
            yield comprimir(datos, huella)


def escribir_grupo(tarea):
    base, carpeta, n, lista, paso = tarea
    largos = []
    with (carpeta / f"{n:03d}.gz").open("xb") as salida:
        for gz in partes(base, lista, paso):
            salida.write(gz)
            largos.append(len(gz))
    return largos


def generar(origen, destino, procesos=2):
    if destino.exists() or destino.is_symlink():
        raise FileExistsError(f"Elige una carpeta de destino nueva. Ya existe {destino}")
    base = origen / "base.ext4"
    motor = origen / "nucleo.wasm"
    largo, huella = SISTEMA[NUCLEO]
    if motor.stat().st_size != largo:
        raise ValueError("Tamaño del núcleo incorrecto.")
    nucleo = comprimir(motor.read_bytes(), huella)
    i = indice(base, *SISTEMA[DISCO])
    lista = [(k, h) for k, h in enumerate(i["bloques"]) if h]
    destino.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destino.parent) as temporal:
        resultado = Path(temporal) / "resultado"
        carpeta = resultado / "partes"
        carpeta.mkdir(parents=True)
        (carpeta / "nucleo.gz").write_bytes(nucleo)
        tareas = [
            (base, carpeta, a // 8, lista[a : a + 8], i["paso"])
            for a in range(0, len(lista), 8)
        ]
        if procesos == 1:
            i["partes"] = list(map(escribir_grupo, tareas))
        else:
            with ProcessPoolExecutor(max_workers=procesos) as equipo:
                i["partes"] = list(equipo.map(escribir_grupo, tareas))
        i["grupos"] = [sum(tamanos) for tamanos in i["partes"]]
        (resultado / "catalogo.js").write_text(catalogo(i), encoding="utf-8")
        resultado.rename(destino)
    return i


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("origen", type=Path)
    a.add_argument("destino", type=Path)
    a.add_argument("--procesos", type=int, default=2, choices=range(1, 5))
    args = a.parse_args()
    i = generar(args.origen, args.destino, args.procesos)
    print(len(i["grupos"]), "grupos de Android,", sum(i["grupos"]), "bytes sin el núcleo")


if __name__ == "__main__":
    main()
