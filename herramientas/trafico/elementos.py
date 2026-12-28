"""Conjuntos compartidos a escala real. Materiales, canales de luz y piezas móviles."""
from math import sin, cos, pi, tau
from mathutils import Vector, Matrix
from taller import X, Z, LADOS, Malla, rango, tex, contorno


def placa(m, superficie, d, x, y, detalle):
    """Placa larga española de 520 × 110 mm. Los caracteres dependen de la instancia."""
    if detalle < 2:
        panel(m, 'moldura', superficie, Z*d, x, y, .55, .136, .008, .015, 2, 6)
    m.parche('matricula', [[superficie(x + (u - .5) * .52, y + (.5 - v) * .11, .029)
                             for u in [0, .25, .5, .75, 1]] for v in [0, 1]], Z * d,
             [[tex('placa', u if d > 0 else 1 - u, v) for u in [0, .25, .5, .75, 1]] for v in [0, 1]])
    if detalle == 0:
        for s in LADOS:
            m.caja(superficie(x + s * .245, y, .031), (.009, .009, .002), 'acero')


def panel(m, mat, sup, normal, x, y, w, h, r, a=.004, n=3, seg=1, imagen=None):
    """Parche convexo con extremos redondeados y recorrido en la superficie paramétrica."""
    r = min(w * .47, h * .47, r)
    if r > 0:
        curva = [(1 - cos(t), sin(t)) for t in rango(0, pi / 2, n)]
        niveles = [(y - h / 2 + t * r, w / 2 - r + s * r) for t, s in curva]
        niveles += [(y + h / 2 - t * r, w / 2 - r + s * r) for t, s in reversed(curva)]
    else:
        niveles = [(y - h / 2, w / 2), (y + h / 2, w / 2)]
    filas, uv = [], []
    for yy, radio in niveles:
        xx = rango(x - radio, x + radio, seg)
        filas.append([sup(xp, yy, a) for xp in xx])
        if imagen:
            uv.append([tex(imagen, .5 + (xp - x) / w, .5 - (yy - y) / h) for xp in xx])
    m.parche(mat, filas, normal, uv if imagen else None)


def borde(m, mat, sup, normal, x, y, w, h, r, esp=.01, a=.003, b=.012, n=3):
    externo = contorno(x, y, w, h, r, n)
    interno = contorno(x, y, w - 2 * esp, h - 2 * esp, max(.0001, r - esp), n)
    m.parche(mat, [[sup(xx, yy, prof) for xx, yy in conjunto]
                   for conjunto, prof in [(externo, a), (interno, b)]], normal)


def aro(m, centro, radio, grosor, normal, mat, segmentos=18, seccion=5):
    u = normal.orthogonal().normalized()
    v = normal.cross(u).normalized()
    m.tubo([Vector(centro) + radio * (u * cos(a) + v * sin(a))
            for a in rango(0, tau, segmentos)], grosor, mat, seccion)


def optica(m, sup, d, s, x, y, r, det, mat='faro'):
    """Cazoleta y anillos concéntricos orientados sobre la máscara del faro."""
    n = (16, 8, 5)[det]
    pasos = [('gunmetal', .01, 1.15), ('cromo', .025, 1.05), ('cromo', .023, .87),
             ('negro', .014, .64), (mat, .021, .52), (mat, .03, .32), (mat, .032, 0)]
    if det:
        pasos = [('cromo', .015, 1), ('cromo', .027, .68), (mat, .027, .68), (mat, .032, 0)]
    def anillo(prof, radio):
        return [sup(s * (x + cos(t) * radio * r), y + sin(t) * radio * r, prof)
                for t in rango(0, tau, n)[:-1]]
    for (_, a, ra), (mat, b, rb) in zip(pasos, pasos[1:]):
        if (a, ra) != (b, rb):
            m.parche(mat, [anillo(a, ra), anillo(b, rb)], Z * d, cerrar=True)


def parabrisas(m, cristal, sup, normal, detalle, alta=False, trasera=False):
    """Superficie curva, frita perimetral, burletes, escobillas y luneta térmica."""
    k = (12, 6, 3)[detalle]
    v = (6, 3, 1)[detalle]
    # El marco se modela aparte, sin una superficie opaca detrás del cristal.
    h = .07 if alta else .108
    w = .945 if alta else .905
    for a, b in [(-1, -w), (w, 1)]:
        m.parche('pintura', [[sup(u, t, 0) for u in [a, b]] for t in rango(0, 1, v)], normal)
    for a, b in [(0, h), (1 - h, 1)]:
        m.parche('junta', [[sup(u, t, -.001) for u in rango(-w, w, k)] for t in [a, b]], normal)
    for a, b in [(-w, -w + .032), (w - .032, w)]:
        m.parche('junta', [[sup(u, t, -.004) for u in [a, b]]
                            for t in rango(h, 1 - h, v)], normal)
    cristal.parche('humo' if trasera else 'luna',
                   [[sup(u, t, -.005) for u in rango(-w + .032, w - .032, k)]
                    for t in rango(h, 1 - h, v)], normal)
    if detalle > 0:
        return
    for u in (-w, w):
        m.tubo([sup(u, t, .001) for t in rango(0, 1, v)], .007, 'moldura', 5)
    if trasera:
        for t in rango(.2, .8, 7):
            m.parche('gunmetal', [[sup(u, y, -.0035) for u in rango(-w + .06, w - .06, 8)]
                                  for y in [t, t + .002]], normal)
        brazos = [(-.02, .44)]
    else:
        brazos = [(-.28, .58), (.44, .54)]
    for x, ancho in brazos:
        m.tubo([sup(x - .19, .035, .016), sup(x, .11, .026),
                sup(x + .13, .12, .028)], .009, 'moldura', 5)
        m.tubo([sup(x + t, .115 + t * .045, .023) for t in rango(-ancho / 2, ancho / 2, 4)],
               .011, 'negro', 6, True)


def volante(m, centro, radio=.174, bus=False):
    n = Vector((0, .75 if bus else .31, -.66 if bus else -.95)).normalized()
    c = Vector(centro)
    aro(m, c, radio, .017, n, 'moldura', 22, 6)
    m.caja(c, (.25, .055, .048), 'tablero', .016)
    m.caja(c, (.133, .092, .066), 'negro', .019)
    m.tubo([c, c - n * .28], .039, 'moldura', 8)


def asientos(m, posiciones, det, ancho=.445, bus=False):
    """Posición del cojín. Los respaldos se inclinan hacia atrás."""
    rot = Matrix.Rotation(-.145, 3, 'X')
    for x, y, z in posiciones:
        if det == 2:
            continue
        r = .044 if det == 0 else 0
        tela = 'asiento' if bus else 'tela'
        if det == 0:
            m.caja((x, y, z), (ancho, .127, .46), 'reposacabezas', r)
        m.caja((x, y + .30, z - .201), (ancho, .57, .129), tela, r, rot)
        m.caja((x, y + .64, z - .246), (.27 if not bus else ancho * .82, .17, .12),
               'reposacabezas', r, rot)
        if bus:
            if det == 0:
                m.caja((x, y - .086, z), (.247, .173, .265), 'moldura', .023)
                m.caja((x, y + .685, z - .239), (ancho * .781, .132, .134), 'tela', .035, rot)
                for s in LADOS:
                    m.caja((x + s * (ancho / 2 - .031), y + .372, z - .151),
                           (.056, .418, .131), 'asiento', .027, rot)
                    m.caja((x + s * (ancho / 2 - .022), y + .177, z), (.046, .044, .346),
                           'moldura', .02)
            else:
                m.caja((x, y, z), (ancho, .127, .46), 'reposacabezas')
                m.caja((x + .194, y + .162, z), (.045, .05, .363), 'moldura')
        if det == 0 and not bus:
            for s in LADOS:
                m.caja((x + s * (ancho / 2 - .036), y + .32, z - .163), (.078, .50, .136),
                       'reposacabezas', .034, rot)
                m.tubo([(x + s * .077, y + a, z - .243) for a in [.50, .69]], .007, 'cromo', 5)


def rueda(r, w, det, estilo, pesado=False):
    """Perfil de revolución. La rueda se centra en el cubo y sale hacia +X."""
    m = Malla('rueda' + str(det))
    # En el nivel lejano un número par sitúa un vértice sobre el asfalto con
    # rodadura cero. Con siete tramos el neumático grande quedaba 5 cm elevado.
    n = (44 if not pesado else 28 if estilo == 'autobus' else 24, 21 if not pesado else 15, 10 if not pesado else 8)[det]
    k = .50 if pesado else (.565 if estilo in ('utilitario', 'furgoneta') else .633)
    t = w * .5
    plata = 'galva' if pesado or estilo == 'furgoneta' else 'aleacion'
    radios = {'compacto': 5, 'berlina': 10, 'utilitario': 8, 'familiar': 7, 'suv': 5}.get(estilo, 9)
    ang = rango(0, tau, n)
    def anillo(x, a):
        return [(x * t, r * a * cos(p), r * a * sin(p)) for p in ang]

    def torno(mat, perfil, textil=None):
        uv = None
        if textil:
            uv = [[tex(textil, j / n, i / (len(perfil) - 1)) for j in range(n + 1)]
                  for i in range(len(perfil))]
        m.parche(mat, [anillo(x, a) for x, a in perfil], uv=uv)
    if det == 2:
        torno('goma', [(-.84, 0), (-.88, 1), (.90, 1), (.92, k)])
        perfil = [(.92, k), (.97, 0)]
        m.parche('atlas', [anillo(x, a) for x, a in perfil], X,
                 uv=[[tex('llanta' + str(radios), .5 - .5 * sin(th) * a / k, .5 - .5 * cos(th) * a / k)
                     for th in ang] for x, a in perfil])
        return m
    if det == 0:
        torno('goma', [(-.85, 0), (-.91, .73), (-.96, .86), (-.88, .955), (-.73, 1.)])
        torno('atlas', [(-.73, 1), (0, 1), (.73, 1)], 'banda')
        torno('goma', [(.73, 1), (.89, .965), (.96, .91), (.983, .89)])
        torno('moldura', [(1.003, .89), (1.012, .874)])
        perfil = [(1.012, .874), (1.026, .825), (1.027, .748), (1.023, .699), (.994, k)]
        m.parche('atlas', [anillo(x, a) for x, a in perfil],
                 uv=[[tex('flanco', .5 - .55 * sin(th) * a, .5 - .55 * cos(th) * a)
                      for th in ang] for x, a in perfil])
        if not pesado or estilo == 'autobus':
            # Estrías moldeadas en el hombro y ranuras de la banda de rodadura.
            for i, t0 in enumerate(ang[:-1]):
                for lado in (-1, 1):
                    ranura = []
                    for x, t1, perfil_r in ((.97, .024, .914), (.88, -.007, .979), (.56, -.038, 1.003)):
                        ranura.append([(t * x * lado, r * perfil_r * cos(t0 + a), r * perfil_r * sin(t0 + a))
                                       for a in [t1 - .009, t1 + .009]])
                    m.parche('junta', ranura, Vector((0, cos(t0), sin(t0))))
            for x in (-.43, -.18, .18, .43):
                torno('negro', [(x - .032, 1.001), (x + .032, 1.001)])
                torno('flanco', [(x + .032, 1.001), (x + .059, 1.002)])
        torno('gunmetal', [(.95, k), (.52, k), (.5, .15), (.84, .15)])
        torno('acero', [(.57, k * .80), (.59, .18)])
        torno(plata, [(.942, k), (.99, k - .022), (.949, k - .05)])
        torno('cromo', [(.994, k - .022), (.951, k - .048)])
        if not pesado:
            m.caja((.68 * t, 0, -.415 * r), (.042, .16, .055),
                   'reflector' if estilo == 'compacto' else 'gunmetal', .015)
    else:
        torno('goma', [(-.84, 0), (-.93, .97), (.85, 1), (1, .89), (.96, k)])
        torno(plata, [(.96, k), (.98, k - .062)])
        torno('gunmetal', [(.98, k - .062), (.61, .095)])
        if not pesado:
            torno('moldura', [(1.002, .88), (1.017, k + .055)])
            torno('acero', [(.76, k * .77), (.84, .17)])
    for i in range(radios):
        theta = i * tau / radios
        for rama in ([-1, 1] if estilo in ('compacto', 'suv') and det == 0 else [1]):
            def punto(rad, alpha, alto):
                angulo = theta + alpha
                return (alto * t, rad * r * cos(angulo), rad * r * sin(angulo))
            ancho = (.26 if pesado or estilo == 'furgoneta' else .155) * 7 / radios
            apl = .169 * rama if estilo in ('compacto', 'suv') else .075
            t0, t1 = .145, k - .03
            sil = [(t0, -.255), (k * .64, apl * .65 - ancho * .50),
                   (t1, apl - ancho * .43), (t1, apl + ancho * .49),
                   (k * .64, apl * .65 + ancho * .51), (t0, .255)]
            if det == 1:
                sil = [sil[0], sil[2], sil[3], sil[-1]]
            if det == 0 or (det == 1 and not pesado):
                m.parche('gunmetal', [[punto(rad, alpha, alt) for rad, alpha in sil]
                                      for alt in (.72, .992)], cerrar=True)
            if det == 0:
                bisel = [punto(rad * .952 + .019, alpha * .9, 1.027) for rad, alpha in sil]
                m.parche('aleacion', [[punto(rad, alpha, .992) for rad, alpha in sil], bisel],
                          X, cerrar=True)
                m.tapa('cromo' if estilo == 'suv' else plata, bisel, X)
            else:
                m.tapa(plata, [punto(rad, alpha, .992) for rad, alpha in sil], X)
    torno(plata, [(1 if not pesado else 1.08, .207), (.99, 0)])
    if det == 0:
        torno('gunmetal', [(.99, .083), (1.06, .081), (1.07, 0)])
        if not pesado:
            for a in rango(0, tau, 18)[:-1]:
                y, z = r * .409 * cos(a), r * .409 * sin(a)
                m.tubo([(.597 * t, y, z), (.603 * t, y, z)], .006, 'moldura', 5, True)
        for p in rango(0, tau, 8 if pesado else 5)[:-1]:
            y, z = r * .145 * cos(p), r * .145 * sin(p)
            m.tubo([(.978 * t, y, z), (1.026 * t, y, z)], .011, 'moldura', 6, True)
    return m
