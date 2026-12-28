"""Linderos, mampostería y construcciones agrícolas en escala métrica."""
from math import sin, cos, pi, atan2, hypot
import numpy as np
from forma import CERO
from recogida import ZINC, NEGRO

PIEDRA = ['d5c8ae', 'c9bca1', 'beb6a4', 'bcb19b', 'd4c6a9', 'c7c1af', '978d7c']
TEJA = ['bc7550', 'b36748', 'b65e44', 'da8f60', '9c523e', 'c58661']
MADERA = ['795036', '926b4a', '825e47', '98664a', '806245']
PAJA = ['ffd06d', 'eab64d', 'edca84', 'd4a756', 'f6c465']


def coto(m):
    n = m.n
    # Pie de castaño, dos abrazaderas de chapa por la cara posterior.
    if n == 2:
        m.barra((0, 0, 0), (0, 1.63, 0), .052, '8a6344', 17, 5)
    else:
        m.torno(CERO, [(0, .071), (.138, .064), (.6, .057, .059, -.004, .003),
                        (1.36, .053), (1.66, .05), (1.68, .047)],
                '9c7854', 17, 9 if n else 17)
        m.barra((0, 0, 0), (0, .094, 0), .103, 'a6927d', 19, 8 if n else 16)
    m.caja((0, 1.441, .072), (.491, .358, .019), 'c2c3ba', 18, .007 if not n else 0)
    m.parche((0, 1.441, .082), (.476, .344), 42)
    # Marca auxiliar bicolor de segundo orden a media altura.
    m.caja((0, 1.084, .068), (.238, .184, .018), 'fdfcf4', 16, .006 if not n else 0)
    m.pieza([(-.114, .996, .0773), (.114, .996, .0773), (.114, 1.172, .0773)],
            [(0, 0, 1)]*3, [(0, 1), (1, 1), (1, 0)], [0, 1, 2], NEGRO, 1)
    if n == 2:
        return
    for j in (-1, 1):
        for x in (-.185, .185):
            h = 1.441+j*.118
            m.barra((x, h, .079), (x, h, .086), .0075, 'ccc7bd', 4, 6 if n else 10)
            if not n:
                m.barra((x, h, .058), (x, h, .037), .009, 'a4a092', 18, 8)
        m.caja((0, h, .054), (.427, .041, .016), '9d9c93', 4)
        if not n:
            m.barra((j*.071, 1.084, .065), (j*.071, 1.084, .082), .008, ZINC, 18, 8)
            m.tabla((j*.045, .05, -.018), (j*.039, 1.033, -.039), .011, .017,
                    '805636', 3, .003)
    for h in (1.084, 1.323, 1.559):
        m.torno((0, h, 0), [(-.016, .057), (.016, .057)], '999a93', 18,
                8 if n else 16, tapas=False)
        m.barra((0, h, -.051), (0, h, -.067), .011, ZINC, 18, 9)
        if not n:
            for i in (-1, 1):
                m.caja((i*.061, h, .026), (.017, .032, .065), '898983', 4, .005)
                m.barra((i*.051, h, .034), (i*.08, h, .034), .012, ZINC, 4, 6)


def _piedra(m, rng, pos, medida, color, inclinacion):
    """Poliedro irregular, de testas no paralelas y aristas melladas."""
    ancho, alto, fondo = medida
    filas = []
    ang = np.linspace(0, 2*pi, 9, endpoint=False)+rng.uniform(-.087, .087, 9)+.32
    rug = rng.uniform(.32, .63)
    cara = rng.uniform(-.19, .19)
    mat = 49 if rng.random() < .36 else 48
    for y, escala in [(-.55, .74), (-.28, 1.055), (.27, 1.045), (.53, .78)]:
        def vertice(a):
            f = lambda n: np.sign(n) * abs(n)**rug
            return [ancho*.5*(escala*f(sin(a))*rng.uniform(.85, 1.123)+y*cara),
                    alto*(y+rng.uniform(-.104, .104)),
                    fondo*.5*escala*f(cos(a))*rng.uniform(.905, 1.102)]
        filas.append([vertice(a) for a in ang])
    with m.grupo(pos, (rng.uniform(-.088, .088), rng.uniform(-.069, .069), inclinacion)):
        i0 = len(m.partes)
        if m.n:
            # Ocho vértices irregulares conservan el volumen al alejarse.
            m.caja(CERO, (ancho*.913, alto*.903, fondo*.944), color, mat)
            for bloque in m.partes[i0:]:
                a = bloque[:, :3] - np.array(pos)
                bloque[:, 0] += .053*ancho*np.sin(42*a[:, 1]+a[:, 2]*11+pos[0])
                bloque[:, 2] += .056*fondo*np.cos(32*a[:, 1]+a[:, 0]*16+pos[1])
                bloque[:, 1] += .047*alto*np.sin(a[:, 0]*17+pos[2])
        else:
            m.superficie(filas, color, mat, True, suave=False)
        for bloque in m.partes[i0:]:
            # Proyección textural independiente de la longitud del perímetro.
            xyz = bloque[:, :3] - np.array(pos)
            uv = xyz[:, [0, 1]]/.57 + np.array([.468, .523])
            uv[:, 1] = 1-uv[:, 1]
            uv += xyz[:, 2:3]*[.27, .134]
            bloque[:, 6:8] = (np.array([mat%8, mat//8]) + np.clip(uv, .047, .953))/8


def muro(m):
    # Tres metros de lindero. Ningún bloque se queda suspendido entre hiladas.
    n = m.n
    rng = np.random.default_rng(9127)
    if n == 2:
        m.caja((0, .473, 0), (3, .946, .397), 'cbba9e', 44)
        for i in range(6):
            h = rng.uniform(.151, .216)
            m.caja((-1.25+i*.5, .928+.5*h, 0), (.49, h, .438), rng.choice(PIEDRA), 19)
        return
    m.caja((0, .463, 0), (2.99, .926, .312), '827964', 44)
    primero = len(m.partes)
    for fila, (cuantos, altura, h) in enumerate([(7, .125, .241), (8, .36, .268),
                                               (9, .595, .218), (8, .814, .244),
                                               (11, 1.015, .204)]):
        cortes = np.linspace(-1.5, 1.5, cuantos+1)
        cortes[1:-1] += rng.uniform(-.099, .099, cuantos-1)
        for x, xx in zip(cortes, cortes[1:]):
            centro = (x+xx)/2
            espesor = .475-.012*fila if fila<4 else .487
            ancho = xx-x+.049 if fila else xx-x+.054
            coord = (centro, altura+rng.uniform(-.025, .025), rng.uniform(-.027, .027))
            _piedra(m, rng, coord, (ancho, h*rng.uniform(1.04, 1.24), espesor),
                    rng.choice(PIEDRA), rng.uniform(-.132, .132))
    # Pequeñas lajas encajadas en las juntas de ambas caras.
    for j in (-1, 1):
        for _ in range(7 if n else 17):
            _piedra(m, rng, (rng.uniform(-1.32, 1.32), rng.choice([.235, .487, .702, .919]), .199*j),
                    (rng.uniform(.137, .361), rng.uniform(.044, .111), rng.uniform(.076, .144)),
                    rng.choice(PIEDRA), rng.uniform(-.165, .165))
    for bloque in m.partes[primero:]:
        bloque[:, 0] = np.clip(bloque[:, 0], -1.5, 1.5)
        bloque[:, 1] = np.maximum(0, bloque[:, 1])


def paca(m):
    inicio = len(m.partes)
    _rollo(m)
    # La paja cede por su propio peso, dejando una franja de apoyo.
    for bloque in m.partes[inicio:]:
        bloque[:, 1] = np.maximum(0, bloque[:, 1]-.016)


def _rollo(m):
    n = m.n
    rng = np.random.default_rng(15231)
    # Bala de paja enrollada. La rotación coloca la testa en ±X.
    with m.grupo((0, .726, 0), (0, 0, -pi/2)):
        if n == 2:
            m.torno(CERO, [(-.615, .726), (.615, .726)], PAJA[0], 46, 12)
            return
        k = 20 if n else 40
        corte = [(-.626, .645), (-.596, .704), (-.529, .726), (.529, .726),
                 (.596, .704), (.626, .645)]
        m.torno(CERO, corte, 'f2c774', 45, k, tapas=False)
        for j in (-1, 1):
            m.torno(CERO, [(j*.608, .684), (j*.628, .674)][::j], 'e8bd6a', 46, k)
            u = j*.338
            m.torno(CERO, [(u-.012, .729), (u+.012, .73)], 'b28b49', 3,
                    k, tapas=False)
            if not n:
                m.torno(CERO, [(u-.003, .731), (u+.003, .731)], 'f4deaa', 1,
                        k, tapas=False)
                m.barra((0, j*.625, 0), (0, j*.638, 0), .056, 'b88d47', 46, 14)
        if n:
            return
        for j in (-1, 1):
            for _ in range(110):
                a = rng.uniform(0, pi*2)
                r = rng.uniform(.06, .672)
                x, z = r*sin(a), r*cos(a)
                largo = rng.uniform(.015, .115)
                v = a+rng.uniform(-.89, .89)
                m.barra((x, j*.626, z), (x+largo*cos(v), j*rng.uniform(.63, .649), z-largo*sin(v)),
                        rng.uniform(.0015, .0043), rng.choice(PAJA), 45, 3, tapas=False)
        for _ in range(214):
            a = rng.uniform(0, pi*2)
            v = rng.uniform(-.58, .58)
            dx = rng.uniform(-.106, .106)
            b = a + rng.uniform(-.069, .069)
            if sin(a) > .91 or sin(b) > .91:
                continue
            m.barra((.709*sin(a), v, .709*cos(a)), (.752*sin(b), v+dx, .752*cos(b)),
                    rng.uniform(.0017, .0038), rng.choice(PAJA), 45, 3, tapas=False)


def caseta(m):
    n = m.n
    estuco = 'ebdfc6'
    cornisa = '815841'
    sombra = '332d26'
    for i in (-1, 1):
        m.pieza([(-1.73*i, 2.268, 1.424*i), (1.73*i, 2.268, 1.424*i), (0, 3.018, 1.424*i)],
                [(0, 0, i)]*3, [(0, .38), (1, .38), (.5, .04)], [0, 1, 2], estuco, 5)
    m.caja((0, 1.142, 0), (3.46, 2.284, 2.847), estuco, 5)
    m.caja((0, .181, 0), (3.525, .362, 2.918), 'bbad94', 44)
    # Dos faldones de teja curva sobre pares de madera.
    largo = hypot(1.93, .828)
    for i in (-1, 1):
        with m.grupo((.957*i, 2.636, 0), (0, 0, -i*atan2(.828, 1.93))):
            m.caja(CERO, (largo, .128, 3.275), cornisa, 3)
            m.parche((0, .065, 0), (3.272, largo), 47, 'db815d',
                     r=(-pi/2, 0, i*pi/2))
            if n==2:
                continue
            for j in (-1, 1):
                m.caja((0, -.025, 1.613*j), (largo+.033, .148, .092),
                       'a65335', 47)
            if not n:
                for j, z in enumerate(np.linspace(-1.57, 1.57, 21)):
                    radio = .067+.002*(j%3)
                    m.barra((-largo/2, .06, z), (largo/2, .06, z), radio, TEJA[(j+2*i)%5],
                            47, k=7, tapas=True)
                    m.barra((i*(largo/2-.022), .063, z), (i*(largo/2+.005), .063, z),
                            radio*.71, '603d2c', 18, k=7)
            for k, z in enumerate(np.linspace(-1.511, 1.511, 9)):
                m.caja((i*.887, -.091, z), (.318, .138, .109), MADERA[k%5], 3)
    m.caja((-.443, 1.024, 1.471), (1.26, 2.048, .095), sombra, 16)
    m.caja((-.443, 1.012, 1.529), (1.102, 1.94, .036), '976748', 17)
    m.caja((1.738, 1.45, .214), (.041, .634, .879), sombra, 1)
    if n==2:
        return
    m.barra((0, 3.101, -1.68), (0, 3.101, 1.68), .114, 'c66c49', 47, 6 if n else 11)
    m.caja((-.454, 2.09, 1.491), (1.534, .184, .21), 'b8a790', 19, .013 if not n else 0)
    m.caja((-.444, .047, 1.573), (1.388, .094, .39), 'bcaf9c', 5)
    for i in (-1, 1):
        m.caja((-.443+i*.589, 1.025, 1.522), (.093, 1.955, .088), '71513b', 3)
        m.caja((-.443, 1.016+i*.612, 1.567), (1.068, .119, .048), '734e37', 3)
        m.caja((1.744, 1.45+i*.347, .214), (.133, .079, 1.081), 'b1a386', 5)
    m.tabla((-.952, .447, 1.569), (.033, 1.575, 1.569), .106, .036, MADERA[3], 3)
    for k in range(6):
        z = -.16+k*.146
        m.barra((1.772, 1.121, z), (1.772, 1.782, z), .017, '333634', 18, 5 if n else 8)
    m.caja((1.779, 1.413, .216), (.033, .036, .956), '363834', 18)
    # Ventilación en el hastial y ventana de cuarterones sobre el lateral.
    m.caja((0, 2.554, 1.435), (.397, .252, .049), sombra, 2)
    m.parche((0, 2.554, 1.461), (.38, .216), 24, 'a49779')
    m.caja((1.755, 1.439, .206), (.022, .546, .789), '536364', 20)
    if n:
        return
    for i in range(8):
        x = -.908+i*.133
        m.caja((x, 1.029, 1.549), (.128, 1.935-.016*(i%3), .018),
               MADERA[(i*3)%5], 3 if i%2 else 17, .006, r=(0, 0, .002))
    for j in (-1, 1):
        h = 1.016+j*.612
        m.barra((-1.026, h-.088, 1.589), (-1.026, h+.085, 1.589),
                .024, '58534d', 18, 8)
        m.caja((-.795, h, 1.596), (.477, .058, .017), '413d35', 18, .004)
        for u in (-.927, -.78, -.613):
            m.barra((u, h, 1.6), (u, h, 1.62), .011, 'afa28f', 18, 6)
        for z in (-1.385, 1.385):
            for k in range(7):
                x = j*(1.654-.032*(k%2))
                m.caja((x, .49+.271*k, z), (.25+.064*(k%2), .245, .219),
                       PIEDRA[(k+2*j)%7], 48, .034, r=(.016*j, .021*j, .019*(-1)**k))
    m.caja((.051, 1.006, 1.582), (.238, .077, .035), '575549', 18, .004)
    m.tubo([(.018, .987, 1.614), (.018, 1.017, 1.614), (.029, 1.03, 1.614),
            (.045, 1.03, 1.614), (.057, 1.017, 1.614), (.057, .984, 1.614)], .006, ZINC, 4, 6)
    m.caja((.038, .95, 1.614), (.073, .082, .039), 'c49c50', 7, .009)
    for j in range(10):
        z = -1.606+.349*j
        m.barra((0, 3.101, z), (0, 3.101, z+.026), .119, TEJA[j%5], 47, 9)
    for j in range(3):
        m.caja((1.762, 1.438, -.174+.381*j), (.017, .574, .028), MADERA[j], 3)
