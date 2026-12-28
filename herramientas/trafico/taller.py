"""Modelado en Blender. Todas las cotas se especifican en el sistema del simulador."""
import json
import struct
from math import cos, sin, sqrt, pi, tau
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

BASE = Path(__file__).resolve().parents[2]
SALIDA = BASE / 'recursos/modelos/trafico'
X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
LADOS = (-1, 1)
BLANCO = (0.984375, 0.984375)

# Color sRGB, rugosidad, metal y clave para el shader de la flota.
MATERIALES = {
    'pintura': ('ffffff', .23, .42, 1),
    'moldura': ('22252a', .45, .05, 0),
    'negro': ('0c0d0e', .55, .02, 0),
    'rejilla': ('181b1f', .26, .24, 0),
    'junta': ('090a0d', .51, .04, 0),
    'goma': ('25282a', .82, 0, 0),
    'flanco': ('343437', .73, 0, 0),
    'freno': ('8c0814', .14, .29, 2),
    'stop': ('e5111c', .14, .20, 2),
    'reflector': ('b60f1a', .21, .19, 0),
    'inter': ('e9821a', .12, .13, 3),
    'faro': ('e9edf0', .10, .45, 4),
    'matricula': ('ffffff', .43, .1, 5),
    'diodo': ('d8e6f8', .08, .3, 6),
    'ruta': ('ffffff', .61, .1, 7),
    'galva': ('8f999f', .42, .61, 0),
    'aleacion': ('d5d8db', .24, .69, 0),
    'acero': ('787577', .57, .6, 0),
    'cromo': ('e4e6ec', .145, .93, 0),
    'gunmetal': ('53585f', .31, .75, 0),
    'luna': ('162931', .092, .04, 0),
    'humo': ('14232d', .107, .03, 8),
    'lente': ('a6b8bf', .055, .0, 9),
    'contacto': ('020305', 1, 0, 10),
    'tela': ('44464a', .88, 0, 0),
    'reposacabezas': ('292c30', .78, 0, 0),
    'tablero': ('222328', .82, 0, 0),
    'satin': ('989b9e', .33, .71, 0),
    'asiento': ('314453', .83, 0, 0),
    'lona': ('f5f4ed', .53, 0, 0),
    'azul': ('1f4452', .27, .33, 0),
    'marfil': ('f1efdf', .35, .29, 0),
    'amarillo': ('e8b848', .31, .14, 0),
    'alarma': ('e54121', .25, .21, 0),
    'atlas': ('ffffff', .41, .15, 0),
}

# Rectángulos del atlas en píxeles. Coordenadas GLTF con el origen arriba.
TROZOS = {
    'placa': (4, 4, 252, 56), 'banda': (8, 970, 1016, 1160),
    'rejilla': (8, 1176, 1016, 1440), 'bus': (8, 1456, 1016, 1616),
    'trama': (8, 1632, 1016, 2024), 'lona': (1032, 970, 2032, 1288),
    'flanco': (1032, 1304, 1544, 1816), 'motor': (1560, 1304, 2032, 1816),
    'led': (1032, 1832, 2032, 1960),
    **{'llanta' + str(n): (1032 + i * 72, 1976, 1088 + i * 72, 2032)
       for i, n in enumerate((5, 7, 8, 9, 10))}
}


def tex(nombre, u, v):
    a, b, c, d = TROZOS[nombre]
    return (a + (c - a) * u) / 2048, (b + (d - b) * v) / 2048


def rango(a, b, n):
    return [a + (b - a) * i / n for i in range(n + 1)]


def interp(a, b, t):
    return a + (b - a) * t


def clamp(a):
    return min(1., max(0., a))


def curva(puntos):
    """Hermite cúbica monótona. No genera sobreanchos en los extremos."""
    puntos = sorted(puntos)
    x, y = zip(*puntos)
    n = len(x)
    pendiente = [(y[i + 1] - y[i]) / (x[i + 1] - x[i]) for i in range(n - 1)]
    m = [pendiente[0]]
    for a, b in zip(pendiente, pendiente[1:]):
        m.append(0 if a * b <= 0 else 2 * a * b / (a + b))
    m.append(pendiente[-1])

    def valor(z):
        if z <= x[0]:
            return y[0]
        for j in range(1, n):
            if z <= x[j]:
                dz = x[j] - x[j - 1]
                t = (z - x[j - 1]) / dz
                return (interp(y[j - 1], y[j], t * t * (3 - 2 * t))
                        + dz * t * (1 - t) * (m[j - 1] * (1 - t) - m[j] * t))
        return y[-1]
    return valor


def contorno(x, y, w, h, r, k=3):
    """Contorno redondeado en sentido positivo, con un vértice repetido al cerrar."""
    a, b = w / 2, h / 2
    r = min(a * .999, b * .999, r)
    puntos = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for t in rango(i * pi / 2, (i + 1) * pi / 2, k):
            puntos.append((x + sx * (a - r) + r * cos(t), y + sy * (b - r) + r * sin(t)))
    return puntos + [puntos[0]]


class Malla:
    def __init__(self, nombre):
        self.nombre = nombre
        self.v = []
        self.uv = []
        self.tri = []
        self.mat = []

    def vertice(self, p, mat, uv=BLANCO):
        self.v.append(tuple(p))
        self.uv.append(uv)
        self.mat.append(mat)
        return len(self.v) - 1

    def cara(self, a, b, c, normal=None):
        if a == b or a == c or b == c:
            return
        n = (Vector(self.v[b]) - Vector(self.v[a])).cross(Vector(self.v[c]) - Vector(self.v[a]))
        if n.length_squared < 1e-20:
            return
        if normal is not None and n.dot(normal) < 0:
            b, c = c, b
        self.tri.append((a, b, c))

    def parche(self, mat, filas, normal=None, uv=None, cerrar=False, girar=False):
        """Cuadrícula de control. Deduplica vértices coincidentes de la misma superficie."""
        ids = {}
        previa = None
        for j, fila in enumerate(filas):
            actual = []
            for i, p in enumerate(fila):
                t = uv[j][i] if uv else BLANCO
                key = (*[round(f, 7) for f in p], *t)
                if key not in ids:
                    ids[key] = self.vertice(p, mat, t)
                actual.append(ids[key])
            if previa:
                for k in range(0 if cerrar else 1, len(actual)):
                    a, b, c, d = previa[k - 1], previa[k], actual[k], actual[k - 1]
                    if girar:
                        b, d = d, b
                    self.cara(a, b, c, normal)
                    self.cara(a, c, d, normal)
            previa = actual

    def tapa(self, mat, puntos, normal, uv=None):
        borde = [self.vertice(p, mat, uv[i] if uv else BLANCO) for i, p in enumerate(puntos)]
        for i in range(2, len(borde)):
            self.cara(borde[0], borde[i - 1], borde[i], normal)

    def caja(self, centro, tam, mat, bisel=0, rot=None):
        """Caja de canto achaflanado sin caras duplicadas. 12 o 44 triángulos."""
        radio = min(*[f * .47 for f in tam], bisel)
        centro = Vector(centro)
        vertices = {}

        def punto(s, eje):
            if not radio:
                eje = -1
            idv = (*s, eje)
            if idv not in vertices:
                p = Vector([d * (w * .5 - (0 if e == eje else radio))
                            for e, (d, w) in enumerate(zip(s, tam))])
                vertices[idv] = self.vertice(centro + (rot @ p if rot else p), mat)
            return vertices[idv]

        def faceta(v):
            normal = sum((Vector(self.v[k]) - centro for k in v), Vector())
            self.cara(*v[:3], normal)
            if len(v) == 4:
                self.cara(v[0], v[2], v[3], normal)
        for a in range(3):
            b, c = (a + 1) % 3, (a + 2) % 3
            for signo in LADOS:
                s = [0, 0, 0]
                s[a] = signo
                vs = []
                for i, j in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
                    s[b], s[c] = i, j
                    vs.append(punto(s, a))
                faceta(vs)
                if radio:
                    for i in LADOS:
                        s[b] = i
                        vs = []
                        for j, e in ((-1, a), (-1, b), (1, b), (1, a)):
                            s[c] = j
                            vs.append(punto(s, e))
                        faceta(vs)
        if radio:
            for i in LADOS:
                for j in LADOS:
                    for k in LADOS:
                        faceta([punto([i, j, k], e) for e in range(3)])

    def tubo(self, puntos, radio, mat, n=5, tapar=False):
        puntos = list(map(Vector, puntos))
        b = None
        filas = []
        for i, p in enumerate(puntos):
            eje = (puntos[min(i + 1, len(puntos) - 1)] - puntos[max(i - 1, 0)]).normalized()
            a = eje.cross(b).normalized() if b else eje.orthogonal().normalized()
            b = a.cross(eje).normalized()
            filas.append([p + radio * (a * cos(t) - b * sin(t)) for t in rango(0, tau, n)[:-1]])
        self.parche(mat, filas, cerrar=True)
        if tapar:
            self.tapa(mat, filas[0], puntos[0] - puntos[1])
            self.tapa(mat, filas[-1], puntos[-1] - puntos[-2])

    def objeto(self):
        # Blender usa Z vertical. La aplicación usa Y vertical.
        mesh = bpy.data.meshes.new(self.nombre)
        mesh.from_pydata([(x, -z, y) for x, y, z in self.v], [], self.tri, shade_flat=False)
        mesh.update()
        obj = bpy.data.objects.new(self.nombre, mesh)
        bpy.context.collection.objects.link(obj)
        self.mesh = mesh
        return obj

    def normales(self):
        return [Vector((n.vector.x, n.vector.z, -n.vector.y)) for n in self.mesh.vertex_normals]


def arbol(mallas, ruedas):
    """Aproxima las ruedas en su ubicación de reposo al hornear la carrocería."""
    puntos, caras = [], []
    for m in mallas:
        if m.nombre.startswith('cristal'):
            continue
        desplazamientos = ruedas if m.nombre.startswith('rueda') else [(0, 0, 0)]
        for x, y, z in desplazamientos:
            base = len(puntos)
            puntos.extend([(x + (px if x >= 0 else -px), y + py, z + pz) for px, py, pz in m.v])
            caras.extend([(a + base, b + base, c + base) for a, b, c in m.tri])
    return BVHTree.FromPolygons(puntos, caras, all_triangles=True)


def hornear(malla, arbol, normales, muestras):
    """AO local de coseno ponderado en vértices. Muestreo de Fibonacci determinista."""
    if malla.nombre.startswith('cristal') or not muestras:
        return np.ones(len(malla.v))
    rayos = []
    for k in range(muestras):
        a = k * pi * (3 - sqrt(5))
        radio = sqrt((k + .5) / muestras)
        rayos.append((cos(a) * radio, sin(a) * radio, sqrt(1 - radio * radio)))
    datos = []
    for p, n, material in zip(malla.v, normales, malla.mat):
        if n.length_squared < .25:
            datos.append(1)
            continue
        # Evitar que una junta de milímetros se interpole como una mancha sobre
        # todo el paño de la puerta. Las piezas pequeñas conservan el sesgo fino.
        origen = Vector(p) + n * (.012 if material == 'pintura' else .0018)
        u = n.orthogonal().normalized()
        v = n.cross(u)
        o = 0.
        for x, y, z in rayos:
            d = arbol.ray_cast(origen, u * x + v * y + n * z, .44)[3]
            if d is not None:
                o += (1 - d / .44) ** 2
        fuerza = .42 if material == 'pintura' else .86
        datos.append(max(.23, 1 - fuerza * o / muestras))
    return np.asarray(datos)


class Glb:
    """Escritor glTF 2.0 para mallas de Blender ya horneadas, sin extensiones."""
    def __init__(self, extras):
        self.b = bytearray()
        self.g = dict(asset=dict(version='2.0', generator='Taller de tráfico · Blender ' + bpy.app.version_string),
                      scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[],
                      extras=extras, materials=[
                          dict(name='Carrocería', pbrMetallicRoughness=dict(roughnessFactor=.32, metallicFactor=.25)),
                          dict(name='Cristales', alphaMode='BLEND', pbrMetallicRoughness=dict(
                              baseColorFactor=[1, 1, 1, .52], roughnessFactor=.09, metallicFactor=.05))])

    def accessor(self, valores, tipo='f', index=False, posicion=False):
        m = np.asarray(valores, dtype={'f': '<f4', 'b': 'u1', 's': '<u2'}[tipo])
        n = m.shape[1] if m.ndim == 2 else 1
        self.b.extend(bytes(-len(self.b) % 4))
        vista = dict(buffer=0, byteLength=m.nbytes, byteOffset=len(self.b), target=34963 if index else 34962)
        attr = dict(bufferView=len(self.g['bufferViews']), count=len(m),
                    type='SCALAR' if n == 1 else 'VEC' + str(n),
                    componentType={'f': 5126, 'b': 5121, 's': 5123}[tipo])
        if tipo != 'f' and not index:
            attr['normalized'] = True
        if posicion:
            attr.update(min=m.min(axis=0).tolist(), max=m.max(axis=0).tolist())
        self.g['bufferViews'].append(vista)
        self.g['accessors'].append(attr)
        self.b.extend(m.tobytes())
        return len(self.g['accessors']) - 1

    def anadir(self, m, bv, muestras, instancias):
        normales = m.normales()
        ao = hornear(m, bv, normales, muestras)
        usados = sorted({i for cara in m.tri for i in cara})
        ids = {j: i for i, j in enumerate(usados)}
        assert len(usados) < 65536
        colores, atributos, normales_gl, texcoords, posiciones = [], [], [], [], []
        for k in usados:
            col, asp, metal, clave = MATERIALES[m.mat[k]]
            r, g, b = [int(col[f:f + 2], 16) / 255 for f in (0, 2, 4)]
            def lineal(v):
                return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
            colores.append([round(lineal(v) * 65535) for v in (r, g, b)] + [65535])
            atributos.append([round(asp * 255), round(metal * 255), clave, round(ao[k] * 255)])
            texcoords.append([round(f * 65535) for f in m.uv[k]])
            normales_gl.append(tuple(normales[k] if normales[k].length_squared > .1 else Y))
            posiciones.append(m.v[k])
        a = dict(POSITION=self.accessor(posiciones, posicion=True), NORMAL=self.accessor(normales_gl),
                 TEXCOORD_0=self.accessor(texcoords, 's'), COLOR_0=self.accessor(colores, 's'),
                 _ACABADO=self.accessor(atributos, 'b'))
        p = dict(attributes=a, indices=self.accessor([ids[v] for t in m.tri for v in t], 's', index=True),
                 material=int(m.nombre.startswith('cristal')))
        mesh = len(self.g['meshes'])
        self.g['meshes'].append(dict(name=m.nombre, primitives=[p]))
        for i, (x, y, z) in enumerate(instancias):
            k = len(self.g['nodes'])
            nombre = m.nombre + (f'_{i}' if len(instancias) > 1 else '')
            self.g['nodes'].append(dict(name=nombre, mesh=mesh, translation=[x, y, z],
                                        rotation=[0, 1, 0, 0] if x < 0 else [0, 0, 0, 1]))
            self.g['scenes'][int(m.nombre[-1])]['nodes'].append(k)

    def guardar(self, ruta):
        self.b.extend(bytes(-len(self.b) % 4))
        self.g['buffers'] = [dict(byteLength=len(self.b))]
        datos = json.dumps(self.g, separators=(',', ':')).encode()
        datos += b' ' * (-len(datos) % 4)
        with ruta.open('wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(datos) + len(self.b)))
            f.write(struct.pack('<I4s', len(datos), b'JSON'))
            f.write(datos)
            f.write(struct.pack('<I4s', len(self.b), b'BIN\x00'))
            f.write(self.b)
