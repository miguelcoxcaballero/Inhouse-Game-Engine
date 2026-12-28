"""Regenera los GLB de calle y su índice. No escribe en el código del simulador."""
import argparse
import json
from functools import partial
from atlas import BASE, compilar
from exportar import MAPAS, exportar
from recogida import recipiente, iglu
from acera import banco, papelera, horquilla, bolardo
from servicios import armario, buzon, marquesina, quiosco, parquimetro
from alumbrado import LUCES, farola, farola_clasica, semaforo
from terraza import mesa, silla, sombrilla
from obras import valla_obra, cono, new_jersey, contenedor_obra
from arcen import hito, bionda, sos, panel_curva, valla_cinegetica
from tendido import poste, torre, CABLES
from campo import muro, caseta, paca, coto
from personas import PERSONAS, viandante
from caminar import Ciclo
from fachada import FACHADAS, PASO_X, PASO_Y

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
CIUDAD = [
    ('farola', 'Báculo de alumbrado', farola, 'bordillo', [.23, 7.65, .23]),
    ('farola_clasica', 'Farola de fundición', farola_clasica, 'acera', [.21, 3.17, .21]),
    ('semaforo', 'Semáforo con pantalla de contraste', semaforo, 'bordillo', [.165, 3.17, .165]),
    ('armario', 'Armario eléctrico', armario, 'fachada', [1.09, 1.44, .44]),
    ('buzon', 'Buzón de cartas', buzon, 'acera', [.55, 1.36, .55]),
    ('marquesina', 'Marquesina de autobús', marquesina, 'acera', [3.15, 2.55, 1.22]),
    ('quiosco', 'Quiosco de prensa', quiosco, 'acera', [2.78, 2.66, 1.92]),
    ('parquimetro', 'Parquímetro de zona azul', parquimetro, 'acera', [.41, 1.91, .35]),
]
TERRAZA = [
    ('mesa', 'Mesa de aluminio', mesa, 'terraza', None),
    ('silla', 'Silla de listones', silla, 'terraza', None),
    ('sombrilla', 'Sombrilla de ocho paños', sombrilla, 'terraza', None),
]
OBRAS = [
    ('valla_obra', 'Valla de obra amarilla', valla_obra, 'acera', None),
    ('cono', 'Cono reflectante', cono, 'arcen', None),
    ('new_jersey', 'Barrera New Jersey', new_jersey, 'arcen', [2.01, .8, .57]),
    ('contenedor_obra', 'Contenedor de escombros', contenedor_obra, 'bordillo', [3.21, 1.19, 1.51]),
]
CARRETERA = [
    ('hito', 'Hito de arista', hito, 'arcen', None),
    ('bionda', 'Barrera de doble onda', bionda, 'arcen', [4, .75, .278]),
    ('sos', 'Poste de auxilio', sos, 'arcen', [.36, 1.94, .28]),
    ('panel_curva', 'Panel direccional de curva', panel_curva, 'arcen', None),
    ('valla_cinegetica', 'Valla cinegética', valla_cinegetica, 'campo', [3, 2.06, .105]),
    ('poste', 'Poste de hormigón', poste, 'campo', [.41, 9.24, .33]),
    ('torre', 'Torre de media tensión', torre, 'campo', [1.86, 12.82, 1.86]),
    ('muro', 'Muro de piedra seca', muro, 'campo', [3, 1.08, .457]),
    ('caseta', 'Caseta de aperos', caseta, 'campo', [3.51, 2.37, 2.91]),
    ('paca', 'Paca de paja', paca, 'campo', [1.25, 1.43, 1.44]),
    ('coto', 'Señal de coto privado', coto, 'campo', None),
]
PEATONES = [(p.id, p.nombre, partial(viandante, p=p), 'acera', None) for p in PERSONAS]
LOTES = {'acera': ACERA, 'ciudad': CIUDAD, 'terraza': TERRAZA, 'obras': OBRAS,
         'carretera': CARRETERA, 'peatones': PEATONES, 'fachadas': FACHADAS}
PASOS = {'bionda': 4, 'valla_cinegetica': 3, 'muro': 3, **PASO_X}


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
            andar = Ciclo(fn.keywords['p']) if lote == 'peatones' else None
            adosado = lote == 'fachadas'
            info = exportar(nombre, fn, animar=andar, pared=adosado)
            info.update(titulo=titulo, grupo=lote, lugar=lugar, choque=choque)
            if andar:
                info['andar'] = andar.guardar(BASE)
            if nombre in LUCES:
                info['luces'] = LUCES[nombre]
            if nombre in PASOS:
                info['pasoX'] = PASOS[nombre]
            if nombre in PASO_Y:
                info['pasoY'] = PASO_Y[nombre]
            if adosado:
                info['anclaje'] = 'muro'
            if nombre in CABLES:
                info['cables'] = CABLES[nombre]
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
