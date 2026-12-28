"""Conjunto de fundición y madera, papelera urbana y apoyos de calle."""
from math import cos, sin, pi
from forma import CERO
from recogida import NEGRO, ZINC, GOMA

HIERRO = '353e42'
ARISTA = '536063'
VERDE = '275e50'


def banco(m):
    n = m.n
    palos = ['a2653a', 'ad7036', 'b97a45', '9c643f', 'aa7041', 'bf8146', 'ad6938', 'ba7842']
    if n == 2:
        for i in (-1, 1):
            m.caja((i*.65, .21, 0), (.073, .42, .372), HIERRO, 6)
            m.tabla((i*.65, .365, -.161), (i*.65, .857, -.315), .068, .048, HIERRO, 6)
        for k in (0, 1):
            m.caja((0, .426, -.119+.245*k), (1.84, .047, .224), palos[k], 3)
            m.caja((0, .581+.169*k, -.211-.048*k), (1.84, .154, .048), palos[k+4], 3, r=(-.28, 0, 0))
        return
    piezas = [((0, .424+dy, .214-i*.098), (1.84, .041, .087), a)
              for i, (dy, a) in enumerate(((.008, .12), (.002, .035), (0, 0), (.002, -.045), (.01, -.09)))]
    piezas.extend([((0, .579+.117*k, -.219-.034*k), (1.84, .104, .04), -.282) for k in range(3)])
    for i, (p, dim, a) in enumerate(piezas):
        with m.grupo(p, (a, 0, 0)):
            m.caja(CERO, dim, palos[i], 3, 0 if n else .006, k=2)
            if not n:
                for l in (-1, 1):
                    m.parche((l*.9203, 0, 0), (dim[2]-.008, dim[1]-.008), 17, palos[i], (0, l*pi/2, 0))
                    with m.grupo((l*.65, 0, 0), (0 if i < 5 else pi/2, 0, 0)):
                        m.torno(CERO, [(.018, .013), (.022, .013), (.025, .009)], '83786a', 1, 8,
                                tapas=(False, True))
                        m.barra((0, .024, 0), (0, .0257, 0), .0045, NEGRO, 6, 6, (False, True))
    for l in (-1, 1):
        x = l*.65
        with m.grupo((x, 0, 0)):
            for i in (-1, 1):
                m.caja((0, .018, i*.201), (.131, .036, .145), HIERRO, 6, 0 if n else .01)
                m.tabla((0, .023, i*.209), (0, .372, i*.112), .071, .078, HIERRO, 6, 0 if n else .018)
                if not n:
                    for j in (-1, 1):
                        m.barra((j*.049, .029, i*.199), (j*.049, .045, i*.199), .013, '79746e', 4, 6)
                        m.tabla((j*.034, .065, i*.2), (j*.034, .297, i*.136),
                                .014, .029, ARISTA, 6, .004)
            m.tabla((0, .377, -.255), (0, .377, .239), .084, .054, HIERRO, 6, 0 if n else .012)
            m.tabla((0, .328, -.171), (0, .85, -.341), .066, .053, HIERRO, 6, 0 if n else .013)
            m.tabla((0, .346, .049), (0, .197, -.164), .035, .044, ARISTA, 6, 0 if n else .008)
            m.tubo([(0, .363, .187), (0, .452, .23), (0, .545, .223),
                    (0, .591, .196), (0, .631, .093), (0, .646, -.075), (0, .635, -.264)],
                   .026, HIERRO, 6, 6 if n else 11, (1, 0, 0))
            if not n:
                m.tabla((0, .646, .105), (0, .663, -.111), .065, .023, HIERRO, 6, .008)
    m.barra((-.667, .297, -.133), (.667, .297, -.133), .02, HIERRO, 6, 6 if n else 10)


def papelera(m):
    n = m.n
    if n == 2:
        m.torno(CERO, [(0, .091), (.258, .047), (.289, .163), (.801, .209),
                        (.837, .215), (.838, .175)], VERDE, 15, 7, tapas=(True, False))
        m.barra((0, .81, 0), (0, .834, 0), .179, GOMA, 2, 7, (False, True))
        return
    k = 16 if n else 34
    m.torno(CERO, [(0, .102), (.029, .104), (.055, .068), (.078, .041), (.351, .041)],
            HIERRO, 6, 10 if n else 20, suave=False)
    m.torno(CERO, [(.271, .153), (.292, .174), (.33, .174)], '214739', 6, k)
    m.torno(CERO, [(.317, .17), (.747, .199), (.781, .199)], VERDE, 15, k, tapas=False)
    m.torno(CERO, [(.753, .2), (.799, .216), (.824, .217), (.838, .205),
                    (.83, .179), (.791, .18)], VERDE, 7, k, tapas=False)
    m.torno(CERO, [(.815, .182), (.604, .163), (.523, .146)], GOMA, 2, k, tapas=(False, True))
    m.barra((0, .574, -.21), (0, .837, -.215), .039, HIERRO, 6, 8 if n else 14)
    if n:
        m.barra((-.166, .776, -.047), (.166, .776, -.047), .015, HIERRO, 6, 6)
        return
    m.torno(CERO, [(.392, .177), (.419, .181), (.432, .178)], '356b57', 0, 34, tapas=False)
    for j in range(8):
        with m.grupo(r=(0, (j+.5)*pi/4, 0)):
            m.tabla((0, .313, .169), (0, .757, .199), .018, .013, '39705b', 0, .004)
    for i in range(4):
        with m.grupo(r=(0, pi*i/2, 0)):
            m.barra((0, .019, .081), (0, .041, .081), .009, ZINC, 4, 6)
    for i in (-1, 1):
        m.barra((i*.18, .705, 0), (i*.205, .705, 0), .022, '858986', 4, 10)
        m.barra((i*.171, .791, -.049), (i*.171, .799, .003), .015, '5c635f', 1, 12)
    m.barra((-.175, .792, -.03), (.175, .792, -.03), .014, '797d7f', 1, 10)
    m.caja((0, .49, .187), (.091, .061, .016), VERDE, 0, .007, (.073, 0, 0))
    m.parche((0, .49, .196), (.078, .042), 14, r=(.073, 0, 0))


def bolardo(m):
    n = m.n
    if n == 2:
        m.torno(CERO, [(0, .079), (.093, .064), (.767, .051), (.867, .057), (.905, .034)],
                HIERRO, 6, 8)
        m.torno(CERO, [(.701, .055), (.776, .055)], 'e1e2db', 7, 8, tapas=False)
        return
    k = 12 if n else 28
    m.torno(CERO, [(0, .097), (.023, .097), (.031, .092), (.033, .071), (.098, .069),
                   (.124, .061), (.657, .052), (.674, .056), (.694, .056)], HIERRO, 6,
            k, tapas=(True, False))
    m.torno(CERO, [(.694, .054), (.776, .054)], 'eceee2', 7, k, tapas=False)
    m.torno(CERO, [(.775, .056), (.801, .056), (.82, .051),
                   (.862, .051), (.879, .046), (.891, .033), (.899, .016), (.901, .006)],
            HIERRO, 6, k, tapas=(False, True))
    m.torno(CERO, [(.686, .0562), (.695, .0562), (.697, .054)], ARISTA, 1, k, tapas=False)
    if n:
        return
    m.torno(CERO, [(.766, .054), (.775, .056), (.784, .0563)], ARISTA, 1, k, tapas=False)
    for i in range(4):
        with m.grupo(r=(0, (i+.5)*pi/2, 0)):
            m.barra((0, .027, .08), (0, .04, .08), .009, ZINC, 4, 6)
    for i in range(10):
        with m.grupo(r=(0, (i+.5)*pi/5, 0)):
            m.tabla((0, .153, .059), (0, .638, .052), .017, .007, ARISTA, 6, .003)
    m.parche((0, .547, .056), (.029, .04), 14, r=(-.018, 0, 0))


def horquilla(m):
    n = m.n
    k = [20, 10, 5][n]
    pasos = [10, 5, 1][n]
    def arco(l):
        a = l*pi/(pasos*2)
        return (.273+.113*cos(a), .7+.113*sin(a), 0)
    pts = [arco(l) for l in range(pasos+1)]
    m.tubo([(-.386, 0, 0)]+[(-x, y, z) for x, y, z in pts]+pts[::-1]+[(.386, 0, 0)],
           .027, 'b8c2c3', 4, k, tapas=False)
    if n == 2:
        m.tubo([(-.373, .286, 0), (.373, .286, 0)], .017, 'b8c2c3', 1, k, tapas=False)
        return
    m.barra((-.373, .286, 0), (.373, .286, 0), .017, 'bac1c2', 1, k, False)
    for i in (-1, 1):
        with m.grupo((.386*i, 0, 0)):
            m.torno(CERO, [(0, .077), (.012, .077), (.017, .068), (.019, .042), (.036, .029)],
                    '909a9d', 4, k, tapas=(True, False))
            m.torno(CERO, [(.59, .0275), (.647, .0275)], '255667', 7, k, tapas=False)
            if n:
                continue
            for j in range(3):
                with m.grupo(r=(0, j*pi/1.5, 0)):
                    m.barra((0, .012, .055), (0, .027, .055), .01, '78797c', 4, 6)
            m.barra((-i*.016, .286, 0), (-i*.038, .286, 0), .021, '778082', 4, k, (False, True))
            m.torno(CERO, [(.044, .0273), (.083, .0273)], '727c79', 18, k, tapas=False)
    if not n:
        m.parche((-.386, .62, .0278), (.024, .031), 14)
