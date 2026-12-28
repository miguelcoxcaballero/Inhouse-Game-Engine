"""Horneado de un ciclo con apoyo de talón y despegue de puntera.

Las distancias del esqueleto base están en metros para una persona de 1,76 m.
La traslación hacia delante queda en manos de la simulación.
"""
from math import sin, cos, pi, sqrt
from pathlib import Path
import numpy as np
from forma import rotar, orientar, unidad
from personas import TRONCO, CABEZA, CADERA, PIERNA, PIE, BRAZO, TINTE

FOTOGRAMAS = 24
ANCHO = 1024
RANGO = .875
APOYO = 14/24
ZANCADA = 1.316
TAU = 2*pi


def _suave(t):
    x = np.clip(t, 0, 1)
    return x*x*(3-2*x)


def _paso(t, quieto, i, p, suelas):
    """El punto de contacto avanza exactamente lo que retrocede la matriz
    local. La suela real de cada nivel limita la altura mínima del pie.
    """
    t %= 1.
    apoyo = t <= APOYO
    if quieto:
        # Postura relajada. Un pie algo adelantado y con distinta apertura.
        z, angulo = .052*i*sin(int(p.id[-2:])*4.66), 0.
        libre = 0.
        giro = .073*i
    else:
        z = ZANCADA*(.25-t)
        v = (t-APOYO)/(1-APOYO)
        if not apoyo:
            z += ZANCADA*_suave(v)
        angulo = float(np.interp(t, [0,.084,.382,.458,.54,.606,.675,.75,.875,.96,1.],
                                [-.179,0,0,.09,.347,.62,.65,.328,-.036,-.184,-.179]))
        libre = 0. if apoyo else .084*sin(pi*v)**1.11
        giro = .008*i
    # La puntera rueda alrededor de su borde delantero al soltar el suelo.
    R = rotar((angulo, giro, 0))
    tobillo = np.array([p.cadera*i, .093, 0])
    talon = -.092 if angulo<0 else .175
    radio = np.array([0, -.093, talon])
    pie = tobillo + [0, 0, z] + radio - R@radio
    pie[1] = libre - np.min((suelas-tobillo)@R[1])
    return pie, R


def _rodilla(h, a, i):
    # Resolver el triángulo cadera–rodilla–tobillo. La rodilla se flexiona
    # hacia delante incluso cuando el pie está detrás del centro de masa.
    muslo, tibia = .427, .422
    d = a-h
    longitud = np.linalg.norm(d)
    f = d/longitud
    frente = np.array([.032*i, 0., 1.])
    perpendicular = unidad(frente - f*(frente@f))
    proyeccion = (muslo**2-tibia**2+longitud**2)/(2*longitud)
    return h + f*proyeccion + perpendicular*sqrt(max(0.,muslo**2-proyeccion**2))


def posar(p, vert, anclas, fase):
    """Cinemática, mezcla en codos y rodillas y giro compensado de hombros."""
    t = 0. if fase is None else fase%1
    quieto = fase is None
    phi = t*TAU
    sesgo = sin(int(p.id[-2:])*1.9)
    ids = anclas % TINTE
    x = vert[:, :3]/p.escala
    n = vert[:, 3:6]
    salida = np.zeros_like(vert[:, :6])
    pesos = np.zeros(len(x))

    def mover(mask, origen, destino, R, w=1.):
        if not mask.any():
            return
        a = w if np.isscalar(w) else w[mask, None]
        salida[mask,:3] += ((x[mask]-origen) @ R.T + destino)*a
        salida[mask,3:] += (n[mask] @ R.T)*a
        pesos[mask] += w if np.isscalar(w) else w[mask]

    balanceo = .02*sesgo if quieto else .029*sin(phi)
    guiñada = .032*sesgo if quieto else -.119*cos(phi)
    caida = -.024*sesgo if quieto else -.035*sin(phi-.24)
    giro = rotar((0, guiñada, caida))
    pelvis = np.array([0., .933, 0.])
    centro = np.array([balanceo, .923 if quieto else .91-.018*cos(2*phi), 0.])
    pies = {}
    for i in (-1, 1):
        a, R = _paso(t+(.5 if i<0 else 0.), quieto, i, p, x[ids==PIE+i])
        pies[i] = a, R
        delta = giro @ np.array([p.cadera*i, 0., 0.])
        horizontal = np.linalg.norm((centro + delta - a)[[0,2]])
        limite = a[1]+sqrt(max(0., .846**2-horizontal**2))-delta[1]
        centro[1] = min(centro[1], limite)
    hombros = rotar((.032 if quieto else .062, -.81*guiñada, -.47*caida))
    eje = x[:,1]
    cuerpo = (ids==TRONCO) | (ids==CADERA)
    superior = _suave((eje-.884)/.396)
    mover(cuerpo, pelvis, centro, giro, 1-superior)
    mover(cuerpo, pelvis, centro, hombros, superior)
    faldon = (ids==TRONCO) & (eje<.945) & (anclas>=TINTE)
    sigue = .84*(1-_suave((eje-.824)/.121))
    cuello = np.array([0., 1.491, .013])
    cabeza = centro+hombros@(cuello-pelvis)
    mirada = rotar((.017+.043*sesgo, (.192 if quieto else .065)*sesgo+.09*guiñada,
                    -.014*sesgo))
    mover(ids==CABEZA, cuello, cabeza, mirada)
    for i in (-1, 1):
        vieja = np.array([i*p.cadera, .933, 0.])
        rodilla = np.array([i*p.cadera, .512, .013])
        tobillo = np.array([i*p.cadera, .093, 0.])
        cadera = centro + giro@(vieja-pelvis)
        a, R = pies[i]
        k = _rodilla(cadera, a, i)
        R1 = orientar(cadera-k) @ orientar(vieja-rodilla).T
        R2 = orientar(k-a) @ orientar(rodilla-tobillo).T
        abajo = 1-_suave((eje-.441)/.144)
        cintura = _suave((eje-.778)/.135)
        pernera = ids==PIERNA+i
        mover(pernera, vieja, cadera, R1, 1-abajo-cintura)
        mover(pernera, rodilla, k, R2, abajo)
        mover(pernera, vieja, cadera, giro, cintura)
        mover(ids==PIE+i, tobillo, a, R)
        if p.estilo in ('gabardina', 'abrigo'):
            # La costura central reparte la tracción entre ambos muslos.
            peso = (sigue*_suave((x[:,0]*i+.057)/.114))[faldon, None]
            local = x[faldon]-vieja
            salida[faldon,:3] += ((local @ (R1-giro).T)*peso)
            salida[faldon,3:] += ((n[faldon] @ (R1-giro).T)*peso)
        # Los brazos se mueven en contrafase. La flexión del antebrazo
        # aumenta al adelantar la mano y se modera junto a la bandolera.
        brazo = ids==BRAZO+i
        articulacion = np.array([i*p.hombros, 1.384, -.003])
        hombro = centro+hombros@(articulacion-pelvis)
        codo0 = np.array([i*(p.hombros+.043), 1.119, -.032])
        onda = .22*sesgo if quieto else i*cos(phi-.1)
        amplitud = .253 if p.extra=='bolso' and i==1 else .332
        abrir = .03 if p.extra!='bolso' else .074
        brazo1 = hombros@rotar((amplitud*onda-.045, .032*i, abrir*i))
        codo = hombro+brazo1@(codo0-articulacion)
        brazo2 = brazo1@rotar((-.065+.103*onda, .021*i, -.062*i))
        antebrazo = 1-_suave((eje-1.063)/.112)
        raiz = _suave((eje-1.372)/.067)
        mover(brazo, articulacion, hombro, brazo1, 1-antebrazo-raiz)
        mover(brazo, articulacion, hombro, hombros, raiz)
        mover(brazo, codo0, codo, brazo2, antebrazo)

    if not np.allclose(pesos, 1.):
        raise ValueError('Un vértice no tiene articulación o mezcla correcta')
    salida[:,:3] *= p.escala
    salida[:,3:] = unidad(salida[:,3:])
    return salida


def empaquetar(delta, normal):
    """Dos texeles RGBA8 por muestra. XYZ a 16 bits, normal octaédrica a 2×8."""
    if np.max(np.abs(delta)) > RANGO:
        raise ValueError('Desplazamiento de vértice fuera del intervalo')
    pos = np.rint((delta/RANGO+1.)*32767.5).astype(np.uint16)
    n = normal / np.abs(normal).sum(axis=1, keepdims=True)
    octa = np.where(n[:,2:3]>=0, n[:, :2],
                    (1-np.abs(n[:,1::-1]))*np.where(n[:,:2]<0,-1.,1.))
    uv = np.rint((octa+1)*127.5).astype(np.uint8)
    return np.column_stack([pos>>8, uv[:,0], pos&255, uv[:,1]]).astype(np.uint8)


class Ciclo:
    """Acumular los tres niveles en una sola textura, sin imágenes externas."""
    def __init__(self, p):
        self.p = p
        self.n = 0
        self.datos = []
        self.cajas = []

    def __call__(self, lod, vert, anclas, attr, agregar):
        assert lod == len(self.datos)
        clave = np.column_stack([np.arange(len(vert))+self.n, anclas>=TINTE])
        attr['_ANDAR'] = agregar(clave.astype('<f4'), 'VEC2')
        self.n += len(vert)
        fotogramas, puntos = [], []
        for j in range(FOTOGRAMAS+1):
            t = j/FOTOGRAMAS if j<FOTOGRAMAS else None
            m = posar(self.p, vert, anclas, t)
            if abs(m[:,1].min())>1e-5 or not np.isfinite(m).all():
                raise ValueError(f'Apoyo incorrecto {self.p.id} nivel {lod} fotograma {j}')
            puntos.append([m[:,:3].min(0), m[:,:3].max(0)])
            fotogramas.append(empaquetar(m[:,:3]-vert[:,:3], m[:,3:6]))
        pts = np.array(puntos)
        self.cajas.append([pts[:,0].min(0), pts[:,1].max(0)])
        self.datos.append(np.array(fotogramas))

    def guardar(self, carpeta):
        if len(self.datos)!=3:
            raise ValueError('Faltan niveles de detalle')
        raw = np.concatenate(self.datos, axis=1).tobytes()
        raw += bytes(-len(raw)%(4*ANCHO))
        archivo = Path(carpeta)/(self.p.id+'.bin')
        archivo.write_bytes(raw)
        return dict(archivo=archivo.name, bytes=len(raw), ancho=ANCHO, alto=len(raw)//(4*ANCHO),
                    vertices=self.n, fotogramas=FOTOGRAMAS, quieto=FOTOGRAMAS, rango=RANGO,
                    zancada=round(ZANCADA*self.p.escala,6), limites=np.round(self.cajas,5).tolist())
