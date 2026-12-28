"""Autobús interurbano y tractora 4×2 con semirremolque de tres ejes."""
from math import sin, cos, pi, sqrt
from mathutils import Vector
from taller import Malla, X, Y, Z, LADOS, clamp, interp, rango, tex
from elementos import aro, volante, parabrisas, asientos, panel, borde, placa, optica


class Pesado:
    def __init__(self, tipo, p, nivel):
        self.p, self.n = p, nivel
        self.bus = tipo == 'autobus'
        self.alto, self.medio = nivel == 0, nivel < 2
        self.m = Malla('chapa' + str(nivel))
        self.g = Malla('cristal' + str(nivel))
        self.h, self.w = (6 if self.bus else 7.65), p.W / 2
        self.inicio = -6 if self.bus else 5.314
        self.ancho_rueda = .309 if self.bus else .315
        self.via = self.w - self.ancho_rueda / 2 - .036
        self.ejes = [self.h - p.fo, self.h - p.fo - p.wb]
        if not self.bus:
            self.ejes += [-3.49, -4.8, -6.11]
        self.posiciones = [(s * self.via, p.r, z) for z in self.ejes for s in LADOS]
        self.base = .29 if self.bus else .34
        self.cintura = 1.27 if self.bus else 1.67
        self.techo = 2.92 if self.bus else 2.793
        self.zf = self.h - .174
        self.zi = self.inicio + .104
        self.casco()
        self.cabina()
        self.frontal()
        self.espejos()
        if self.bus:
            self.interurbano()
        else:
            self.tractora()
            self.semi()

    def ancho(self, y):
        return self.w - .042 * clamp((self.base + .15 - y) / .15) ** 2

    def lateral(self, s):
        return lambda z, y, d=0: Vector((s * (self.ancho(y) + d), y, z))

    def testero(self, d):
        fin = self.zf if d > 0 else self.zi
        def punto(x, y, a=0):
            q = min(1, abs(x) / self.ancho(y))
            offset = (.174 if d > 0 else .104) * (1 - q ** 6) ** .6
            return Vector((x, y, fin + d * (offset + a)))
        return punto

    def casco(self):
        p, m, n = self.p, self.m, self.n
        a, b = self.zi, self.zf
        r = p.r
        radio = r + .089
        cortes = [a, b]
        niveles = ([self.base, self.base + .046, self.base + .147, .54, .694, .92,
                    1.14, self.cintura], [self.base, .435, .91, self.cintura], [self.base, self.cintura])[n]
        ejes = self.ejes[:2] if self.bus else self.ejes[:1]
        for z in ejes:
            cortes += [z - radio - .002, z + radio + .002]
            cortes.extend([z + radio * cos(t) for t in rango(0, pi, (26, 13, 6)[n])])
        cortes += rango(a, b, (23, 8, 1)[n])
        cortes = sorted(set(cortes))
        def minimo(z):
            dist = min(abs(z - a) for a in ejes)
            return self.base if dist > radio + .00001 else r + sqrt(max(0, radio * radio - dist * dist))
        m.caja((0, self.base + .235, (a + b) * .5), (1.568, .47, b - a),
               'negro', .03 if not n else 0)
        m.caja((0, self.cintura - .073, (a + b) * .5), (self.w * 1.96, .133, b - a),
               'tablero', .016 if not n else 0)
        for s in LADOS:
            lado = self.lateral(s)
            m.parche('pintura', [[lado(z, max(minimo(z), y)) for z in cortes] for y in niveles], X * s)
            m.parche('negro', [[lado(z, max(minimo(z), self.base)) for z in cortes],
                               [(s * .779, minimo(z), z) for z in cortes]], -Y)
            for eje in ejes:
                def arco(R):
                    return [(eje + R, self.base)] + [(eje + R * cos(t), r + R * sin(t))
                                                     for t in rango(0, pi, (26, 13, 6)[n])] + [(eje - R, self.base)]
                m.tapa('negro', [(s * .779, y, z) for z, y in arco(radio)], X * s)
                if self.medio:
                    franjas = [(.0, -.01), (.0, .012), (.033, .018), (.056, .005)]
                    m.parche('moldura' if self.bus else 'pintura',
                              [[lado(z, y, t) for z, y in arco(radio + offset)] for offset, t in franjas],
                              X * s)
        for d in LADOS:
            f = self.testero(d)
            columnas = rango(-1, 1, (20, 10, 4)[n])
            m.parche('pintura', [[f(u * self.ancho(y), y) for u in columnas] for y in niveles], Z * d)

    def frente_superior(self, u, t, a):
        x1 = self.w * u
        x2 = (self.w - .04) * u
        x = interp(x1, x2, t)
        y = interp(self.cintura, self.techo, t)
        z = self.testero(1)(x1, self.cintura).z - t * (.168 if self.bus else .216) * (.8 + .2 * t)
        return Vector((x, y, z + a))

    def cabina(self):
        m, n = self.m, self.n
        parabrisas(m, self.g, self.frente_superior, Z, n, True)
        largo = self.zf - self.zi
        plano = .103 if self.bus else .139
        m.caja((0, self.techo + plano * .25, (self.zi + self.zf) / 2 - .057),
               (self.w * 2 - .049, plano, largo + .104), 'pintura', .047 if n < 2 else 0)
        if self.medio:
            m.caja((0, self.techo - .05, (self.zi + self.zf) / 2 - .057),
                   (self.w * 2 - .08, .08, largo), 'tablero')
            m.caja((0, self.cintura + .061, self.h - .56),
                   (self.w * 1.75, .169, .667), 'tablero', .055 if self.alto else 0)
            if self.bus:
                asientos(m, [(.704, 1.18, 4.85)], n, .548, True)
            else:
                asientos(m, [(s * .612, 1.554, 6.482) for s in LADOS], n, .525)
            if self.alto:
                volante(m, (.698 if self.bus else .599, self.cintura + .10, self.h - .909), .232, True)
                m.caja((.638, self.cintura + .112, self.h - .742), (.59, .208, .363), 'tablero', .068)
                m.caja((0, self.techo - .11, self.h - .514), (2.108, .185, .386), 'tablero', .048)
                for k in range(5):
                    m.caja((.343 * k - .684, self.techo - .059, self.h - .361),
                           (.097, .032, .046), 'inter', .013)
        for s in LADOS:
            # Pilar delantero y unión con la luna.
            q = rango(0, 1, (8, 3, 1)[n])
            m.parche('junta', [[self.frente_superior(s, t, 0), (s * self.w,
                               interp(self.cintura, self.techo, t), self.zf - .229)] for t in q], X * s)
            if self.alto:
                m.tubo([self.frente_superior(s * .98, t, .003) for t in q], .024, 'moldura', 6)
        fondo = self.inicio
        m.caja((0, (self.cintura + self.techo) * .5, fondo + .06),
               (2 * self.w - .027, self.techo - self.cintura, .145), 'pintura', .06 if self.medio else 0)

    def frontal(self):
        m, n = self.m, self.n
        f = self.testero(1)
        if self.bus:
            panel(m, 'moldura', f, Z, 0, 1.08, 2.32, .249, .075 if not n else 0,
                  .011, 3, (20, 10, 3)[n])
            if self.medio:
                panel(m, 'satin', f, Z, 0, .972, 1.616, .034, .012, .024, 1, 9)
                panel(m, 'atlas', f, Z, 0, .427, 1.045, .18, .046, .022, 2, 8, 'rejilla')
            # Cartel de servicio sobre la franja opaca del parabrisas.
            def cartel(x, y, a):
                return self.frente_superior(x / self.w, (y - self.cintura) / (self.techo - self.cintura), a)
            panel(m, 'negro', cartel, Z, 0, 2.674, 2.22, .358, .038 if not n else 0, .016, 2, 10)
            panel(m, 'ruta', cartel, Z, 0, 2.676, 1.664, .231, 0, .024, 1, 8, 'bus')
        else:
            panel(m, 'atlas', f, Z, 0, 1.166, 1.753, .854, .122 if not n else 0,
                  .023, 3, (14, 8, 3)[n], 'motor')
            if self.medio:
                borde(m, 'satin', f, Z, 0, 1.166, 1.788, .887, .13, .023, .017, .054)
                for i in range(4):
                    y = .876 + .193 * i
                    for a, b, mat in [(0, .064, 'moldura'), (.004, .018, 'gunmetal')]:
                        panel(m, mat, f, Z, 0, y + a, 1.582, b, .008, .053 + a, 1, 9)
                for s in LADOS:
                    for k in range(3):
                        x = s * (.999 + .078 * k)
                        m.tubo([f(x, y, .039) for y in [1.035, 1.15, 1.423, 1.518]],
                               .017, 'pintura', 6, True)
                panel(m, 'moldura', f, Z, 0, .458, 1.118, .145, .037, .025, 2, 8)
        placa(m, f, 1, 0, .671 if self.bus else .619, n)
        for s in LADOS:
            x = .985
            yf = .788 if self.bus else .684
            w = .385 if self.bus else .435
            h = .231 if self.bus else .242
            lado = lambda x, y, a: f(x * s, y, a)
            panel(m, 'junta', lado, Z, x, yf, w, h, .046 if self.medio else 0,
                  .011, 3, (7, 4, 2)[n])
            if self.medio:
                borde(m, 'satin', lado, Z, x, yf, w, h, .047, .013, .015, .034, 3)
                for xp in [x - .093, x + .036]:
                    optica(m, f, 1, s, xp, yf + .029, .057, n)
                panel(m, 'diodo', lado, Z, x, yf - .059, w - .058, .023, .009, .036, 1, 6)
                panel(m, 'inter', lado, Z, x + .133, yf + .019, .042, .104, .011, .038, 1, 3)
                panel(m, 'moldura', lado, Z, x, .423, w, .054, .021, .011, 1, 7)
                if self.alto:
                    m.tubo([lado(t, yf + .156, .006) for t in rango(.271, 1.205, 18)], .005, 'junta', 4)
                    panel(self.g, 'lente', lado, Z, x, yf, w - .013, h - .012, .023, .044, 3, 10)
            else:
                panel(m, 'faro', lado, Z, x, yf, w * .79, h * .62, 0, .03, 1, 2)
                panel(m, 'inter', lado, Z, x + .115, yf - .036, w * .29, h * .48, 0, .036, 1, 2)

    def espejos(self):
        m = self.m
        for s in LADOS:
            x = self.w + (.156 if self.bus else .169)
            z = self.h + (.028 if self.bus else -.265)
            h = .475 if self.bus else .685
            y = 2.289 if self.bus else 2.103
            m.caja((s * x, y, z), (.246, h, .143), 'moldura', .063 if self.medio else 0)
            if self.medio:
                m.tubo([(s * (x - .287), 2.681, z - .347), (s * (x - .058), 2.681, z - .161),
                        (s * x, 2.655, z - .052), (s * x, y + .14, z)], .047, 'moldura', 7)
                m.caja((s * x, y + .054, z - .071), (.19, h - .177, .021),
                       'cromo', .01 if self.alto else 0)
                m.caja((s * x, y - h / 2 + .091, z - .071), (.185, .108, .02), 'cromo', .01)
                if not self.bus:
                    m.tubo([(s * x, y - .187, z), (s * x, y - .337, z + .021),
                            (s * (x - .232), y - .517, z)], .026, 'moldura', 6)
                if self.alto and self.bus:
                    m.caja((s * x, y + .044, z + .066), (.181, .337, .028), 'pintura', .013)
                m.caja((s * x, y - .072, z + .079), (.182, .029, .018), 'inter', .008)
            else:
                m.caja((s * (x - .145), y + h / 2 - .03, z - .196), (.319, .068, .459), 'moldura')

    def interurbano(self):
        m, g, n = self.m, self.g, self.n
        for s in LADOS:
            lado = self.lateral(s)
            # Módulos de ventanilla y puestas a nivel del lado derecho.
            zetas = [-5.89, -4.434, -3.08, -1.695, -.46, .916, 2.282, 3.739, 4.413, 5.597]
            for j, (a, b) in enumerate(zip(zetas, zetas[1:])):
                ancho = b - a
                z = (a + b) * .5
                puerta = s == -1 and j in (3, 8)
                if puerta:
                    m.caja((-self.w - .013, 1.506, z), (.044, 2.273, ancho - .047),
                           'moldura', .021 if not n else 0)
                    for signo in LADOS:
                        centro = z + signo * ancho * .24
                        panel(m, 'luna', lado, X * s, centro, 1.563, ancho * .429,
                              2.054, .061 if not n else 0, .04, 4)
                        m.caja((-self.w - .053, 1.425, z + .078 * signo),
                               (.036, .74, .027), 'amarillo', .009 if not n else 0)
                    m.caja((-self.w - .027, .352, z), (.078, .041, ancho), 'galva')
                else:
                    panel(g, 'humo', lado, X * s, z, 2.042, ancho, 1.544, 0, .002)
                    m.caja((s * (self.w - .024), 2.072, z + ancho / 2 - .015),
                           (.071, 1.60, .064), 'negro', .015 if not n else 0)
                    if self.medio:
                        m.caja((s * (self.w + .003), 2.34, z), (.019, .035, ancho), 'moldura')
                        m.caja((s * (self.w - .008), 2.593, z - .211), (.035, .492, .034),
                               'moldura', .012 if not n else 0)
                        m.caja((s * (self.w - .071), 2.512, z + .579),
                               (.095, .653, .124), 'asiento', .035 if not n else 0)
                        for dy in [0, .179]:
                            m.caja((s * (self.w - .026), 2.69 + dy, z),
                                   (.071, .083, ancho - .009), 'moldura', .023 if not n else 0)
                if self.medio and not puerta and j in [2, 3, 4, 5, 6]:
                    if not any(a - .516 <= e <= b + .516 for e in self.ejes):
                        borde(m, 'junta', lado, X * s, z, .745, ancho - .02, .807,
                              .043, .008, .004, .006, 3)
                        panel(m, 'moldura', lado, X * s, z, 1.029, .177, .057, .025, .009, 2)
                        m.caja((s * (self.w + .016), 1.026, z), (.019, .016, .13), 'satin', .006)
            m.caja((s * (self.w - .019), 2.81, -.12), (.073, .208, 11.61),
                   'negro', .022 if self.alto else 0)
            m.caja((s * (self.w - .004), 1.321, -.12), (.054, .111, 11.57),
                   'moldura', .022 if self.alto else 0)
            if self.medio:
                m.caja((s * (self.w - .039), 1.179, .0), (.081, .101, 11.524), 'marfil', .031 if self.alto else 0)
                # Franjas en dos tintas sobre los cofres laterales.
                for mat, dz in [('azul', 0), ('amarillo', .34)]:
                    m.parche(mat, [[lado(z + dx + dz, y, .017) for z, y in
                                    [(-.31, .362), (.31, .812), (.535, 1.013), (.586, 1.158)]]
                                   for dx in [0, .236 if mat == 'azul' else .089]], X * s)
                for z in [-5.561, -3.513, -.19, 2.513, 4.042]:
                    m.caja((s * (self.w + .007), .61, z), (.029, .054, .13), 'inter', .014 if self.alto else 0)
                panel(m, 'atlas', lado, X * s, -4.682, .748, 1.476, .569, .067 if not n else 0,
                      .014, 3, 2, 'motor')
            if self.alto:
                for k in range(8):
                    m.caja((s * (self.w + .013), .528 + k * .061, -4.682),
                           (.014, .014, 1.332), 'moldura', .005)
                m.caja((s * 1.037, 2.52, -.697), (.372, .056, 9.537), 'tablero', .026)
                m.tubo([(s * .738, 2.51, -5.06), (s * .738, 2.51, 4.023)], .018, 'satin', 6)
        if self.medio:
            pos = [(x, 1.286, -.47 + z * .806)
                   for z in range(-5, 6) for x in [-.96, -.513, .513, .96]
                   if not (x < 0 and z == -1)]
            asientos(m, pos, n, .425, True)
            for x in [-.286, .286]:
                m.tubo([(x, .855, 3.872), (x, 2.512, 3.872), (x, 2.512, -4.75)], .019, 'amarillo', 6)
            m.caja((0, 3.036, -1.51), (1.74, .124, 2.875), 'marfil', .055 if not n else 0)
            if self.alto:
                for x in [-.386, .386]:
                    aro(m, (x, 3.10, -1.821), .319, .016, Y, 'moldura', 22, 6)
                    for i in range(9):
                        a = (i - 4) * .072
                        m.caja((x + a, 3.101, -1.821), (.015, .015, 2 * sqrt(.093 - a * a)),
                               'gunmetal', .006)
        self.zaga_bus()

    def zaga_bus(self):
        m, n, f = self.m, self.n, self.testero(-1)
        sup = lambda x, y, a: Vector((x, y, self.inicio - .014 - a))
        panel(m, 'humo', sup, -Z, 0, 2.214, 2.31, 1.273, .101 if not n else 0, .016, 3)
        panel(m, 'ruta', lambda x, y, a: sup(-x, y, a), -Z, 0, 2.473, 1.041, .154, 0, .027, 1, 1, 'bus')
        panel(m, 'freno', sup, -Z, 0, 2.842, .61, .043, 0, .027)
        panel(m, 'atlas', f, -Z, 0, 1.049, 1.668, .409, .034 if not n else 0, .017, 3, 8, 'motor')
        placa(m, f, -1, 0, .654, n)
        for s in LADOS:
            m.caja((s * 1.073, 1.296, -6.043), (.222, 1.214, .109), 'junta', .05 if not n else 0)
            for y, h, mat in [(1.638, .273, 'stop'), (1.368, .202, 'inter'), (1.151, .146, 'aleacion'),
                              (.934, .19, 'freno')]:
                m.caja((s * 1.073, y, -6.096), (.167, h, .052), mat, .023 if not n else 0)
            if self.alto:
                for y in [.908, 1.012, 1.533, 1.648, 1.717]:
                    m.caja((s * 1.073, y, -6.124), (.133, .014, .014), 'stop', .006)
                m.caja((s * .941, .488, -6.021), (.216, .05, .039), 'reflector', .019)
        if self.medio:
            for y in rango(.877, 1.229, 6):
                m.caja((0, y, -6.022), (1.569, .022, .021), 'moldura', .008 if not n else 0)

    def tractora(self):
        m, n = self.m, self.n
        for s in LADOS:
            lado = self.lateral(s)
            panel(m, 'pintura', lado, X * s, 5.812, 2.227, .83, 1.137, 0)
            panel(m, 'moldura', lado, X * s, 6.843, 1.715, 1.216, .131, 0)
            panel(self.g, 'luna', lado, X * s, 6.843, 2.261, 1.216, .966, 0)
            m.caja((s * 1.214, 2.221, 7.257), (.078, 1.129, .049),
                   'moldura', .02 if not n else 0)
            m.caja((s * 1.221, 2.209, 6.211), (.073, 1.117, .109),
                   'negro', .029 if not n else 0)
            m.caja((s * 1.214, 2.725, 6.903), (.097, .143, 1.39), 'moldura', .047 if not n else 0)
            if self.medio:
                borde(m, 'junta', lado, X * s, 6.721, 1.937, 1.498, 1.626,
                      .084, .013, .008, .016, 4)
                m.caja((s * 1.258, 1.538, 6.138), (.045, .117, .216), 'moldura', .02)
                panel(m, 'moldura', lado, X * s, 7.139, .785, .577, .772, .096, .019, 3)
                for y in [.49, .774, 1.055]:
                    m.caja((s * 1.271, y, 7.116), (.086, .066, .521), 'galva', .021 if not n else 0)
                m.caja((s * 1.263, 1.211, 7.173), (.034, .078, .213), 'inter', .014)
                m.caja((s * 1.153, 2.191, 5.314), (.122, 2.524, .349),
                       'pintura', .058 if not n else 0)
                for x in [.65, 1.042]:
                    m.caja((s * x, .646, 4.197), (.339, .721, 1.738),
                           'galva' if x < .88 else 'pintura', .124 if not n else 0)
                for z in [3.695, 4.744]:
                    m.caja((s * 1.209, .642, z), (.032, .593, .042), 'moldura', .014 if not n else 0)
                zona = 2.55
                for yy, zz, l in [(.769, zona + .60, .139), (.769, zona - .6, .139),
                                  (1.066, zona, 1.338)]:
                    m.caja((s * 1.045, yy, zz), (.431, .107 if zz == zona else .569, l),
                           'moldura', .051 if not n else 0)
                m.caja((s * 1.089, .537, 1.863), (.37, .474, .062), 'negro')
        # Deflector de techo, con perfil ascendente.
        for s in LADOS:
            m.tapa('pintura', [(s * 1.133, y, z) for y, z in
                               [(2.773, 5.264), (2.773, 7.407), (2.886, 7.41),
                                (3.132, 7.261), (3.433, 6.791), (3.55, 6.362), (3.55, 5.264)]], X * s)
        perfil = [(2.773, 7.407), (2.886, 7.41), (3.132, 7.261), (3.433, 6.791),
                  (3.55, 6.362), (3.55, 5.264), (2.773, 5.264)]
        m.parche('pintura', [[(x, y, z) for x in rango(-1.133, 1.133, 4)] for y, z in perfil])
        if self.medio:
            m.caja((0, 3.58, 6.076), (.961, .064, .643), 'gunmetal', .028)
            m.caja((0, 2.758, 7.397), (2.296, .148, .206), 'moldura', .054)
            for x in [-.992, -.45, 0, .45, .992]:
                m.caja((x, 2.794, 7.509), (.113, .039, .026), 'diodo', .011)
        m.caja((0, .659, 3.807), (1.51, .352, 4.371), 'moldura', .047 if not n else 0)
        if self.alto:
            for x in [-.961, .961]:
                m.caja((x, .387, 4.231), (.597, .095, 1.684), 'moldura', .041)
                for j in range(11):
                    m.caja((x, .44, 3.504 + .14 * j), (.536, .023, .017), 'satin', .008)
            for z in self.ejes[:2]:
                m.tubo([(-1.03, .493, z), (1.03, .493, z)], .103, 'acero', 10)
            # Plato de quinta rueda y dos mangueras neumáticas enrolladas.
            m.tubo([(0, .813, 2.55), (0, 1.121, 2.55)], .474, 'gunmetal', 18, True)
            for s, mat in [(-1, 'reflector'), (1, 'amarillo')]:
                m.tubo([(s * .343 + .083 * cos(a), 1.47 + .14 * sin(a * .13) + .083 * sin(a),
                         5.427 - a * .0093) for a in rango(0, 15 * pi, 78)], .021, mat, 6)

    def semi(self):
        """Geometría en reposo. El visor compone el giro en la quinta rueda (z = 2,55)."""
        m = self.remolque = Malla('remolque' + str(self.n))
        n = self.n
        zi, zf = -7.65, 4.957
        zc = (zi + zf) / 2
        largo = zf - zi
        sup = lambda x, y, a: Vector((x, y, zi - a))
        m.caja((0, 2.483, zc), (2.453, 2.702, largo - .126), 'lona', .053 if not n else 0)
        m.caja((0, 1.034, zc), (1.427, .244, largo - .175), 'moldura', .032 if not n else 0)
        for s in LADOS:
            # Lona tensada con doble dobladillo, bandas y tensores de carraca.
            zetas = rango(zi + .163, zf - .154, (75, 12, 1)[n])
            # Dos filas interiores evitan que la oclusión de los perfiles
            # superior e inferior se interpole por toda la lona en LOD1.
            alturas = ([1.32, 1.473, 1.91, 2.402, 3.47, 3.711],
                        [1.32, 1.52, 3.50, 3.711], [1.32, 3.711])[n]
            def caida(i, y):
                return .012 * sin(i * 5.57) * clamp(2.237 - y) + (.006 if i % 3 else -.006)
            m.parche('atlas', [[(s * (1.249 + caida(i, y)), y, z)
                                for i, z in enumerate(zetas)] for y in alturas], X * s,
                     [[tex('lona', 1 - i / (len(zetas) - 1), 1 - (y - 1.32) / 2.391)
                       for i in range(len(zetas))] for y in alturas])
            if self.medio:
                for z in [zi + .083, zf - .081]:
                    m.caja((s * 1.222, 2.486, z), (.095, 2.687, .177), 'galva', .029 if not n else 0)
                for y in [1.239, 3.751]:
                    m.caja((s * 1.219, y, zc), (.098, .204 if y < 2 else .144, largo), 'satin',
                           .029 if not n else 0)
                for j, z in enumerate(rango(zi + .462, zf - .448, 18)):
                    m.caja((s * 1.272, 1.192, z), (.018, .046, .441), 'amarillo')
                    if j % 4 == 0:
                        m.caja((s * 1.273, 1.132, z), (.044, .073, .127), 'inter', .018)
                    if self.alto:
                        m.caja((s * 1.271, 1.406, z), (.022, .224, .058), 'gunmetal', .009)
                        m.caja((s * 1.289, 1.341, z), (.023, .149, .074), 'galva', .009)
                        m.caja((s * 1.296, 1.368, z), (.022, .068, .048), 'acero', .01)
                for a in [.568, .815]:
                    m.caja((s * 1.194, a, -.826), (.071, .127, 3.608), 'galva', .023 if not n else 0)
                for z in [-2.502, -.794, .836]:
                    m.caja((s * 1.155, .857, z), (.097, .581, .088), 'gunmetal', .021 if not n else 0)
                m.caja((s * .793, .795, 1.161), (.172, .769, .189), 'gunmetal', .035 if not n else 0)
                m.caja((s * .793, .412, 1.161), (.301, .074, .303), 'moldura', .034 if not n else 0)
                m.caja((s * 1.056, .557, -6.73), (.378, .635, .078), 'negro')
                for eje in self.ejes[2:]:
                    m.caja((s * 1.068, 1.076, eje), (.388, .041, 1.184), 'moldura')
                    if self.alto:
                        m.tubo([(s * .032, .5, eje), (s * .982, .5, eje)], .088, 'acero', 9)
        # Puertas, cierre de cuatro barras, protectores de bajos y pilotos.
        for s in LADOS:
            m.caja((s * .596, 2.472, zi + .024), (1.167, 2.481, .073), 'marfil', .024 if not n else 0)
            m.caja((s * 1.135, 2.421, zi - .038), (.051, 2.382, .022), 'reflector')
            for x in [.166, .937]:
                m.tubo([(s * x, y, zi - .064) for y in [1.244, 3.684]], .023, 'galva', (9, 6, 3)[n])
                if self.medio:
                    for y in [1.274, 1.867, 2.853, 3.634]:
                        m.caja((s * x, y, zi - .057), (.089, .068, .056), 'gunmetal',
                               .022 if not n else 0)
                    m.caja((s * x, 1.654, zi - .081), (.304, .063, .05), 'galva', .016 if not n else 0)
            if self.medio:
                for y in [1.413, 2.085, 2.763, 3.437]:
                    m.caja((s * 1.112, y, zi - .07), (.252, .063, .052), 'galva', .018 if not n else 0)
                panel(m, 'amarillo', sup, -Z, s * .531, 1.393, .546, .143, .008, .087)
                borde(m, 'reflector', sup, -Z, s * .531, 1.393, .556, .158, .009, .023, .092, .093)
            m.caja((s * .964, .928, zi + .073), (.552, .244, .166), 'moldura', .037 if not n else 0)
            for x, ancho, mat in [(1.121, .133, 'stop'), (.969, .141, 'inter'), (.798, .139, 'freno')]:
                m.caja((s * x, .948, zi - .029), (ancho, .127, .043), mat, .02 if not n else 0)
            m.caja((s * .534, .804, zi + .086), (.087, .539, .083), 'gunmetal', .018 if not n else 0)
        for y in [1.311, 3.651]:
            m.caja((0, y, zi - .037), (2.249, .046, .032), 'reflector')
        m.caja((0, .559, zi + .049), (2.391, .141, .124), 'satin', .04 if not n else 0)
        m.caja((0, .937, zi + .12), (1.406, .241, .268), 'moldura', .027 if not n else 0)
        placa(m, sup, -1, 0, .935, n)
