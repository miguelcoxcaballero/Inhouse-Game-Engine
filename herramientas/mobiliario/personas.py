"""Proporciones y vestuario de diez viandantes adultos. El eje de la marcha es +Z."""
from dataclasses import dataclass
from math import cos, sin, pi
import numpy as np
from forma import CERO, lineal

# El centenar marca superficies que pueden recibir tinte por instancia.
TRONCO, CABEZA, CADERA = 1, 2, 3
PIERNA, PIE, BRAZO = 10, 20, 30
TINTE = 100


@dataclass(frozen=True)
class Persona:
    id: str
    nombre: str
    altura: float
    hombros: float
    cadera: float
    talla: float
    estilo: str
    peinado: str
    piel: str
    pelo: str
    abrigo: str
    pantalon: str
    zapatos: str
    extra: str = ''

    @property
    def escala(self):
        return self.altura/1.76


PERSONAS = [
    Persona('peaton_01', 'Chubasquero y mochila', 1.78, .193, .098, 1.00, 'parka', 'corto',
            'd89970', '382c28', 'bd5634', '394b5e', '544437', 'mochila'),
    Persona('peaton_02', 'Gabardina y bolso', 1.67, .166, .104, .94, 'gabardina', 'mono',
            'a36448', '301f1b', 'c9a477', '443f48', '6e4234', 'bolso'),
    Persona('peaton_03', 'Cazadora vaquera', 1.73, .196, .097, 1.09, 'vaquera', 'canas',
            'dfad8c', 'd4cec1', '456487', 'a49b88', '6a4630', 'gafas'),
    Persona('peaton_04', 'Sudadera y gorra', 1.84, .194, .094, .965, 'sudadera', 'gorra',
            '87533a', '261c1a', '347063', 'b39b74', 'f1ebdc', 'mochila'),
    Persona('peaton_05', 'Abrigo y bufanda', 1.61, .167, .105, 1.02, 'abrigo', 'ondulado',
            'd6a17f', 'bdb4a6', '713c52', '454650', '43382f', 'bufanda'),
    Persona('peaton_06', 'Chaqueta de punto', 1.72, .171, .098, .91, 'punto', 'largo',
            'e2b190', '854b31', 'e1cda8', '52677e', 'a1623d', 'bolso'),
    Persona('peaton_07', 'Chaleco de trabajo', 1.76, .203, .105, 1.07, 'chaleco', 'rapado',
            'bc825e', '362a24', 'f3b531', '293c50', '4c4439', 'barba'),
    Persona('peaton_08', 'Chaqueta deportiva', 1.65, .166, .102, .97, 'deporte', 'cola',
            'bd8566', '3d2c20', '28647f', '30323d', 'ddd5cd', 'banda'),
    Persona('peaton_09', 'Jersey y gorro', 1.82, .198, .099, 1.02, 'jersey', 'gorro',
            'ae7454', '392a25', '8d4541', '363c44', '9f7959', 'barba'),
    Persona('peaton_10', 'Cazadora corta', 1.69, .166, .103, .96, 'corta', 'rizado',
            '81513e', '2b2523', '856547', '394a5d', 'ae9986', 'gafas'),
]


def tono(c, k):
    return np.clip(lineal(c)*k, .003, 1)


def _calzado(m, p, i):
    n = m.n
    suela = 'e3ded1' if p.estilo in ('sudadera', 'parka', 'corta', 'deporte') else '37312b'
    alto = p.estilo in ('gabardina', 'abrigo', 'chaleco', 'punto')
    k = 11 if not n else 6
    with m.grupo((p.cadera*i, 0, 0), (0, i*.076, 0), PIE+i):
        # La punta es más redonda y la parte posterior se recoge hacia el talón.
        m.torno(CERO, [(0, .051, .133, 0, .044), (.019, .058, .149, 0, .044),
                        (.032, .058, .148, 0, .044)] if not n else
                [(0, .055, .144, 0, .044), (.036, .055, .146, 0, .044)],
                suela, 2, k, tapas=(True, False))
        m.torno(CERO, [(.029, .056, .145, 0, .044), (.055, .057, .144, 0, .044),
                     (.083, .052, .111, 0, .019), (.111, .049, .072, 0, -.012),
                     (.158 if alto else .127, .05, .061, 0, -.014)] if not n else
                [(.029, .056, .146, 0, .044), (.165 if alto else .138, .051, .067, 0, -.008)],
                p.zapatos, 52, k, tapas=(False, True))
        if n:
            return
        if alto:
            m.torno(CERO, [(.134, .05, .063, 0, -.012), (.193, .054, .061, 0, -.005)],
                    p.zapatos, 52, 10, tapas=False)
        else:
            for j in range(3):
                y = .088 + j*.009
                z = .126 - j*.023
                m.tabla((-.032, y, z-.004), (.031, y+.003, z+.005),
                        .006, .004, suela, 51)
            m.torno(CERO, [(.124, .041, .048, 0, -.009), (.168, .04, .045, 0, -.006)],
                    '67645e', 55, 9, tapas=False)


def _pierna(m, p, i):
    n = m.n
    vaquero = p.estilo not in ('deporte', 'gabardina', 'abrigo', 'chaleco')
    estrecho = p.estilo in ('deporte', 'punto', 'corta')
    ancho = p.talla*(.858 if estrecho else 1)
    x = p.cadera*i
    bajo = .133 if p.estilo in ('gabardina', 'abrigo', 'chaleco', 'punto') else .104
    corte = [(bajo, .057, .061, 0, -.006), (bajo+.022, .059, .063, 0, -.006),
             (.182, .056, .067, 0, -.006), (.208, .061, .07, .002, -.007),
             (.242, .053, .065, 0, -.008), (.361, .071, .084, 0, -.021),
             (.423, .065, .077, 0, -.008), (.475, .063, .069, -.003, .005),
             (.49, .067, .072, -.003, .014), (.523, .067, .076, -.002, .015),
             (.55, .064, .074, -.002, .011), (.57, .068, .075, -.002, .011),
             (.67, .078, .094, -.004, .002), (.765, .089, .107, -.006, -.004),
             (.83, .093, .113, -.006, -.008), (.91, .095, .111, -.01, -.011)]
    if n:
        corte = [corte[j] for j in (0, 5, 9, 15)]
    with m.grupo((x, 0, 0), ancla=PIERNA+i):
        perfil = []
        for y, a, b, dx, z in corte:
            interior = p.estilo in ('gabardina', 'abrigo') and y>.76
            k = (.66 if y<.8 else .52) if interior else .84 if y>.83 else 1.
            perfil.append((y, a*ancho*k, b*ancho*k, dx*i, z))
        m.torno(CERO, perfil, p.pantalon, 50 if vaquero else 51, 6 if n else 11)
        if n:
            return
        costura = tono(p.pantalon, 1.33 if vaquero else .83)
        orilla = [(i*(a-.001)+dx, y, z) for y, a, b, dx, z in perfil[::2]]
        m.tubo(orilla, .0028, costura, 51, k=3, lado=(0, 0, 1), tapas=False)
        if p.estilo == 'chaleco':
            m.caja((i*.078, .654, .002), (.027, .143, .143), tono(p.pantalon, 1.3), 51, .011)
        if p.estilo in ('deporte', 'chaleco'):
            for y, rx, rz, dx, z in perfil[5:6]:
                m.torno((dx, y, z), [(0, rx+.003, rz+.003), (.019, rx+.004, rz+.005)],
                        'bfc5be', 51, 10, tapas=False)


def _mano(m, p, i, x, y, z):
    with m.grupo((x, y, z), (.098, i*.12, i*.041)):
        if m.n:
            m.torno(CERO, [(-.152, .019, .029), (.019, .026, .035)], p.piel, 53, 5)
            return
        m.torno(CERO, [(-.112, .016, .033), (-.093, .023, .044), (-.049, .027, .043),
                     (-.017, .024, .031), (.029, .025, .033)], p.piel, 53, 8)
        m.torno((-.014*i, -.062, .037), [(-.043, .008), (-.033, .012), (.006, .014),
                (.041, .01)], p.piel, 53, 6, r=(-.289, 0, -i*.189))
        for j in range(4):
            h = (.058, .071, .078, .067)[j]
            m.torno((0, -.088, .019*j-.03), [(-h, .006, .007, -.018*i, -.007),
                    (-.027, .01, .01, -.006*i, -.002), (.004, .012, .011)],
                    p.piel, 53, 5, tapas=(True, False))


def _brazo(m, p, i):
    n = m.n
    s = p.hombros
    c = p.abrigo if p.estilo!='chaleco' else '365473'
    ancho = p.talla
    puño = p.estilo in ('sudadera', 'deporte', 'jersey', 'corta', 'punto')
    tejido = 50 if p.estilo=='vaquera' else 55 if p.estilo in ('punto', 'jersey') else 51
    extra = (.056 if p.estilo in ('gabardina', 'abrigo') else .043)
    giro = .018 if p.extra == 'bolso' and i==1 else 0
    # El codo está algo retrasado en reposo y las manos caen junto al muslo.
    with m.grupo((s*i, 0, 0), ancla=BRAZO+i):
        f = [(.864, .036, .037, extra+giro, .052), (.908, .042, .045, extra+giro, .042),
             (.918, .054, .055, extra+giro, .038), (.955, .049, .053, extra+.002+giro, .022),
             (1.048, .058, .062, .047+giro, -.01), (1.084, .055, .059, .045+giro, -.024),
             (1.12, .059, .062, .042+giro, -.031), (1.149, .055, .06, .041+giro, -.033),
             (1.194, .06, .067, .038+giro, -.026), (1.292, .067, .073, .027+giro, -.009),
             (1.36, .078, .084, .012, -.003), (1.412, .07, .081, -.001, 0),
             (1.445, .046, .066, -.029, -.005), (1.459, .014, .039, -.052, -.006)]
        if n:
            f = [f[j] for j in (0, 6, 10, 12)]
        with m.grupo(ancla=BRAZO+i+(TINTE if p.estilo!='chaleco' else 0)):
            m.torno(CERO, [(y, a*ancho, b*ancho, dx*i, z) for y,a,b,dx,z in f],
                    c, tejido, 6 if n else 10)
            if not n:
                m.torno((i*(extra+giro), .861, .047), [(0, .039, .043),
                         (.046, .044, .049, 0, -.005)], tono(c, .73), 55 if puño else 51, 9)
        _mano(m, p, i, i*(extra+giro), .868, .052)


def _tronco(m, p):
    n, w, h = m.n, p.talla, p.hombros
    largo = p.estilo in ('gabardina', 'abrigo')
    puño = p.estilo in ('sudadera', 'corta', 'jersey', 'deporte', 'punto')
    boton = largo or p.estilo in ('punto', 'vaquera')
    tejido = {'punto':55, 'jersey':55, 'vaquera':50, 'corta':52}.get(p.estilo, 51)
    bajo = .806 if largo else .981 if p.estilo=='corta' else .926
    if not largo:
        with m.grupo(ancla=CADERA):
            m.torno(CERO, [(.813, .133*w, .08*w, 0, -.014), (.874, .182*w, .116*w, 0, -.013),
                    (.947, .164*w, .104*w, 0, -.006), (1.024, .156*w, .097*w, 0, -.003)],
                    p.pantalon, 50, 7 if n else 13)
    # Holgura de tejido sobre hombros y cadera, sin uniones rígidas en el cuello.
    contorno = [(bajo, .232 if largo else .184, .171 if largo else .127, -.001),
                (bajo+.022, .233 if largo else .184, .17 if largo else .127, 0),
                (.999 if bajo<.95 else 1.032, .183, .133, 0),
                (1.054, .169, .121, .004), (1.086, .171, .115, .006),
                (1.12, .17, .124, .006), (1.171, .173, .126, .002),
                (1.271, .186, .133, .003), (1.325, .196, .129, .001),
                (1.379, h+.019, .123, -.004), (1.425, h+.009, .104, -.006),
                (1.454, h-.039, .089, -.009), (1.48, .081, .074, -.008)]
    if h < .185:
        contorno = [(y, x*(.903 if 1.02<y<1.375 else 1), z+(.019 if 1.262<y<1.38 else 0),
                     dz+(.017 if 1.262<y<1.38 else 0)) for y,x,z,dz in contorno]
    sec = [(y, x*w, z*w, 0, dz) for y,x,z,dz in contorno]
    with m.grupo(ancla=TRONCO+TINTE):
        forma = [sec[i] for i in [0, 4, 8, 10, 12]] if n else sec
        m.torno(CERO, forma, p.abrigo, tejido, 8 if n else 16)
        if not n:
            m.torno(CERO, [(y, rx+.002, rz+.002, 0, dz) for y,rx,rz,_,dz in sec[:2]],
                    tono(p.abrigo, .76), 55 if puño else tejido, 14, tapas=False)
    with m.grupo(ancla=TRONCO):
        m.torno(CERO, [(1.438, .056, .054), (1.563, .049, .053, 0, .016)],
                p.piel, 53, 7 if n else 12, tapas=False)
        if p.estilo=='chaleco':
            for j in (3, 6):
                m.torno(CERO, [(y, rx+.003, rz+.003, dx, dz) for y,rx,rz,dx,dz in sec[j:j+2]],
                        'dddcd0', 7, 9 if n else 16, tapas=False)
        if n:
            return
        if p.estilo in ('vaquera', 'gabardina', 'abrigo', 'corta', 'punto'):
            m.torno((0,1.477,0), [(-.013,.079,.077), (.014,.064,.069),
                    (.02,.062,.063)], 'dad6c7' if p.estilo!='punto' else '533934', 55, 13)
        elif p.estilo in ('parka', 'jersey', 'sudadera', 'deporte'):
            m.torno((0,1.471,0), [(-.027,.1,.094), (.001,.084,.085),
                    (.02,.076,.078), (.022,.061,.069)], tono(p.abrigo,.82),55,14)
        if p.estilo not in ('jersey', 'sudadera'):
            linea = [(0, y, z+dz+.0015) for y, _, z, _, dz in sec]
            m.tubo(linea, .0046 if boton else .0038, tono(p.abrigo, .48), 52, 4,
                   lado=(1, 0, 0), tapas=False)
            if boton:
                for j in (2, 5, 7, 9):
                    y, _, z, _, dz = sec[j]
                    m.barra((.008, y, z+dz), (.008, y, z+dz+.007), .009, '54483c', 52, 6)
        for i in (-1, 1):
            if p.estilo in ('gabardina','punto','vaquera','corta','abrigo'):
                m.pieza([(x*i, y, z*w) for x,y,z in [(0, 1.279, .175 if h<.185 else .14),
                         (.133, 1.391, .118), (.084, 1.406, .112), (.117, 1.454, .084),
                         (.057, 1.491, .047), (0, 1.465, .079)]],
                        [(i*.11, .33, .95)]*6, [(0,1), (1,.56), (.62,.48),
                        (1,.21), (.65,0), (0,0)], np.array([[0,1,2], [0,2,5],
                        [2,3,4], [2,4,5]])[:, ::i], tono(p.abrigo, 1.14), tejido)
            if p.estilo not in ('jersey','deporte'):
                m.tabla((i*.084, 1.118, .113*w), (i*.147, .997, .076*w),
                        .016, .009, tono(p.abrigo, .62), tejido)
        if p.estilo in ('parka','sudadera','deporte'):
            with m.grupo(ancla=TRONCO+TINTE):
                m.torno((0, 1.422, -.075), [(-.101, .067, .055, 0, -.057),
                        (-.02, .129, .096), (.046, .148, .106), (.091, .116, .072),
                        (.092, .074, .054)], tono(p.abrigo,.86), 51, 13)
            for i in (-1, 1):
                m.barra((i*.047, 1.442, .095), (i*.042, 1.303, .145),
                        .0029, 'c5b7a3', 51, 4)
        if p.extra == 'bufanda':
            m.torno((0, 1.462, 0), [(-.066, .108, .106, 0, .024), (-.039, .135, .12),
                    (.005, .125, .129), (.021, .133, .121), (.058, .091, .102)],
                    'd39e69', 55, 16)
            m.tabla((-.055, 1.456, .109), (-.082, 1.069, .159), .093, .032,
                    'ca8f5d', 55, .013)
        if p.extra=='banda':
            m.torno((0, 1.453, 0), [(-.029, .095, .083), (.018, .081, .079)],
                    '213743', 51, 14)
        if p.extra=='bolso':
            _correa(m, p, sec)


def _correa(m, p, sec):
    # Dos cintas que siguen la elipse de la prenda a cada altura. Se unen
    # sobre el hombro izquierdo y rodean la cadera para terminar en el bolso.
    ys, rx, rz, _, cz = np.asarray(sec).T
    for lado in (-1, 1):
        cinta = []
        for y in np.linspace(1.047, 1.432, 22):
            x = .157 - .665*(y-1.047)
            a, b = np.interp(y, ys, rx), np.interp(y, ys, rz)
            z = np.interp(y, ys, cz)
            for u in (-.014, .014):
                q = np.clip((x+u)/(a+.012), -.995, .995)
                w = z + lado*((b+.014)*np.sqrt(1-q*q)+.006)
                cinta.append((x+u, y, w))
        puntos = np.array(cinta)
        f = np.arange(0, len(cinta)-2, 2)[:,None]+[0,1,3,0,3,2]
        if lado<0:
            f = f.reshape(-1,3)[:,::-1]
        uv = [(j%2,j/len(cinta)) for j in range(len(cinta))]
        m.pieza(puntos, [(.12, .09, lado)]*len(cinta), uv, f, '653e2c', 52)
        f0, f1 = np.mean(puntos[:2],0), np.mean(puntos[-2:],0)
        m.tabla(f0, (.178,1.022,-.011), .028,.01,'653e2c',52)
        m.tabla(f1, (-.116,1.473,-.006),.028,.01,'653e2c',52)


def _accesorios(m, p):
    n = m.n
    with m.grupo(ancla=TRONCO):
        if p.extra == 'mochila':
            cuero = '685447' if p.estilo=='parka' else '364053'
            m.caja((0, 1.242, -.197), (.321, .44, .184), cuero, 51, .065 if not n else 0, k=3)
            m.caja((0, 1.161, -.291), (.246, .197, .071), tono(cuero,.84), 51, .023 if not n else 0)
            if n:
                return
            m.caja((0, 1.221, -.327), (.218, .008, .007), '252626', 52)
            m.caja((-.081, 1.209, -.334), (.011, .028, .009), 'bcaf9c', 4)
            m.tubo([(-.041, 1.417, -.174), (-.039, 1.486, -.16), (0, 1.507, -.144),
                    (.039, 1.486, -.16), (.041, 1.417, -.174)], .01, cuero, 51, 6)
            for i in (-1, 1):
                ruta = [(i*.108, 1.409, -.21), (i*.109, 1.474, -.044),
                        (i*.131, 1.443, .082), (i*.149, 1.323, .112),
                        (i*.164, 1.233, .084), (i*.165, 1.11, -.108)]
                for a,b in zip(ruta,ruta[1:]):
                    m.tabla(a, b, .044, .017, cuero, 51)
                m.caja((i*.151, 1.303, .116), (.053, .021, .019), '302d27', 2)
        elif p.extra == 'bolso':
            # Bandolera ceñida al costado, por detrás del arco de la mano.
            m.caja((.169, .963, -.113), (.138, .207, .252), '633e2e', 52, .035 if not n else 0, k=2)
            if n:
                return
            m.caja((.236, .978, -.112), (.021, .093, .225), '784e3c', 52, .008)
            m.caja((.249, .965, -.125), (.017, .032, .035), 'e3b361', 4, .005)


def _lejano(m, p):
    k = 4
    with m.grupo(ancla=TRONCO+TINTE):
        m.torno(CERO, [(.87, .24, .186), (1.445, .29, .164)], p.abrigo, 51, k,
                fase=pi/4)
    with m.grupo(ancla=CABEZA):
        m.torno(CERO, [(1.448, .082, .094), (1.682, .115, .117)],
                p.piel, 53, k, tapas=False, fase=pi/4)
        m.torno(CERO, [(1.662, .122, .131), (1.762, .093, .104)], p.pelo, 54,
                k, tapas=(False,True), fase=pi/4)
    for i in (-1, 1):
        with m.grupo((p.cadera*i, 0, 0), ancla=PIERNA+i):
            m.torno(CERO, [(.09,.062), (.504,.074), (.938,.126)], p.pantalon, 50,
                    k, tapas=False)
        with m.grupo((p.cadera*i, 0, 0), ancla=PIE+i):
            m.torno(CERO, [(0,.074,.164,0,.033), (.14,.062,.105,0,.019)],
                    p.zapatos, 52, 3)
        with m.grupo((p.hombros*i, 0, 0), ancla=BRAZO+i+TINTE):
            m.torno(CERO, [(.831,.047,.06,.053*i,.018), (1.405,.091,.077)],
                    p.abrigo, 51, k, tapas=False)


def viandante(m, p):
    from rasgos import cabeza
    if m.n == 2:
        _lejano(m, p)
    else:
        _tronco(m, p)
        for i in (-1,1):
            _pierna(m, p, i)
            _calzado(m, p, i)
            _brazo(m, p, i)
        _accesorios(m, p)
        with m.grupo((0, 0, .022), ancla=CABEZA):
            cabeza(m, p)
    for bloque in m.partes:
        bloque[:, :3] *= p.escala
