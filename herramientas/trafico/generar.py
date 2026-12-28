"""blender -b -t 2 --factory-startup --python-exit-code 1 -P herramientas/trafico/generar.py"""
import argparse
import json
import re
import sys
import time
from pathlib import Path
from types import SimpleNamespace
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from elementos import rueda
from taller import Glb, SALIDA, BASE, arbol, Y
from turismos import Turismo


def fichas():
    tabla = (BASE / 'src/cars.js').read_text(encoding='utf-8').split('export const SPECS = {')[1].split('};')[0]
    for nombre, contenido in re.findall(r'([a-z]+):\s*\{([^}]+)\}', tabla):
        datos = {k: json.loads(v) if v.startswith('[') else float(v)
                 for k, v in re.findall(r'(\w+):\s*(\[[^]]*\]|[.\d-]+)', contenido.replace('[.', '[0.').replace(' .', ' 0.').replace('-.', '-0.'))}
        yield nombre, SimpleNamespace(**datos)


def generar(nombre, p, muestras):
    inicio = time.monotonic()
    print('Modelando', nombre, flush=True)
    glb = Glb({'tipo': nombre})
    glb.g['scenes'] = [dict(name='LOD' + str(j), nodes=[]) for j in range(3)]
    medidas = []
    for n in range(3):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if nombre in ('camion', 'autobus'):
            from pesados import Pesado
            c = Pesado(nombre, p, n)
        else:
            c = Turismo(nombre, p, n)
        r = rueda(p.r, c.ancho_rueda, n, nombre, nombre in ('camion', 'autobus'))
        # La oclusión de contacto viaja en el lote transparente, sin otro pase.
        # En el articulado solo acompaña la tractora para no cruzar la quinta rueda.
        z0 = 4.7 if nombre == 'camion' else 0
        c.g.parche('contacto',
                    [[(p.W * x * .58, .024, z0 + p.L * z * .51) for x in (-1, 1)] for z in (-1, 1)],
                    Y, [[(0, 0), (1, 0)], [(0, 1), (1, 1)]])
        mallas = [c.m, c.g]
        if hasattr(c, 'remolque'):
            mallas.append(c.remolque)
        for m in mallas + [r]:
            m.objeto()
        bpy.context.view_layer.update()
        bv = arbol(mallas + [r], c.posiciones)
        for m in mallas:
            glb.anadir(m, bv, muestras, [(0, 0, 0)])
        glb.anadir(r, arbol([r], [(0, 0, 0)]), muestras, c.posiciones)
        totales = {m.nombre: len(m.tri) for m in mallas + [r]}
        total = sum(len(m.tri) for m in mallas) + len(c.posiciones) * len(r.tri)
        medidas.append(total)
        print(n, total, totales, flush=True)
    glb.g['extras'].update(triangulos=medidas, ejes=c.ejes, via=c.via, muestras=muestras)
    archivo = SALIDA / f'{nombre}.glb'
    glb.guardar(archivo)
    print(nombre, archivo.stat().st_size, 'bytes', round(time.monotonic() - inicio, 2), 's', flush=True)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('--tipos', nargs='+')
    args.add_argument('--muestras', type=int, default=32)
    a = args.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    SALIDA.mkdir(exist_ok=True, parents=True)
    for nombre, p in fichas():
        if not a.tipos or nombre in a.tipos:
            generar(nombre, p, a.muestras)
