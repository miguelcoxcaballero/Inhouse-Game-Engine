"""Cabeza modelada por secciones y volúmenes pequeños, sin fotografías."""
from math import sin, cos, pi
import numpy as np
from forma import CERO, lineal
from personas import tono


def _ovalo(m, centro, radios, color, mat=53, giro=CERO, k=7):
    x, y, z = radios
    m.torno(centro, [(y*sin(t), x*cos(t), z*cos(t)) for t in (-1.25, -.45, .45, 1.25)],
            color, mat, k=k, r=giro)


def _secciones(p):
    # De la barbilla al parietal. El maxilar se estrecha hacia la barbilla.
    ancho = .94 if p.hombros < .18 else 1.035
    forma = [(1.513, .024, .023, .056), (1.523, .041, .049, .037),
             (1.541, .056, .07, .018), (1.558, .062, .082, .009),
             (1.578, .067, .09, .002), (1.604, .074, .1, -.008),
             (1.618, .075, .1, -.009), (1.637, .074, .098, -.011),
             (1.652, .075, .104, -.011), (1.671, .076, .105, -.013),
             (1.699, .076, .099, -.014), (1.728, .063, .083, -.014),
             (1.745, .04, .056, -.013), (1.751, .021, .034, -.016)]
    return [(y, x*ancho, z, dz) for y,x,z,dz in forma]


def _craneo(m, p):
    forma = _secciones(p)
    ancho = .94 if p.hombros < .18 else 1.035
    k = 10 if m.n else 24
    if m.n:
        forma = [forma[i] for i in (0, 3, 5, 9, 11, 13)]
    filas = []
    for y, rx, rz, z0 in forma:
        fila = []
        for j in range(k):
            a = 2*pi*j/k
            x = rx*sin(a)
            c = cos(a)
            z = z0+rz*c
            if c > 0:
                # Aplanamiento frontal y modelado de pómulos, cejas y órbitas.
                z += rz*.215*c*(1-c*c)
                d = abs(x)
                for u,v,dx,dy,pico in [(.037,1.598,.026,.015,.006),
                        (.032,1.633,.019,.012,-.0046), (.028,1.653,.022,.009,.002),
                        (0,1.546,.014,.01,-.001)]:
                    z += pico*np.exp(-((d-u)/dx)**2-((v-y)/dy)**2)
            fila.append((x, y, z))
        filas.append(fila)
    m.superficie(filas, p.piel, 53, True)
    if m.n:
        return
    for i in (-1, 1):
        # Cartílago de la oreja con hendidura interior y lóbulo.
        _ovalo(m, (i*.074*ancho, 1.611, -.003), (.014, .029, .018), p.piel,
               giro=(.125, 0, -.13*i), k=6)
        _ovalo(m, (i*.079*ancho, 1.614, .005), (.008, .016, .011), tono(p.piel,.63), k=5)
    m.torno(CERO, [(1.579, .01, .006, 0, .093), (1.588, .016, .015, 0, .093),
            (1.596, .012, .015, 0, .099), (1.606, .010, .013, 0, .097),
            (1.634, .008, .01, 0, .088), (1.65, .009, .008, 0, .084)],
            p.piel, 53, 9)
    for i in (-1, 1):
        _ovalo(m, (.007*i, 1.587, .104), (.0031, .0019, .0021), tono(p.piel,.21), k=5)


def _ojos(m, p):
    if m.n:
        return
    sombra = '44362f' if p.peinado in ('canas', 'ondulado') else p.pelo
    for i in (-1, 1):
        with m.grupo((.031*i, 1.631, .0805), (0, .339*i, .024*i)):
            _ovalo(m, (0, .0001, .0011), (.0145, .0062, .0044), tono(p.piel,.55), k=6)
            _ovalo(m, (0, -.0002, .0026), (.0131, .0045, .0041), 'e0d2bd', k=6)
            _ovalo(m, (0, .0003, .0055), (.0043, .00442, .0026), '312826', k=6)
            m.tubo([(-.012*i, .0007, .005), (-.004*i, .0049, .006), (.006*i, .0047, .005),
                    (.013*i, .001, .0031)], .00135, tono(sombra,.85), 54, 4)
            m.tubo([(-.016*i,.016,-.0004), (-.004*i,.019,.0054),
                    (.009*i,.0195,.0044), (.018*i,.015,.0003)], .0032,
                    tono(sombra,1.13), 54, 5)
    labios = lineal(p.piel)*[.79,.477,.523]
    m.tubo([(-.022,1.557,.088), (-.009,1.555,.0914), (0,1.554,.0929),
            (.009,1.555,.0914), (.022,1.557,.088)], .0032, labios, 53, 5)
    m.tubo([(-.021,1.557,.089), (0,1.555,.095), (.021,1.557,.089)],
           .0009, tono(p.piel,.21), 53, 4)
    if p.extra == 'gafas':
        m.barra((-.013, 1.636, .103), (.013, 1.636, .103), .0018, '4b4039', 7, 5)
        for i in (-1, 1):
            m.barra((i*.065, 1.641, .085), (i*.077, 1.632, -.015), .0027, '473932', 7, 5)
            with m.grupo((i*.036, 1.629, .097), (0, i*.25, 0)):
                borde = [(.027*sin(t), .017*cos(t), 0) for t in np.arange(13)*pi/6]
                m.tubo(borde, .0022, '403732', 7, 4, tapas=False)
    if p.extra=='barba':
        for i in (-1, 1):
            m.tubo([(i*.061, 1.584, .047), (i*.053, 1.546, .057), (i*.031, 1.529, .074),
                    (i*.012, 1.519, .079), (0, 1.519, .078)], .011, p.pelo, 54, 7)
            m.tubo([(i*.028, 1.557, .086), (i*.015, 1.568, .093), (0, 1.571, .094)],
                   .0047, p.pelo, 54, 5)


def _pelo(m, p):
    n = m.n
    estilo = p.peinado
    k = 10 if n else 20
    # El contorno de nacimiento cae hacia las sienes y la nuca.
    filas = []
    largo = estilo in ('largo', 'ondulado', 'rizado')
    yy, xx, zz, cc = np.array(_secciones(p)).T
    for nivel in ([0, .39, .79, 1.] if n else [0, .056, .244, .458, .694, .861, 1.]):
        fila = []
        for j in range(k):
            a = 2*pi*j/k
            c, s = cos(a), sin(a)
            frente = 1.619+.071*c+.015*np.exp(-(c/.46)**2)+.006*sin(3*a+.3)
            frente -= .024*np.exp(-((c-.265)/.112)**2)
            if estilo in ('corto', 'largo', 'ondulado', 'mono'):
                frente += .018*s*max(c,0)+.006*sin(8*a+1)*max(c,0)
            if estilo=='canas':
                frente += .034*max(0,c)
            altura = 1.765 if estilo in ('canas', 'rapado') else 1.779
            y = frente + (altura-frente)*nivel
            if y>1.685:
                # Mantener holgura incluso sobre los triángulos de la coronilla.
                u = 1.685 + (y-1.685)*(.066/(altura-1.685))
            else:
                u = y
            margen = (.017 if n else .008) + (.006 if largo else 0)
            margen += .002*sin(a*5+nivel*6)
            if nivel==0 and not n:
                margen = -.004
            rx = np.interp(u, yy, xx)+margen
            rz = np.interp(u, yy, zz)+margen
            centro = np.interp(u, yy, cc)
            fila.append((s*rx, y, centro + rz*c*(1+.215*s*s*max(0,c))))
        filas.append(fila)
    m.superficie(filas, p.pelo, 54, (False, True))
    if estilo == 'largo':
        m.torno((0, 0, -.066), [(1.31, .092, .035, .012, -.091), (1.406, .139, .060, .003, -.06),
                (1.514, .121, .075, 0, -.009), (1.615, .099, .072), (1.684, .078, .058)],
                p.pelo, 54, 6 if n else 13)
        for i in (-1, 1):
            m.torno((.078*i, 0, 0), [(1.374, .016, .019, i*.023, .076),
                    (1.437, .043, .043, i*.014, .049), (1.563, .034, .065, i*.013, -.004),
                    (1.65, .027, .059)], tono(p.pelo, 1.14), 54, 5 if n else 9)
    if estilo in ('mono', 'cola'):
        _ovalo(m, (0, 1.719 if estilo=='mono' else 1.639, -.109),
                (.064, .061, .061), p.pelo, 54, k=6 if n else 11)
        if estilo=='cola':
            m.torno(CERO, [(1.371, .016, .022, .027, -.179), (1.465, .039, .043, .025, -.149),
                    (1.569, .041, .045, -.006, -.134), (1.649, .035, .035, 0, -.131)],
                    p.pelo, 54, 5 if n else 11)
            if not n:
                m.barra((0,1.625,-.104),(0,1.626,-.143),.044,'9b6645',51,9)
    if estilo in ('rizado', 'ondulado'):
        for j in range(5 if n else 12):
            a = (j+.5)*2*pi/(5 if n else 12)
            y = 1.661+.049*cos(a) + .008*sin(3*a)
            _ovalo(m, (.084*sin(a), y, -.012+.096*cos(a)), (.041, .056, .049),
                   tono(p.pelo, .87+.23*cos(5*a)), 54, k=4 if n else 6)
        _ovalo(m, (.012, 1.736, -.008), (.096, .064, .112), p.pelo, 54, k=6 if n else 12)
    if estilo in ('gorra', 'gorro'):
        gorra = estilo == 'gorra'
        c = '2a313d' if gorra else '444343'
        m.torno((0, 0, -.009), [(1.662, .096, .128), (1.694, .102, .129),
                (1.758, .091, .114), (1.791, .046, .069), (1.797,.012,.02)],
                c, 51 if gorra else 55, 9 if n else 16, tapas=(False,True))
        if gorra:
            _ovalo(m, (0, 1.677, .108), (.099, .008, .084), c, 51, (.11,0,0), 6 if n else 12)
        else:
            m.torno(CERO, [(1.663, .093, .119), (1.678,.101,.122),
                    (1.705, .099,.122), (1.716,.095,.117)], '525453', 55, 7 if n else 17)
    if not n and estilo in ('corto', 'largo', 'ondulado', 'mono'):
        for j in range(4):
            _ovalo(m, (-.038+.018*j, 1.701+.012*j, .077-.004*j),
                   (.043, .013, .023), tono(p.pelo, 1.07+j*.08), 54,
                   (.24,.22,.48), 7)


def cabeza(m, p):
    _craneo(m, p)
    _ojos(m, p)
    _pelo(m, p)
