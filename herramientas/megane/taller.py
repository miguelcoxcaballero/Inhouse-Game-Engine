# Taller de piezas para cabina.py: superficies recortadas con cantos redondeados, tornos y barras. Coordenadas del coche en metros (x+ izquierda del conductor, y arriba, z delante).
import bpy, numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
A = lambda *v: np.array(v, float)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def curva(K):  # cúbica monótona, igual que curve() de util.js
    K = np.array(K, float); X, Y = K.T; h = np.diff(X); d = np.diff(Y) / h; m = np.zeros(len(X)); m[0] = d[0]; m[-1] = d[-1]
    for i in range(1, len(X) - 1): m[i] = 0 if d[i-1] * d[i] <= 0 else 2 * d[i-1] * d[i] / (d[i-1] + d[i])
    def f(x):
        x = np.clip(np.asarray(x, float), X[0], X[-1]); i = np.clip(np.searchsorted(X, x, 'right') - 1, 0, len(h) - 1); t = (x - X[i]) / h[i]; t2 = t * t; t3 = t2 * t
        return (2*t3 - 3*t2 + 1) * Y[i] + (t3 - 2*t2 + t) * h[i] * m[i] + (3*t2 - 2*t3) * Y[i+1] + (t3 - t2) * h[i] * m[i+1]
    return f
def lin(c): c = c.lstrip('#'); v = np.array([int(c[i:i+2], 16) for i in (0, 2, 4)]) / 255; return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
# contornos antihorarios
def redondo(w, h, r, cx=0, cy=0, n=6):
    r = min(r, w/2 - 1e-4, h/2 - 1e-4); o = []
    for k in range(4):
        x = (1 if k in (0, 3) else -1) * (w/2 - r); y = (1 if k < 2 else -1) * (h/2 - r)
        for i in range(n + 1): a = (k + i/n) * np.pi/2; o.append((cx + x + r*np.cos(a), cy + y + r*np.sin(a)))
    return np.array(o)
def elipse(w, h, cx=0, cy=0, n=40, e=1.): a = np.arange(n) / n * 2 * np.pi; f = lambda v: np.sign(v) * np.abs(v) ** e; return np.stack([cx + f(np.cos(a)) * w/2, cy + f(np.sin(a)) * h/2], 1)
def area(P): Q = np.roll(P, -1, 0); return .5 * np.sum(P[:, 0] * Q[:, 1] - P[:, 1] * Q[:, 0])
def chaikin(P, n=2, k=.25):
    for _ in range(n): Q = np.roll(P, -1, 0); P = np.stack([P * (1-k) + Q * k, P * k + Q * (1-k)], 1).reshape(-1, 2)
    return P
def normales2(P): a = np.roll(P, 1, 0); b = np.roll(P, -1, 0); d = b - a; n = np.stack([d[:, 1], -d[:, 0]], 1); return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def mete(P, d): return P - normales2(P) * d
def limpia(P, e=2e-5): k = np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > e; return P[k]
def simple(P, tol):  # quita puntos que no aportan forma
    k = [0]; n = len(P); i = 0
    while i < n - 1:
        j = i + 2
        while j <= n and j - i < 60:
            a, b = P[i], P[j % n]; d = b - a; l = np.hypot(*d); m = P[i+1:j] - a
            if l < 1e-9 or np.max(np.abs(m[:, 0] * d[1] - m[:, 1] * d[0])) / l > tol: break
            j += 1
        i = j - 1
        if i < n: k.append(i)
    return P[k]
def densa(P, paso):
    o = []
    for p, q in zip(P, np.roll(P, -1, 0)): n = max(1, int(np.ceil(np.linalg.norm(q - p) / paso))); o += [p + (q - p) * i / n for i in range(n)]
    return np.array(o)
def dentro(Q, P):
    x, y = Q[:, :1], Q[:, 1:]; a = P[None]; b = np.roll(P, -1, 0)[None]; c = (a[..., 1] > y) != (b[..., 1] > y); xi = (b[..., 0] - a[..., 0]) * (y - a[..., 1]) / np.where(b[..., 1] == a[..., 1], 1e-12, b[..., 1] - a[..., 1]) + a[..., 0]; return (np.sum(c & (x < xi), 1) % 2) == 1
def dist(Q, P):  # distancia sin signo a un contorno
    a = P; d = np.roll(P, -1, 0) - a; o = np.full(len(Q), 9.)
    for i in range(0, len(Q), 4000):
        q = Q[i:i+4000, None] - a[None]; t = np.clip(np.sum(q * d[None], 2) / np.maximum(np.sum(d * d, 1), 1e-15), 0, 1); o[i:i+4000] = np.sqrt(np.min(np.sum((q - d[None] * t[..., None]) ** 2, 2), 1))
    return o
def dsig(Q, P): return np.where(dentro(Q, P), dist(Q, P), -dist(Q, P))  # positivo dentro
def recorta(P, n, c):  # semiplano n·p <= c
    o = []; n = A(*n)
    for p, q in zip(P, np.roll(P, -1, 0)):
        a, b = p @ n - c, q @ n - c
        if a <= 0: o.append(p)
        if a * b < 0: o.append(p + (q - p) * a / (a - b))
    return np.array(o)
def esquinas(P, r, ang=35):  # redondea solo las esquinas vivas
    o = []; n = len(P)
    for i in range(n):
        a, p, b = P[i-1], P[i], P[(i+1) % n]; u, v = a - p, b - p; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u /= lu; v /= lv
        if np.degrees(np.arccos(np.clip(-u @ v, -1, 1))) < ang: o.append(p); continue
        k = min(r, lu * .45, lv * .45)
        for t in (0, .2, .4, .6, .8, 1): o.append((1-t)**2 * (p + u*k) + 2*t*(1-t) * p + t*t * (p + v*k))
    return np.array(o)
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def marco(o, u, v): u = unit(A(*u)); w = unit(np.cross(u, A(*v))); v = np.cross(w, u); M = np.eye(4); M[:3, 0] = u; M[:3, 1] = v; M[:3, 2] = w; M[:3, 3] = o; return M
def tr(M, x=0, y=0, z=0): T = np.eye(4); T[:3, 3] = (x, y, z); return M @ T
def rotz(M, a): R = np.eye(4); R[0, 0] = R[1, 1] = np.cos(a); R[0, 1] = -np.sin(a); R[1, 0] = np.sin(a); return M @ R
def plano(M, f=None): return lambda q: (q[:, :1] * M[:3, 0] + q[:, 1:2] * M[:3, 1] + (f(q)[:, None] * M[:3, 2] if f else 0)) + M[:3, 3]
class Coche:
    def __init__(s): s.L = {k: [] for k in ('plas', 'tela', 'moq', 'rot')}; s.foco = 1.
    def mete(s, mat, p, n, uv, col, d, rug, f, foco=None):
        m = len(p); u = lambda v, k: np.broadcast_to(np.asarray(v, float), (m, k) if k > 1 else (m,)).copy(); c = lin(col) if isinstance(col, str) else col
        s.L[mat].append(dict(p=np.asarray(p, float), n=unit(np.asarray(n, float)), t=np.asarray(uv, float), c=u(c, 3), d=np.stack([u(d, 1), u(rug, 1)], 1), f=np.asarray(f, int).reshape(-1, 3), k=foco or s.foco))
    def pieza(s, mat, S, out, hol=(), r=.0015, h=.008, paso=.012, col='#3c3e41', rug=.65, uv=None, seam=.1, hh=None, fino=None, tapa=True, e=4e-4, K=None, tol=2.4e-4):
        N = lambda q: unit(np.cross(S(q + A(e, 0)) - S(q - A(e, 0)), S(q + A(0, e)) - S(q - A(0, e)))); U = uv or (lambda q: q); K = K or (2 if r < .0012 else 3 if r < .003 else 4)
        out = limpia(np.asarray(out, float)); out = simple(out if area(out) > 0 else out[::-1], tol); bordes = [(densa(out, paso), h)]
        for i, H in enumerate(hol): H = limpia(np.asarray(H, float)); H = simple(H[::-1] if area(H) > 0 else H, tol); bordes.append((densa(H, paso), hh[i] if hh else h))
        caps = []
        for B, hd in bordes:
            n2 = normales2(B); P, Nn, T = [], [], []; caps.append(mete(B, r))
            for k in range(K + 2):
                a = min(k, K) / K * np.pi / 2; q = mete(B, r * (1 - np.sin(a))); nn = N(q); dr = r * (1 - np.cos(a)) if k <= K else hd; t = unit(S(q + n2 * e) - S(q - n2 * e)); P.append(S(q) - nn * dr); Nn.append(nn * np.cos(a) + t * np.sin(a)); T.append(U(q) + (n2 * (dr if k > K else 0) if uv is None else 0))
            m = len(B); i = np.arange(m); j = (i + 1) % m; f = []
            for k in range(K + 1): a0, b0 = k * m, (k + 1) * m; f += [np.stack([a0 + i, b0 + i, b0 + j], 1), np.stack([a0 + i, b0 + j, a0 + j], 1)]
            s.mete(mat, np.concatenate(P), np.concatenate(Nn), np.concatenate(T), col, seam, rug, np.concatenate(f))
        if not tapa: return s
        O = caps[0]; lo, hi = O.min(0), O.max(0)
        def malla(p, off=0): xs = np.arange(lo[0] + p/2, hi[0], p); ys = np.arange(lo[1] + p/2, hi[1], p * .866); g = np.stack(np.meshgrid(xs, ys), -1); g[1::2, :, 0] += p/2; return g.reshape(-1, 2)
        G = malla(paso); g2 = None
        if fino: G = G[~fino(G)]; g2 = malla(paso / 2); g2 = g2[fino(g2)]
        def filtra(G, p):
            if not len(G): return G
            G = G[dentro(G, O)]; G = G[dist(G, O) > p * .5] if len(G) else G
            for H in caps[1:]:
                if len(G): G = G[~dentro(G, H)]; G = G[dist(G, H) > p * .5]
            return G
        I = filtra(G, paso); I = np.concatenate([I, filtra(g2, paso / 2)]) if fino else I; V = np.concatenate(caps + [I]); E = []; b = 0
        for c in caps: m = len(c); E += [(b + i, b + (i + 1) % m) for i in range(m)]; b += m
        v, _, F, *_ = delaunay_2d_cdt([Vector(p) for p in V.tolist()], E, [], 0, 1e-7); v = np.array([tuple(p) for p in v]); F = np.array([f for f in F if len(f) == 3]); c = v[F].mean(1); k = dentro(c, O)
        for H in caps[1:]: k &= ~dentro(c, H)
        F = F[k]; a1 = v[F[:, 1]] - v[F[:, 0]]; a2 = v[F[:, 2]] - v[F[:, 0]]; ar = a1[:, 0] * a2[:, 1] - a1[:, 1] * a2[:, 0]; F[ar < 0] = F[ar < 0][:, ::-1]; F = F[np.abs(ar) > 1e-12]
        s.mete(mat, S(v), N(v), U(v), col, seam(v) if callable(seam) else seam, rug, F); return s
    # malla de filas y columnas (m x n x 3); inv invierte la cara
    def rejilla(s, mat, R, col, rug=.65, cierra=False, inv=False, uv=None, d=.1):
        R = np.asarray(R, float); m, n = R.shape[:2]; du = np.zeros_like(R); dv = np.zeros_like(R)
        if cierra: Q = R[:, :-1]; g = np.roll(Q, -1, 1) - np.roll(Q, 1, 1); dv = np.concatenate([g, g[:, :1]], 1)
        else: dv[:, 1:-1] = R[:, 2:] - R[:, :-2]; dv[:, 0] = R[:, 1] - R[:, 0]; dv[:, -1] = R[:, -1] - R[:, -2]
        du[1:-1] = R[2:] - R[:-2]; du[0] = R[1] - R[0]; du[-1] = R[-1] - R[-2]; N = np.cross(dv, du) * (-1 if inv else 1); i, j = np.meshgrid(np.arange(m - 1), np.arange(n - 1), indexing='ij'); a = (i * n + j).ravel(); f = np.concatenate([np.stack([a, a + 1, a + n], 1), np.stack([a + 1, a + n + 1, a + n], 1)]); f = f[:, ::-1] if inv else f
        if uv is None: L = np.concatenate([np.zeros((m, 1)), np.cumsum(np.linalg.norm(np.diff(R, axis=1), axis=2), 1)], 1); W = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R[:, n//2], axis=0), axis=1))]); uv = np.stack([L, np.repeat(W[:, None], n, 1)], -1)
        s.mete(mat, R.reshape(-1, 3), N.reshape(-1, 3), np.asarray(uv).reshape(-1, 2), col, d, rug, f); return s
    def torno(s, mat, prof, M, col, rug=.5, seg=36, ex=1., tex=None):  # perfil [(radio, altura)] de dentro (arriba) hacia fuera (abajo); los cantos vivos se redondean en el perfil
        seg = max(14, int(seg * .7) // 2 * 2)
        prof = np.array(prof, float); a = np.linspace(0, 2 * np.pi, seg + 1); R = np.stack([prof[:, :1] * np.cos(a)[None] , prof[:, :1] * np.sin(a)[None] * ex, np.repeat(prof[:, 1:], seg + 1, 1)], -1); P = R @ M[:3, :3].T + M[:3, 3]; uv = np.asarray(tex(R[..., :2].reshape(-1, 2))) if tex else None; return s.rejilla(mat, P, col, rug, cierra=True, uv=uv, inv=True)
    def barra(s, mat, M, w, e, f, col, rug=.5, n=2, tapas=False):  # lama de canto redondo: ancho w (x), espesor e (y), fondo f (hacia -z)
        c = [(0, e/2 * t, 0) for t in ()]; a = np.linspace(-np.pi/2, np.pi/2, 4); sec = [(-f, -e/2)] + [(e/2 * np.cos(t) - e/2, e/2 * np.sin(t)) for t in a] + [(-f, e/2)]; X = np.linspace(-w/2, w/2, n); R = np.array([[(x, y, z) for z, y in sec] for x in X]); return s.rejilla(mat, R @ M[:3, :3].T + M[:3, 3], col, rug, inv=True)
    def tubo(s, mat, P, r, col, rug=.5, n=10, seg=4):
        P = np.array(P, float); t = np.linspace(0, len(P) - 1, (len(P) - 1) * seg + 1); q = np.pad(P, ((1, 1), (0, 0)), mode='reflect', reflect_type='odd'); i = np.minimum(t.astype(int), len(P) - 2); u = (t - i)[:, None]; a, b, c, d = q[i], q[i+1], q[i+2], q[i+3]; C = .5 * (2*b + (c - a)*u + (2*a - 5*b + 4*c - d)*u*u + (3*b - a - 3*c + d)*u**3); T = unit(np.gradient(C, axis=0)); up = A(0, 1, 0) if abs(T[0][1]) < .8 else A(1, 0, 0); U = unit(np.cross(T, up)); V = np.cross(U, T); a = np.linspace(0, 2*np.pi, n + 1); rr = np.broadcast_to(np.asarray(r(t / t[-1]) if callable(r) else r, float), t.shape); R = C[:, None] + rr[:, None, None] * (np.cos(a)[None, :, None] * U[:, None] + np.sin(a)[None, :, None] * V[:, None]); return s.rejilla(mat, R, col, rug, cierra=True)
