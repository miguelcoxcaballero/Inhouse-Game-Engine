"""Verifica los ficheros en disco sin ejecutar el generador ni inicializar el simulador."""
import json
import struct
from pathlib import Path
import numpy as np
from PIL import Image

BASE = Path(__file__).resolve().parents[2] / 'recursos' / 'modelos' / 'calle'
NIVELES = [(1500, 6000), (400, 800), (1, 99)]
PRESUPUESTO_MURO = (900, 200, 30)
LUGARES = {'acera', 'bordillo', 'fachada', 'terraza', 'arcen', 'campo'}


def leer(ruta):
    raw = ruta.read_bytes()
    firma, v, total, largo, tipo = struct.unpack_from('<4s4I', raw)
    assert (firma, v, total, tipo) == (b'glTF', 2, len(raw), 0x4e4f534a)
    doc = json.loads(raw[20:20+largo])
    tam, nombre = struct.unpack_from('<I4s', raw, 20+largo)
    buf = raw[28+largo:]
    assert nombre == b'BIN\0' and tam == len(buf) == doc['buffers'][0]['byteLength']

    def atributo(k):
        a = doc['accessors'][k]
        view = doc['bufferViews'][a['bufferView']]
        cols = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'SCALAR': 1}[a['type']]
        tipo = np.dtype({5126: '<f4', 5123: '<u2'}[a['componentType']])
        paso = view.get('byteStride', cols*tipo.itemsize)
        assert a['count']*paso <= view['byteLength']
        t = np.ndarray((a['count'], cols), tipo, buffer=buf, offset=view['byteOffset'],
                       strides=(paso, tipo.itemsize))
        if a.get('normalized'):
            return t.astype(float) / 65535
        return t
    return doc, atributo


def animacion(ficha):
    a = ficha['andar']
    ruta = BASE / a['archivo']
    assert a['archivo'] == ficha['id']+'.bin'
    assert a['ancho']*a['alto']*4 == a['bytes'] == ruta.stat().st_size
    frames, n = a['fotogramas'], a['vertices']
    assert n == sum(ficha['vertices']) and frames == a['quieto'] == 24
    assert a['rango'] > 0 and 1 < a['zancada'] < 1.6
    b = np.fromfile(ruta, np.uint8)
    limite = (frames+1)*n*8
    assert 0 <= b.size - limite < 4*a['ancho'] and not np.any(b[limite:])
    return b[:limite].reshape(frames+1, n, 8)


def lectura_marcha(ficha, nivel, textura, pos, clave):
    desde = sum(ficha['vertices'][:nivel])
    assert clave.shape == (len(pos), 2)
    assert np.array_equal(clave[:, 0], np.arange(desde, desde+len(pos)))
    assert set(clave[:, 1]) == {0., 1.}
    b = textura[:, desde:desde+len(pos)].astype(np.float32)
    desplazamiento = (b[:, :, :3]*256+b[:, :, 4:7])/32767.5-1
    puntos = pos[None, :, :] + desplazamiento*ficha['andar']['rango']
    # Las coordenadas de la ficha se calculan antes de cuantizar a 16 bits.
    limites = np.stack([puntos.min((0,1)), puntos.max((0,1))])
    assert np.allclose(limites, ficha['andar']['limites'][nivel], atol=.000025, rtol=0)
    assert abs(puntos[:, :, 1].min(axis=1)).max() < .000025
    # Incluye el enlace del último fotograma de marcha con el primero.
    avance = np.roll(puntos[:-1], -1, 0) - puntos[:-1]
    d = np.linalg.norm(avance, axis=2)
    assert .04 < d.max() < .25 and d[-1].max() < .16
    assert np.linalg.norm(puntos[0]-puntos[-1], axis=1).max() > .2


def revisar(ficha, mapas):
    nombre = ficha['id']
    ruta = BASE / (nombre+'.glb')
    assert ficha['archivo'] == ruta.name and ruta.stat().st_size == ficha['bytes']
    assert ficha['lugar'] in LUGARES and (ficha['choque'] is None or
            (len(ficha['choque']) == 3 and min(ficha['choque']) > 0))
    if nombre == 'semaforo':
        focos = ficha['luces']
        assert [x['color'] for x in focos] == ['rojo', 'ambar', 'verde']
        assert all(0 < x['radio'] < .11 and x['centro'][2] > .25 for x in focos)
        assert all(a['centro'][1] > b['centro'][1] + a['radio'] + b['radio']
                   for a, b in zip(focos, focos[1:]))
    if nombre in ('torre', 'poste'):
        cables = np.asarray(ficha['cables'])
        bajo, alto = ficha['limites'][0]
        assert cables.shape == (3, 3) and np.isfinite(cables).all()
        assert (cables >= bajo).all() and (cables <= alto).all()
        assert np.all(cables[:, 1] > 8) and np.all(cables[:, 2] == 0)
        assert min(np.linalg.norm(a-b) for i, a in enumerate(cables)
                   for b in cables[i+1:]) > 1
    doc, attr = leer(ruta)
    andar = animacion(ficha) if ficha['grupo']=='peatones' else None
    assert len(doc['nodes']) == len(doc['meshes']) == 3 and len(doc['materials']) == 1
    assert [t['uri'] for t in doc['images']] == mapas
    for j, nodo in enumerate(doc['nodes']):
        titulo = nombre+'_'+str(j)
        mesh = doc['meshes'][nodo['mesh']]
        assert titulo == nodo['name'] == mesh['name']
        assert len(mesh['primitives']) == 1
        prim = mesh['primitives'][0]
        a = {k: attr(v) for k, v in prim['attributes'].items()}
        p, n, t, uv, rgb = [a[k] for k in ('POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0', 'COLOR_0')]
        if andar is not None:
            lectura_marcha(ficha, j, andar, p, a['_ANDAR'])
        assert all(np.isfinite(v).all() and len(v) == len(p) for v in a.values())
        assert len(p) == ficha['vertices'][j]
        assert np.min(p[:, 1]) >= -1e-5 and abs(p[:, 1].min()) < 1e-5, titulo
        assert np.allclose([p.min(0), p.max(0)], ficha['limites'][j], atol=.00001)
        if nombre in ('muro', 'valla_cinegetica', 'bionda'):
            paso = ficha['pasoX']
            assert paso == (4 if nombre == 'bionda' else 3)
            # La cimentación del primer poste puede sobresalir 6 cm.
            zanja = .061 if nombre == 'valla_cinegetica' else 1e-5
            assert abs(float(p[:, 0].max()) - paso/2) < 1e-5
            assert abs(float(p[:, 0].min()) + paso/2) < zanja
        assert abs(np.linalg.norm(n, axis=1)-1).max() < 1e-4
        assert abs(np.linalg.norm(t[:, :3], axis=1)-1).max() < 1e-4
        assert abs((t[:, :3]*n).sum(1)).max() < 1e-4
        assert 0 <= np.min(uv) <= np.max(uv) <= 1
        assert 0 <= np.min(rgb) < np.max(rgb) <= 1
        f = attr(prim['indices']).reshape(-1, 3)
        assert f.max() < len(p) and len(np.unique(f)) == len(p)
        assert len(f) == ficha['triangulos'][j]
        if ficha['grupo'] == 'fachadas':
            assert ficha['anclaje']=='muro' and ficha['lugar']=='fachada' and ficha['choque'] is None
            # 4 mm delante del plano de anclaje en cada distancia de dibujo.
            assert abs(float(p[:,2].min()) - .004) < 1e-5, titulo
            if 'pasoX' in ficha:
                assert np.allclose([p[:,0].min(),p[:,0].max()],
                                   [-ficha['pasoX']/2,ficha['pasoX']/2], atol=1e-5), titulo
            if 'pasoY' in ficha:
                assert abs(float(p[:,1].max()) - ficha['pasoY']) < 1e-5, titulo
            assert abs(float(p[:,1].max()) - ficha['metros'][1]) < .10, titulo
            lo,hi = 1,PRESUPUESTO_MURO[j]
        else:
            lo,hi = NIVELES[j]
        assert lo <= len(f) <= hi, (titulo, len(f))
        x, y, z = p[f].transpose(1, 0, 2)
        areas = np.linalg.norm(np.cross(y-x, z-x), axis=1)
        assert np.min(areas) > 1e-12, (titulo, areas.min())
        if ficha['grupo']=='fachadas':
            proyeccion = np.sum(np.cross(y-x,z-x)*n[f].mean(axis=1),axis=1)
            assert np.all(proyeccion > 0), (titulo,'normal invertida')


def comprobar():
    datos = json.loads((BASE/'catalogo.json').read_text('utf-8'))
    mapas = list(datos['mapas'].values())
    for ruta in mapas:
        with Image.open(BASE/ruta) as im:
            assert im.format == 'WEBP' and im.size in [(2048, 2048), (4096, 4096)]
            im.verify()
    objetos = datos['familias']
    assert len({x['id'] for x in objetos}) == len(objetos)
    assert {x['archivo'] for x in objetos} == {x.name for x in BASE.glob('*.glb')}
    assert {x['andar']['archivo'] for x in objetos if 'andar' in x} == {x.name for x in BASE.glob('*.bin')}
    for ficha in objetos:
        revisar(ficha, mapas)
    total = sum(p.stat().st_size for p in BASE.rglob('*') if p.is_file())
    assert total < 25_000_000, total
    print(len(objetos), 'familias,', 3*len(objetos), 'mallas,', total, 'bytes')


if __name__ == '__main__':
    comprobar()
