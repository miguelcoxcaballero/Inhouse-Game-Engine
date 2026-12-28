# Genera recursos/modelos/megane/mandos.glb: volante, airbag, palancas, columna, pedales, freno de mano y fuelle.
# Uso: python herramientas/megane/mandos.py   (necesita numpy y bpy, Blender como módulo)
# Cada pieza es un sólido implícito (así todos los cantos quedan redondeados y los radios fluyen hacia el aro), mallado con «surface nets»,
# simplificado con Blender y devuelto a la superficie exacta con normales del gradiente. La oclusión se calcula sobre el mismo sólido.
# Marco local de cada pieza: x a la derecha del conductor, y arriba, z hacia sus ojos. Metros.
import bpy, json, os, struct, sys, time
import numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); SALE = os.path.join(AQUI, '../../recursos/modelos/megane/mandos.glb'); RAD = np.pi / 180
mm = lambda *a: np.array(a) / 1000
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
smax = lambda a, b, k: -smin(-a, -b, k)
paso = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
pot = lambda v, e: np.sign(v) * np.abs(v) ** e
def caja(p, c, h, r, rot=0): # caja redondeada; rot gira en x
    q = p - np.array(c)
    if rot: s, k = np.sin(-rot), np.cos(-rot); q = np.stack([q[:, 0], q[:, 1] * k - q[:, 2] * s, q[:, 1] * s + q[:, 2] * k], 1)
    d = np.abs(q) - (np.array(h) - r); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r
def capsula(p, a, b, ra, rb): # tramo redondo de grosor variable
    a, b = np.array(a), np.array(b); ab = b - a; t = np.clip((p - a) @ ab / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
def cilindro(p, eje, c, r, h, e=.001): # cilindro de cantos redondeados
    q = p - np.array(c); o = [i for i in range(3) if i != eje]; d = np.stack([np.hypot(q[:, o[0]], q[:, o[1]]) - r + e, np.abs(q[:, eje]) - h + e], 1); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - e
# --- mallado
def malla(f, lo, hi, h):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1; X = [lo[i] + np.arange(n[i]) * h for i in range(3)]; V = np.empty(n, np.float32)
    for i in range(n[0]): Y, Z = np.meshgrid(X[1], X[2], indexing='ij'); V[i] = f(np.stack([np.full(Y.size, X[0][i]), Y.ravel(), Z.ravel()], 1)).reshape(n[1], n[2])
    S = V < 0; C = np.zeros(n - 1, np.int32); 
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): C += S[a:n[0] - 1 + a, b:n[1] - 1 + b, c:n[2] - 1 + c]
    act = np.argwhere((C > 0) & (C < 8)); ID = np.full(n - 1, -1, np.int64); ID[tuple(act.T)] = np.arange(len(act)); P = lo + (act + .5) * h
    Q = []
    for e in range(3):
        o = [(e + 1) % 3, (e + 2) % 3]; s0 = [slice(None)] * 3; s1 = [slice(None)] * 3; s0[e] = slice(0, -1); s1[e] = slice(1, None); A, B = S[tuple(s0)], S[tuple(s1)]; E = np.argwhere(A != B); E = E[(E[:, o[0]] > 0) & (E[:, o[1]] > 0) & (E[:, o[0]] < n[o[0]] - 1) & (E[:, o[1]] < n[o[1]] - 1)]
        def cel(u, v): I = E.copy(); I[:, o[0]] -= u; I[:, o[1]] -= v; return ID[tuple(I.T)]
        q = np.stack([cel(1, 1), cel(0, 1), cel(0, 0), cel(1, 0)], 1); d = A[tuple(E.T)]; q[~d] = q[~d][:, ::-1]; Q.append(q)
    return P, np.concatenate(Q)
def grad(f, P, e=2e-4): return np.stack([f(P + np.eye(3)[i] * e) - f(P - np.eye(3)[i] * e) for i in range(3)], 1) / (2 * e)
def pega(f, P, n=6): # lleva cada punto a la superficie
    for _ in range(n): v = f(P); g = grad(f, P); P = P - np.clip(v, -.004, .004)[:, None] * g / np.maximum((g * g).sum(1), .05)[:, None]
    return P
def blender(P, F, tris):
    m = bpy.data.meshes.new('m'); m.from_pydata(P.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', m); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; t = o.modifiers.new('t', 'TRIANGULATE'); n = len(F) * (F.shape[1] - 2)
    if tris < n: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); q.calc_loop_triangles(); V = np.empty(len(q.vertices) * 3); q.vertices.foreach_get('co', V); T = np.empty(len(q.loop_triangles) * 3, np.int64); q.loop_triangles.foreach_get('vertices', T); e.to_mesh_clear(); bpy.data.objects.remove(o); return V.reshape(-1, 3), T.reshape(-1, 3)
G = np.random.default_rng(7); u1, u2 = (np.arange(56) + .5) / 56, (np.arange(56) * .618034) % 1; HEM = np.stack([np.sqrt(u1) * np.cos(2 * np.pi * u2), np.sqrt(u1) * np.sin(2 * np.pi * u2), np.sqrt(1 - u1)], 1)
def oclusion(f, P, N, largo=.07):
    a = np.where(np.abs(N[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]); T = np.cross(N, a); T /= np.linalg.norm(T, axis=1)[:, None]; B = np.cross(N, T); luz = np.zeros(len(P)); ts = .0016 * (largo / .0016) ** (np.arange(9) / 8)
    for d in HEM: D = T * d[0] + B * d[1] + N * d[2]; lib = np.ones(len(P)); 
    for d in HEM:
        D = T * d[0] + B * d[1] + N * d[2]; tapa = np.zeros(len(P), bool)
        for t in ts: q = f(P + N * .0006 + D * t); tapa |= q < -1e-5
        luz += ~tapa
    return luz / len(HEM)
PIEZAS = []
def pieza(hueso, f, lo, hi, h, tris, mat, ocl=None, largo=.07): # mat(P, N) -> color sRGB (0-1), rugosidad, metal, grano
    t = time.time(); P, F = malla(f, lo, hi, h); P = pega(f, P, 3); V, T = blender(P, F, tris); V = pega(f, V); g = grad(f, V); N = g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; A = oclusion(ocl or f, V, N, largo); guarda(hueso, V, N, T, A, mat(V, N)); print(f'{hueso:9s} {len(T):6d} tri  {time.time() - t:.1f} s', flush=True)
def guarda(hueso, V, N, T, A, m, W=None):
    n = len(V); c, r, k, g = [np.broadcast_to(np.asarray(x, float), (n, 3) if i == 0 else (n,)) for i, x in enumerate(m)]; lin = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); PIEZAS.append((hueso, V, N, T, np.concatenate([lin, A[:, None]], 1), np.stack([r, k, g, np.ones(n) if W is None else W], 1)))
hexa = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (1, 3, 5)]); liso = lambda c, r, k=0, g=0: (lambda P, N: (hexa(c), r, k, g))
# ================= volante
CON = mm([0, 70], [42, 68], [76, 58], [101, 39], [115, 14], [118, -8], [112, -31], [93, -58], [70, -84], [52, -99], [34, -105], [0, -106]); CEN = np.array([0, -.016])
_c = np.concatenate([CON, CON[-2:0:-1] * [-1, 1]])
for _ in range(3): _c = np.stack([_c * .75 + np.roll(_c, -1, 0) * .25, _c * .25 + np.roll(_c, -1, 0) * .75], 1).reshape(-1, 2)
_a = np.arctan2(*(_c - CEN).T[::-1]); _r = np.hypot(*(_c - CEN).T); _o = np.argsort(_a); TA = np.linspace(-np.pi, np.pi, 1441); TR = np.interp(TA, np.r_[_a[_o] - 2 * np.pi, _a[_o], _a[_o] + 2 * np.pi], np.tile(_r[_o], 3)); _k = np.exp(-(np.arange(-24, 25) / 9.) ** 2); _k /= _k.sum(); TR = np.convolve(np.r_[TR[-25:-1], TR, TR[1:25]], _k, 'valid')
borde = lambda x, y: (np.hypot(x - CEN[0], y - CEN[1]), np.interp(np.arctan2(y - CEN[1], x - CEN[0]), TA, TR))
ALTO = lambda t: .0105 + .0375 * np.maximum(0, 1 - t ** 2.35) ** .82
R0, RT = .183, .0166
def f_pad(p):
    x, y, z = p.T; r, R = borde(x, y); t = np.minimum(r / R, 1.2); H = ALTO(np.minimum(t, 1)) + .0010 * paso(-.0012, .0012, y - .012 + .30 * x * x) * paso(.062, .040, np.abs(x)); return smax(smax((z - H) * .72, r - R, .0085), -.016 - z, .003)
def f_aro(p):
    x, y, z = p.T; r = np.hypot(x, y); a = np.arctan2(y, np.abs(x)); g = RT * (1 + .085 * np.exp(-((a - .60) / .26) ** 2)); d = np.hypot(r - R0, z * 1.03) - g
    for ang, w0, w1, y0 in ((-4, .034, .0215, -.002), (-55, .040, .0255, -.010)):
        for s in (1, -1):
            ax, ay = np.cos(ang * RAD) * s, np.sin(ang * RAD); l = x * ax + (y - y0) * ay; q = np.abs(-x * ay + (y - y0) * ax); w = w1 + (w0 - w1) * paso(.150, .085, l) + .010 * paso(.150, .185, l); zc = .0005 - .0075 * paso(.095, .150, l) + .004 * paso(.150, .185, l); h = .0118 - .0025 * paso(.09, .15, l); e = ((q / w) ** 3.2 + (np.abs(z - zc) / h) ** 3.2) ** (1 / 3.2) - 1; d = smin(d, smax(np.minimum(e * h, e * .02), np.maximum(l - .185, .03 - l), .006), .015)
    rb, R = borde(x, y); cu = smax(smax(rb - R * (.60 + .39 * paso(-.055, -.012, z)), z - .001, .008), -.050 - z, .01); d = smin(d, cu * .9, .010); hueco = np.maximum(rb - R - .0014, -.014 - z); return smax(d, -hueco, .0022)
f_vol = lambda p: np.minimum(f_aro(p), f_pad(p))
ARO, PAD = '#515457', '#4c4f52'
if __name__ == '__main__':
    t0 = time.time(); ap = lambda *a, **k: pieza(*a, **k)
    ap('aro', f_aro, [-.205, -.205, -.054], [.205, .205, .022], .0016, 18000, lambda P, N: (np.where((np.hypot(P[:, 0], P[:, 1]) > .160)[:, None], hexa(ARO), hexa(PAD)), .62, 0, 1), f_vol)
    ap('cojin', f_pad, [-.124, -.128, -.020], [.124, .080, .052], .0014, 5600, liso(PAD, .66, 0, 1), f_vol)
    # rombo cromado: marco con cresta, hendido por la mitad como el de 1992
    sup = lambda x, y: float(ALTO(np.hypot(x, y - CEN[1]) / np.interp(np.arctan2(y - CEN[1], x), TA, TR))); Y = .040; z0 = sup(0, Y) + .001; inc = np.arctan2(sup(0, Y + .008) - sup(0, Y - .008), .016)
    def solido(V, F, ancho, seg=2): # malla con biseles y normales ponderadas de Blender -> triángulos con normal por esquina
        m = bpy.data.meshes.new('s'); m.from_pydata([tuple(v) for v in V], [], F); o = bpy.data.objects.new('s', m); bpy.context.collection.objects.link(o); [setattr(q, 'use_smooth', True) for q in m.polygons]; b = o.modifiers.new('b', 'BEVEL'); b.width = ancho; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .35; o.modifiers.new('w', 'WEIGHTED_NORMAL').keep_sharp = False; o.modifiers.new('t', 'TRIANGULATE'); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); nl = len(q.loops); C = np.empty(len(q.vertices) * 3); q.vertices.foreach_get('co', C); I = np.empty(nl, np.int64); q.loops.foreach_get('vertex_index', I); N = np.array([tuple(c.vector) for c in q.corner_normals]); return C.reshape(-1, 3)[I], N, np.arange(nl).reshape(-1, 3)
    RO = []
    for k, z in ((1.0, -.0035), (1.0, .0008), (.76, .0034), (.50, .0010), (.50, -.0035)): RO += [(x * k, y * k, z) for x, y in ((0, .0165), (.0126, 0), (0, -.0165), (-.0126, 0))]
    FO = [[k * 4 + i, k * 4 + 4 + i, k * 4 + 4 + (i + 1) % 4, k * 4 + (i + 1) % 4] for k in range(4) for i in range(4)]; V, N, T = solido(RO, FO, .00045); s_, c_ = np.sin(inc), np.cos(inc); gx = lambda a: np.stack([a[:, 0], a[:, 1] * c_ - a[:, 2] * s_, a[:, 1] * s_ + a[:, 2] * c_], 1); print('rombo', len(T), 'signo', float((np.cross(V[1::3] - V[::3], V[2::3] - V[::3]) * N[::3]).sum()), 'cara', float(N[:, 2].mean())); guarda('cojin', gx(V) + [0, Y, z0], gx(N), T, np.clip(.35 + (V[:, 2] + .001) / .004, .35, 1), (hexa('#aeb3b7'), .27, 1, 0))
    # rótulo en relieve sobre la tapa
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = 'AIRBAG'; cu.size = .0102; cu.align_x = 'CENTER'; cu.extrude = .0004; cu.bevel_depth = .00012; cu.resolution_u = 2; ot = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(ot); ev = ot.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = ev.to_mesh(); m.calc_loop_triangles(); V = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3); T = np.empty(len(m.loop_triangles) * 3, np.int64); m.loop_triangles.foreach_get('vertices', T); T = T.reshape(-1, 3); V = V[T.ravel()]; T = np.arange(len(V)).reshape(-1, 3); n = np.cross(V[1::3] - V[::3], V[2::3] - V[::3]); N = np.repeat(n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None], 3, 0); V[:, 1] -= .073; V[:, 2] += np.array([sup(x, y) for x, y in V[:, :2]]); guarda('cojin', V, N, T, np.ones(len(V)), (hexa('#54585b'), .5, 0, 0)); print('rótulo', len(T))
    # ================= columna, bombín y palancas
    K = np.array([.130, -.090, -.146]); kd = np.array([.50, -.10, .86]); kd /= np.linalg.norm(kd)
    def f_col(p):
        x, y, z = p.T; w = .068 - .012 * paso(-.10, -.24, z); q = np.stack([np.abs(x) - w + .024, np.abs(y + .016) - (.056 - .24 * np.maximum(0, y) - .004 * paso(-.10, -.24, z)) + .024], 1); d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .024; d = smax(d, np.maximum(z + .050, -.30 - z), .012); d = smin(d, capsula(p, K - kd * .085, K - kd * .018, .040, .0290), .026); l = (p - K) @ kd; r = np.linalg.norm(p - K - l[:, None] * kd, axis=1); d = smax(d, l + .001, .002); d = smax(d, -np.maximum(r - .0150, -.010 - l), .0012); return smax(d, -(np.hypot(np.abs(y + .017), np.maximum(-w - .01 + np.abs(x), 0)) - .0009), .001)
    def f_llave(p):
        l = (p - K) @ kd; b = np.linalg.norm(p - K - l[:, None] * kd, axis=1); return np.maximum(b - .0138, np.abs(l + .009) - .006)
    ap('fijo_col', f_col, [-.085, -.150, -.31], [.182, .055, -.030], .0025, 4200, liso('#17191b', .60, 0, 1), lambda p: np.minimum(f_col(p), f_vol(p)), largo=.12)
    def f_bomb(p):
        l = (p - K) @ kd; q = p - K - l[:, None] * kd; r = np.linalg.norm(q, axis=1); d = smax(r - .0140, np.abs(l + .010) - .0085, .0015); d = np.maximum(d, -(np.maximum(np.abs(r - .0088) - .0006, -.0025 - l))); return smax(d, -np.maximum(np.maximum(np.abs(q[:, 0]) - .0012, np.abs(q[:, 1]) - .0045), -.006 - l), .0005)
    ap('fijo_col', f_bomb, K - .024, K + .022, .0007, 1500, liso('#77797b', .38, .9), largo=.012)
    def f_brazo(p):
        x, y, z = p.T; zc = .150 * np.clip(x, 0, 1) * paso(0, .04, x); w = .0092 - .0022 * paso(.0, .05, x) + .0020 * paso(.06, .098, x); d = np.hypot(y / 1.0, (z - zc) * 1.28) - w * 1.14; return smax(d, np.maximum(x - .0995, -x - .002), .003)
    def f_cabeza(p): # cabeza estriada con tapa y canto
        x, y, z = p.T; zc = .150 * x; r = np.hypot(y, (z - zc) * 1.10); a = np.arctan2(z - zc, y); R = .0136 + .0012 * paso(.100, .108, x) - .0012 * paso(.128, .150, x); R = R + .00045 * np.sin(a * 18) * paso(.1105, .1125, x) * paso(.1285, .1265, x); d = smax(r - R, np.maximum(x - .1505, .1000 - x), .0030)
        for g in (.1095, .1300): d = smax(d, -(np.hypot(x - g, r - R) - .0009), .0006)
        return d
    un = lambda s: (lambda f: (lambda p: f(p * [s, 1, 1])))
    for h, a, s in (('palI', 'anillo', -1), ('palD', 'palD', 1)): b, c = un(s)(f_brazo), un(s)(f_cabeza); lo = lambda q, r: sorted((q * s, r * s)); x0, x1 = lo(-.004, .102); ap(h, b, [x0, -.012, -.012], [x1, .012, .030], .0009, 700, liso('#0f1011', .46), lambda p: np.minimum(b(p), c(p)), largo=.03); x0, x1 = lo(.097, .153); ap(a, c, [x0, -.018, -.003], [x1, .018, .040], .0007, 2200, liso('#0f1011', .40), largo=.02)
    # ================= pedales: chapa con goma de tres surcos; el origen es el eje de giro
    for h, w, al, n, dx in (('gas', .0235, .046, 5, 0), ('freno', .0330, .0290, 3, 0), ('embrague', .0330, .0290, 3, 0)):
        C = np.array([0, -.255, .030]); rot = -.42; s, c = np.sin(-rot), np.cos(-rot)
        def loc(p): q = p - C; return q[:, 0], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c
        def f_p(p, w=w, al=al, n=n):
            x, y, z = loc(p); m = w * (1 - .13 * paso(0, -al, y) - .05 * paso(0, al, y)); q = np.stack([np.abs(x) - m + .009, np.abs(y) - al + .009], 1); d2 = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - .009; zt = .0055 - 1.6 * x * x - .8 * y * y; go = smax(smax(d2 + .0012, z - zt, .0028), -.004 - z, .001); pa = 2 * al * .80 / n; u = np.abs((y / pa + (.5 if n % 2 == 0 else 0) + .5) % 1 - .5) * pa; u2 = np.where(np.abs(y) < al * .80 - pa * .25 + pa / 2, u, 1); y2 = (np.arange(n - 1) - (n - 2) / 2) * pa; gr = np.min(np.abs(y[:, None] - y2), axis=1); go = smax(go, -np.maximum(np.maximum(gr - .0014, -(z - zt + .0032)), np.abs(x) - m + .0055), .0012); ch = smax(d2, np.abs(z + .0045) - .0016, .0014); br = np.minimum(capsula(p, [dx, 0, 0], [dx, -.10, -.014], .0085, .0080), capsula(p, [dx, -.10, -.014], [0, -.235, .014], .0080, .0068)); br = smin(br, capsula(p, [-.020, 0, 0], [.020, 0, 0], .0115, .0115), .006); return smin(np.minimum(go, ch), br, .0045)
        def m_p(P, N, w=w, al=al):
            x, y, z = loc(P); goma = (z > -.0035) & (np.abs(x) < w + .002) & (np.abs(y) < al + .002); usa = goma & (N @ np.array([0, -np.sin(rot), np.cos(rot)]) > .6); des = usa * np.exp(-((x / (w * .7)) ** 2 + ((y + al * .35) / (al * .5)) ** 2)); chapa = (~goma) & (z > -.0075) & (np.abs(y) < al + .004) & (np.abs(x) < w + .004); col = np.where(goma[:, None], hexa('#37393b') + des[:, None] * .20, np.where(chapa[:, None], hexa('#8d9092'), hexa('#1b1c1e'))); return col, np.where(goma, .60 - .26 * des, np.where(chapa, .40, .55)), np.where(goma, .35 * des, np.where(chapa, .85, 0)), 0
        ap(h, f_p, [-.040, -.255 - al - .010, -.030], [.040, .015, .062], .0011, 2500, m_p, largo=.04)
    # ================= freno de mano: el origen es el eje, la empuñadura apunta hacia delante (-z)
    def f_mano(p):
        x, y, z = p.T; l = -z; yc = .038 * paso(.0, .16, l); g = .0098 + .0052 * paso(.098, .122, l) + .0012 * np.sin(np.clip((l - .125) / .100, 0, 1) * np.pi * 3) * paso(.11, .13, l) - .0022 * paso(.205, .235, l); d = np.hypot(x * 1.12, (y - yc)) - g; d = smax(d * .95, np.maximum(l - .2345, -.012 - l), .005); d = smax(d, -(np.hypot(l - .1045, np.hypot(x, y - yc) - .0132) - .0008), .0008); return smin(d, capsula(p, [0, .038, -.232], [0, .038, -.2415], .0058, .0050), .0005)
    ap('mano', f_mano, [-.022, -.016, -.252], [.022, .062, .016], .0011, 2600, lambda P, N: (np.where((P[:, 2] < -.2352)[:, None], hexa('#3c3f42'), np.where((P[:, 2] < -.1045)[:, None], hexa('#222426'), hexa('#18191b'))), np.where(P[:, 2] < -.2352, .35, .62), 0, (P[:, 2] < -.1045) * (P[:, 2] > -.2352) * 1.), largo=.05)
    # ================= pomo: ancho arriba, tapa brillante encajada e inclinada hacia el conductor
    TC = np.array([0, .186, .001]); tn = np.array([0, np.cos(.20), np.sin(.20)]); te = np.array([0, -np.sin(.20), np.cos(.20)])
    def tapa(p): q = p - TC; a, b, c = q[:, 0], q @ te, q @ tn; return a, b, c + 9 * (a * a + b * b), (np.abs(a / .0212) ** 2.6 + np.abs(b / .0220) ** 2.6) ** (1 / 2.6)
    def f_pomo(p):
        x, y, z = p.T; a, b, c, t = tapa(p); R = np.interp(y, [.108, .114, .122, .134, .150, .165, .180, .20], [.0128, .0150, .0172, .0212, .0258, .0278, .0274, .0262]); d = smax((np.hypot(x, z * .97) - R) * .93, np.maximum(c, .1085 - y), .0075); return smax(d, -smax(np.abs(t - 1) * .0212 - .0008, -.0020 - c, .0006), .0010)
    ap('palanca', f_pomo, [-.032, .104, -.032], [.032, .198, .032], .00065, 5200, lambda P, N: (lambda q: (hexa('#17181a'), np.where((q[3] < 1) & (q[2] > -.0015), .10, .40), 0, np.where(q[3] < 1.05, 0, .35)))(tapa(P)), largo=.03)
    f_var = lambda p: np.minimum(cilindro(p, 1, [0, .06, 0], .0062, .055, .001), np.minimum(cilindro(p, 1, [0, .1055, 0], .0096, .0032, .0012), cilindro(p, 1, [0, .0985, 0], .0125, .0026, .0014)))
    ap('palanca', f_var, [-.016, -.002, -.016], [.016, .118, .016], .0010, 900, liso('#1a1b1c', .35), lambda p: np.minimum(f_var(p), f_pomo(p)), largo=.03)
    # ================= fuelle de cuero: simulación de tela entre la base y el cuello de la palanca
    NA, NH, YB, YT = 80, 30, .036, .094; PF = np.array([[0, .036, 1], [.18, .050, .985], [.36, .066, .92], [.52, .079, .80], [.66, .0885, .62], [.78, .0945, .42], [.88, .0965, .26], [.95, .0962, .12], [1, .094, 0]]); vs, fs = [], []
    for k in range(NH + 1):
        t = k / NH; e = .5 + .5 * t ** .8; b = 1 - paso(0, 1, t)
        yy, b = np.interp(t, PF[:, 0], PF[:, 1]), np.interp(t, PF[:, 0], PF[:, 2]) # saco casi vertical, con hombros, recogido en el cuello
        for i in range(NA): a = i / NA * 2 * np.pi; c, s = np.cos(a), np.sin(a); rx, rz = .0150 + .037 * b, .0150 + .051 * b; pa = np.sin(np.pi * t) * (.0022 * np.sin(2 * a + 1.1 + 2.2 * t) + .0016 * np.sin(3 * a + 5 * t)) + .0007 * np.sin(15 * a) * paso(.7, .95, t); vs.append([pot(c, e) * (rx + pa), yy + .0026 * np.sin(np.pi * t) * np.sin(2 * a + .6), pot(s, e) * (rz + pa)])
    for k in range(NH):
        for i in range(NA): a, b = k * NA + i, k * NA + (i + 1) % NA; fs.append([a, a + NA, b + NA, b])
    vs = np.array(vs); me = bpy.data.meshes.new('f'); me.from_pydata((vs[:, [0, 2, 1]] * [1, -1, 1] * 10).tolist(), [], fs); o = bpy.data.objects.new('f', me); bpy.context.collection.objects.link(o); vg = o.vertex_groups.new(name='p'); vg.add([i for i in range(len(vs)) if i < NA * 2 or i >= NA * (NH - 1)], 1, 'REPLACE'); cl = o.modifiers.new('c', 'CLOTH'); st = cl.settings; st.vertex_group_mass = 'p'; st.quality = 8; st.mass = .4; st.tension_stiffness = st.compression_stiffness = 22; st.shear_stiffness = 12; st.bending_stiffness = 60; st.tension_damping = 10; st.bending_damping = 2; st.shrink_min = st.shrink_max = -.035; st.use_pressure = True; st.uniform_pressure_force = .6; cl.collision_settings.use_collision = False; cl.collision_settings.use_self_collision = True; cl.collision_settings.self_distance_min = .012; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = 70; cl.point_cache.frame_end = 70
    for fr in range(1, 40): sc.frame_set(fr)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = ev.to_mesh(); V = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3)[:, [0, 2, 1]] / 10 * [1, 1, -1]; T = np.array([[f[0], f[1], f[2], f[0], f[2], f[3]] for f in fs]).reshape(-1, 3); W = np.repeat(paso(.06, .97, np.arange(NH + 1) / NH), NA)
    print('fuelle: radio máx.', np.hypot(V[:, 0], V[:, 2]).max(), 'y', V[:, 1].min(), V[:, 1].max()); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for i in range(3): np.add.at(N, T[:, i], n)
    N /= np.linalg.norm(N, axis=1)[:, None]
    if (N * [[1, 0, 1]] * V).sum() < 0: N = -N; T = T[:, ::-1]
    # oclusión del fuelle: concavidad local por la diferencia con la superficie suavizada
    S = V.copy()
    for _ in range(26): S2 = S.reshape(NH + 1, NA, 3); m2 = (np.roll(S2, 1, 1) + np.roll(S2, -1, 1) + np.concatenate([S2[:1], S2[:-1]]) + np.concatenate([S2[1:], S2[-1:]])) / 4; S = m2.reshape(-1, 3)
    A = np.clip(.86 + ((V - S) * N).sum(1) * 150, .25, 1) * (.55 + .45 * paso(YB, YB + .02, V[:, 1])) * (.6 + .4 * paso(YT, YT - .012, V[:, 1])); guarda('palanca', V, N, T, A, (hexa('#1d1e1f'), .52, 0, .7), W); print('fuelle', len(T))
    # ================= GLB: una malla por hueso, sin extensiones; _MR = rugosidad, metal, grano, peso del hueso
    ORD = {}; [ORD.setdefault(p[0], []).append(p) for p in PIEZAS]; bin_, vistas, acc, mallas = b'', [], [], []
    def mete(a, tipo, comp, norm=False, obj=34962):
        global bin_; b = a.tobytes(); b += b'\0' * (-len(b) % 4); vistas.append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(b), 'target': obj}); bin_ += b; q = {'bufferView': len(vistas) - 1, 'componentType': comp, 'count': len(a) if a.ndim > 1 else a.size, 'type': tipo}
        if norm: q['normalized'] = True
        if tipo == 'VEC3' and comp == 5126: q['min'], q['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(q); return len(acc) - 1
    tot = 0
    for h, L in ORD.items():
        b0 = 0; I = []
        for p in L: I.append(p[3] + b0); b0 += len(p[1])
        V, N, C, M = [np.concatenate([p[i] for p in L]) for i in (1, 2, 4, 5)]; I = np.concatenate(I); tot += len(I); u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8); mallas.append({'name': h, 'primitives': [{'attributes': {'POSITION': mete(V.astype('<f4'), 'VEC3', 5126), 'NORMAL': mete(N.astype('<f4'), 'VEC3', 5126), 'COLOR_0': mete(np.round(np.clip(C, 0, 1) * 65535).astype('<u2'), 'VEC4', 5123, True), '_MR': mete(u8(M), 'VEC4', 5121, True)}, 'indices': mete(I.astype('<u4').ravel(), 'SCALAR', 5125, obj=34963)}]})
    J = json.dumps({'asset': {'version': '2.0', 'generator': 'herramientas/megane/mandos.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(mallas)))}], 'nodes': [{'mesh': i, 'name': m['name']} for i, m in enumerate(mallas)], 'meshes': mallas, 'accessors': acc, 'bufferViews': vistas, 'buffers': [{'byteLength': len(bin_)}]}).encode(); J += b' ' * (-len(J) % 4); os.makedirs(os.path.dirname(SALE), exist_ok=True); open(SALE, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(J) + len(bin_)) + struct.pack('<I4s', len(J), b'JSON') + J + struct.pack('<I4s', len(bin_), b'BIN\0') + bin_); print(f'{tot} triángulos, {os.path.getsize(SALE) / 1e6:.2f} MB, {time.time() - t0:.0f} s')
