# Habitáculo del Megane: monta el salpicadero, la consola y las puertas a piezas con juntas de verdad, hornea con Cycles la luz que entra por las ventanillas y escribe recursos/modelos/megane/cabina.glb
# node cabina.mjs CARPETA && python cabina.py CARPETA [lado del mapa] [muestras]
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import *
D = sys.argv[1]; LADO = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; MUE = int(sys.argv[3]) if len(sys.argv) > 3 else 32; J = json.load(open(D + '/base.json')); C = Coche(); Rd = lambda n, t='f4': np.fromfile(f'{D}/{n}', t)
ANT, NEG, GRI, GRO, NEGRO = '#3a3c3f', '#232426', '#5f5e62', '#6e6c70', '#0b0c0d'; Z3 = A(0, 0, 1)
for k, (nv, nf) in J['mallas'].items():
    if nv: d = Rd(k + '.d').reshape(-1, 3); C.mete(k, Rd(k + '.p').reshape(-1, 3), Rd(k + '.n').reshape(-1, 3), Rd(k + '.t').reshape(-1, 2), Rd(k + '.c').reshape(-1, 3), d[:, 0], d[:, 1], Rd(k + '.i', 'u4').reshape(-1, 3), foco={'plas': .9, 'tela': .8, 'moq': .5, 'rot': 1}[k])
# --- atlas de rotulación (mismas zonas que ATL en cabina-mat.js)
ATL = dict(con=(0, 0, 4600, -.16, .165), pod=(1500, 0, 3600, -.075, .040), ele=(1500, 320, 3600, -.05, .05), lis=(1500, 720, 3600, 0, .05), alt=(1500, 950, 2600, -.075, .075))
def atl(k, du=0, dv=0): x, y, e, u0, v0 = ATL[k]; return lambda q: np.stack([(x + (q[:, 0] + du - u0) * e) / 2048, 1 - (y + (v0 - q[:, 1] - dv) * e) / 2048], 1)
# --- curvas del salpicadero (las mismas del cojín en cabina-tablero.mjs)
bocaB = curva([[-.76, .868], [-.5, .862], [-.25, .862], [-.175, .866], [-.158, .870], [.15, .872], [.2, .864], [.55, .862], [.585, .870], [.60, .895], [.66, .888], [.76, .885]])
labio = curva([[-.76, .60], [-.6, .553], [-.3, .528], [-.16, .526], [0, .530], [.2, .505], [.36, .495], [.5, .508], [.6, .530], [.76, .585]])
CON = marco((-.005, .72, .487), (-1, 0, 0), (0, .982, .189)); w0 = A(0, .189, -.982)
hw = lambda v: np.where(v > 0, .150, .150 * np.maximum(0, 1 - np.maximum(-v, 0) / .172 * 0 - (np.maximum(-v, 0) / .172) ** 2.7) ** .46)
sup = redondo(.300, .30, .030, 0, .008, 8); sup = sup[sup[:, 1] > .001]; an = np.linspace(0, np.pi/2, 30); lad = np.stack([-hw(-.172 * np.sin(an)), -.172 * np.sin(an)], 1); CONT = limpia(np.concatenate([sup, lad, (lad[::-1] * A(-1, 1))[1:]]))  # contorno de la consola, antihorario
# ================= parte baja gris: una sola piel con huecos de verdad
yfon = lambda x: lerp(np.where(x < 0, .612, .655), .528, np.exp(-(np.maximum(np.abs(x + .005) - .15, 0) / .07) ** 2))
CONxy = CONT * A(1, .982) + A(.005, .72)  # en (a = -x, y)
GUA = chaikin(np.array([(.205, .752), (.205, .690), (.232, .640), (.30, .622), (.55, .622), (.66, .628), (.712, .655), (.712, .735), (.690, .757), (.55, .762), (.35, .762), (.23, .762)])[::1], 3); GUA = GUA if area(GUA) > 0 else GUA[::-1]
TAP = redondo(.30, .105, .022, -.355, .725)
def zgris(x, y):
    a = -x; q = np.stack([a, y], 1); z = labio(x) + .010 - .12 * (bocaB(x) - y); zc = .487 + .1925 * (y - .72) + .007; d = np.maximum(0, -dsig(q, CONxy)); k = np.exp(-(d / .045) ** 2); z = lerp(z, zc, k) + .010 * ss(.02, .07, d) * ss(.17, .11, d)
    # hueco alargado del acompañante: labio alto marcado, fondo suave
    u = (x + .435) / .205; hh = .040 * np.maximum(0, 1 - np.abs(u) ** 2.6) ** .55 + 1e-4; yc = .812 - .008 * u; v = (y - yc) / hh; z += np.where(np.abs(u) < 1, .029 * (hh / .0401) * ss(1.05, .42, v) * ss(-1.25, .15, v) * ss(1, .72, np.abs(u)), 0); z -= .006 * ss(.03, 0, np.abs(y - yc - hh - .006)) * ss(1.05, .7, np.abs(u))
    return z
def Sgris(q):
    x = -q[:, 0]; y = q[:, 1]; yb = yfon(x); R = .036; t = np.maximum(0, yb - y); an = np.minimum(t / R, 1.75); ex = np.maximum(0, t - R * 1.75); y1 = np.maximum(y, yb); z = zgris(x, y1); return np.stack([x, y1 - R * np.sin(an) + ex * .1, z + R * (1 - np.cos(an)) + ex], 1)
xs = np.linspace(.755, -.755, 90); ar = np.stack([xs, bocaB(-xs) + .004], 1); vc = CONT[CONT[:, 1] < .152]; vc = vc[np.argsort(np.arctan2(vc[:, 0], -vc[:, 1] - .3))]  # recorre la consola de la derecha del que mira a la izquierda, por abajo
ab = mete(CONxy, -.0016); ab = ab[ab[:, 1] < .866]; i0 = np.argmax(np.linalg.norm(ab - np.roll(ab, 1, 0), axis=1)); ab = np.roll(ab, -i0, 0); ab = ab if ab[0, 0] > ab[-1, 0] else ab[::-1]
top_d = ar[ar[:, 0] > ab[0, 0] + .004]; top_i = ar[ar[:, 0] < ab[-1, 0] - .004]; baj = np.stack([xs[::-1], yfon(-xs[::-1]) - .036 * 1.75 - .10], 1)
DOM = np.concatenate([top_d, [[ab[0, 0], bocaB(-ab[0, 0]) + .004]], ab, [[ab[-1, 0], bocaB(-ab[-1, 0]) + .004]], top_i, baj]); VEN = [(.672, .812, 0), (-.655, .826, 1)]
BOT = redondo(.136, .044, .012, -.655, .738)
C.foco = 1.35; C.pieza('plas', Sgris, DOM, [mete(GUA, -.0012), mete(TAP, -.0010), BOT] + [elipse(.100, .100, a, y, 44) for a, y, _ in VEN], r=.0022, h=.012, hh=[.014, .012, .012, .02, .02], paso=.024, col=GRI, rug=.72, fino=lambda q: (q[:, 1] > yfon(-q[:, 0]) - .04) & ((dist(q, CONxy) < .05) | ((q[:, 0] > .215) & (q[:, 0] < .66) & (q[:, 1] > .757))))
# guantera abombada con tirador, y tapa del conductor
def Sgua(q): p = Sgris(q); d = dist(q, GUA); p[:, 2] -= .021 * (1 - (1 - np.minimum(d, .055) / .055) ** 2.2); return p
TI = redondo(.105, .030, .015, .455, .727); C.pieza('plas', Sgua, GUA, [TI], r=.0028, h=.014, paso=.020, col=GRI, rug=.72, fino=lambda q: dist(q, GUA) < .026)
def Sti(q): p = Sgua(q); d = dist(q, TI); p[:, 2] += .012 * ss(0, .010, d); return p
C.pieza('plas', Sti, mete(TI, .0004), r=.0008, h=.002, paso=.006, col=NEG, rug=.5); C.pieza('plas', lambda q: Sgua(q) - Z3 * (.0005 + .003 * ss(.0, .006, dist(q, redondo(.088, .017, .008, .455, .733))))[:, None], redondo(.088, .017, .008, .455, .733), r=.0018, h=.006, paso=.006, col='#2c2e31', rug=.5)
def Stap(q): p = Sgris(q); p[:, 2] -= .003 * ss(0, .02, dist(q, TAP)); return p
C.pieza('plas', Stap, TAP, r=.002, h=.012, paso=.016, col=GRI, rug=.72)
# ---- aireador con marco, lamas, aletas y caja negra; M = marco local en el plano de la boca
def aireador(M, B, ancho, alto, n, va, prof=.034, marco_=None, lama=.0038):
    lo = B[:, 1].min(); C.pieza('plas', plano(M), B, r=.0002, h=prof, tapa=False, col=NEGRO, rug=.9); C.pieza('plas', plano(tr(M, z=-prof)), mete(B, -.002), r=.0005, h=.001, col='#020202', rug=1, paso=.05)
    w = lambda y: next((v for v in [max((B[:, 0][np.abs(B[:, 1] - y) < alto * .09]).max(), 0) * 2]), 0) if np.any(np.abs(B[:, 1] - y) < alto * .09) else ancho
    for i in range(n): y = alto * ((i + .5) / n - .5); C.barra('plas', tr(M, 0, y, -.0012), min(w(y), ancho) + .002, lama, .012, '#26282b', .46)
    for i in range(va): x = ancho * ((i + .5) / va - .5); R = tr(M, x, 0, -.016); R = R.copy(); R[:3, 0], R[:3, 1] = M[:3, 1].copy(), -M[:3, 0].copy(); C.barra('plas', R, alto * (1 if marco_ is None else 1), .0018, .013, '#1e2022', .55)
    C.pieza('plas', plano(tr(M, 0, alto / n * (.5 if n % 2 == 0 else 0), .0002)), redondo(.020, .0062, .0028), r=.0014, h=.006, col='#3c3e42', rug=.45, paso=.01); [C.barra('plas', rotz(tr(M, -.0065 + .0022 * i, alto / n * (.5 if n % 2 == 0 else 0), .0009), np.pi/2), .0044, .0009, .001, '#55585c', .5) for i in range(7)]
for a, y, izq in VEN:
    M = marco(Sgris(A(a, y)[None])[0], (-1, 0, 0), (0, .99, .13)); an_ = [(.0425, -.004), (.0428, .0045), (.0436, .0062), (.0455, .0072), (.049, .0070), (.0525, .0055), (.0548, .0025), (.0556, -.001), (.0556, -.006)]
    C.torno('plas', an_, M, ANT if izq else GRI, .6, 48); aireador(tr(M, z=.001), elipse(.0855, .0855, n=40), .0855, .0855, 6, 5)
for s in (1, -1): x = s * .702; M = marco((x, .921, labio(A(x))[0] + .0125), (-1, 0, 0), (0, .90, .43)); O = redondo(.044, .066, .019); C.pieza('plas', plano(M, lambda q: -.004 * ss(.010, 0, dist(q, O))), O, [redondo(.026, .048, .0125)], r=.0025, h=.014, paso=.006, col=ANT); aireador(tr(M, z=-.001), redondo(.026, .048, .0125), .026, .046, 5, 1, .016, lama=.0034)
# botonera del conductor
Mb = marco(Sgris(A(-.655, .738)[None])[0], (-1, 0, 0), (0, .99, .12)); C.pieza('plas', plano(tr(Mb, z=-.002)), redondo(.1345, .0425, .0113), [redondo(.0255, .031, .003, -.049 + i * .0275) for i in range(3)] + [redondo(.040, .031, .004, .041)], r=.0012, h=.010, col=ANT, paso=.02)
for i in range(3): C.pieza('plas', plano(tr(Mb, -.049 + i * .0275), lambda q: -.0018 * (q[:, 1] / .015) ** 2), redondo(.0245, .030, .0028), r=.0012, h=.008, col='#2a2c2f', rug=.5, paso=.008)
C.pieza('plas', plano(tr(Mb, .041, 0, -.006)), redondo(.0395, .0305, .004), r=.0006, h=.003, col=NEGRO, paso=.02); C.torno('plas', [(0, .004), (.010, .0036), (.0116, .002), (.012, -.006)], tr(Mb, .036), '#1e2022', .45)
# ================= consola: cuatro módulos con junta, cara apenas curva y canto que rueda
C.foco = 1.7
def hcon(q): d = np.maximum(dsig(q, CONT), 0); R = .017; e = np.minimum(d, R); return -.004 * (q[:, 0] / .15) ** 2 - .62 * (R - np.sqrt(np.maximum(R * R - (R - e) ** 2, 0)))
Scon = plano(CON, hcon); J1, J2, JU = .0415, -.0265, .0665; g = .0006
def modulo(*cortes):
    P = CONT
    for n, c in cortes: P = recorta(P, n, c)
    return esquinas(limpia(P, 1e-4), .0025)
VE = [(-.079, .1010), (.049, .1010)]; PV = modulo(((0, -1), -(J1 + g))); PR = modulo(((0, 1), J1 - g), ((0, -1), -(J2 + g)), ((1, 0), JU - g)); PH = modulo(((0, 1), J1 - g), ((0, -1), -(J2 + g)), ((-1, 0), -(JU + g))); PC = modulo(((0, 1), J2 - g))
borde = lambda q: dsig(q, CONT) < .020; KW = dict(r=.0011, h=.020, paso=.016, col='#313337', rug=.52, fino=borde)
C.pieza('plas', Scon, PV, [redondo(.1035, .0815, .0245, x, y, 8) for x, y in VE] + [redondo(.0125, .046, .006, -.015, .101)], **KW)
RAD = redondo(.196, .063, .028, -.040, .0075, 9); BLO = redondo(.0605, .0495, .0125, .1062, .0070, 7); C.pieza('plas', Scon, PR, [mete(RAD, -.0008)], **KW); C.pieza('plas', Scon, PH, [BLO], **KW)
CLI = redondo(.187, .0585, .02925, -.031, -.061, 10); LUN = redondo(.0365, .0525, .0165, .1035, -.0660, 7); CEN = chaikin(np.array([(-.083, -.0985), (-.0905, -.1035), (-.088, -.125), (-.070, -.147), (-.050, -.1500), (.030, -.1500), (.050, -.147), (.068, -.125), (.0705, -.1035), (.063, -.0985)]), 2); CEN = CEN if area(CEN) > 0 else CEN[::-1]
C.pieza('plas', Scon, PC, [CLI, LUN, mete(CEN, -.0008)], **KW)
# aireadores centrales: marco que sobresale, borde claro de las lamas
for x, y in VE:
    M = tr(CON, x, y, -.0010); C.pieza('plas', plano(M, lambda q: .0035 * ss(0, .003, dist(q, redondo(.1030, .0810, .0243, n=8))) - .0030 * ss(.0045, .001, dist(q, redondo(.0915, .0695, .0190, n=8)))), redondo(.1030, .0810, .0243, n=8), [redondo(.0915, .0695, .0190, n=8)], r=.0008, h=.008, paso=.004, col='#303235', rug=.5); aireador(tr(M, z=.0008), redondo(.0917, .0697, .0190, n=8), .0917, .0697, 5, 6)
Mw = tr(CON, -.015, .101, 0); C.pieza('plas', plano(Mw), redondo(.0125, .046, .006), r=.0002, h=.014, tapa=False, col=NEGRO, rug=.9); a = np.linspace(-1.35, 1.35, 90); rr = .0205 + .0007 * np.sign(np.sin(a * 24)); P = np.stack([np.zeros(90), rr * np.sin(a), rr * np.cos(a) - .0185], 1); C.rejilla('plas', np.array([[(P[i] + A(x, 0, 0)) for i in range(90)] for x in (-.0048, .0048)]) @ CON[:3, :3].T + Mw[:3, 3], '#2b2d30', .45)
[C.barra('plas', tr(Mw, 0, .0165 * t, .0002), .003, .0022, .001, '#cfd1d2', .5) for t in (1.18, -1.18)]
# radio: carátula ovalada que sobresale 2 mm, ruletas con ranura alrededor, tapa de casete y teclas abombadas
MR = tr(CON, z=.0022); RU = [(-.1145, .0095), (.036, -.0005)]; TE = [(-.066, .0105), (-.047, .0105), (-.028, .0105), (-.009, .0105), (-.0565, -.0035), (-.0375, -.0035), (-.0185, -.0035)]; LA = [(-.0865, .0275), (.0065, .0275)]; CAS = redondo(.0725, .0130, .0018, -.040, .0275)
C.pieza('rot', plano(MR, hcon), RAD, [elipse(.0280, .0280, x, y, 36) for x, y in RU] + [elipse(.0100, .0084, x, y, 18, .75) for x, y in TE] + [redondo(.0162, .0147, .0034, x, y) for x, y in LA] + [CAS], r=.0009, h=.006, paso=.02, uv=atl('con'), rug=.55, col=ANT)
for x, y in RU: C.pieza('rot', plano(MR, lambda q: hcon(q) - .0002 - .0014 * ss(.012, 0, np.hypot(q[:, 0] - x, q[:, 1] - y)) + .0012), elipse(.0266, .0266, x, y, 36), r=.0010, h=.006, paso=.005, uv=atl('con'), rug=.5, col=ANT)
for x, y in TE: C.pieza('plas', plano(MR, lambda q: hcon(q) + .0016 - 55 * ((q[:, 0] - x) ** 2 + (q[:, 1] - y) ** 2)), elipse(.0090, .0074, x, y, 18, .75), r=.0008, h=.006, paso=.003, rug=.45, col='#4a4d51')
for x, y in LA: C.pieza('plas', plano(MR, lambda q: hcon(q) + .0024 - 40 * (q[:, 0] - x) ** 2), redondo(.0153, .0138, .0030, x, y), r=.0010, h=.007, paso=.004, rug=.5, col='#3d4044')
C.pieza('rot', plano(MR, lambda q: hcon(q) - .0016), mete(CAS, .0003), r=.0003, h=.003, paso=.02, uv=atl('con'), rug=.3, col=ANT)
# climatización: panel negro hundido con tres ruletas de aleta
MC = tr(CON, z=-.0024); C.pieza('rot', plano(MC, hcon), mete(CLI, .0004), r=.0004, h=.002, paso=.03, uv=atl('con'), rug=.35, col=ANT)
for x, y, r, an1 in [(-.088, -.0615, .0168, 1.25), (-.031, -.0605, .0176, -.75), (.034, -.063, .0140, .05)]:
    M = rotz(tr(CON, x, y, -.0035), an1); C.torno('plas', [(0, .0085), (r * .80, .0082), (r * .90, .0072), (r * .955, .005), (r, .0012), (r, 0)], M, '#121314', .36, 48)
    n = 15; t = np.linspace(-1, 1, n); f = []  # aleta: lomo estrecho que se funde con el disco
    for u in t: b = .0050 * (1 - .15 * u); L = r * .93 * u; al = .0205 - .0040 * u * u; f.append([(b * v * (1.55 if abs(v) == 1 else 1) * (1 - .20 * u * u) , L, al * (1 if abs(v) < 1 else 0) + (.0075 if abs(v) == 1 else 0) - (.0012 if abs(v) == .75 else 0)) for v in (-1, -.75, -.45, 0, .45, .75, 1)])
    f[0] = [(p[0] * .6, p[1], .0065) for p in f[0]]; f[-1] = [(p[0] * .6, p[1], .0065) for p in f[-1]]; f.insert(1, [(p[0] * .85, p[1] * 1.0 + .0008, min(p[2], .0150)) for p in f[1]]); f.insert(-1, [(p[0] * .85, p[1] - .0008, min(p[2], .0150)) for p in f[-2]]); C.rejilla('plas', np.array(f) @ M[:3, :3].T + M[:3, 3], '#151617', .34, inv=True); C.pieza('plas', plano(tr(M, z=.0190)), redondo(.0017, r * .66, .0007, 0, r * .48), r=.0002, h=.001, col='#dfe1e2', rug=.5, paso=.01)
C.pieza('plas', plano(tr(MC, .004, -.0385), lambda q: .0012 - 60 * q[:, 1] ** 2), redondo(.0150, .0086, .0035), r=.0008, h=.004, col='#1b1c1e', rug=.4, paso=.004) if 0 else None
# teclas: emergencia y cierre, luneta
MB = tr(CON, z=.0016); suave = lambda q, P: -.0012 * ss(.006, 0, dist(q, P))
C.pieza('plas', plano(tr(CON, z=-.010)), BLO, r=.0003, h=.001, col=NEGRO, rug=1, paso=.05); C.pieza('plas', plano(tr(CON, z=-.010)), LUN, r=.0003, h=.001, col=NEGRO, rug=1, paso=.05)
B1 = esquinas(recorta(mete(BLO, .0007), (0, -1), -(.0015)), .0012); B2 = esquinas(recorta(mete(BLO, .0007), (0, 1), .0005), .0012); L1 = esquinas(recorta(mete(LUN, .0007), (0, -1), .0690 - .0005), .001); L2 = esquinas(recorta(mete(LUN, .0007), (0, 1), -.0700), .001)
for P, u, v in [(B1, .03 - .1062, .034 - .0160), (B2, .03 - .1062, .0095 + .0085), (L1, .10 - .1035, .0345 + .0540), (L2, .10 - .1035, .010 + .0800)]: C.pieza('rot', plano(MB, lambda q: hcon(q) + suave(q, P)), P, r=.0012, h=.010, paso=.005, uv=atl('lis', u, v), rug=.5, col=ANT)
# cenicero con uñero
C.pieza('plas', plano(tr(CON, z=.0004), lambda q: hcon(q) + .0085 * np.exp(-((q[:, 1] + .1115) / .0050) ** 2) * ss(.062, .040, np.abs(q[:, 0] + .010)) - .0045 * np.exp(-((q[:, 1] + .1215) / .0045) ** 2) * ss(.056, .040, np.abs(q[:, 0] + .010))), CEN, r=.0012, h=.012, paso=.008, col=ANT, rug=.6, fino=lambda q: (q[:, 1] > -.130) & (np.abs(q[:, 0] + .010) < .066))
# ================= cápsula de la pantalla
MP = marco((-.022, .9165, .548), (-1, 0, 0), (0, .95, .31)); O = elipse(.250, .080, n=64, e=.84); O2 = elipse(.234, .066, n=64, e=.84); PA = redondo(.100, .032, .005, -.012, 0); BT = redondo(.0145, .031, .007, .088, .001)
C.pieza('plas', plano(MP, lambda q: -.0045 * ss(.006, 0, dist(q, O))), O, [O2], r=.0022, h=.040, hh=[.006], paso=.0075, col=ANT, rug=.58); C.pieza('rot', plano(tr(MP, z=-.0055), lambda q: -.004 * (q[:, 1] / .033) ** 2), mete(O2, -.001), [PA, BT, redondo(.037, .0030, .0014, -.012, -.0245)], r=.0009, h=.006, paso=.016, uv=atl('pod'), col=ANT)
C.pieza('rot', plano(tr(MP, z=-.0095)), mete(PA, -.001), r=.0002, h=.001, uv=atl('pod'), paso=.05, rug=.12, col=ANT); C.pieza('plas', plano(tr(MP, z=-.010)), redondo(.040, .005, .0014, -.012, -.0245), r=.0002, h=.001, paso=.05, col='#020202')
C.pieza('plas', plano(tr(MP, z=-.0030), lambda q: -9 * (q[:, 1] - .001) ** 2), mete(BT, .0006), r=.0012, h=.008, paso=.005, col='#2b2d30', rug=.5); [C.torno('plas', [(0, .0003), (.0018, .0001), (.0019, -.0004)], tr(MP, .088, .001 + t, -.0031), '#dfe1e2', .5, 14) for t in (.007, -.007)]
# ================= puertas
nY, nZ, y0, z0, pa = J['ancho']; TX = Rd('ancho').reshape(nY, nZ).astype(float)
for j in range(nY):  # completa donde no hay chapa y alisa: el guarnecido no copia aletas ni molduras
    f = TX[j]; ok = f > .3; TX[j] = np.interp(np.arange(nZ), np.where(ok)[0], f[ok]) if ok.sum() > 2 else TX[j-1]
def desen(a, s, eje): k = np.exp(-.5 * (np.arange(-12, 13) / s) ** 2); k /= k.sum(); return np.apply_along_axis(lambda v: np.convolve(np.pad(v, 12, 'edge'), k, 'valid'), eje, a)
yy = y0 + np.arange(nY) * pa; k = ss(.80, .88, yy)[:, None]; TX = lerp(desen(desen(np.where(yy[:, None] < .22, TX, TX), 4, 1), 3.2, 0), desen(TX, 1.5, 1), k); cz = z0 + np.arange(nZ) * pa
def X(y, z):
    v = np.clip((y - y0) / pa, 1, nY - 2.001); u = np.clip((z - z0) / pa, 1, nZ - 2.001); j = v.astype(int); i = u.astype(int); fv, fu = v - j, u - i; h = lambda t: [-.5*t + t*t - .5*t**3, 1 - 2.5*t*t + 1.5*t**3, .5*t + 2*t*t - 1.5*t**3, -.5*t*t + .5*t**3]; a, b = h(fv), h(fu); return sum(a[m] * sum(b[n] * TX[np.clip(j + m - 1, 0, nY-1), np.clip(i + n - 1, 0, nZ-1)] for n in range(4)) for m in range(4))
ante = curva(J['ante']); junta = curva(J['junta']); finT = curva([[.306, -.60], [.325, -.70], [.385, -.80], [.50, -.93], [.62, -1.035], [.718, -1.115], [.815, -1.195], [.91, -1.262], [.995, -1.31]]); finT0 = finT; finT = lambda y: np.maximum(finT0(y), np.where(np.abs(y - .3015) < .372, -1.21 + np.sqrt(np.maximum(0, .372 ** 2 - (y - .3015) ** 2)), -9)); R0 = .036; ytop = lambda z: ante(z) + .003 - R0
C.foco = 1.
def ext(P): return P if area(P) > 0 else P[::-1]
for s in (1, -1):
    def off(z, y, del_):
        if del_: m = ss(-.17, -.06, z) * ss(.60, .47, z); o = .046 + .046 * m * ss(.752, .690, y) * ss(.285, .47, y) + .010 * ss(.10, -.08, z) * ss(.75, .68, y) * ss(.3, .5, y); d = np.hypot((z - .640) / 1.1, y - .452); o = o + .014 * ss(.128, .100, d)
        else: m = ss(-1.05, -.90, z) * ss(-.20, -.30, z); o = .046 + .034 * m * ss(.740, .690, y) * ss(.50, .64, y)
        return o + .004 * np.sin(np.clip((y - .80) / .10, 0, 1) * np.pi)
    def hazS(del_, ex=None):
        def S(q):
            z = s * q[:, 0]; y = q[:, 1]; yt = ytop(z); t = np.maximum(0, y - yt); an = np.minimum(t / R0, np.pi / 2); y1 = np.minimum(y, yt) + R0 * np.sin(an); o = off(z, np.minimum(y, yt), del_); o = o - (o - .0155) * (1 - np.cos(an)) + (ex(z, y, q) if ex else 0); return np.stack([s * (np.maximum(X(y1, z), np.minimum(X(np.maximum(y1, .40), z), X(y1, z) + .028)) - o), y1, z], 1)
        return S
    esp = lambda P: ext(np.array(P, float) * A(s, 1))
    for del_ in (True, False):
        S = hazS(del_); zs = np.linspace(junta(A(.91))[0] + .014, .842, 60) if del_ else np.linspace(-1.262, junta(A(.91))[0] - .014, 50); yt = ytop(zs) + R0 * 1.55; yl = np.linspace(.262, .885, 24)
        if del_: dom = np.concatenate([np.stack([zs, yt], 1), [[.842, .262]], np.stack([junta(yl) + .014, yl], 1)])
        else: dom = np.concatenate([np.stack([zs, yt], 1), np.stack([junta(yl) - .014, yl], 1)[::-1], np.stack([finT(yl), yl], 1)])
        dom = dom[np.r_[True, np.linalg.norm(np.diff(dom, axis=0), axis=1) > 1e-3]]
        if del_: tel = [(.640, .868), (.655, .835), (.600, .790), (.45, .765), (.25, .742), (0, .728), (-.10, .724), (-.112, .740), (-.126, .84), (-.134, .872), (-.120, .884), (0, .880), (.30, .866), (.55, .857)]
        else: tel = [(-.174, .740), (-.188, .84), (-.196, .874), (-.212, .886), (-.60, .894), (-.95, .908), (-1.18, .918), (-1.215, .905), (-1.15, .815), (-1.06, .745), (-.95, .724), (-.60, .718), (-.19, .718)]
        TEL = esp(chaikin(np.array(tel), 3)); zm, ym = (.478, .824) if del_ else (-.33, .838); HAN = esp(redondo(.130, .064, .029, zm, ym, 8)); zg = .13 if del_ else -.62; yg = .792 if del_ else .798; TIR = esp(redondo(.190, .034, .015, zg, yg)); hol = [mete(TEL, -.0008)]; hh = [.010]
        if del_: BOL = esp(chaikin(np.array([(.492, .655), (.505, .610), (.47, .585), (.25, .592), (.06, .622), (-.04, .648), (.04, .664), (.25, .668), (.44, .668)]), 3)); hol.append(BOL); hh.append(.045); ALT = elipse(.170, .170, s * .640, .452, 48); hol.append(ALT); hh.append(.02)
        C.pieza('plas', S, esp(dom), hol, r=.003, h=.008, hh=hh, paso=.056, col=GRI, rug=.74, fino=lambda q: (q[:, 1] > ytop(s * q[:, 0]) - .012) | ((q[:, 1] > .67) & (q[:, 1] < .76)))
        St = hazS(del_, lambda z, y, q: .0045 * ss(0, .011, dist(q, TEL)) - .002); C.pieza('tela', St, TEL, [mete(HAN, .002), mete(TIR, .002)], tol=6e-4, r=.0025, h=.009, paso=.050, col='#504e50', rug=1, seam=.1, uv=lambda q: q * 1.02 + A(.3, .07), fino=lambda q: dist(q, TEL) < .014)
        # maneta en cazoleta ovalada
        Sb = hazS(del_, lambda z, y, q: .0062 - .004 * ss(.006, 0, dist(q, HAN))); IN = mete(HAN, .0095); C.pieza('plas', Sb, HAN, [IN], tol=6e-4, r=.0016, h=.010, hh=[.012], paso=0.0145, col='#1d1e20', rug=.45); C.pieza('plas', hazS(del_, lambda z, y, q: .004 - .017 * ss(0, .016, dist(q, IN))), mete(IN, -.0006), tol=6e-4, r=.0004, h=.002, paso=0.0130, col='#141517', rug=.5)
        PAL = esp(chaikin(np.array([(zm + .040, ym + .014), (zm - .036, ym + .010), (zm - .046, ym), (zm - .036, ym - .012), (zm + .040, ym - .015), (zm + .046, ym)]), 3)); C.pieza('plas', hazS(del_, lambda z, y, q: .0085 - 2.2 * np.maximum(0, z - zm + .01) ** 2 - 14 * (y - ym) ** 2 - .006 * ss(-.02, -.05, z - zm)), PAL, tol=6e-4, r=.0025, h=.007, paso=0.0130, col='#2b2d30', rug=.38)
        # tirador: barra con ranura para los dedos
        RA = esp(redondo(.158, .0125, .006, zg, yg + .0045)); C.pieza('plas', hazS(del_, lambda z, y, q: .013 + .007 * ss(0, .013, dist(q, TIR)) - .010), TIR, [RA], tol=6e-4, r=.0022, h=.010, hh=[.022], paso=0.0174, col='#2a2c2f', rug=.55); C.pieza('plas', hazS(del_, lambda z, y, q: -.012 + 0 * z), mete(RA, -.002), tol=6e-4, r=.0003, h=.001, paso=0.0435, col='#030303', rug=1)
        if del_:
            C.pieza('plas', hazS(del_, lambda z, y, q: -.040 + 0 * z), mete(BOL, -.004), r=.0004, h=.001, paso=.03, col='#101113', rug=.95)
            Ma = marco(S(A(s * .640, .452)[None])[0], (0, 0, s), (0, 1, 0)); C.torno('plas', [(.0735, -.004), (.0742, .0050), (.0760, .0072), (.0800, .0076), (.0835, .0060), (.0850, .0020), (.0850, -.006)], Ma, GRI, .7, 56); C.pieza('rot', plano(Ma, lambda q: -.002 - .9 * (q[:, 0] ** 2 + q[:, 1] ** 2) + .004), elipse(.1475, .1475, n=56), r=.0008, h=.004, paso=.014, uv=atl('alt'), col=ANT)
            # botonera sobre el reposabrazos, según la inclinación real de la superficie
            c0 = A(s * .30, .716)[None]; p0 = S(c0)[0]; ey = 1e-3; tv = unit(S(c0 + A(0, ey)) - S(c0 - A(0, ey)))[0]; Mv = marco(p0, (0, 0, s), tv); BA = redondo(.150, .056, .014); BO = [(-.046, 'e'), (-.009, 'e'), (.040, 'm')] if s > 0 else [(0, 'e')]; BA = BA if s > 0 else redondo(.070, .056, .014)
            C.pieza('plas', plano(tr(Mv, z=.0035), lambda q: -.003 * ss(.006, 0, dist(q, BA))), BA, [redondo(.0325, .0375, .004, x, 0) if t == 'e' else elipse(.034, .034, x, 0, 30) for x, t in BO], r=.0014, h=.014, paso=.014, col='#232527', rug=.5)
            for x, t in BO:
                if t == 'e': T_ = redondo(.0312, .0362, .0034, x, 0); C.pieza('rot', plano(tr(Mv, z=.0050), lambda q: 9 * np.maximum(0, -q[:, 1] - .004) ** 1.5 * .8 - 5 * np.maximum(0, q[:, 1]) ** 2), T_, r=.0013, h=.010, paso=.005, uv=atl('ele', -x, .024), rug=.45, col=ANT)
                else: C.torno('plas', [(0, .0115), (.0045, .0112), (.0060, .0100), (.0064, .0060), (.0085, .0035), (.0140, .0030), (.0160, .0015), (.0165, -.004)], tr(Mv, x), '#161719', .42, 32)
        else:
            Mc = marco(S(A(s * -.66, .640)[None])[0], (0, 0, s), (0, 1, 0)); C.torno('plas', [(0, .016), (.016, .0155), (.020, .013), (.0235, .006), (.0255, .002), (.0255, -.006)], Mc, '#26282b', .5, 36); C.tubo('plas', [Mc[:3, :3] @ A(*p) + Mc[:3, 3] for p in [(0, .004, .012), (0, -.022, .024), (0, -.060, .030), (0, -.092, .033)]], lambda t: .0095 - .003 * np.sin(t * np.pi), '#26282b', .48, 12, 5); C.torno('plas', [(0, .034), (.007, .0335), (.0095, .031), (.0105, .024), (.0085, .006), (.009, 0)], tr(Mc, 0, -.094, .024), '#1f2123', .45, 24)
# ================= zócalos de los asientos, con mando de reclinar y hebillas
for s in (1, -1):
    X0 = s * .36
    for la in (1, -1):
        ext_ = la == s; Pz = ext(chaikin(np.array([(.275, .335), (.300, .372), (.285, .405), (.12, .425), (-.12, .425), (-.24, .440), (-.285, .420), (-.275, .345), (-.20, .300), (0, .290), (.20, .295)]), 3) * A(la, 1)); Sz = lambda q: np.stack([X0 + la * (.236 + .022 * ss(0, .035, dist(q, Pz)) + .006 * ss(.40, .33, q[:, 1])), q[:, 1], la * q[:, 0]], 1) if 0 else np.stack([X0 + la * (.232 + .026 * ss(0, .035, dist(q, Pz))), q[:, 1], la * q[:, 0]], 1)
        # vista desde fuera del asiento: la derecha del que mira es -z si la normal apunta a +x
        Sf = lambda q: np.stack([X0 + la * (.232 + .026 * ss(0, .035, dist(q, Pv))), q[:, 1], -la * q[:, 0]], 1); Pv = ext(Pz * A(-1, 1)); C.pieza('plas', Sf, Pv, tol=6e-4, r=.003, h=.02, paso=0.0377, col=ANT, rug=.7)
        if ext_:
            LE = ext(chaikin(np.array([(.035, .372), (.030, .388), (-.055, .392), (-.105, .384), (-.108, .372), (-.05, .366)]), 3) * A(-la, 1)); C.pieza('plas', lambda q: Sf(q) + A(la, 0, 0) * (.0125 + .004 * ss(.0, .008, dist(q, LE)))[:, None], LE, r=.0035, h=.013, paso=.009, col='#1b1c1e', rug=.45)
    # frente del zócalo
    Mf = marco((X0, .355, .272), (-1, 0, 0), (0, .97, .25)); C.pieza('plas', plano(Mf), redondo(.44, .11, .02), r=.004, h=.02, paso=.06, col=NEG, rug=.8)
    Mh = marco((X0 - s * .268, .500, -.150), (-1, 0, 0), (0, .96, -.27)); C.tubo('plas', [Mh[:3, :3] @ A(*p) + Mh[:3, 3] for p in [(0, -.12, -.02), (0, -.06, -.008), (0, .0, 0)]], .0085, '#141517', .6, 10)
    for zz, k in ((0, 1), (-.016, -1)): M = tr(Mh, 0, .030, zz + .008); M = M.copy(); M[:3, 0] *= k; M[:3, 2] *= k; HB = redondo(.030, .060, .006); C.pieza('plas', plano(M, lambda q: -.004 * ss(.008, 0, dist(q, HB))), HB, r=.002, h=.008, paso=.008, col='#1a1b1d', rug=.45)
    Mt = marco(Mh[:3, :3] @ A(0, .0605, 0) + Mh[:3, 3], Mh[:3, 0], -Mh[:3, 2]); C.pieza('plas', plano(Mt), redondo(.028, .0135, .0035), [redondo(.0165, .0026, .001, 0, .0035)], r=.0016, h=.006, paso=.006, col='#c2201b', rug=.4)
# ================= parasoles y luz interior
C.foco = 1
for s in (1, -1): Mq = marco((s * .335, J['sol'] - .058, .135), (1, s * -.05, 0), (0, -.17, .985)); C.pieza('tela', plano(Mq, lambda q: .003 * (1 - (q[:, 1] / .07) ** 2)), redondo(.365, .135, .030), r=.0065, h=.016, paso=.030, col='#b9b5ad', rug=0, seam=-.1); C.pieza('plas', plano(tr(Mq, z=-.0165)), redondo(.350, .120, .026), r=.0005, h=.001, paso=.05, col='#b9b5ad')
Mq = marco((0, J['plafon'] - .046, .14), (1, 0, 0), (0, -.17, .985)); LE = redondo(.062, .056, .008, .022, 0); BI = redondo(.019, .030, .004, -.036, 0); C.pieza('plas', plano(Mq), redondo(.125, .085, .016), [LE, BI], r=.0045, h=.030, hh=[.005, .005], paso=.02, col='#aeaaa3', rug=.7); C.pieza('plas', plano(tr(Mq, z=-.0015)), mete(LE, .0004), r=.0012, h=.004, paso=.02, col='#dcdad3', rug=.28); C.pieza('plas', plano(tr(Mq, z=.0005), lambda q: -9 * q[:, 1] ** 2), mete(BI, .0005), r=.001, h=.006, paso=.008, col='#3a3b3d', rug=.5)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'horno.py')).read())
