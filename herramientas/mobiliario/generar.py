"""Regenera los GLB de calle y su índice. No escribe en el código del simulador."""
import argparse
import json
from functools import partial
from atlas import BASE, compilar
from exportar import MAPAS, exportar
from recogida import recipiente, iglu
from acera import banco, papelera, horquilla, bolardo

# Identificador, título, constructor, zona de colocación y volumen de choque en m.
ACERA = [
    ('contenedor_gris', 'Contenedor de resto', partial(recipiente, c=0), 'bordillo', [1.32, 1.4, 1.03]),
    ('contenedor_amarillo', 'Envases ligeros', partial(recipiente, c=1), 'bordillo', [1.32, 1.4, 1.03]),
    ('contenedor_azul', 'Papel y cartón', partial(recipiente, c=2), 'bordillo', [1.32, 1.4, 1.03]),
    ('iglu_verde', 'Iglú de vidrio', iglu, 'bordillo', [1.42, 1.58, 1.42]),
    ('contenedor_marron', 'Contenedor de orgánica', partial(recipiente, c=4), 'bordillo', [.82, 1.21, .74]),
    ('papelera', 'Papelera de chapa perforada', papelera, 'acera', None),
    ('banco', 'Banco de fundición y madera', banco, 'acera', [1.84, .85, .56]),
    ('bolardo', 'Bolardo de fundición', bolardo, 'bordillo', [.13, .88, .13]),
    ('horquilla', 'Aparcabicis de acero', horquilla, 'acera', [.82, .83, .067]),
]
LOTES = {'acera': ACERA}


def guardar(datos):
    (BASE/'catalogo.json').write_text(json.dumps(datos, ensure_ascii=False, indent=2)+'\n',
                                      encoding='utf-8', newline='\n')


def generar(elegidos, mapas=True):
    BASE.mkdir(parents=True, exist_ok=True)
    if mapas:
        compilar()
    anterior = {}
    if elegidos and (BASE/'catalogo.json').exists():
        anterior = {x['id']: x for x in json.loads((BASE/'catalogo.json').read_text('utf-8'))['familias']}
    familias = []
    for lote, grupo in LOTES.items():
        for nombre, titulo, fn, lugar, choque in grupo:
            if elegidos and nombre not in elegidos and lote not in elegidos:
                if nombre not in anterior:
                    raise RuntimeError(f'Falta {nombre}. Ejecuta generar.py sin filtros.')
                familias.append(anterior[nombre])
                continue
            info = exportar(nombre, fn)
            info.update(titulo=titulo, grupo=lote, lugar=lugar, choque=choque)
            familias.append(info)
    guardar({'version': 1, 'unidad': 'm', 'arriba': '+Y', 'frente': '+Z',
             'mapas': dict(zip(['color', 'normal', 'rugosidad'], MAPAS)), 'familias': familias})
    print('Total en disco', sum(p.stat().st_size for p in BASE.iterdir() if p.is_file()), 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('filtros', nargs='*', help='Familia o grupo. Por defecto todos.')
    parser.add_argument('--sin-atlas', action='store_true', help='Conservar los tres WebP.')
    args = parser.parse_args()
    grupos = set(LOTES) | {f[0] for lote in LOTES.values() for f in lote}
    if set(args.filtros)-grupos:
        parser.error('Filtro desconocido. Disponibles '+', '.join(sorted(grupos)))
    generar(args.filtros, not args.sin_atlas)
