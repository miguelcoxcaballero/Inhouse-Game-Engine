"""Superficies paramétricas de carrocería, lunas, aletas y guarnecidos."""
from math import cos, sin, sqrt, pi, tau, exp
from mathutils import Vector, Matrix
from taller import Malla, X, Y, Z, LADOS, curva, clamp, interp, rango, tex
from elementos import aro, volante, parabrisas, asientos, panel, borde, placa, optica


class Turismo:
    def __init__(self, tipo, p, nivel):
        self.tipo, self.p, self.n = tipo, p, nivel
        self.alto = nivel == 0
        self.m = Malla('chapa' + str(nivel))
        self.g = Malla('cristal' + str(nivel))
        self.h, self.w = p.L / 2, p.W / 2
        self.util = tipo == 'utilitario'
        self.suv = tipo == 'suv'
        self.van = tipo == 'furgoneta'
        self.familiar = tipo == 'familiar'
        self.sedan = tipo == 'berlina'
        self.sport = tipo == 'compacto'
        self.bajo = .21 if self.suv else (.205 if self.van else .147)
        self.ejes = [self.h - p.fo, self.h - p.fo - p.wb]
        self.ancho_rueda = .233 if self.suv or self.van else (.195 if self.util else .216)
        self.via = self.w - self.ancho_rueda / 2 - .036
        self.posiciones = [(s * self.via, p.r, z) for z in self.ejes for s in LADOS]
        self.arco = p.r + (.071 if self.suv or self.van else .048)
        self.ini = -self.h + (.067 if self.van else .136)
        self.fin = self.h - (.118 if self.van else .198)
        self.rg = self.ini if self.van else max(p.rg, self.ini + .024)
        self.re = self.ini if self.van else p.roofEnd
        self.cortes = p.doors
        # Un portón tendido y un pilar C ancho distinguen al compacto de la
        # carrocería larga. El utilitario de tres puertas lleva un único tirador.
        if self.sport:
            self.rg = self.ini + .103
            self.re = -1.438
        if self.util:
            self.cortes = [.797, -.466]
            self.re = -1.637
        if self.suv:
            self.re = -1.608
        cintura = .086 if self.sport else .055 if self.suv else .019 if self.sedan else -.02
        self.top = curva([
            (self.ini, p.deckY - .067), (self.rg, p.deckY + cintura),
            (-.45, p.belt + .023), (p.cowl, p.hoodY - .016),
            (self.fin - .245, p.noseY + .123), (self.fin - .1, p.noseY + .077),
            (self.fin, p.noseY + .025)
        ] if not self.van else [
            (self.ini, p.belt), (.45, p.belt), (p.cowl, p.hoodY + .045),
            (self.fin - .13, p.noseY + .13), (self.fin, p.noseY + .041)
        ])
        self.planta = curva([(self.ini, self.w - (.035 if self.van else .10)),
                             (self.ini + .1, self.w - .025),
                             (self.ejes[1], self.w), (0, self.w - .009), (self.ejes[0], self.w),
                             (self.fin - .28, self.w - .018), (self.fin - .09, self.w - .064),
                             (self.fin, self.w - (.08 if self.van else .157))])
        self.perfil = curva([(0, -.07), (.033, -.031), (.109, -.018), (.194, -.024),
                             (.36, -.034), (.67, -.017), (.725, -.013), (.74, -.004),
                             (.777, 0), (.865, -.004), (.941, -.019), (1, -.053)])
        self.preparar()

    def ancho(self, z, y):
        t = clamp((y - self.bajo) / (self.top(z) - self.bajo))
        f = self.perfil(t)
        dz = min(abs(z - a) for a in self.ejes)
        aleta = clamp(1 - max(0, dz - self.arco - .032) * 5)
        return self.planta(z) + f * (1 - .57 * aleta) - aleta * .021 * t ** 6

    def testero(self, d):
        z = self.fin if d > 0 else self.ini
        def punto(x, y, a=0):
            t = clamp((y - self.bajo) / (self.top(z) - self.bajo))
            b = .066 * (1 - clamp(t * 2.8)) ** 2 + .054 * clamp((t - .82) * 5.55) ** 2
            # Cambio de plano entre faldón, franja de impacto y cerramiento superior.
            b += .019 * exp(-((t - .68) * 13) ** 2)
            if d > 0:
                b += .029 * clamp(1 - t * 1.91) * (1 - clamp(abs(x) * 1.45))
            q = min(1, abs(x) / self.ancho(z, y))
            sale = (self.h - abs(z) - b) * (1 - q ** (3 if d > 0 else 4)) ** .68
            return Vector((x, y, z + d * (sale + a)))
        return punto

    def lateral(self, s):
        return lambda z, y, a=0: Vector((s * (self.ancho(z, y) + a), y, z))

    def preparar(self):
        self.chapa()
        self.cabina()
        self.frontal()
        self.trasera()
        self.puertas()
        self.interiores()
        if self.bajo < .20:
            self.voladizos()

    def voladizos(self):
        # El borde del paragolpes se eleva 11 cm sobre la talonera. La rampa
        # arranca fuera del paso de rueda para que asome el neumático desde
        # la cámara a 1,26 m. Se calcula antes de las normales y de la AO.
        def suave(a, b, x):
            t = clamp((x - a) / (b - a))
            return t * t * (3 - 2 * t)

        def perfil(x, y, z):
            eje = self.ejes[int(z < 0)]
            borde = abs(eje) + self.p.r + .046
            t = suave(borde, self.h - .022, abs(z))
            k = 1 - suave(.18, .52, y)
            return x, y + .11 * t * k, z

        for malla in (self.m, self.g):
            malla.v = [perfil(*v) for v in malla.v]

    def chapa(self):
        m, p, n = self.m, self.p, self.n
        a, b = self.ini, self.fin
        zetas = [a, b, self.rg, p.cowl]
        if n < 2:
            zetas += [a + .038, a + .1, a + .25, b - .28, b - .09, b - .037, b - .245, 0]
        if self.alto:
            zetas.extend(rango(a, b, 18))
            zetas.extend(self.cortes)
        R, r = self.arco, p.r
        for z in self.ejes:
            for d in LADOS:
                zetas.append(z + d * (R + .002))
            zetas += [z + R * cos(t) for t in rango(0, pi, (28, 14, 7)[n])]
        zetas = sorted({round(z, 6) for z in zetas if a - 1e-5 <= z <= b + 1e-5})
        def suelo(z):
            dist = min(abs(z - a) for a in self.ejes)
            return self.bajo if dist > R + .00001 else r + sqrt(max(0, R * R - dist * dist))
        niveles = ([0, .034, .109, .15, .19, .27, .36, .43, .51, .625, .67, .69, .725, .74, .777, .835, .864, .9, .94, .982, 1],
                   [0, .07, .25, .35, .54, .69, .74, .78, .93, 1], [0, .25, .69, .81, 1])[n]
        for s in LADOS:
            lado = self.lateral(s)
            m.parche('pintura', [[lado(z, max(suelo(z), interp(self.bajo, self.top(z), t)))
                                  for z in zetas] for t in niveles], X * s)
            # Pestaña del paso de rueda, retorno de chapa, guardabarros y tapa interior.
            for eje in self.ejes:
                def arco(radio):
                    return [(eje + radio, self.bajo)] + [
                        (eje + radio * cos(t), r + radio * sin(t))
                        for t in rango(0, pi, (28, 14, 7)[n])
                    ] + [(eje - radio, self.bajo)]
                interior = s * (self.w - self.ancho_rueda - .113)
                m.parche('negro', [[lado(z, y) for z, y in arco(R)],
                                    [(interior, y, z) for z, y in arco(R)]], girar=s > 0)
                m.tapa('negro', [(interior, y, z) for z, y in arco(R)], X * s)
                if n < 2:
                    franjas = [(.0, -.013), (.001, .008), (.013, .013),
                               (.043 if self.suv else .024, .012), (.069 if self.suv else .043, .001)]
                    if n:
                        franjas = [franjas[1], franjas[-1]]
                    m.parche('moldura' if self.suv or self.van else 'pintura',
                              [[lado(z, y, t) for z, y in arco(R + offset)] for offset, t in franjas],
                              X * s)
            for za, zb in [(a, self.ejes[1] - R), (self.ejes[1] + R, self.ejes[0] - R),
                           (self.ejes[0] + R, b)]:
                ze = [z for z in zetas if za - .0001 <= z <= zb + .0001]
                if n < 2:
                    m.parche('negro', [[lado(z, self.bajo) for z in ze],
                                      [(s * (self.w - .34), self.bajo, z) for z in ze]], -Y)
            if n < 2:
                z0, z1 = self.ejes[1] + R + .01, self.ejes[0] - R - .01
                talon = 'moldura' if self.suv or self.van or self.sport else 'pintura'
                m.caja((s * (self.w - .066), self.bajo + .042, (z0 + z1) * .5),
                       (.094, .09, z1 - z0), talon, .023 if not n else 0)
                if self.suv or self.sedan:
                    m.caja((s * (self.w - .012), self.bajo + .063, (z0 + z1) * .5),
                           (.022, .025, z1 - z0 - .082), 'satin', .008 if not n else 0)
        m.caja((0, self.bajo + .052, (a + b) * .5), ((self.w - .326) * 2, .108, b - a),
               'negro', .03 if not n else 0)
        if self.alto:
            for z in self.ejes:
                m.tubo([(-self.via, r, z), (self.via, r, z)], .046, 'acero', 8)
            m.tubo([(.24, self.bajo + .016, self.ejes[0]), (.23, self.bajo - .01, -1.03),
                    (.47, self.bajo, a + .08)], .029, 'acero', 8)

        for d in LADOS:
            fin = a if d < 0 else b
            punta = self.testero(d)
            columnas = rango(-1, 1, (20, 10, 4)[n])
            m.parche('pintura',
                     [[punta(u * self.ancho(fin, y), y) for u in columnas]
                      for y in [interp(self.bajo, self.top(fin), t) for t in niveles]], Z * d)
            if self.van and d < 0:
                continue
            junta = self.rg if d < 0 else p.cowl
            largo = abs(fin - junta)
            def tapa(t, u, delta=0):
                z = interp(junta, fin, t)
                ceja = (1 - u * u)
                po = .058 * (1 - t) + .036 * sin(t * pi)
                if d == 1:
                    po += .014 * exp(-((abs(u) - (.63 + .12 * (1 - t))) * 16) ** 2) * sin(t * pi)
                y = self.top(z) + po * ceja + delta
                x = u * self.ancho(z, self.top(z))
                zt = punta(u * self.ancho(fin, self.top(fin)), self.top(fin)).z
                return Vector((x, y, z + (zt - fin) * t ** 3))
            paso = max(1, round(largo * (15, 6, 2)[n]))
            m.parche('pintura', [[tapa(t, u) for u in columnas] for t in rango(0, 1, paso)], Y)
            if self.alto:
                for s in LADOS:
                    m.tubo([tapa(t, s * (.84 - .11 * t), .0015) for t in rango(.01, 1, paso)],
                           .004, 'junta', 4)
                m.tubo([tapa(.984, u, .002) for u in rango(-.731, .731, 22)], .004, 'junta', 4)

    def linea_cabina(self, q):
        p = self.p
        return (interp(self.rg, self.re, q) - (.0 if self.van else .045 * sin(q * pi)),
                interp(p.cowl, p.wsTop, q) + .06 * sin(q * pi))

    def ventana(self, s):
        p = self.p
        def punto(z, q, d=0):
            a, b = self.linea_cabina(q)
            t = clamp((z - a) / (b - a))
            zb = interp(self.rg, p.cowl, t)
            caida = .070 if self.sport else .061 if self.sedan or self.suv else .029
            techo = p.H - .081 - caida * (1 - t) ** 2.85 - .023 * t ** 3
            y = interp(self.top(zb), techo, q)
            w = self.ancho(zb, self.top(zb))
            destino = self.w * (.91 if self.van else .753 if self.suv or self.familiar else .72)
            x = interp(w, destino - .024 * (2 * t - 1) ** 2, q) + .031 * sin(q * pi)
            return Vector((s * (x + d), y, z))
        return punto

    def cabina(self):
        p, m, n = self.p, self.m, self.n
        v, k = (9, 4, 1)[n], (12, 6, 4)[n]
        for d in LADOS:
            def parabrisas_p(u, q, a=0):
                z = self.linea_cabina(q)[int(d > 0)]
                x, y, _ = self.ventana(1)(z, q)
                return Vector((x * u, y + (.058 + .023 * q) * (1 - u * u) + (0 if self.van else a),
                               z + d * (.067 * sin(pi * q) * (1 - u * u) + a)))
            if d < 0 and self.van:
                m.parche('pintura', [[parabrisas_p(u, q) for u in rango(-1, 1, k)]
                                     for q in rango(0, 1, v)], -Z)
            else:
                parabrisas(m, self.g, parabrisas_p, Z * d + Y * .4, n, self.van, d < 0)
        def techo(z, u):
            x, y, _ = self.ventana(1)(z, 1)
            return Vector((u * x, y + (1 - u * u) * .081, z))
        cubierta = [[techo(z, u) for u in rango(-1, 1, k)] for z in rango(self.re, p.wsTop, v)]
        m.parche('pintura', cubierta, Y)
        if n < 2:
            m.parche('tablero', [[punto - .026 * Y for punto in fila] for fila in cubierta], -Y)
        if n < 2:
            for s in LADOS:
                if self.alto:
                    m.tubo([techo(z, .92 * s) for z in rango(self.re, p.wsTop, v)], .006, 'moldura', 4)
                if self.suv or self.familiar:
                    z0, z1 = self.re + .12, p.wsTop - .17
                    m.tubo([techo(z, .825 * s) + Y * b for z, b in
                            [(z0, 0), (z0 + .13, .047), ((z0 + z1) * .5, .052),
                             (z1 - .13, .047), (z1, 0)]], .024, 'aleacion', 6, True)
            if not self.van:
                z = self.re + .26
                m.caja(techo(z, 0), (.068, .045, .18), 'moldura', .02)
                if self.util or self.sedan:
                    m.tubo([techo(z, 0), techo(z, 0) + Vector((0, .115, -.18))], .006, 'negro', 5)
                else:
                    m.caja(techo(z, 0) + Y * .027, (.036, .064, .09), 'pintura', .014,
                           Matrix.Rotation(-.46, 3, 'X'))
        if not self.sedan and not self.van and n < 2:
            # La visera sigue la curvatura transversal del techo.
            filas = []
            for t, dy in [(.012, -.018), (.028, .009), (-.156, -.009), (-.166, -.037), (-.134, -.045), (.012, -.018)]:
                filas.append([techo(self.re, q) + Vector((0, dy, t)) for q in rango(-.978, .978, k)])
            m.parche('pintura', filas)
            for s in LADOS:
                m.tapa('pintura', [f[0 if s < 0 else -1] for f in filas[:-1]], X * s)
            m.caja((0, techo(self.re, 0).y - .034, self.re - .165), (.39, .021, .014), 'stop')

        for s in LADOS:
            lateral = self.ventana(s)
            curvas = rango(0, 1, v)
            def franja(mat, izq, der, a=.0, dest=m, qs=curvas, ncol=1):
                dest.parche(mat, [[lateral(z, q, a) for z in rango(izq(q), der(q), ncol)] for q in qs], X * s)
                if dest is m and n < 2:
                    m.parche('tablero', [[lateral(z, q, a - .019) for z in rango(izq(q), der(q), ncol)]
                                         for q in qs], -X * s)
            izq = lambda q: self.linea_cabina(q)[0]
            der = lambda q: self.linea_cabina(q)[1]
            atras = (lambda q: .69 - q * .006) if self.van else (lambda q: izq(q) + .195 + .028 * q)
            if self.sport:
                # Dos lunas laterales y un quiebro sobre el paso de rueda trasero.
                atras = lambda q: -1.415 + .092 * q + .258 * (max(q - .29, 0) / .71) ** 1.22
            elif self.suv:
                atras = lambda q: izq(q) + .261 + .035 * q
            elif self.util:
                atras = lambda q: izq(q) + .284 - .033 * sin(q * pi)
            delante = lambda q: der(q) - (.104 if self.van else .114)
            franja('pintura', izq, atras, ncol=4 if self.van or self.sport else 2)
            franja('pintura', delante, der, ncol=2)
            b = lambda q: self.cortes[1] - q * .067
            c = lambda q: self.cortes[-1] - q * .11
            ventanas = [(atras, delante)] if self.van else [(lambda q: b(q) + .057, delante)]
            if not self.van:
                franja('negro', lambda q: b(q) - .057, lambda q: b(q) + .057, -.002)
                if self.familiar or self.suv:
                    franja('moldura', lambda q: c(q) - .028, lambda q: c(q) + .028)
                    ventanas.extend([(atras, lambda q: c(q) - .028), (lambda q: c(q) + .028, lambda q: b(q) - .057)])
                else:
                    ventanas.append((atras, lambda q: b(q) - .057))
            for j, (a, z) in enumerate(ventanas):
                q0, q1 = .081 if self.sport and j else .055, .924
                franja('moldura', a, z, qs=[0, q0], ncol=2)
                franja('moldura', a, z, qs=[q1, 1], ncol=2)
                franja('luna' if j == 0 or self.sedan else 'humo', a, z, -.006, self.g,
                       rango(q0, q1, v), 3 if n < 2 else 1)
                if self.alto:
                    for fin, lado in [(a, 1), (z, -1)]:
                        m.tubo([lateral(fin(q) + lado * .003, q) for q in curvas], .009, 'junta', 5)
                    for q in [q0, q1]:
                        m.tubo([lateral(t, q, -.002) for t in rango(a(q), z(q), 4)], .007, 'negro', 4)
            if self.alto or (self.sedan and n == 1):
                mat = 'cromo' if self.sedan or self.familiar or self.suv else 'moldura'
                m.tubo([lateral(t, .018, .003) for t in rango(atras(.018), delante(.018), k)], .011, mat, 5)

    def frontal(self):
        p, m, n = self.p, self.m, self.n
        f = self.testero(1)
        y = p.noseY
        w = self.w
        g = .39 if self.util else (.49 if self.sedan or self.suv else .446)
        alto = .19 if self.sedan else .24 if self.suv else .155 if self.van else .11
        centro = y - alto / 2 - .028
        abajo = self.bajo
        seg = (12, 6, 2)[n]
        # Dos aberturas con recerco y lamas de distinta profundidad.
        def parrilla(x, y0, a):
            escala = 1 - .185 * (centro + alto * .5 - y0) / alto if self.suv else 1
            return f(x * escala, y0, a)
        if self.suv or self.sedan:
            panel(m, 'cromo', parrilla, Z, 0, centro, 2 * g + .03, alto + .026, .046, .003, 2, seg)
        panel(m, 'atlas' if self.sport or self.suv else 'junta', parrilla, Z, 0, centro,
              2 * g, alto, .036 if n < 2 else 0, .009 if n < 2 else .028, 2, seg,
              'rejilla' if self.sport or self.suv else None)
        if n == 0:
            borde(m, 'gunmetal', parrilla, Z, 0, centro, 2 * g + .006, alto + .009, .038, .009, .021, .01, 3)
            if self.suv:
                for t in rango(centro - alto * .35, centro + alto * .35, 4):
                    m.tubo([parrilla(x, t, .018) for x in rango(-g + .025, g - .025, 10)], .008, 'satin', 5)
            if self.sedan:
                for x in rango(-g + .037, g - .037, 17):
                    m.caja(f(x, centro, .013), (.013, alto - .033, .018), 'cromo', .005)
            elif not self.sport and not self.suv:
                for t in rango(centro - alto * .28, centro + alto * .28, 2):
                    m.tubo([f(x, t, .013) for x in rango(-g + .018, g - .018, 6)], .006,
                           'satin' if self.familiar else 'gunmetal', 4)
        anchura = .53 if self.sport else .42 if self.suv else .47
        labio = abajo + (.089 if self.suv else .063)
        medida = .14 if not self.van else .225
        def boca(x, y0, a):
            conicidad = .212 if self.sport else -.136 if self.suv else .072
            return f(x * (1.0 - conicidad * (y0 - labio) / medida), y0, a)
        if n == 2:
            panel(m, 'moldura', boca, Z, 0, labio + medida / 2, anchura * 2, medida, 0, .019, 1, 3)
        if n < 2:
            panel(m, 'atlas', boca, Z, 0, labio + medida / 2, anchura * 2, medida, .036, .01, 2, seg, 'rejilla')
            panel(m, 'moldura', f, Z, 0, abajo + .036, 2 * (w - .26), .068, .02, .014, 1, seg)
            if self.suv or self.sedan:
                panel(m, 'satin', f, Z, 0, abajo + .058, .99, .035, .015, .02, 2, seg)
            if self.alto:
                for a in range(3 if not self.van else 5):
                    m.tubo([boca(x, labio + .034 + .034 * a, .015)
                            for x in rango(-anchura + .018, anchura - .018, 8)], .007, 'gunmetal', 4)
        placa(m, f, 1, 0, (centro - alto / 2 + labio + medida) * .5, n)

        for s in LADOS:
            self.luces(s, 1, g + .005)
            if n < 2:
                borde_y = .345 if not self.suv else .415
                xf = min(self.ancho(self.fin, borde_y) - .098, w - .285)
                ancho = .184 if self.suv or self.sport else .151
                def lateral_foco(x, yy, a):
                    return f(s * x, yy, a)
                altura = .157 if self.suv or self.sport else .114
                panel(m, 'moldura', lateral_foco, Z, xf, borde_y, ancho, altura, .037, .017, 2, 5)
                if self.alto:
                    borde(m, 'satin' if self.suv else 'gunmetal', lateral_foco, Z, xf, borde_y,
                          ancho, altura, .036, .01, .009, .022, 3)
                    optica(m, f, 1, s, xf, borde_y, .04, n)
                    if self.sport:
                        for t in [-.058, .058]:
                            m.tubo([lateral_foco(x, borde_y + t, .024) for x in rango(xf - .068, xf + .064, 5)],
                                   .007, 'gunmetal', 4)
        if self.alto:
            m.tubo([f(x, y - .172, .002) for x in rango(-w + .235, w - .235, 17)], .004, 'junta', 4)

    def trasera(self):
        m, n = self.m, self.n
        f = self.testero(-1)
        w, y = self.w, self.top(self.ini)
        # Receso de la placa y junta de portón.
        ym = .739 if self.van else y - (.24 if not self.suv else .265)
        if n == 2:
            panel(m, 'moldura', f, -Z, 0, self.bajo + .068, w * 1.52, .128, 0, .017, 1, 4)
        if n < 2:
            panel(m, 'gunmetal', f, -Z, 0, ym, .569, .146, .026, .008, 2, 4)
            panel(m, 'cromo' if self.sedan or self.familiar else 'moldura', f,
                  -Z, 0, ym + .092, .582 if not self.sedan else 1.12, .024, .009, .023, 1, 8)
            m.tubo([f(x, .456 if not self.suv else .55, .003) for x in rango(-w + .19, w - .19, 16)],
                   .004, 'junta', 4)
            panel(m, 'moldura', f, -Z, 0, self.bajo + .068, w * 1.52, .128, .028, .009, 2, 12)
        placa(m, f, -1, 0, ym, n)
        for s in LADOS:
            if self.alto and not self.van:
                ly = y - (.139 if self.util else .105)
                alto = .226 if self.util else .125 if self.suv else .156
                m.tubo([f(s * xq, yq, .003) for xq, yq in
                        [(.516, y), (.502, ly), (.492, ly - alto / 2 - .036),
                         (.478, .55), (.443, .523), (0, .523)]], .004, 'junta', 4)
                panel(m, 'reflector', f, -Z, s * (w - .308), self.bajo + .194, .178, .027, .01, .012, 2, 4)
            if self.van:
                # Plafón alto de las puertas gemelas, sobre un apoyo de goma.
                cen = (s * .874, 1.128, -self.h - .018)
                m.caja(cen, (.159, .632, .108), 'negro', .03 if not n else 0)
                for cy, alto, mat in [(1.304, .223, 'freno'), (1.102, .14, 'inter'),
                                      (.97, .093, 'aleacion'), (.886, .051, 'stop')]:
                    m.caja((s * .874, cy, -self.h - .078), (.14, alto, .046),
                           mat, .021 if not n else 0)
            else:
                self.luces(s, -1, w - (.384 if self.util else .52))
            if (self.sport or s == 1) and self.alto and not self.van:
                salida = f(s * .53, self.bajo + .088, .027)
                m.tubo([salida + Z * .085, salida], .046, 'cromo', 14)
                m.tubo([salida + Z * .063, salida - Z * .001], .039, 'negro', 14, True)
        if self.suv and n < 2:
            panel(m, 'freno', f, -Z, 0, y - .085, .82, .032, .01, .017, 1, 10)
        if self.van:
            self.porton()

    def porton(self):
        m = self.m
        f = lambda x, y, d: (x, y, self.ini - d)
        for s in LADOS:
            if self.n < 2:
                for z in [1.32, 1.935]:
                    m.caja((s * .832, z, self.ini - .055), (.113, .068, .098), 'moldura', .013)
                panel(m, 'humo', f, -Z, s * .408, 1.66, .723, .60, .058, .095, 3, 5)
        m.caja((0, 1.54, self.ini - .091), (.016, 1.32, .022), 'junta')
        m.caja((.12, 1.24, self.ini - .092), (.18, .056, .031), 'moldura', .015)
        m.caja((0, 2.19, self.ini - .04), (.32, .054, .06), 'stop')

    def puertas(self):
        p, m, n = self.p, self.m, self.n
        r = self.arco
        for s in LADOS:
            lateral = self.lateral(s)
            if n == 2:
                for i, z in enumerate(self.cortes):
                    y0 = self.bajo + .088
                    if min(abs(z - a) for a in self.ejes) < r:
                        y0 = p.r + r
                    niveles = [interp(self.bajo, self.top(z), t) for t in (.25, .69, .81, .975)]
                    m.parche('junta', [[lateral(z + dz, y, .023) for dz in (-.006, .006)]
                                       for y in [y0] + [yy for yy in niveles if yy > y0]], X * s)
                    if i:
                        m.parche('gunmetal', [[lateral(z + dz, self.top(z) - h, .028) for dz in (.07, .228)]
                                             for h in (.107, .148)], X * s)
            if n < 2:
                # Burlete hundido visualmente y labios de chapa a los lados del hueco.
                for i, z in enumerate(self.cortes):
                    pila = []
                    for t in rango(0, 1, 16 if not n else 6):
                        y = interp(self.bajo + .098, self.top(z), t)
                        zz = z + .014 * sin(pi * t)
                        if i == 0:
                            zz = min(zz, self.ejes[0] - sqrt(max(0, (r + .042) ** 2 - max(0, y - p.r) ** 2)))
                        if i == len(self.cortes) - 1:
                            zz = max(zz, self.ejes[-1] + sqrt(max(0, (r + .042) ** 2 - max(0, y - p.r) ** 2)))
                        pila.append((zz, y))
                    if self.alto:
                        m.parche('pintura', [[lateral(xx + a, y, b) for xx, y in pila]
                                             for a, b in [(-.013, .001), (-.005, .006), (.005, .006), (.012, .001)]],
                                 X * s)
                    m.tubo([lateral(zz, y, .006) for zz, y in pila], .0035, 'junta', 4)
                    if i:
                        c = lateral(z + .161, self.top(z) - .127, .011)
                        m.caja(c, (.021, .058, .196), 'moldura', .01 if not n else 0)
                        m.caja(c + X * s * .021, (.038, .033, .182),
                               'cromo' if self.sedan else 'pintura', .015 if not n else 0)
                if self.alto:
                    if self.util:
                        m.caja((s * (self.w - .021), .435, -.04), (.045, .081, self.p.wb - .954),
                               'moldura', .016)
                    if s == -1 and not self.van:
                        aro(m, lateral(self.ejes[1] - .15, self.top(self.ejes[1]) - .132, .004),
                            .076, .004, X * s, 'junta', 18, 4)
            z = p.cowl - (.345 if not self.van else .429)
            y = self.top(z) + (.078 if not self.van else .122)
            punto = Vector((s * (self.w + .078), y, z))
            if n < 2:
                m.tubo([lateral(z + .061, y - .092), punto + Vector((-.064 * s, -.045, .026)), punto],
                       .03, 'moldura', 6, True)
            alto = .248 if self.van else .126
            m.caja(punto, (.208, alto, .117), 'moldura' if self.van else 'pintura', .054 if n < 2 else 0)
            if n < 2:
                m.caja(punto - Z * .051, (.188, alto * .86, .034), 'moldura', .015)
                m.caja(punto - Z * .068, (.161, alto * .715, .008), 'cromo', .003)
                m.caja(punto + Z * .059, (.137, .013, .014), 'inter', .005)
            if self.van and n < 2:
                # Dos embuticiones de la puerta corredera y del panel fijo trasero.
                sup = self.ventana(s)
                for x0, ancho in [(-1.715, 1.335), (-.164, 1.562)]:
                    borde(m, 'pintura', sup, X * s, x0, .46, ancho + .056, .689,
                          .092, .021, .002, .015, 4)
                    borde(m, 'satin', sup, X * s, x0, .46, ancho + .009, .641,
                          .07, .006, .016, .009, 4)
                for z in (.68, -.99):
                    m.tubo([sup(z, t, .005) for t in rango(.01, .94, 8)], .006, 'junta', 4)
                m.caja((s * .985, .478, -.084), (.04, .135, 2.11), 'moldura', .009)
                m.caja((s * .969, .478, -2.40), (.04, .135, .30), 'moldura', .009)
                m.caja((s * .973, 1.198, -1.028), (.043, .043, 2.879), 'gunmetal', .01)
                m.caja((s * .983, 1.067, .459), (.039, .073, .208), 'moldura', .014)

    def interiores(self):
        p, m, n = self.p, self.m, self.n
        if n == 2:
            m.caja((0, p.belt - .148, .0), (1.43, .193, min(2, p.wb)), 'tablero')
            for s in LADOS:
                m.caja((s * .358, p.belt + .014, -.23 if not self.van else .85),
                       (.379, .474, .125), 'tablero')
            return
        y = .775 if self.van else .55 if self.suv else .449
        z = 1.015 if self.van else .028
        w = .411 if self.van else .358
        pos = [(s * w, y, z) for s in LADOS]
        if not self.van:
            pos += [(s * w, y + .064, -.805) for s in LADOS]
        asientos(m, pos, n)
        fondo = self.ejes[1] - .122
        m.caja((0, self.bajo + .125, (fondo + p.cowl) / 2),
               (self.w * 1.71, .141, p.cowl - fondo), 'tablero')
        m.caja((0, p.hoodY - .1, p.cowl - .125),
               (self.w * 1.71, .21, .463), 'tablero', .06 if not n else 0)
        if self.van:
            m.caja((0, 1.18, .63), (1.82, 2.01, .061), 'tablero', .024)
            for x in [-.63, -.38, .38, .63]:
                m.caja((x, 1.55, .673), (.081, 1.04, .032), 'tela', .015)
        if not self.van:
            m.caja((0, p.deckY - .13, (self.rg - 1) / 2),
                   (self.w * 1.59, .1, abs(self.rg + 1)), 'tablero')
        if n == 1 and not self.van:
            volante(m, (w, p.hoodY - .067, p.cowl - .522))
            m.caja((0, p.H - .185, p.wsTop + .067), (.244, .066, .049), 'negro', .02)
            for s in LADOS:
                m.caja((s * (self.w - .144), p.belt - .243, -.13),
                       (.083, .36, 1.847), 'tablero', .03)
        if self.alto:
            volante(m, (w, p.hoodY - .067, p.cowl - .522))
            m.caja((0, p.H - .185, p.wsTop + .067), (.244, .066, .049), 'negro', .02)
            m.caja((0, p.H - .115, p.wsTop + .107), (.041, .093, .045), 'negro', .014)
            for s in LADOS:
                m.caja((s * (self.w - .144), p.belt - .243, -.13),
                       (.083, .36, 1.847), 'tablero', .03)

    def luces(self, s, d, x0):
        """Conjunto óptico completo sobre la esquina de la carrocería.

        Una sola parametrización cubre el testero y continúa sobre la aleta.
        u avanza hacia el costado y v sube desde el borde inferior de la lente.
        """
        p, m, n = self.p, self.m, self.n
        frontal = d == 1
        z0 = self.fin if frontal else self.ini
        f = self.testero(d)
        lado = self.lateral(s)
        mascara = 'rejilla' if frontal else 'freno'
        k = (.59 if frontal else .56)
        mat = 'diodo' if frontal else 'stop'
        if frontal:
            x0 += .014 if self.sedan or self.suv else .008
            altura = .147 if self.util or self.van else .085 if self.suv else .118
            base = p.noseY - .037
            largo = .161 if self.sedan else .305 if self.util else .344
        else:
            altura = .198 if self.util else .165 if self.familiar else .119 if self.suv else .153
            base = self.top(self.ini) - .042
            largo = .154 if self.sedan else .294
        def contorno(u):
            a = clamp((u - k) / (1 - k))
            t = clamp(u / k)
            z = z0 - d * a * largo
            alza = self.top(z) - self.top(z0)
            elev = alza * (.87 if frontal else .29)
            if self.van:
                elev += .021 * t
            techo = base + elev + (.026 if frontal and not self.sedan else .012) * (t - .5)
            if self.util:
                techo += .019 * sin(u * pi)
            radio = (.74 + .26 * sin(t * pi * .76)) * (1 - a ** 1.53 * (.79 if not self.sedan else .43))
            if self.sport or self.suv:
                radio -= .11 * max(0, 1 - abs(u - .314) * 8)
            return z, techo - radio * altura, techo
        def punto(u, v, sale=.0):
            z, bajo, alto = contorno(u)
            y = interp(bajo, alto, v)
            t = clamp(u / k)
            if u < k:
                x = interp(x0, self.ancho(z, y), 1 - (1 - t) ** 1.28)
                a = t ** 2 * pi * .5
                q = f(s * x, y)
                return q + Vector((s * sin(a) * sale, 0, d * cos(a) * sale))
            return lado(z, y, sale)
        def panel_luz(obj, material, a, b, y0, y1, prof, tramos, uv=None, curva=None):
            tramo = sorted(set(rango(a, b, tramos) + ([k] if a < k < b else [])))
            def pun(u, h):
                return punto(u, h + (curva(u) if curva else 0), prof)
            obj.parche(material, [[pun(u, h) for u in tramo] for h in (y0, y1)],
                       X * s + Z * d,
                       [[tex(uv, (u - a) / (b - a), v) for u in tramo] for v in [1, 0]] if uv else None)
        seg = (22, 10, 4)[n]
        panel_luz(m, 'junta', 0, 1, 0, 1, .013, seg)
        panel_luz(m, mascara, .012, .978, .075, .922, .018, seg)
        if n == 2:
            panel_luz(m, 'faro' if frontal else 'stop', .022, .584, .284, .85, .034, 3)
            panel_luz(m, 'inter', .61, .93, .26, .64, .024, 1)
            return
        if frontal:
            diametro = min(.048, altura * .345)
            for u, factor in [(.102, .85), (.283, 1)]:
                q = punto(u, .55)
                optica(m, f, d, s, abs(q.x), q.y, diametro * factor, n)
            perfil = lambda u: .18 * clamp((u - .416) * 6)
            y0 = .72 if self.suv else .175
            panel_luz(m, mat, .026, .848, y0, y0 + .084, .036, seg,
                      curva=perfil if not self.suv else None)
            panel_luz(m, 'inter', .546, .864, .49, .734, .032, seg // 2)
            if self.alto:
                for t in rango(.622, .822, 6):
                    panel_luz(m, 'aleacion', t, t + .008, .49, .729, .034, 1)
                self.g.parche('lente', [[punto(t, h, .042 + .005 * sin(pi * h))
                                         for t in rango(.015, .958, 19)] for h in [.06, .52, .94]],
                               X * s + Z * d)
        else:
            perfil = lambda u: .088 * sin(u * tau)
            panel_luz(m, 'stop', .038, .931, .69, .853, .025, seg, curva=perfil)
            if self.suv or self.sport:
                panel_luz(m, 'stop', .087, .86, .512, .578, .026, seg, curva=perfil)
            else:
                panel_luz(m, 'stop', .166, .329, .42, .625, .024, 5)
            panel_luz(m, 'inter', .263, .794, .238, .376, .023, seg)
            panel_luz(m, 'aleacion', .044, .24, .216, .38, .024, seg // 3)
            if self.alto:
                self.g.parche('lente', [[punto(t, h, .034 + .005 * sin(pi * h))
                                         for t in rango(.015, .958, 19)] for h in [.06, .51, .94]],
                               X * s + Z * d)
                for t in rango(.09, .823, 18):
                    panel_luz(m, 'reflector', t, t + .005, .677, .876, .027, 1, curva=perfil)
                if self.familiar:
                    sup = self.ventana(s)
                    paño = [[sup(self.linea_cabina(v)[0] + x, v, .016) for x in [.032, .141]]
                            for v in rango(.02, .87, 8)]
                    m.parche('freno', paño, X * s)
                    m.tubo([sup(self.linea_cabina(v)[0] + .083, v, .021) for v in rango(.07, .81, 8)],
                           .014, 'stop', 5)
        if self.alto:
            for v in [.04, .966]:
                m.tubo([punto(t, v, .015) for t in rango(.012, .972, 18)], .005, 'gunmetal', 5)
            for u in [0, .978]:
                m.tubo([punto(u, v, .015) for v in rango(.031, .956, 5)], .005, 'junta', 5)
