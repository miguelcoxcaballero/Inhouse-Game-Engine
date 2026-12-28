"""Recogida selectiva, herrajes de carga, frenos, bocas y material reflectante."""
from math import pi
from forma import CERO

NEGRO = '22272b'
CAUCHO = '292c30'
ZINC = 'c0c3c0'
GOMA = '171c21'
TONOS = ['687379', 'f7c019', '2376bd', '298961', '97593c']
OSCURO = ['40494f', 'aa7222', '174b81', '175c42', '602f20']


def rodaje(m, ancho, fondo, radio):
    for i in (-1, 1):
        for j in (-1, 1):
            with m.grupo((i*ancho, 0, j*fondo), (0, (i*j*.19 if m.n == 0 else 0), 0)):
                h = radio*2.15
                if m.n:
                    m.barra((-.034, radio, 0), (.034, radio, 0), radio, NEGRO, 2, 6)
                    m.caja((0, h-.025, 0), (.047, .084, .073), ZINC, 4)
                    continue
                m.torno((0, radio, 0), [(-.033, radio-.01), (-.025, radio),
                         (.025, radio), (.033, radio-.01)], CAUCHO, 2, 16, (0, 0, -pi/2))
                m.barra((-.038, radio, 0), (.038, radio, 0), radio*.57, '6c7475', 1, 12)
                for l in (-1, 1):
                    m.tabla((l*.041, radio, 0), (l*.041, h-.023, -.036), .008, .041, ZINC, 4)
                m.barra((-.049, radio, 0), (.049, radio, 0), .013, '797f7c', 4, 6)
                m.caja((0, h-.013, -.034), (.104, .022, .109), ZINC, 4)
                if j == 1:
                    m.caja((0, h-.027, .077), (.058, .009, .063), 'bb4234', 1, r=(-.24, 0, 0))


def recipiente(m, c):
    n = m.n
    organico = c == 4
    tono, oscuro = TONOS[c], OSCURO[c]
    w, d, h = ((.815, .746, .964) if organico else (1.333, 1.037, 1.141))
    base = .144 if organico else .192
    cuerpo = ['616c73', 'eebc1c', '2669a6', '', '885238'][c]
    # En la lejanía se conserva el contraste de la tapa, el emblema y la boca.
    if n == 2:
        m.caja((0, base/2, 0), (w-.28, base, d-.28), NEGRO, 2)
        m.perfil(CERO, [(base, w-.19, d-.21, .075), (h, w, d, .08),
                         (h+.11, w, d, .069)], cuerpo, 16, 1)
        m.perfil(CERO, [(h+.09, w+.04, d+.04, .08), (h+.238, w-.073, d-.31, .06, 0, -.052)],
                 tono, 0, 1)
        m.parche((0, h-.38, d/2-.022), (.28, .28), 8+c, r=(.099, 0, 0))
        m.caja((0, h+.134, d/2-.013), (w*.54, .061, .07), NEGRO, 2)
        return
    rodaje(m, w/2-.201, d/2-.186, base/2.15)
    k = 1 if n else 4
    m.perfil(CERO, ([(base, w-.154, d-.187, .092), (h, w, d, .083)] if n else [
        (base-.005, w-.213, d-.233, .068), (base+.013, w-.166, d-.19, .095),
        (base+.056, w-.149, d-.174, .1), (h-.063, w-.018, d-.018, .091),
        (h-.028, w, d, .096), (h, w, d, .096)]), cuerpo, 16, k)
    m.perfil(CERO, [(h-.033, w+.045, d+.053, .09), (h+.034, w+.045, d+.053, .09)],
             oscuro, 0, k, tapas=(True, False))
    m.perfil(CERO, [(h+.034, w+.036, d+.046, .085), (h+.052, w+.036, d+.046, .086)],
             GOMA, 2, k, tapas=False)
    m.perfil(CERO, ([(h+.05, w+.066, d+.074, .089), (h+.116, w+.066, d+.074, .089),
                     (h+.278, w-.055, d-.36, .063, 0, -.021)] if n else [
        (h+.049, w+.018, d+.023, .079), (h+.072, w+.075, d+.074, .093),
        (h+.105, w+.075, d+.074, .09), (h+.131, w+.044, d+.038, .081),
        (h+.263, w-.048, d-.314, .066, 0, -.022),
        (h+.283, w-.082, d-.396, .053, 0, -.029),
        (h+.292, w-.121, d-.49, .047, 0, -.029)]), tono, 0, k, suave=False)
    eje = (-.897, 0, 0)
    # Aberturas en la cara delantera inclinada.
    if c == 1:
        for i in (-1, 1):
            with m.grupo((.244*i, h+.2, d/2-.068), eje):
                m.torno(CERO, [(-.017, .117), (.021, .119), (.035, .105), (.036, .081),
                                (.009, .078)], oscuro, 0, 8 if n else 22, (pi/2, 0, 0), False)
                m.barra((0, 0, .003), (0, 0, .016), .086, '111516', 2, 8 if n else 22, (False, True))
                if not n:
                    for l in range(8):
                        with m.grupo(r=(0, 0, pi*l/4)):
                            m.caja((0, .057, .018), (.006, .047, .007), '3a3831', 2)
    elif c == 2:
        with m.grupo((0, h+.2, d/2-.072), eje):
            m.caja(CERO, (.914, .162, .045), oscuro, 0, 0 if n else .021)
            m.caja((0, 0, .019), (.841, .105, .02), GOMA, 2)
            m.caja((0, .06, .041), (.867, .019, .064), tono, 0, 0 if n else .009)
            if not n:
                for l in range(-5, 6):
                    m.caja((.073*l, -.009, .03), (.003, .079, .003), '46484b', 2)
    else:
        m.caja((0, h+.174, d/2-.022), (w*.48, .097, .058), oscuro, 0, 0 if n else .023, eje)
        m.caja((0, h+.16, d/2+.011), (w*.393, .052, .044), NEGRO, 2, r=eje)
        m.barra((-w*.24, h+.207, d/2+.016), (w*.24, h+.207, d/2+.016),
                .024, tono, 0, 6 if n else 12, bisel=0 if n else .006)
    rot = (.106 if organico else .089, 0, 0)
    cy = h-.351 if not organico else h-.287
    z = d/2-.035
    m.parche((0, cy, z+.006), ((.232,)*2 if organico else (.323,)*2), 8+c, r=rot)
    for i in (-1, 1):
        m.parche((i*(w/2-.241), cy+.009, z+.006), (.079, .226), 13, r=rot)
        # Travesaño, bulón de carga y su tope.
        m.caja((i*(w/2-.017), h-.129, .01), (.05, .184, .163), oscuro, 0)
        m.barra((i*(w/2-.018), h-.12, .01), (i*(w/2+.065), h-.12, .01), .044, ZINC, 4, 8 if n else 16)
        m.barra((i*(w/2+.055), h-.12, .01), (i*(w/2+.079), h-.12, .01), .061,
                '575c5c', 1, 8 if n else 18)
        if not n:
            for j in (-1, 1):
                m.tabla((i*(w/2-.178), base+.065, j*(d/2-.081)),
                        (i*(w/2-.166), h-.037, j*(d/2-.007)), .046, .026, oscuro, 0, .012)
                m.tabla((i*(w/2-.068), base+.083, j*(d/2-.166)),
                        (i*(w/2-.006), h-.039, j*(d/2-.156)), .03, .048, tono, 0, .012)
            m.caja((i*(w/2-.122), h-.062, -d/2-.033), (.125, .094, .123), oscuro, 0, .016)
            m.barra((i*(w/2-.231), h+.028, -d/2-.068), (i*(w/2-.043), h+.028, -d/2-.068),
                    .037, NEGRO, 2, 12)
            m.parche((i*(w/2-.022), cy, .015), (.182, .182), 8+c,
                     r=(.089, i*pi/2, 0))
    if not n:
        for a in range(-2, 3):
            m.caja((a*w*.15, h+.294, -.03), (.038, .022, d-.53), tono, 0, .008)
        m.parche((-.08, cy-.259, z-.018), (.126, .078), 14, r=rot)
        m.tubo([(-w*.343, base+.042, d/2-.086), (-w*.326, base-.01, d/2+.088),
                (-w*.294, base-.012, d/2+.105), (w*.294, base-.012, d/2+.105),
                (w*.326, base-.01, d/2+.088), (w*.343, base+.042, d/2-.086)],
               .011, ZINC, 4, 8, (0, 1, 0))
        m.caja((0, base-.014, d/2+.098), (.329, .025, .097), NEGRO, 2, .008)
        for l in range(-6, 7):
            m.caja((l*.023, base-.001, d/2+.096), (.008, .006, .089), '535b5f', 2)


def iglu(m):
    from math import cos, sin
    n = m.n
    verde, sombra = '318657', '1d513f'
    if n == 2:
        m.torno(CERO, [(0, .731), (.94, .72), (1.329, .594), (1.51, .319), (1.596, .09)], verde, 16, 8)
        m.barra((0, 1.126, .63), (0, 1.181, .701), .151, GOMA, 2, 6, (False, True))
        m.parche((0, .74, .742), (.345, .345), 11)
        return
    k = 18 if n else 38
    m.torno(CERO, [(0, .702), (.062, .745), (.132, .743)], sombra, 2, k, tapas=(True, False))
    filas = [(.126, .746), (.816, .731), (1.031, .706), (1.243, .643), (1.398, .537),
             (1.514, .384), (1.573, .219), (1.591, .124)]
    if not n:
        filas = [(.116, .743), (.132, .763), (.16, .763), (.18, .743),
                 (.537, .737), (.865, .728), (.943, .723), (1.031, .706), (1.16, .671),
                 (1.243, .643), (1.308, .607), (1.398, .537), (1.468, .456), (1.514, .384),
                 (1.549, .306), (1.573, .219), (1.585, .161), (1.591, .124)]
    m.torno(CERO, filas, verde, 16, k, tapas=(False, True))
    m.torno(CERO, [(1.582, .15), (1.613, .141)], '838e90', 4, 8 if n else 20, tapas=(False, True))
    for j in (0, pi):
        with m.grupo(r=(0, j, 0)):
            with m.grupo((0, 1.177, .636), (-.34, 0, 0)):
                m.torno(CERO, [(-.039, .218), (.042, .218), (.086, .188), (.094, .145),
                                (.048, .137)], sombra, 0, 10 if n else 26, (pi/2, 0, 0), False)
                m.barra((0, 0, .023), (0, 0, .062), .142, GOMA, 2, 10 if n else 24, (False, True))
                if not n:
                    for l in range(12):
                        with m.grupo(r=(0, 0, pi*l/6)):
                            m.caja((0, .104, .068), (.032, .075, .011), '272d2c', 2)
                    m.torno(CERO, [(.087, .188), (.094, .172)], 'b4cfc0', 7, 26, (pi/2, 0, 0), False)
            # Rótulo curvado para no separar las esquinas de la campana.
            pasos = 4 if n else 12
            for i in range(pasos):
                a = ((i+.5)/pasos-.5)*.546
                m.parche((sin(a)*.739, .712, cos(a)*.739), (.404/pasos+.00016, .394),
                         11, r=(-.02, a, 0), uv=(i/pasos, 0, (i+1)/pasos, 1))
            for i in (-1, 1):
                a = i*.686
                with m.grupo(r=(0, a, 0)):
                    m.parche((0, .432, .747), (.088, .314), 13, r=(-.018, 0, 0))
            if not n:
                m.parche((0, .318, .746), (.137, .085), 14, r=(-.016, 0, 0))
    if not n:
        for i in range(10):
            with m.grupo(r=(0, (i+.5)*pi/5, 0)):
                y = .317 if i in (0, 4, 5, 9) else .79
                m.tabla((0, .178, .733), (0, y, .721), .059, .041, verde, 0, .019)
                m.barra((0, .075, .738), (0, .075, .756), .017, '96a8a4', 4, 6)
        for i in (-1, 1):
            with m.grupo((0, 1.605, .034*i)):
                m.tubo([(.078*cos(pi*l/12), .016+.079*sin(pi*l/12), 0) for l in range(13)],
                       .014, ZINC, 4, 8)
        m.barra((-.048, 1.637, 0), (.048, 1.637, 0), .021, '717471', 4, 8)
    else:
        m.tubo([(.073*cos(pi*l/4), 1.61+.076*sin(pi*l/4), 0) for l in range(5)],
               .016, ZINC, 4, 5, tapas=False)
