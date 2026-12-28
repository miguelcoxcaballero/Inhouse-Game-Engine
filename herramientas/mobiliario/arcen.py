"""Balizamiento de carretera. Tramos de barrera repetibles de cuatro metros."""
from math import cos, sin, pi
import numpy as np
from forma import CERO
from recogida import GOMA, NEGRO, ZINC

POSTE = '999fa0'
PLATA = 'cfd2d1'
BLANCO = 'fffef6'
AMBAR = 'ffb51c'
NARANJA = 'f2691a'
AZUL = '164786'
ASFALTO = '787975'


def hito(m):
    n = m.n
    # Perfil hueco con dos caras planas y cantos abombados. La banda negra
    # sube en diagonal. Las dos caras tienen catadióptricos de distinto color.
    k = (12, 8, 2)[n]
    corte = []
    for lado in (1, -1):
        for i in range(k+1):
            t = pi*i/k
            corte.append((lado*(.041+.019*sin(t)), .028*lado*cos(t)))

    def banda(perfil, color, mat):
        filas = [[(x*s, h+a*x, z*s) for x, z in corte] for h, s, a in perfil]
        m.superficie(filas, color, mat, False, suave=not n)

    if n == 2:
        m.caja((0, .52, 0), (.119, 1.04, .054), BLANCO, 16)
        m.caja((0, .834, 0), (.121, .225, .057), NEGRO, 0, r=(0, 0, -.177))
        m.caja((0, .826, .032), (.053, .129, .01), AMBAR, 7)
        m.parche((0, .55, .028), (.079, .13), 38)
        return
    m.perfil(CERO, [(0, .19, .134, .021), (.024, .189, .131, .021),
                    (.058, .143, .075, .016)], 'ada797', 5, 1 if n else 3)
    banda([(.036, 1, 0), (.068, 1, 0), (.713, 1, -.28)], BLANCO, 16)
    banda([(.713, 1.001, -.28), (.942, 1.001, -.28)], '232324', 0)
    banda([(.942, 1, -.28), (1.029, 1, 0), (1.04, .97, 0)], BLANCO, 0)
    m.caja((0, 1.04, 0), (.119, .009, .055), 'efede2', 0, 0 if n else .004)
    m.caja((0, .826, .029), (.059, .132, .01), 'c28112', 1, 0 if n else .004)
    m.parche((0, .826, .0343), (.052, .124), 22, AMBAR)
    for i in (-1, 1):
        m.parche((0, .557, .0284*i), (.082, .128), 38, r=(0, (i-1)*pi/2, 0))
        h = .826+.047*i
        m.barra((0, h, -.027), (0, h, -.035), .027, 'd5d6d1', 7, 9 if n else 20)
        m.barra((.046*i, .023, .039), (.046*i, .047, .039), .008, POSTE, 4, 8)
        m.barra((.046*i, .044, .039), (.046*i, .056, .039), .006, ZINC, 18, 8)
        if not n:
            m.barra((0, h, -.035), (0, h, -.0358), .024, BLANCO, 22, 24)
            for y in (.094, .171, .681, .975):
                m.barra((0, y, .028*i), (0, y, .031*i), .0045, '8a857a', 18, 8)
            m.barra((.056*i, .093, 0), (.065*i, .093, 0), .009, 'b1b1aa', 4, 8, bisel=.002)
    if n:
        return
    for j in range(10):
        y = .773+j*.01165
        m.caja((0, y, .0345), (.051, .001, .0006), 'ffcd3c', 7)
    for i in (-1, 1):
        for j in (-1, 1):
            m.barra((.065*i, .02, .04*j), (.065*i, .041, .04*j), .009, POSTE, 18, 8)
            m.barra((.065*i, .04, .04*j), (.065*i, .047, .04*j), .006, ZINC, 4, 6)


def sos(m):
    n = m.n
    q = 0 if n else .014
    m.caja((0, .057, 0), (.5, .114, .442), 'c4bcb0', 5, q)
    m.caja((0, 1.018, 0), (.318, 1.828, .22), NARANJA, 16, q*2.7, k=3)
    if n == 2:
        for i in (-1, 1):
            m.parche((0, 1.738, .111*i), (.299, .314), 39, r=(0, (i-1)*pi/2, 0))
        m.caja((0, 1.2, .119), (.24, .425, .04), NEGRO, 1)
        m.caja((0, .978, 0), (.322, .056, .223), BLANCO, 7)
        return
    m.caja((0, .149, 0), (.373, .075, .271), NEGRO, 2, q)
    m.caja((0, 1.931, 0), (.328, .048, .23), '303338', 2, q)
    for i in (-1, 1):
        with m.grupo(r=(0, pi*(i-1)/2, 0)):
            m.caja((0, 1.73, .111), (.318, .346, .014), AZUL, 7, q*.36)
            m.parche((0, 1.73, .1187), (.311, .339), 39)
            m.caja((.159, 1.728, 0), (.012, .346, .224), AZUL, 7)
            m.parche((.1653, 1.728, 0), (.217, .263), 39, r=(0, pi/2, 0))
            m.caja((0, .905, .11), (.286, .061, .003), BLANCO, 7)
            m.caja((.159, .905, 0), (.003, .061, .154), BLANCO, 7)
        for j in (-1, 1):
            m.barra((i*.169, .104, j*.146), (i*.169, .14, j*.146),
                    .014, ZINC, 18, 6 if n else 10)
    m.caja((0, 1.233, .123), (.256, .482, .049), NEGRO, 2, q)
    m.caja((0, 1.231, .149), (.232, .444, .009), '777771', 1, q*.32)
    m.parche((0, 1.361, .154), (.176, .134), 15, '656664')
    m.parche((0, 1.219, .154), (.176, .132), 40)
    m.barra((0, 1.082, .147), (0, 1.082, .173), .047, GOMA, 2, 12 if n else 24)
    m.barra((0, 1.082, .17), (0, 1.082, .183), .036, 'ed3320', 7,
            11 if n else 28, bisel=0 if n else .004)
    m.caja((0, 1.47, .157), (.294, .014, .124), 'cf4815', 1, q*.32, r=(.092, 0, 0))
    for i in (-1, 1):
        m.barra((.078*i, 1.082, .152), (.078*i, 1.082, .159), .009, ZINC, 4, 9)
    if n:
        return
    for i in (-1, 1):
        m.caja((.139*i, 1.341, .139), (.011, .259, .07), 'e15818', 1, .003)
        for j in (-1, 1):
            m.barra((i*.103, 1.225+j*.204, .15), (i*.103, 1.225+j*.204, .157),
                    .005, PLATA, 4, 7)
        m.caja((.098*i, .514, -.111), (.019, .603, .017), 'd15622', 1, .004)
        for y in (.285, .74):
            m.barra((i*.098, y, -.113), (i*.098, y, -.128), .012, ZINC, 4, 8)
    m.parche((0, .772, .111), (.121, .083), 14)
    for y in (.235, .274, .313, .352):
        m.caja((0, y, .112), (.158, .009, .011), 'b94616', 6, .003)
    m.barra((0, 1.948, 0), (0, 1.992, 0), .039, GOMA, 2, 18, bisel=.007)
    m.barra((0, 1.98, 0), (-.03, 2.269, 0), .005, NEGRO, 2, 8)
    m.barra((-.029, 2.25, 0), (-.031, 2.274, 0), .007, GOMA, 2, 8)


def panel_curva(m):
    n = m.n
    # Panel direccional de tres puntas. Se puede invertir el eje U del
    # parche si la curva exige orientar las puntas hacia el lado contrario.
    m.caja((0, 1.268, 0), (1.613, .422, .043), 'dbdcd7', 4, .012 if not n else 0)
    m.parche((0, 1.268, .022), (1.59, .408), 41)
    for i in (-1, 1):
        x = i*.53
        if n == 2:
            m.caja((x, .733, -.081), (.062, 1.466, .073), ZINC, 4)
            continue
        m.barra((x, 0, -.085), (x, .062, -.085), .109, 'afa698', 5, 8 if n else 16)
        m.caja((x, .75, -.085), (.066, 1.438, .084), POSTE, 4, .005 if not n else 0)
        m.caja((x, 1.466, -.085), (.067, .026, .085), '939596', 4)
        for h in (1.14, 1.403):
            m.caja((x, h, -.085), (.095, .061, .112), ZINC, 4, .008 if not n else 0)
            for j in (-1, 1):
                u = x+j*.066
                m.caja((u, h, -.042), (.055, .061, .027), POSTE, 4)
                m.barra((u, h, -.056), (u, h, -.069), .01, PLATA, 4, 6 if n else 9)
                if not n:
                    m.barra((u, h, -.054), (u, h, -.059), .016, '999a90', 18, 12)
                    m.barra((u, h, -.064), (u, h, -.073), .006, POSTE, 4, 8)
        m.caja((0, 1.27+.132*i, -.029), (1.524, .036, .015), ZINC, 4, .004 if not n else 0)
        if not n:
            for j in (-1, 1):
                m.barra((x+.029*j, .023, -.085), (x+.029*j, .09, -.085), .017, ZINC, 18, 9)
            m.caja((x, .141, -.045), (.049, .095, .006), '948576', 18, .002)
    if n<2:
        m.parche((0, 1.263, -.022), (.142, .103), 14, r=(0, pi, 0))


def _onda(m, a, b, delta, color, mat):
    """Perfil en W de 310 mm. Dos pieles, nervios y cantos de chapa."""
    if m.n:
        yz = [(-.155, 0), (-.1, .083), (-.061, .082), (0, .009),
              (.061, .082), (.1, .083), (.155, 0)]
    else:
        yz = [(-.155, .009), (-.144, .003), (-.135, .006), (-.103, .077),
              (-.095, .083), (-.063, .083), (-.055, .077), (-.014, .011),
              (-.007, .007), (.007, .007), (.014, .011), (.055, .077),
              (.063, .083), (.095, .083), (.103, .077), (.135, .006),
              (.144, .003), (.155, .009)]
    pared = .005 if m.n else .0035
    def vert(x, p, k=0):
        return [x, .59+p[0], delta+p[1]+k]
    def franja(p, q, k, l):
        i, j, h, g = vert(a, p, k), vert(b, p, k), vert(b, q, l), vert(a, q, l)
        norm = np.cross(np.subtract(j, i), np.subtract(g, i))
        u, v = .5-p[0]*2.7, .5-q[0]*2.7
        m.pieza([i, j, h, g], [norm]*4, [(0, u), (1, u), (1, v), (0, v)],
                [0, 1, 2, 0, 2, 3], color, mat)
    for p, q in zip(yz, yz[1:]):
        franja(p, q, 0, 0)
        franja(q, p, -pared, -pared)
        if m.n < 2:
            for x, lado in ((a, -1), (b, 1)):
                puntos = [vert(x, p, -pared), vert(x, q, -pared), vert(x, q), vert(x, p)]
                m.pieza(puntos[::lado], [(lado, 0, 0)]*4, [(0, 0), (1, 0), (1, 1), (0, 1)],
                        [0, 1, 2, 0, 2, 3], color, mat)
    if m.n < 2:
        franja(yz[0], yz[0], -pared, 0)
        franja(yz[-1], yz[-1], 0, -pared)


def bionda(m):
    n = m.n
    _onda(m, -2, 2, .041, ZINC, 4)
    if n == 2:
        for i in (-1, 1):
            m.caja((i, .37, -.083), (.116, .74, .153), POSTE, 4)
            m.caja((i, .62, -.006), (.08, .199, .114), POSTE, 4)
        return
    if not n:
        _onda(m, -.134, .134, .046, 'd4d7d4', 4)
    for i in (-1, 1):
        m.caja((i, .362, -.146), (.11, .724, .014), POSTE, 4, .005 if not n else 0)
        for j in (-1, 1):
            m.caja((i+j*.052, .362, -.091), (.012, .724, .116),
                   'a4a9a9', 18, .004 if not n else 0)
            m.caja((i, .59+.097*j, -.002), (.137, .013, .091),
                   POSTE, 4, .003 if not n else 0)
            if not n:
                m.barra((i+j*.069, .62, -.074), (i+j*.081, .62, -.074),
                        .023, 'dadad5', 4, 8)
                m.caja((i+j*.063, .59, -.016), (.015, .18, .146), POSTE, 4, .003)
        m.caja((i, .59, .019), (.114, .181, .032), ZINC, 4, .012 if not n else 0)
        m.barra((i, .59, .045), (i, .59, .062), .023, 'eeeeea', 4, 8 if n else 14)
        m.barra((i, .59, .061), (i, .59, .079), .017, 'aaaba5', 18, 6)
        for x in (.045, .101):
            for h in (.511, .669):
                if not n:
                    m.barra((i*x, h, .126), (i*x, h, .133), .02, POSTE, 18, 12)
                m.barra((i*x, h, .123), (i*x, h, .142), .014, PLATA, 4, 6 if n else 9)
        if not n:
            m.barra((i, .002, -.091), (i, .024, -.091), .14, 'a79788', 19, 14)
    # Catadióptrico ámbar y blanco visible de costado desde la calzada.
    m.caja((-1.0, .755, .063), (.048, .11, .122), NEGRO, 2, .01 if not n else 0)
    for i in (-1, 1):
        m.parche((-1.0+.025*i, .765, .063), (.102, .077), 22,
                 BLANCO if i<0 else AMBAR, (0, i*pi/2, 0))


def valla_cinegetica(m):
    n = m.n
    alambre = 'a4a29a'
    # El paso real es de tres metros. Un poste por tramo para poder repetirlo
    # sin doblar el ancho de los pilares en los empalmes.
    if n == 2:
        m.caja((-1.459, 1.04, 0), (.079, 2.08, .079), POSTE, 4)
        for y in (.16, .64, 1.26, 1.99):
            m.caja((0, y, .036), (3, .017, .017), alambre, 4)
        for x in (-.46, .54):
            m.caja((x, 1.07, .047), (.014, 1.875, .014), alambre, 4)
        return
    x = -1.459
    m.barra((x, 0, 0), (x, 2.076, 0), .039, POSTE, 4, 8 if n else 14)
    m.barra((x, 2.063, 0), (x, 2.092, 0), .041, '807f75', 18, 8 if n else 16)
    altos = [.072, .165, .273, .393, .516, .65, .799, .962, 1.141, 1.333, 1.548, 1.768, 2.001]
    if n:
        altos = [.072, .272, .491, .729, .965, 1.32, 1.639, 2.001]
    for j, y in enumerate(altos):
        grueso = j in (0, len(altos)-1)
        if n:
            m.caja((0, y, .041), (3, .01 if grueso else .006, .007), alambre, 4)
        else:
            m.barra((-1.5, y, .041), (1.5, y, .041), .0045 if grueso else .0026,
                    alambre, 4, 5, tapas=False)
        if not n or grueso:
            m.torno((x, y, 0), [(-.007, .042), (.007, .042)], '817971', 18,
                    6 if n else 9, tapas=False)
    for i in range(13 if n else 20):
        u = -1.315 + i*(3/13) if n else -1.39 + i*.15
        if n:
            m.caja((u, 1.036, .046), (.006, 1.923, .006), alambre, 4)
        else:
            puntos = [(u, y, .042 + .004*(-1)**j) for j, y in enumerate(altos)]
            m.tubo(puntos, .0027, POSTE, 4, k=4, lado=(1, 0, 0), tapas=False)
    m.barra((x, 0, 0), (x, .06, 0), .099, 'a59d89', 5, 9 if n else 14)
    for h in (.26, 1.865):
        m.barra((x-.037, h, .026), (x+.037, h, .026), .011, POSTE, 18, 6 if n else 8)
    if not n:
        for y in (.072, .65, 1.33, 2.001):
            for i in range(20):
                u = -1.39 + i*.15
                m.barra((u-.008, y, .041), (u+.008, y, .041), .0052,
                        '8b8074', 18, 4, tapas=False)
