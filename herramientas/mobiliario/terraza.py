"""Aluminio, asiento de listones, toldo de ocho paños y varillaje metálico."""
from math import cos, sin, pi
import numpy as np
from forma import CERO, unidad
from acera import HIERRO
from recogida import GOMA, ZINC

AL = 'c3c6c3'
PLATA = 'd9dcd8'
ANOD = '909997'
ROJO = 'a53f2d'
LINO = 'f7edd1'


def mesa(m):
    n = m.n
    k = (36, 16, 8)[n]
    if n == 2:
        m.barra(CERO, (0, .051, 0), .244, ANOD, 1, k)
        m.barra((0, .043, 0), (0, .708, 0), .043, AL, 1, 6, False)
        m.barra((0, .697, 0), (0, .743, 0), .363, PLATA, 1, k)
        return
    m.torno(CERO, [(.063, .062), (.113, .067), (.145, .045),
                    (.64, .045), (.661, .062), (.69, .106)], AL, 1, k, tapas=(True, False))
    for j in range(4):
        with m.grupo(r=(0, (j+.5)*pi/2, 0)):
            m.tabla((0, .093, .034), (0, .042, .312), .047, .049, ANOD, 4, .011 if not n else 0)
            m.barra((0, 0, .302), (0, .036, .302), .027, GOMA, 2, 6 if n else 12, (True, False))
            if not n:
                m.tabla((0, .114, .054), (0, .07, .283), .014, .01, PLATA, 1, .003)
                m.barra((0, .045, .307), (0, .068, .307), .012, AL, 4, 6)
    m.torno(CERO, [(.684, .296), (.701, .345), (.726, .352)], ANOD, 4, k, tapas=(True, False))
    m.torno(CERO, [(.696, .356), (.707, .366), (.737, .366),
                   (.747, .354)], AL, 1, k, tapas=(False, True))
    if not n:
        m.torno(CERO, [(.719, .3662), (.728, .3662)], '696e70', 1, k, tapas=False)
        m.torno(CERO, [(.746, .351), (.749, .343)], PLATA, 4, k, tapas=(False, True))
        for radio in (.148, .28, .324):
            m.torno(CERO, [(.7494, radio+.002), (.7496, radio)], 'a9adaa', 1, k, tapas=False)
        for h in (.162, .601):
            m.torno(CERO, [(h, .046), (h+.021, .046)], '717775', 4, 24, tapas=False)


def silla(m):
    n = m.n
    if n == 2:
        for i in (-1, 1):
            m.tabla((i*.196, 0, -.235), (i*.196, .826, -.235), .035, .031, AL, 1)
            m.tabla((i*.196, .002, .212), (i*.196, .453, .174), .035, .031, AL, 1)
        m.caja((0, .435, .014), (.449, .043, .413), ROJO, 0)
        m.caja((0, .739, -.225), (.438, .164, .036), ROJO, 0, r=(-.19, 0, 0))
        return
    k = 6 if n else 12
    for i in (-1, 1):
        with m.grupo((i*.202, 0, 0)):
            m.tubo([(0, .013, -.214), (0, .404, -.166), (0, .519, -.167),
                    (0, .815, -.248)], .016, PLATA, 1, k, (1, 0, 0))
            m.tubo([(0, .012, .216), (0, .471, .175), (0, .621, .161),
                    (0, .662, .122), (0, .674, .057), (0, .678, -.206)],
                   .014, AL, 1, k, (1, 0, 0))
            m.barra((0, .416, -.186), (0, .416, .207), .016, ANOD, 4, k)
            for j in (-1, 1):
                m.barra((0, 0, .215*j), (0, .043, .215*j), .018, GOMA, 2, k, (True, False))
            if not n:
                m.tabla((0, .684, .089), (0, .688, -.111), .042, .016, ROJO, 1, .007)
                m.barra((0, .81, -.248), (0, .826, -.248), .017, GOMA, 2, 10)
                for z in (-.165, .17):
                    m.barra((-.025, .409, z), (.025, .409, z), .008, ZINC, 4, 6)
    for i in range(5):
        h = .449 + .002*(i-2)**2
        m.caja((0, h, -.153+.081*i), (.433, .023, .074), 'aa4835' if i%2 else ROJO,
               0, .008 if not n else 0, r=(.034*(2-i), 0, 0))
    for i in range(3):
        m.caja((0, .692+.061*i, -.187-.017*i), (.424, .055, .028), ROJO, 0, .008 if not n else 0,
               r=(-.263, 0, 0))
    for i in (-1, 1):
        m.barra((-.202, .389, .17*i), (.202, .389, .17*i), .014, ANOD, 1, k)
        if not n:
            for j in range(3):
                m.barra((i*.199, .692+.061*j, -.181-.017*j),
                        (i*.199, .695+.061*j, -.166-.017*j), .006, AL, 4, 8)
            m.barra((-.202, .142, i*.195), (.202, .142, i*.195), .011, ANOD, 1, 10)


def tela(m, j):
    """Paño tensado entre varillas con caída hacia la cenefa."""
    n = m.n
    nx, ny = [(6, 5), (3, 2), (1, 1)][n]
    co = pi/4
    a, b = j*co, (j+1)*co
    color = LINO if j % 2 else ROJO
    p, uv, indices = [], [], []
    for y in range(ny+1):
        s = y/ny
        radio = .047+1.191*s
        for x in range(nx+1):
            u = x/nx
            seno = np.sin(u*pi)
            alt = 2.696 - .414*s - (0 if n == 2 else seno*(.051*s+.036*sin(s*pi)))
            p.append([radio*((1-u)*sin(a)+u*sin(b)), alt, radio*((1-u)*cos(a)+u*cos(b))])
            uv.append([u, s])
            if x*y:
                i = y*(nx+1)+x
                indices += [i-nx-2, i-nx-1, i, i-nx-2, i, i-1]
    # Plano superior con la normal hacia el cielo, inferior visible desde la acera.
    p, caras = np.array(p), np.array(indices).reshape(-1, 3)[:, ::-1]
    norm = np.zeros_like(p)
    l, r, k = p[caras].transpose(1, 0, 2)
    cr = unidad(np.cross(r-l, k-l))
    for i in caras.T:
        np.add.at(norm, i, cr)
    m.pieza(p, norm, uv, caras, color, 0)
    m.pieza(p, -norm, uv, caras[:, ::-1], color, 0)
    if n == 2:
        return
    borde = p[-nx-1:]
    abajo = borde.copy()
    abajo[:, 1] -= .135+.027*np.sin(np.arange(nx+1)*pi*2/nx)**2
    faldon = np.concatenate((borde, abajo))
    nrm = np.tile([sin((a+b)/2), 0, cos((a+b)/2)], (len(faldon), 1))
    rect = np.array([uv[-nx-1:], uv[-nx-1:]]).reshape(-1, 2)
    rect[:nx+1, 1] = 0
    f = np.arange(nx)[:, None]+[0, nx+1, nx+2, 0, nx+2, 1]
    m.pieza(faldon, nrm, rect, f, color, 0)
    m.pieza(faldon, -nrm, rect, f[:, ::-1], color, 0)


def sombrilla(m):
    n = m.n
    if n == 2:
        m.barra(CERO, (0, 2.699, 0), .031, AL, 1, 5)
        m.barra(CERO, (0, .114, 0), .262, '89877d', 5, 6)
    else:
        k = 8 if n else 16
        m.torno(CERO, [(0, .276), (.091, .273), (.112, .251), (.141, .088)],
                '9e9a8d', 5, k)
        m.barra((0, .131, 0), (0, 2.717, 0), .028, AL, 1, k)
        m.torno(CERO, [(2.028, .047), (2.096, .052), (2.119, .042)], HIERRO, 6, k)
        m.barra((0, 2.665, 0), (0, 2.729, 0), .057, LINO, 0, k)
        if not n:
            m.barra((0, .117, 0), (0, .318, 0), .047, ANOD, 4, k)
            m.barra((0, .24, 0), (.083, .24, 0), .01, HIERRO, 6, 8)
            m.caja((.081, .239, 0), (.017, .057, .028), HIERRO, 6, .007)
    for j in range(8):
        tela(m, j)
        if not n:
            with m.grupo(r=(0, j*pi/4, 0)):
                m.barra((0, 2.659, 0), (0, 2.26, 1.24), .012, AL, 1, 7)
                m.barra((0, 2.072, 0), (0, 2.49, .51), .011, ANOD, 4, 7)
                m.barra((0, 2.256, 1.231), (0, 2.265, 1.267), .016, GOMA, 2, 7)
        elif n == 1:
            with m.grupo(r=(0, j*pi/4, 0)):
                m.barra((0, 2.06, 0), (0, 2.47, .61), .014, ANOD, 4, 4, False)
