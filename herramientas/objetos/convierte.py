# Convierte modelos de Poly Haven (CC0) en paquetes para src/mundo/objetos.js: varias piezas con tres niveles, un material y una capa de textura por paquete.
# python3 convierte.py CARPETA_PH SALIDA [paquete...]   (BLENDER = python con bpy)
import json, os, re, sys, struct, subprocess, tempfile, io, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from tabla import PAQUETES, LEJOS
PH, SAL = sys.argv[1:3]; AQUI = os.path.dirname(os.path.abspath(__file__)); BL = os.environ.get('BLENDER', 'python3'); rs = np.random.RandomState
def imagen(p, n, modo='RGB'): return np.asarray(Image.open(p).convert(modo).resize((n, n), Image.LANCZOS), np.float32) / 255
def cual(i, cl): # textura del modelo cuyo nombre contiene cl
    c = [f for f in sorted(os.listdir(f'{PH}/{i}/textures')) if cl in f]; return f'{PH}/{i}/textures/{c[0]}' if c else None
def lee(i): # -> lista de (nombre, P, N, U, material) por nodo, triángulos sueltos y en metros
    d = f'{PH}/{i}'; g = json.load(open(f'{d}/{i}.gltf')); B = [open(f"{d}/{b['uri']}", 'rb').read() for b in g['buffers']]; TI = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def ac(k):
        a = g['accessors'][k]; v = g['bufferViews'][a['bufferView']]; t = np.dtype(TI[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 0) or t.itemsize * c; r = np.frombuffer(B[v['buffer']], np.uint8, s * (a['count'] - 1) + t.itemsize * c, o); return np.lib.stride_tricks.as_strided(r, (a['count'], t.itemsize * c), (s, 1)).copy().view(t).reshape(a['count'], c)
    R = []
    for n in g['nodes']:
        if 'mesh' not in n: continue
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]); s = np.array(n.get('scale', [1, 1, 1])); Q = []
        for p in g['meshes'][n['mesh']]['primitives']:
            I = ac(p['indices'])[:, 0]; A = p['attributes']; m = p.get('material', 0); Q.append(((ac(A['POSITION'])[I] * s) @ M.T, ac(A['NORMAL'])[I] @ M.T, ac(A['TEXCOORD_0'])[I], np.full(len(I) // 3, m)))
        P, N, U, m = [np.concatenate(q) for q in zip(*Q)]; R.append([n['name'], P, N, U, m, np.array(n.get('translation', [0, 0, 0]))])
    return R, [m['name'] for m in g['materials']]
def raster(X, n, prueba=None, Z=None): # X: (t, 3, 2) en píxeles -> (triángulo, baricéntricas) por píxel; sin bucles
    a = np.clip(np.floor(X.min(1) - .5), 0, n).astype(int); b = np.clip(np.ceil(X.max(1) + .5), 0, n).astype(int); w = np.maximum(b - a, 0); c = w[:, 0] * w[:, 1]; fT = np.full(n * n, -1); fB = np.zeros((n * n, 3), np.float32); fZ = np.full(n * n, -1e9)
    lim = np.cumsum(c) // 20000000
    for g in range(lim[-1] + 1 if len(lim) else 0):
        s = np.nonzero(lim == g)[0]; t = np.repeat(s, c[s]); k = np.arange(len(t)) - np.repeat(np.cumsum(c[s]) - c[s], c[s]); px = a[t, 0] + k % np.maximum(w[t, 0], 1); py = a[t, 1] + k // np.maximum(w[t, 0], 1); A, B_, C = X[t, 0], X[t, 1], X[t, 2]; d = (B_[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (B_[:, 1] - A[:, 1]); d = np.where(np.abs(d) < 1e-9, 1e-9, d); qx = px + .5; qy = py + .5
        v = ((qx - A[:, 0]) * (C[:, 1] - A[:, 1]) - (C[:, 0] - A[:, 0]) * (qy - A[:, 1])) / d; u = ((B_[:, 0] - A[:, 0]) * (qy - A[:, 1]) - (qx - A[:, 0]) * (B_[:, 1] - A[:, 1])) / d; e = .02; o = (v > -e) & (u > -e) & (u + v < 1 + e); t = t[o]; ba = np.stack([1 - u[o] - v[o], v[o], u[o]], 1); q = (py[o] * n + px[o])
        if prueba is not None: o = prueba(t, ba); t, ba, q = t[o], ba[o], q[o]
        z = (Z[t] * ba).sum(1) if Z is not None else np.zeros(len(t)); o = np.argsort(z, kind='stable'); t, ba, q, z = t[o], ba[o], q[o], z[o]; o = z >= fZ[q]; fT[q[o]] = t[o]; fB[q[o]] = ba[o]; np.maximum.at(fZ, q, z)
    return fT.reshape(n, n), fB.reshape(n, n, 3)
def dilata(c, hay): # rellena lo vacío con la media de alrededor para que los mipmaps no manchen
    c = c.copy(); h = hay.astype(np.float32); P = [(c * h[..., None], h)]
    while P[-1][1].shape[0] > 1: a, w = P[-1]; n = a.shape[0] // 2; P.append((a.reshape(n, 2, n, 2, -1).sum((1, 3)), w.reshape(n, 2, n, 2).sum((1, 3))))
    r = P[-1][0] / np.maximum(P[-1][1], 1e-6)[..., None]
    for a, w in P[-2::-1]: r = np.repeat(np.repeat(r, 2, 0), 2, 1); r = np.where(w[..., None] > 0, a / np.maximum(w, 1e-6)[..., None], r)
    return np.where(hay[..., None], c, r)
def octa(n): n = n / np.maximum(np.abs(n).sum(-1, keepdims=True), 1e-9); x, y, z = n[..., 0], n[..., 1], n[..., 2]; a = np.where(z >= 0, x, (1 - np.abs(y)) * np.where(x >= 0, 1, -1)); b = np.where(z >= 0, y, (1 - np.abs(x)) * np.where(y >= 0, 1, -1)); return np.stack([a, b], -1) * .5 + .5
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def normales(R, t, n): # normales del original en espacio de objeto, sobre su propia textura: valen igual para la malla reducida
    P = np.concatenate([q[1] for q in R]).reshape(-1, 3, 3); N = np.concatenate([q[2] for q in R]).reshape(-1, 3, 3); U = np.concatenate([q[3] for q in R]).reshape(-1, 3, 2); T, B = raster(U * n, n); hay = T >= 0; k = np.maximum(T, 0); d1, d2 = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; u1, u2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; det = u1[:, 0] * u2[:, 1] - u2[:, 0] * u1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; tu = unit((d1 * u2[:, 1:] - d2 * u1[:, 1:]) / det); tv = -unit((d2 * u1[:, :1] - d1 * u2[:, :1]) / det)
    nn = unit((N[k] * B[..., None]).sum(2)); a = tu[k]; a = unit(a - nn * (a * nn).sum(-1, keepdims=True)); b = tv[k]; b = unit(b - nn * (b * nn).sum(-1, keepdims=True)); m = t * 2 - 1; r = unit(a * m[..., :1] + b * m[..., 1:2] + nn * np.maximum(m[..., 2:], .05)); return dilata(r, hay)
def suelda(P): # vértices iguales en uno
    k = np.round(P / 2e-5).astype(np.int64); _, i, j = np.unique(k, axis=0, return_index=True, return_inverse=True); return P[i], j.reshape(-1, 3)
def aclara(P, U, m, t, semilla, lena): # plantas: quita hojas enteras al azar y agranda las que quedan; la leña no se quita
    n = len(P) // 3
    if n <= t * 1.7: return P, U
    v, f = suelda(P); _, c = connected_components(coo_matrix((np.ones(n * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(v), len(v)))); c = c[f[:, 0]]; nt = np.bincount(c)
    if len(nt) < 30: return P, U
    ma = np.zeros(len(nt), int); ma[c] = m; Q = P.reshape(-1, 3, 3); le = np.isin(ma, lena) if lena else nt > max(60, np.median(nt) * 8)
    r = rs(semilla).rand(len(nt)); p = np.clip((t * 1.7 / n) ** .62, .05, 1); si = le | (r < p); k = min(1.75, p ** -.42); q = si[c]; cen = np.stack([np.bincount(c, Q[..., a].mean(1)) / np.maximum(nt, 1) for a in range(3)], 1); y0 = np.full(len(nt), 1e9); np.minimum.at(y0, c, Q[..., 1].min(1)); cen[:, 1] = y0 * .6 + cen[:, 1] * .4; G = cen[c][:, None]; Q = np.where(le[c][:, None, None], Q, G + (Q - G) * k); return Q[q].reshape(-1, 3), U.reshape(-1, 3, 2)[q].reshape(-1, 2)
def glb(sal, piezas, imgs, mats): # piezas: {nombre: (P, N, U, C)}; imgs: [(bytes, tipo)]
    bi = b''; V, A, ME, NO, IM = [], [], [], [], []
    def mete(b, **k):
        nonlocal bi; bi += b'\0' * (-len(bi) % 4); V.append({'buffer': 0, 'byteOffset': len(bi), 'byteLength': len(b), **k}); bi += b; return len(V) - 1
    for k, (P, N, U, C) in piezas.items():
        K = np.concatenate([np.round(P * 5e4).astype(np.int64), np.round(N * 100).astype(np.int64), np.round(U * 65535).astype(np.int64), np.round(C * 255).astype(np.int64)], 1); _, i, j = np.unique(K, axis=0, return_index=True, return_inverse=True); j = j.ravel(); n = len(i); d = np.zeros(n, [('p', '<f4', 3), ('n', 'i1', 4), ('u', '<u2', 2), ('c', 'u1', 4)]); d['p'] = P[i]; d['n'][:, :3] = np.round(np.clip(N[i], -1, 1) * 127); d['u'] = np.round(np.clip(U[i], 0, 1) * 65535); d['c'] = np.round(np.clip(C[i], 0, 1) * 255); v = mete(d.tobytes(), byteStride=24, target=34962); t = np.uint16 if n < 65535 else np.uint32; w = mete(j.astype(t).tobytes(), target=34963); a = len(A)
        A += [{'bufferView': v, 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': d['p'].min(0).tolist(), 'max': d['p'].max(0).tolist()}, {'bufferView': v, 'byteOffset': 12, 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'}, {'bufferView': v, 'byteOffset': 16, 'componentType': 5123, 'normalized': True, 'count': n, 'type': 'VEC2'}, {'bufferView': v, 'byteOffset': 20, 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'}, {'bufferView': w, 'componentType': 5123 if t is np.uint16 else 5125, 'count': len(j), 'type': 'SCALAR'}]
        ME.append({'name': k, 'primitives': [{'attributes': {'POSITION': a, 'NORMAL': a + 1, 'TEXCOORD_0': a + 2, 'COLOR_0': a + 3}, 'indices': a + 4, 'material': 0}]}); NO.append({'name': k, 'mesh': len(ME) - 1})
    for b in imgs: IM.append({'bufferView': mete(b), 'mimeType': 'image/webp'})
    J = {'asset': {'version': '2.0', 'generator': 'herramientas/objetos/convierte.py; modelos de polyhaven.com (CC0)'}, 'extensionsUsed': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'extensionsRequired': ['EXT_texture_webp', 'KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(NO)))}], 'nodes': NO, 'meshes': ME, 'accessors': A, 'bufferViews': V, 'buffers': [{'byteLength': len(bi)}], 'images': IM, 'textures': [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(IM))], 'materials': mats}; bi += b'\0' * (-len(bi) % 4); J['buffers'][0]['byteLength'] = len(bi); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(sal, 'wb').write(struct.pack('<III', 0x46546c67, 2, 28 + len(j) + len(bi)) + struct.pack('<II', len(j), 0x4e4f534a) + j + struct.pack('<II', len(bi), 0x4e4942) + bi)
def webp(a, **k): o = io.BytesIO(); Image.fromarray(np.round(np.clip(a, 0, 1) * 255).astype(np.uint8).squeeze()).save(o, 'WEBP', method=5, **k); return o.getvalue()
def une(L): return [np.concatenate(q) for q in zip(*L)]
def paquete(nom, q):
    N = 1024; n = q.get('casillas', 2); c = N // n; col = np.zeros((N, N, 3), np.float32) + .3; seca = None; nr = np.zeros((N // 2, N // 2, 3), np.float32) + .5; alf = np.ones((N, N, 1), np.float32); ent = {}; piezas = {}; hoja = q['tipo'] in ('hoja', 'malla'); info = {}
    for k, (i, o) in enumerate(q['modelos'].items()):
        i, clv = i.split('@')[0], i; R, mats = lee(i); solo = [z for z, w in enumerate(mats) if re.search(o['mat'], w)] if 'mat' in o else None; ox, oy = (k % n), (k // n); S = np.s_[oy * c:(oy + 1) * c, ox * c:(ox + 1) * c]; h = c // 2; H = np.s_[oy * h:(oy + 1) * h, ox * h:(ox + 1) * h]; tx = o.get('tex', ''); D = cual(i, tx + '_diff'); a = imagen(D, c); arm = imagen(cual(i, tx + '_arm'), c) if cual(i, tx + '_arm') else np.ones((c, c, 3), np.float32) * .8; al = None
        if hoja: f = f"{PH}/{i}/{o.get('alfa', 'alfa.png')}"; al = imagen(f, c, 'L') if os.path.exists(f) else np.ones((c, c), np.float32); alf[S] = al[..., None]; a = dilata(a, al > .5)
        else: a = a * (.3 + .7 * arm[..., :1])
        a = np.clip(a ** o.get('gamma', 1) * np.array(o.get('tono', [1, 1, 1])), 0, 1); col[S] = a; nm = imagen(cual(i, tx + '_nor_gl'), h) if cual(i, tx + '_nor_gl') else np.zeros((h, h, 3)) + [.5, .5, 1]; r = np.asarray(Image.fromarray((arm[..., 1] * 255).astype(np.uint8)).resize((h, h))) / 255.
        if q['tipo'] == 'roca': nm = octa(normales(R, imagen(cual(i, '_nor_gl'), h), h))
        nr[H] = np.concatenate([nm[..., :2], r[..., None]], -1)
        if hoja: s = f'{PH}/{i}/seca.jpg'; seca = col.copy() if seca is None else seca; b = dilata(imagen(s, c), al > .5) if os.path.exists(s) else np.clip(a.mean(-1, keepdims=True) * 1.25 * np.array([1.12, 1, .66]), 0, 1); seca[S] = b
        for p, (cl, T) in o['piezas'].items(): # pieza: (trozos del nombre del nodo, niveles)
            G = [x for x in R if cl == '*' or cl[0] == '^' and re.search(cl, x[0]) or any(x[0].replace('_LOD0', '').endswith(s) for s in cl.split('|'))]; assert G, (i, cl, [x[0] for x in R]); L = []
            for x in G:
                P = x[1].copy(); P += x[5] if o.get('junto', len(G) > 1) else 0; U = x[3]; q_ = np.isin(x[4], solo) if solo is not None else None
                if solo is not None:
                    if not q_.any(): continue
                    q3 = np.repeat(q_, 3); P, U = P[q3], U[q3]; x = [x[0], P, x[2][q3], U, x[4][q_], x[5]]
                U = U * o.get('uv', 1); U = U - np.floor(U.reshape(-1, 3, 2).mean(1)).repeat(3, 0); L.append((P, x[2], U, x[4]))
            P, Nn, U, m = une(L); lo, hi = P.min(0), P.max(0); cen = o.get('centro'); P = P - (np.array(cen) if cen else [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]); P *= o.get('escala', 1); gy = np.radians(o.get('gira', 0)); P = P @ np.array([[np.cos(gy), 0, np.sin(gy)], [0, 1, 0], [-np.sin(gy), 0, np.cos(gy)]]).T; info[p] = [round(float(z), 3) for z in np.r_[(hi - lo) * o.get('escala', 1), len(P) // 3]]; U = np.clip(U, .001, .999)
            for l, t in enumerate(T):
                a_, u_ = (P, U) if q['tipo'] == 'malla' else aclara(P, U, m, t, k * 31 + l, [z for z, w in enumerate(mats) if not any(s in w for s in ('leaves', 'twigs'))] if len(mats) > 1 else None) if hoja else (P, U); v, f = suelda(a_); ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); e = f'{p}#{l}'; ent |= {e + '_v': v, e + '_f': f[ok], e + '_u': u_.reshape(-1, 3, 2)[ok], e + '_t': np.array([t]), e + '_a': np.array(180 if q['tipo'] in ('roca', 'hoja') else 40)}; piezas[e] = (k, p, l)
    with tempfile.TemporaryDirectory() as d: np.savez(d + '/a.npz', **ent); subprocess.run([BL, AQUI + '/diezma.py', d + '/a.npz', d + '/b.npz'], check=True, stdout=subprocess.DEVNULL if "VER" not in os.environ else None); E = dict(np.load(d + '/b.npz'))
    X = {}
    for e, (k, p, l) in piezas.items():
        P, Nn, U = E[e + '_0_p'], unit(E[e + '_0_n']), E[e + '_0_u']; U = (np.clip(U, 0, 1) + [k % n, k // n]) / n; h = max(P[:, 1].max(), 1e-3); C = np.ones((len(P), 4), np.float32)
        if q['tipo'] == 'malla': C[:, 1] = 0
        elif hoja: r = np.abs(P[:, [0, 2]]).max(); d = np.sqrt((P[:, 0] / r) ** 2 + (P[:, 2] / r) ** 2 + (P[:, 1] / h) ** 2); C[:, 0] = np.clip(.42 + .58 * d, 0, 1); C[:, 1] = np.clip(P[:, 1] / 1.2, 0, 1); ra = unit(np.stack([P[:, 0], P[:, 1] * .8 + h * .25, P[:, 2]], 1)); Nn = unit(Nn * np.where((Nn * ra).sum(1) < 0, -1, 1)[:, None] * .45 + ra); C[:, 3] = 1
        else: C[:, 0] = np.clip(.55 + .45 * P[:, 1] / min(h, .5) + np.maximum(0, Nn[:, 1]) * .3, 0, 1); C[:, 1] = 0; C[:, 3] = 0 if q['tipo'] == 'roca' else .5
        X.setdefault(p, {})[l] = (P, Nn, U, C)
    for p, L in q.get('montones', {}).items(): # composiciones: varias piezas repartidas en un círculo
        ra, lista = L[0], L[1:]
        for l in range(2 if hoja else 3):
            r = rs(sum(map(ord, p))); Q = []
            for z, ve, e0, e1 in lista:
                for _ in range(ve):
                    A, Nn, U, C = X[z][min(l, max(X[z]))]; g, d, w, e = r.rand() * 6.283, r.rand() ** .6 * ra, r.rand() * 6.283, r.uniform(e0, e1); co, si = np.cos(g), np.sin(g); M = np.array([[co, 0, -si], [0, 1, 0], [si, 0, co]]); B = A @ M.T * e; B[:, 0] += np.cos(w) * d; B[:, 2] += np.sin(w) * d; B[:, 1] -= .012 if hoja else .15 * A[:, 1].max() * e; C = C.copy(); C[:, 1] = np.clip(B[:, 1] / 1.2, 0, 1) if hoja else 0; Q.append((B, Nn @ M.T, U, C))
                    if l and hoja and r.rand() < .45: Q.pop()
            X.setdefault(p, {})[l] = une(Q)
    for p, L in q.get('une', {}).items(): # piezas con varios materiales: sus partes, en el mismo origen
        for l in range(max(len(X[z]) for z in L)): X.setdefault(p, {})[l] = une([X[z][l] for z in L if l in X[z]])
        y = min(X[p][0][0][:, 1]); [x[0].__setitem__((slice(None), 1), x[0][:, 1] - y) for x in X[p].values()]
    for p, (z, n_, d) in q.get('fila', {}).items(): X[p] = {l: une([(x[0] + [(j - (n_ - 1) / 2) * d, 0, 0], *x[1:]) for j in range(n_)]) for l, x in X[z].items()}
    if 'cable' in q: # vano de tres hilos de 40 m, hacia +x, con flecha de 1 m
        V = []; u = np.array(q['cable']); T_ = np.linspace(-20, 20, 11)
        for z, h in ((-.55, 0), (0, .12), (.55, 0)):
            y = h - 1 + (T_ / 20) ** 2
            for a, b, c, d in zip(T_[:-1], T_[1:], y[:-1], y[1:]):
                for dy, dz in ((.011, 0), (0, .011)): A, B, C_, D = [a, c - dy, z - dz], [b, d - dy, z - dz], [b, d + dy, z + dz], [a, c + dy, z + dz]; V += [A, B, C_, A, C_, D, A, C_, B, A, D, C_]
        V = np.array(V); X['cable'] = {0: (V, np.tile([0, 1., 0], (len(V), 1)), np.tile(u, (len(V), 1)), np.tile([1, 0, 1, .5], (len(V), 1)).astype(np.float32))}
    for p in q.get('fuera', []): X.pop(p, None)
    al = alf[..., 0]
    for p, l in q.get('hasta', {}).items(): X[p][2] = X[l][max(X[l])]
    OUT = {f'{p}_L{l}': x for p, L in X.items() for l, x in L.items()}
    im = [webp(col, quality=86), webp(nr, lossless=True)] + ([webp(alf, quality=90), webp(seca, quality=84)] if hoja else []); mt = {'name': q['tipo'], 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}, 'normalTexture': {'index': 1}}
    if hoja: mt |= {'alphaMode': 'MASK', 'occlusionTexture': {'index': 2}, 'emissiveTexture': {'index': 3}}
    glb(f'{SAL}/{nom}.glb', OUT, im, [mt]); np.savez_compressed(f'{PH}/_aux/{nom}.npz', col=col, seca=seca if seca is not None else col, alf=al, **{f'{p}_{c}': X[p][min(X[p])][j] for p in X for j, c in enumerate('PNUC')})
    print(nom, f"{os.path.getsize(f'{SAL}/{nom}.glb') / 1e6:.2f} MB", {k: len(v[0]) // 3 for k, v in OUT.items()}, info, flush=True)
def lejos(nom, L): # impostores: cada planta retratada de frente y de lado; dos cartulinas cruzadas
    n = 8; c = 128; F = 2; N = n * c; col = np.zeros((N, N, 3)); se = np.zeros((N, N, 3)); alf = np.zeros((N, N)); OUT = {}; k = 0
    for paq, ps in L.items():
        Z = np.load(f'{PH}/_aux/{paq}.npz'); tc, ts, ta = Z['col'], Z['seca'], Z['alf']
        for p in ps:
            P, Nn, U, C = [Z[f'{p}_{q}'] for q in 'PNUC']; r = np.abs(P[:, [0, 2]]).max() * 1.02; h = P[:, 1].max() * 1.02; VP, VN, VU, VC = [], [], [], []
            for v in range(2):
                m = c * F; a = P[:, 0 if v == 0 else 2] * (1 if v == 0 else -1); X = np.stack([(a / r * .5 + .5) * m, (1 - P[:, 1] / h) * m], 1).reshape(-1, 3, 2); z = P[:, 2 if v == 0 else 0].reshape(-1, 3); UU = U.reshape(-1, 3, 2); mu = lambda t, b: tuple(np.clip((UU[t] * b[..., None]).sum(1)[:, ::-1] * 1024, 0, 1023).astype(int).T); T, B = raster(X, m, lambda t, b: ta[mu(t, b)] > .45, z); hay = T >= 0; ij = mu(np.maximum(T, 0).ravel(), B.reshape(-1, 3)); ao = (C.reshape(-1, 3, 4)[np.maximum(T, 0)][..., 0] * B).sum(-1)[..., None] ** 1.3
                S = np.s_[k // n * c:(k // n + 1) * c, k % n * c:(k % n + 1) * c]; w = hay.reshape(c, F, c, F).mean((1, 3)); alf[S] = np.clip(w * 1.25, 0, 1)
                for t, o in ((tc, col), (ts, se)): I = t[ij].reshape(m, m, 3) * ao * hay[..., None]; o[S] = dilata(I.reshape(c, F, c, F, 3).mean((1, 3)) / np.maximum(w, 1e-3)[..., None], w > .02)
                e = .5 / c; u0, u1, v0, v1 = (k % n + e) / n, (k % n + 1 - e) / n, (k // n + e) / n, (k // n + 1 - e) / n; q = [(-1, 0, u0, v1), (1, 0, u1, v1), (1, 1, u1, v0), (-1, 0, u0, v1), (1, 1, u1, v0), (-1, 1, u0, v0)]
                for s, y, a, b in q: VP.append([s * r, y * h, 0] if v == 0 else [0, y * h, -s * r]); VN.append(unit(np.array([s * .5, .6 + .4 * y, .4] if v == 0 else [.4, .6 + .4 * y, -s * .5]))); VU.append([a, b]); VC.append([1, 0, 1, 1])
                k += 1
            OUT[p + '_L2'] = [np.array(q, np.float32) for q in (VP, VN, VU, VC)]
    nr = np.zeros((512, 512, 3)) + [.5, .5, .85]; glb(f'{SAL}/{nom}.glb', OUT, [webp(col, quality=88), webp(nr, lossless=True), webp(alf[..., None], quality=92), webp(se, quality=86)], [{'name': 'hoja', 'alphaMode': 'MASK', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0}, 'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2}, 'emissiveTexture': {'index': 3}}]); print(nom, k, 'casillas', f"{os.path.getsize(f'{SAL}/{nom}.glb') / 1e6:.2f} MB")
os.makedirs(SAL, exist_ok=True); os.makedirs(PH + '/_aux', exist_ok=True); cuales = sys.argv[3:] or [*PAQUETES, 'lejos']
for nom in cuales: lejos(nom, LEJOS) if nom == 'lejos' else paquete(nom, PAQUETES[nom])
