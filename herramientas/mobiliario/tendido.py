"""Apoyos de media tensión sin cableado fijo. El vano va en el eje Z local."""
from math import pi
import numpy as np
from forma import CERO
from recogida import ZINC, NEGRO

GRIS = 'b7bab9'
HORMIGON = 'd1c9ba'
BASE = 'aea596'
ANGULO = '747c7c'
VIDRIO = '688c83'
CABLES = {
    'poste': [[-1.08, 8.86, 0], [0, 9.79, 0], [1.08, 8.86, 0]],
    'torre': [[-1.74, 10.77, 0], [1.74, 11.84, 0], [-1.74, 12.91, 0]],
}


def _aislador(m, p):
    with m.grupo(p):
        if m.n:
            m.barra((0, -.54, 0), (0, 0, 0), .078, VIDRIO, 7, 6)
            for h in (-.35, -.132):
                m.barra((0, h, 0), (0, h+.068, 0), .116, VIDRIO, 20, 6)
            return
        m.barra((0, -.568, 0), (0, -.014, 0), .045, '7b7f79', 18, 8)
        m.torno(CERO, [(-.468, .049), (-.424, .056), (-.071, .055), (-.052, .042)],
                VIDRIO, 7, 9)
        for j in range(5):
            y = -.451+j*.074
            m.torno((0, y, 0), [(0, .107), (.014, .116), (.032, .098), (.049, .053)],
                    '76978c' if j%2 else '557b70', 20, 9, tapas=(True, False))
        m.caja((0, -.055, 0), (.124, .085, .108), ZINC, 4)
        m.caja((0, .008, 0), (.094, .021, .13), ANGULO, 4)
        for x in (-.033, .033):
            m.barra((x, -.014, 0), (x, .03, 0), .012, ZINC, 4, 6)


def _placas(m, frente):
    m.caja((0, 2.45, frente), (.319, .351, .026), 'a49d83', 18, .008 if not m.n else 0)
    m.parche((0, 2.45, frente+.0135), (.303, .331), 23)
    m.caja((0, 1.975, frente+.01), (.272, .179, .036), ZINC, 4)
    m.parche((0, 1.975, frente+.0285), (.263, .168), 43)
    if not m.n:
        for i in (-1, 1):
            for y in (2.31, 2.59):
                m.barra((i*.126, y, frente+.012), (i*.126, y, frente+.02), .009, ZINC, 4, 5)


def poste(m):
    n = m.n
    if n == 2:
        m.caja((0, 4.65, 0), (.265, 9.3, .25), HORMIGON, 5)
        m.caja((0, 8.30, 0), (2.36, .116, .14), GRIS, 4)
        for x, y, z in CABLES['poste']:
            m.caja((x, y-.245, z), (.16, .55, .16), VIDRIO, 20)
        return
    m.caja((0, .121, 0), (.622, .242, .52), BASE, 5, 0 if n else .033)
    # Pilares de hormigón vibrado, con huecos para los peldaños y zapata.
    m.perfil(CERO, [(.19, .41, .322, .021), (1.42, .386, .304, .018),
                    (2.81, .343, .287, .016)], HORMIGON, 5, 1 if n else 2)
    if n:
        m.perfil(CERO, [(2.8, .343, .287, .016), (9.245, .196, .215, .015)],
                 HORMIGON, 5, k=1)
        for y in np.arange(3.12, 8.02, .44):
            m.parche((0, y, .1445-.00555*(y-2.8)), (.098, .203), 19, '534d42',
                     r=(-.00555, 0, 0))
    else:
        def ancho(y):
            return .343-.147*(y-2.8)/6.445
        def fondo(y):
            return .287-.072*(y-2.8)/6.445
        for i in (-1, 1):
            m.perfil(CERO, [(y, ancho(y)*.303, fondo(y), .013, i*ancho(y)*.347, 0)
                            for y in (2.8, 9.245)], HORMIGON, 5, k=2)
        for y in np.linspace(2.84, 9.16, 16):
            m.caja((0, y, 0), (ancho(y)*.445, .178, fondo(y)-.003), 'c7bfb0', 5, .036)
        for i in (-1, 1):
            m.barra((i*.124, .16, .087), (i*.124, .27, .087), .019, ANGULO, 18, 6)
    for i in (-1, 1):
        m.caja((0, 8.298, .146*i), (2.36, .098, .074), GRIS, 4, .012 if not n else 0)
        m.tabla((0, 7.486, .131*i), (i*.944, 8.276, .131*i), .07, .054,
                ANGULO, 18, .004 if not n else 0)
        m.caja((i*1.08, 8.327, 0), (.195, .031, .339), ZINC, 4)
        if not n:
            m.caja((0, 7.471, .124*i), (.27, .154, .045), GRIS, 4, .011)
            for x in (-.084, .084):
                for h in (7.475, 8.295):
                    m.barra((x, h, i*.119), (x, h, i*.207), .021, ZINC, 4, 6)
            m.tabla((.146*i, .044, -.171), (.133*i, 1.607, -.151), .019, .025, ANGULO, 18)
    m.caja((0, 9.241, 0), (.24, .056, .253), GRIS, 4, .012 if not n else 0)
    for p in CABLES['poste']:
        _aislador(m, p)
    _placas(m, .156)


def torre(m):
    n = m.n
    def radio(y):
        return max(.178, .921-.067*y)
    def esquina(x, y, z):
        return x*radio(y), y, z*radio(y)
    if n == 2:
        for i in (-1, 1):
            for j in (-1, 1):
                # Recortar la base inclinada al plano de apoyo.
                primero = len(m.partes)
                m.tabla(esquina(i, 0, j), esquina(i, 12.82, j), .098, .092, GRIS, 4)
                for bloque in m.partes[primero:]:
                    bloque[bloque[:, 1] < .01, 1] = 0
        for x, y, z in CABLES['torre']:
            m.caja((x*.453, y-.55, z), (2.15, .12, .227), GRIS, 4)
        return
    for i in (-1, 1):
        for j in (-1, 1):
            m.caja((i*.914, .147, j*.914), (.39, .294, .389), BASE, 5, .035 if not n else 0)
            m.tabla(esquina(i, .175, j), esquina(i, 12.819, j), .089, .098, GRIS, 4)
            if not n:
                m.tabla(esquina(i, .183, j), esquina(i, 10.822, j), .115, .022, ZINC, 4)
                for k in (-1, 1):
                    m.barra((i*.92+k*.102, .26, j*.917), (i*.92+k*.102, .329, j*.917),
                            .019, GRIS, 18, 6)
    alturas = [.27, 2.24, 4.05, 5.674, 7.039, 8.19, 9.27, 10.22, 11.29, 12.36]
    for j in range(4):
        with m.grupo(r=(0, j*pi/2, 0)):
            if n:
                for k in range(5):
                    a, b = alturas[2*k], alturas[min(2*k+2, 9)]
                    i = (-1)**k
                    m.tabla(esquina(i, a, 1), esquina(-i, b, 1), .065, .049, ANGULO, 4)
                continue
            for k, (a, b) in enumerate(zip(alturas, alturas[1:])):
                for i in (-1, 1):
                    paso = .041 if i < 0 else .015
                    x0, _, z0 = esquina(i, a, 1)
                    x1, _, z1 = esquina(-i, b, 1)
                    m.tabla((x0, a, z0+paso), (x1, b, z1+paso), .046, .016, ANGULO, 4)
                    m.caja((x0, a, z0+.048), (.114, .14, .013), GRIS, 18)
                    m.barra((x0, a, z0+.049), (x0, a, z0+.074), .012, ZINC, 4, 5)
                m.caja((0, b, radio(b)), (2*radio(b), .068, .04), ZINC, 4)
    for x, y, z in CABLES['torre']:
        m.caja((.453*x, y-.55, z), (2.15, .095, .249), GRIS, 4)
        m.tabla((0, y-1.233, 0), (x*.923, y-.55, 0), .082, .076, ANGULO, 4)
        # Travesaños que unen cada cruceta y su tirante con las cuatro patas.
        for h in (y-.55, y-1.233):
            m.caja((0, h, 0), (2*radio(h)+.05, .079, 2*radio(h)+.05), GRIS, 4)
        if not n:
            for j in (-1, 1):
                m.tabla(esquina(np.sign(x), y-.165, j), (.634*x, y-.564, j*.106),
                        .068, .037, GRIS, 4)
            m.caja((x, y-.504, z), (.198, .028, .226), ZINC, 4)
        _aislador(m, (x, y, z))
    m.caja((0, 12.821, 0), (.44, .049, .44), GRIS, 4)
    m.caja((0, 2.249, .798), (.372, .735, .014), GRIS, 18)
    _placas(m, .819)
