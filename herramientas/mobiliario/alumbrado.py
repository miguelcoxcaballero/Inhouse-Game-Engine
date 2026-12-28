"""Luminarias y semáforo. El simulador decide sus estados y enciende cada foco."""
from math import pi, cos, sin
from forma import CERO
from acera import HIERRO, ARISTA
from recogida import GOMA, ZINC

POSTE = '899494'
BASCULA = '636c70'
FUNDICION = '344042'
DISCOS = [
    dict(color=nombre, centro=[0, y, .253], radio=.096)
    for nombre, y in (('rojo', 3.009), ('ambar', 2.719), ('verde', 2.429))
]
LUCES = dict(
    farol=[dict(color='calido', centro=[0,.202,.365], radio=.107)],
    farola=[dict(color='blanco', centro=[0, 8.202, 1.872], radio=.135)],
    farola_clasica=[dict(color='calido', centro=[0, 3.519, 0], radio=.16)],
    semaforo=DISCOS,
)


def placa(m, radio, color, k=16, base=0):
    """Pletina de anclaje y pernos con arandela."""
    with m.grupo((0, base, 0)):
        m.torno(CERO, [(0, radio), (.018, radio), (.022, radio*.946),
                        (.025, .74*radio)], color, 1, k)
        if not m.n:
            for i in range(4):
                with m.grupo(r=(0, pi/4+i*pi/2, 0)):
                    m.barra((0, .018, radio*.812), (0, .026, radio*.812),
                            .019, '686c6c', 4, 10, (False, True))
                    m.barra((0, .023, radio*.812), (0, .039, radio*.812),
                            .013, ZINC, 4, 6, (False, True))


def registro(m, r, h, color=ARISTA):
    with m.grupo((0, h, 0)):
        m.caja((0, 0, r*.977), (r*1.03, .306, .018), '262b2c', 6, .008)
        m.caja((0, 0, r*1.034), (r*.94, .294, .015), color, 1, .007)
        for i in (-1, 1):
            m.barra((0, i*.12, r*1.045), (0, i*.12, r*1.045+.014), .008, ZINC, 4, 6)
        m.parche((0, .037, r*1.034+.008), (r*.62, .052), 14)


def farola(m):
    n = m.n
    k = (20, 10, 5)[n]
    if n == 2:
        m.tubo([(0, 0, 0), (0, 7.68, 0), (0, 8.09, .166), (0, 8.26, .45),
                (0, 8.34, 1.78)], .057, POSTE, 1, 5, (1, 0, 0), (True, False))
        m.caja((0, 8.319, 1.837), (.378, .124, .866), BASCULA, 1)
        m.caja((0, 8.251, 1.891), (.323, .041, .664), 'eee9d9', 7)
        m.barra((0, 0, 0), (0, .5, 0), .139, BASCULA, 1, 6)
        return
    placa(m, .189, BASCULA, k)
    m.torno(CERO, [(.018, .125), (.05, .134), (.54, .117), (.613, .092),
                    (.67, .09), (7.625, .046)], POSTE, 4, k, tapas=False)
    m.torno(CERO, [(.027, .141), (.085, .141), (.094, .132)], BASCULA, 1, k, tapas=False)
    # Radio de curvatura del báculo de 62 cm.
    pasos = 5 if n else 13
    arco = [(0, 7.625+.62*sin(i*pi/2/pasos), .62*(1-cos(i*pi/2/pasos))) for i in range(pasos+1)]
    m.tubo(arco+[(0, 8.334, 1.54)], .0459, POSTE, 4, k, (1, 0, 0), False)
    m.barra((0, 8.315, 1.302), (0, 8.334, 1.491), .057, BASCULA, 4, k, (True, False))
    with m.grupo((0, 8.339, 1.84), (-.044, 0, 0)):
        m.torno(CERO, [(-.076, .182, .401), (-.044, .218, .459), (.008, .22, .451),
                       (.044, .204, .415), (.087, .122, .264)], BASCULA, 1, k, suave=False)
        m.torno((0, 0, .044), [(-.114, .148, .28), (-.1, .17, .337), (-.073, .173, .35)],
                'eee9d9', 7, k, tapas=(True, False))
        if not n:
            m.torno(CERO, [(-.028, .222, .46), (-.018, .222, .46)], HIERRO, 2, k, tapas=False)
            for i in (-1, 1):
                m.caja((.191*i, -.017, .015), (.061, .041, .158), POSTE, 4, .012)
            for i in range(7):
                m.caja((0, .09, .063*i-.189), (.192, .019, .025), POSTE, 4, .006)
            for i in (-1, 1):
                for j in range(5):
                    m.barra((i*.065, -.115, j*.086-.13), (i*.065, -.121, j*.086-.13), .036,
                            'dcdcd7', 7, 10)
    if not n:
        registro(m, .122, .319, POSTE)
        for y, rx in [(.624, .095), (3.865, .073), (7.586, .049)]:
            m.torno(CERO, [(y, rx), (y+.023, rx), (y+.029, rx-.003)], '717e82', 1, k, tapas=False)


def farola_clasica(m):
    n = m.n
    k = (22, 9, 5)[n]
    if n == 2:
        m.torno(CERO, [(0, .151), (.6, .102), (.779, .06), (3.18, .044)], FUNDICION, 6, k)
        m.torno(CERO, [(3.12, .077), (3.31, .155), (3.773, .213)], 'ebd3a2', 7, 6, tapas=False)
        m.torno(CERO, [(3.74, .247), (3.864, .154), (4.051, .012)], FUNDICION, 6, 6)
        return
    placa(m, .176, FUNDICION, k)
    m.torno(CERO, [(.023, .16), (.072, .16), (.099, .141), (.166, .132),
                    (.519, .099), (.624, .084), (.716, .1), (.769, .079),
                    (.796, .053), (2.792, .041), (2.883, .066), (2.936, .056)],
            FUNDICION, 6, k, tapas=False)
    m.torno(CERO, [(2.914, .054), (3.008, .039), (3.117, .064), (3.184, .138),
                    (3.212, .173), (3.244, .178)], FUNDICION, 6, k, tapas=(False, True))
    m.torno(CERO, [(3.239, .155), (3.754, .212)], 'f9e3b4', 7, 6, tapas=False, fase=pi/6)
    for j in range(6):
        with m.grupo(r=(0, j*pi/3+pi/6, 0)):
            m.tabla((0, 3.223, .155), (0, 3.77, .214), .024, .031, FUNDICION, 6)
    m.torno(CERO, [(3.731, .227), (3.774, .257), (3.791, .255), (3.818, .225),
                    (3.931, .08), (3.976, .053), (4.058, .009)], FUNDICION, 6, 6,
            fase=pi/6, suave=False)
    if not n:
        registro(m, .119, .331, FUNDICION)
        for j in range(10):
            a = pi*j/5
            with m.grupo(r=(0, a, 0)):
                m.tabla((0, .839, .053), (0, 2.79, .04), .012, .009, ARISTA, 6, .004)
                if j not in (0, 1, 9):
                    m.tabla((0, .131, .13), (0, .564, .095), .038, .024, ARISTA, 6, .01)
        for y, r in [(.106, .145), (.59, .094), (.718, .105), (.829, .068),
                     (2.808, .058), (2.873, .072), (3.1, .068), (3.184, .15)]:
            m.torno(CERO, [(y-.012, r-.012), (y, r), (y+.017, r), (y+.026, r-.012)],
                    ARISTA, 1, 14, tapas=False)
        for i in (-1, 1):
            m.tubo([(i*.043, 2.962, 0), (i*.122, 3.043, 0), (i*.143, 3.13, 0),
                    (i*.137, 3.169, 0), (i*.094, 3.183, 0)], .016, FUNDICION, 6, k=8)
        m.torno(CERO, [(3.93, .067), (3.942, .069), (3.958, .061)], '937951', 1, 12, tapas=False)
        m.torno(CERO, [(4.002, .022), (4.034, .032), (4.068, .024), (4.091, .009)],
                FUNDICION, 1, 12)


def visera(m):
    # Visera abierta por debajo. El canto se ve desde ambos lados del cruce.
    pasos = 6 if m.n else 17
    curva = [(-.226*pi + 1.452*pi*j/pasos) for j in range(pasos+1)]
    for lado in (-1, 1):
        p, n, uv, f = [], [], [], []
        for j, a in enumerate(curva):
            radio = .113 if m.n or lado == 1 else .109
            x, y = cos(a), sin(a)
            for k, z in enumerate([0, .068 + .104*(y+1)*.5]):
                p.append((radio*x, radio*y, z))
                n.append((x*lado, y*lado, 0))
                uv.append((j/pasos, k))
            if j:
                i = 2*j
                tri = [i-2, i, i+1, i-2, i+1, i-1]
                f.extend(tri if lado == 1 else tri[::-1])
        m.pieza(p, n, uv, f, '313a39' if lado == 1 else GOMA, 6)
    if not m.n:
        p, n, uv, f = [], [], [], []
        for j, a in enumerate(curva):
            for k, radio in enumerate([.109, .113]):
                p.append((radio*cos(a), radio*sin(a), .068+.104*(sin(a)+1)*.5))
                n.append((0, -.38, 1))
                uv.append((j/pasos, k))
            if j:
                i = 2*j
                f.extend((i-2, i-1, i+1, i-2, i+1, i))
        m.pieza(p, n, uv, f, '495352', 1)


def semaforo(m):
    n = m.n
    k = (20, 10, 5)[n]
    verde, caja, blanco = '326457', '253134', 'eae8d9'
    if n == 2:
        m.barra(CERO, (0, 3.088, 0), .057, verde, 6, 6)
        m.caja((0, 2.719, .107), (.494, 1.063, .112), blanco, 7)
        m.caja((0, 2.719, .191), (.433, .994, .085), caja, 6)
    else:
        placa(m, .148, verde, k)
        m.torno(CERO, [(.018, .107), (.102, .107), (.138, .071), (.181, .059),
                       (3.156, .059), (3.172, .043)], verde, 1, k, tapas=(False, True))
        if not n:
            registro(m, .06, .553, verde)
        # Una banda blanca rodea la placa negra. Pantalla y caja de conexiones van detrás.
        for z, w, h, color in [(.071, .51, 1.074, caja), (.083, .491, 1.054, blanco), (.094, .445, 1.009, '171c21')]:
            m.perfil((0, 2.719, z), [(-.008, w, h, .068), (.008, w, h, .068)],
                     color, 1, 1 if n else 4, r=(pi/2, 0, 0))
        m.caja((0, 2.719, .143), (.287, .917, .084), caja, 1, 0 if n else .027)
        for i in (-1, 1):
            m.caja((0, 2.719+i*.39, .03), (.161, .058, .108), HIERRO, 6)
            if not n:
                m.barra((-.089, 2.719+i*.39, .013), (.089, 2.719+i*.39, .013), .013, ZINC, 4, 8)
    for disco, color in zip(DISCOS, ('632623', '604725', '1d4738')):
        y = disco['centro'][1]
        if n == 2:
            m.barra((0, y, .23), (0, y, .244), .098, color, 7, 6, (False, True))
            continue
        with m.grupo((0, y, .215)):
            m.caja((0, 0, -.014), (.261, .27, .046), '354041', 6, 0 if n else .016)
            m.torno(CERO, [(-.01, .125), (.017, .125), (.023, .11), (.025, .098)],
                    GOMA, 2, k, (pi/2, 0, 0), False)
            m.torno(CERO, [(.014, .099), (.03, .097), (.035, .064)], color, 22,
                    k, (pi/2, 0, 0), (False, True))
            with m.grupo((0, 0, .018)):
                visera(m)
            if not n:
                for i in (-1, 1):
                    for j in (-1, 1):
                        m.barra((i*.108, j*.107, .006), (i*.108, j*.107, .012),
                                .007, '67736e', 4, 6)
    if not n:
        m.caja((0, 1.072, .077), (.113, .193, .084), 'dfac37', 0, .016)
        m.barra((0, 1.036, .107), (0, 1.036, .129), .037, HIERRO, 1, 16)
        m.barra((0, 1.036, .125), (0, 1.036, .139), .025, 'dfb349', 7, 16)
        m.parche((0, 1.117, .12), (.073, .045), 14)
