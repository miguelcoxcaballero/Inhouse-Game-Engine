"""Empaquetado glTF y oclusión ambiental sobre la geometría ya acabada."""
import json
import struct
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from forma import Forma, unidad
from atlas import BASE

MAPAS = ('color.webp', 'normal.webp', 'rugosidad.webp')


def sombrear(vert, caras, suelo=True, pared=False):
    """Coseno sobre el hemisferio visible. La diferencia de altura limita la sombra de contacto."""
    p, n = vert[:, :3], vert[:, 3:6]
    escena = rtcore_scene.EmbreeScene()
    malla = TriangleMesh(escena, np.ascontiguousarray(p, 'f'), np.ascontiguousarray(caras, 'i'))
    origen = (p+n*.0011).astype('f')
    total, oclusion = np.zeros(len(p)), np.zeros(len(p))
    for j in range(88):
        y, ang = (j+.5)/44-1, j*2.399963229728653
        r = (1-y*y)**.5
        d = np.array([np.sin(ang)*r, y, np.cos(ang)*r], dtype='f')
        c = n @ d
        ver = c > .0001
        if not np.any(ver):
            continue
        a = origen[ver]
        t = escena.run(a, np.tile(d, (len(a), 1)), query='DISTANCE')
        if y < 0 and suelo:
            t = np.minimum(t, -np.maximum(0, a[:, 1])/y)
        if pared and d[2] < 0:
            t = np.minimum(t, -np.maximum(0, a[:, 2])/d[2])
        oclusion[ver] += c[ver]*np.exp(-np.minimum(4, t)/.27)
        total[ver] += c[ver]
    del malla
    factor = 1-.77*oclusion/np.maximum(total, 1)
    if suelo:
        factor *= 1-.18*np.exp(-np.maximum(0, p[:, 1])/.055)
    if pared:
        factor *= 1-.12*np.exp(-np.maximum(0, p[:, 2])/.044)
    return factor


def tangentes(p, n, uv, caras):
    a, b, c = caras.T
    i, j = p[b]-p[a], p[c]-p[a]
    u, v = uv[b]-uv[a], uv[c]-uv[a]
    det = u[:, 0]*v[:, 1]-u[:, 1]*v[:, 0]
    signo = np.sign(det)[:, None]
    bu = signo*unidad(i*v[:, 1:]-j*u[:, 1:])
    bv = signo*unidad(j*u[:, :1]-i*v[:, :1])
    tu, tv = np.zeros_like(n), np.zeros_like(n)
    for k in (a, b, c):
        np.add.at(tu, k, bu)
        np.add.at(tv, k, bv)
    t = tu - np.sum(n*tu, axis=1, keepdims=True)*n
    raro = np.linalg.norm(t, axis=1) < 1e-6
    t[raro] = np.cross(n[raro], np.eye(3)[np.argmin(abs(n[raro]), axis=1)])
    t = unidad(t)
    w = np.where(np.sum(np.cross(n, t)*tv, axis=1) < 0, -1, 1)
    return np.column_stack((t, w))


def cabecera():
    return {
        'asset': {'version': '2.0', 'generator': 'Calle · herramientas/mobiliario'},
        'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
        'scene': 0, 'scenes': [{'nodes': [0, 1, 2]}],
        'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [],
        'materials': [{
            'name': 'calle',
            'pbrMetallicRoughness': {
                'baseColorTexture': {'index': 0}, 'metallicFactor': 0,
                'metallicRoughnessTexture': {'index': 2},
            },
            'normalTexture': {'index': 1},
        }],
        'images': [{'uri': u} for u in MAPAS],
        'textures': [{'extensions': {'EXT_texture_webp': {'source': j}}} for j in range(3)],
    }


def exportar(nombre, crear, ruta=BASE, animar=None, pared=False):
    gltf, datos = cabecera(), bytearray()
    conteo, vertices, cajas = [], [], []

    def agregar(a, tipo, normalizar=False, posicion=False):
        a = np.ascontiguousarray(a)
        bloque = {'buffer': 0, 'byteOffset': len(datos), 'byteLength': a.nbytes,
                  'target': 34963 if tipo == 'SCALAR' else 34962}
        if a.ndim == 2 and a.shape[1] == 4 and tipo == 'VEC3':
            bloque['byteStride'] = 8
        acc = {'bufferView': len(gltf['bufferViews']), 'count': len(a), 'type': tipo,
               'componentType': 5123 if a.dtype.kind == 'u' else 5126}
        if normalizar:
            acc['normalized'] = True
        if posicion:
            acc['min'] = np.min(a, axis=0).tolist()
            acc['max'] = np.max(a, axis=0).tolist()
        gltf['bufferViews'].append(bloque)
        gltf['accessors'].append(acc)
        datos.extend(a.tobytes())
        datos.extend(bytes(-len(datos) % 4))
        return len(gltf['accessors'])-1

    def unorm(a):
        return np.uint16(np.clip(np.round(a*65535), 0, 65535))

    for lod in range(3):
        objeto = Forma(lod)
        crear(objeto)
        vert, caras, anclas = objeto.datos()
        assert len(vert) < 65536 and np.isfinite(vert).all()
        assert np.min(vert[:, 6:8]) >= 0 and np.max(vert[:, 6:8]) <= 1
        p, n, uv = vert[:, :3], vert[:, 3:6], vert[:, 6:8]
        assert np.max(abs(np.linalg.norm(n, axis=1)-1)) < .00001, nombre
        ao = sombrear(vert, caras, suelo=animar is None and not pared, pared=pared)
        color = np.column_stack((vert[:, 8:11]*ao[:, None], np.zeros(len(vert))))
        t = tangentes(p, n, uv, caras)
        attr = {
            'POSITION': agregar(p.astype('<f4'), 'VEC3', posicion=True),
            'NORMAL': agregar(n.astype('<f4'), 'VEC3'),
            'TANGENT': agregar(t.astype('<f4'), 'VEC4'),
            'TEXCOORD_0': agregar(unorm(uv), 'VEC2', True),
            'COLOR_0': agregar(unorm(color), 'VEC3', True)
        }
        if animar:
            animar(lod, vert, anclas, attr, agregar)
        prim = {'attributes': attr, 'indices': agregar(caras.ravel().astype('<u2'), 'SCALAR'), 'material': 0}
        rotulo = nombre+'_'+str(lod)
        gltf['meshes'].append({'name': rotulo, 'primitives': [prim]})
        gltf['nodes'].append({'mesh': lod, 'name': rotulo})
        conteo.append(len(caras))
        vertices.append(len(vert))
        cajas.append(np.stack((p.min(axis=0), p.max(axis=0))))

    gltf['buffers'] = [{'byteLength': len(datos)}]
    meta = json.dumps(gltf, separators=(',', ':'), ensure_ascii=False).encode()
    meta += b' '*(-len(meta) % 4)
    fichero = ruta / (nombre+'.glb')
    with fichero.open('wb') as f:
        f.write(struct.pack('<4s4I', b'glTF', 2, 28+len(meta)+len(datos), len(meta), 0x4e4f534a))
        f.write(meta)
        f.write(struct.pack('<I4s', len(datos), b'BIN\0'))
        f.write(datos)
    print(nombre, conteo, vertices, '%.1f kB' % (fichero.stat().st_size/1000),
          'base', [round(float(c[0, 1]), 5) for c in cajas], flush=True)
    return dict(id=nombre, archivo=fichero.name, triangulos=conteo, vertices=vertices,
                metros=np.round(cajas[0][1]-cajas[0][0], 4).tolist(),
                limites=np.round(cajas, 5).tolist(), bytes=fichero.stat().st_size)
