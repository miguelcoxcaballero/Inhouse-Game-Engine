# Capas nuevas de suelo y corteza (1024²): corteza de plátano a placas, acera de baldosa hidráulica de 20 cm, gravilla de arcén y un mapa de desgaste con grietas, piel de cocodrilo, manchas y hojarasca.
# Base escaneada: Poly Haven bark_platanus y gravel_floor_02 (CC0); lo demás, generado aquí. Uso: python3 -I capas.py carpeta_descargas carpeta_salida
import sys, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
DL, SAL = sys.argv[1:3]; N = 1024; R = np.random.default_rng(5)
lee = lambda f: np.asarray(Image.open(f).convert('RGB').resize((N, N), Image.LANCZOS), float) / 255
def g(s, sem=None): # ruido suave que casa en los bordes
    a = nd.gaussian_filter((np.random.default_rng(sem) if sem else R).standard_normal((N, N)), s, mode='wrap'); return (a - a.mean()) / a.std()
fbm = lambda s, sem=0: g(s, sem or None) * .6 + g(s / 2.2, sem + 1 if sem else None) * .3 + g(s / 5) * .15
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def normal(h, k): return np.dstack([.5 - (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, .5 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, np.ones_like(h)])
def guarda(n, c, nor, rug, oc, q=84):
    p = lambda a: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5))
    p(c).save(f'{SAL}/{n}_c.webp', quality=q, method=6); p(nor).save(f'{SAL}/{n}_n.webp', quality=q, method=6); p(np.dstack([oc, rug, np.zeros_like(oc)])).save(f'{SAL}/{n}_r.webp', quality=80, method=6)
# --- corteza de plátano: placas que se caen y dejan ver crema, verde oliva y gris
c, n, r = [lee(f'{DL}/bark_platanus_{k}.jpg') for k in ('Diffuse', 'nor_gl', 'arm')]; l = c @ [.3, .59, .11]; det = l / nd.gaussian_filter(l, 24, mode='wrap')
def placas(s, u, al=1.5): a = nd.gaussian_filter(R.standard_normal((N, N)), (s * al, s), mode='wrap'); a /= a.std(); return a + g(s / 4) * .22 + g(s / 10) * .08 - u
col = np.ones((N, N, 3)) * np.array([.47, .45, .37]); h = np.zeros((N, N))
for u, s, t, dh in ((.1, 40, (.56, .55, .42), 1), (.35, 30, (.42, .44, .31), 1.6), (.75, 34, (.68, .65, .52), -.8), (.9, 24, (.36, .34, .27), 2.2), (1.35, 20, (.75, .72, .60), -1.2)):
    p = placas(s, u); m = ss(-.03, .03, p); col = col * (1 - m[..., None]) + np.array(t) * m[..., None]; h = h * (1 - m) + dh * m; b = np.exp(-(p / .055) ** 2); col *= (1 - .33 * b)[..., None]
med = col.mean((0, 1)); col = med + (col - med) * .62; sua = (1 + .06 * g(30))[..., None]; guarda('corteza_platano', col * np.clip(.52 + .48 * det, .4, 1.5)[..., None] * sua, np.clip((n - .5) * .45 + (normal(nd.gaussian_filter(h, 1.3, mode='wrap'), .10) - .5) + .5, 0, 1), np.clip(.80 + .1 * g(40), .6, 1), np.clip(1 - .35 * ss(.6, 0, h * 0 + det), .5, 1))
# --- baldosa hidráulica gris de 20 cm: 10 x 10 en 2 m, cuatro pastillas por pieza, juntas, piezas cambiadas, chicles y mugre
B = 10; P = N / B; yy, xx = np.mgrid[0:N, 0:N] + .5; ix, iy = (xx // P).astype(int), (yy // P).astype(int); fx, fy = xx / P % 1, yy / P % 1; tono = 1 + .055 * R.standard_normal((B, B)); tono[R.random((B, B)) < .05] = 1.17; tono[R.random((B, B)) < .05] = .80; inc = R.normal(0, .02, (B, B, 2))
bor = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); jun = ss(.014, .028, bor); qx, qy = np.abs(np.abs(fx - .5) - .235), np.abs(np.abs(fy - .5) - .235); d = np.maximum(qx, qy); red = np.hypot(np.maximum(qx - .13, 0), np.maximum(qy - .13, 0)); past = ss(.062, .038, red); gr = g(.9)
hh = jun * (.5 + .5 * past) * 2.2 + gr * .05; base = np.array([.535, .525, .50]); ca = base * (tono[iy, ix] * (1 + .035 * gr) * (.80 + .20 * past) * (.62 + .38 * jun) * (1 + .05 * g(60)))[..., None]; mug = ss(.7, 1.9, fbm(38)); ca *= (1 - .28 * mug)[..., None]
pt = Image.new('L', (N, N)); dr = ImageDraw.Draw(pt)
for _ in range(26): x, y, q = R.random() * N, R.random() * N, R.uniform(3.5, 8); dr.ellipse((x - q, y - q * .85, x + q, y + q * .85), fill=int(R.uniform(90, 200)))
ch = nd.gaussian_filter(np.asarray(pt, float) / 255, 1); ca = ca * (1 - ch[..., None] * .6); nn = normal(nd.gaussian_filter(hh, 1.0, mode='wrap'), .16); nn[..., :2] += inc[iy, ix]; guarda('acera', ca, nn, np.clip(.84 - .1 * mug + .03 * gr, .5, 1), .55 + .45 * jun * (.75 + .25 * past))
# --- gravilla
c, n, r = [lee(f'{DL}/gravel_floor_02_{k}.jpg') for k in ('Diffuse', 'nor_gl', 'arm')]; guarda('grava', c, n, r[..., 1], r[..., 0], 78)
# --- desgaste (12,8 m por lado): R grietas, G piel de cocodrilo, B manchas, A hojas y piedrecillas. Va en la capa de normales (lineal); el color lleva la hojarasca
G = Image.new('L', (N, N)); dr = ImageDraw.Draw(G)
def lin(x, y, x2, y2, w, v):
    for a in (-N, 0, N):
        for b in (-N, 0, N): dr.line((x + a, y + b, x2 + a, y2 + b), fill=v, width=w)
def grieta(x, y, a, l, w, v, dep=0):
    for i in range(int(l / 9)):
        a += R.normal(0, .34); x2, y2 = x + math.cos(a) * 9, y + math.sin(a) * 9; lin(x, y, x2, y2, max(1, int(w + R.uniform(-.7, .7))), int(v * R.uniform(.7, 1))); x, y = x2, y2; a = a * .93 + ang0 * .07
        if dep < 2 and R.random() < .035: grieta(x, y, a + R.choice([-1, 1]) * R.uniform(.5, 1.2), l * .35, 1, v * .8, dep + 1)
for _ in range(15): ang0 = R.choice([0, math.pi / 2]) + R.normal(0, .25); grieta(R.random() * N, R.random() * N, ang0, R.uniform(120, 520), R.choice([1, 1, 2]), R.uniform(150, 255))
gri = np.clip(nd.gaussian_filter(np.asarray(G, float) / 255, .55, mode='wrap') * 1.25, 0, 1)
pts = R.random((3400, 2)) * N; pm = np.vstack([pts + [a * N, b * N] for a in (-1, 0, 1) for b in (-1, 0, 1)]); from scipy.spatial import cKDTree
D, _ = cKDTree(pm).query(np.dstack([xx + g(5) * 2, yy + g(5) * 2]), k=2); coc = ss(1.6, .3, D[..., 1] - D[..., 0])
man = np.clip(ss(1.0, 1.9, fbm(20)) * .8, 0, 1); go = Image.new('L', (N, N)); dr = ImageDraw.Draw(go)
for _ in range(120): x, y, q = R.random() * N, R.random() * N, R.exponential(2.2) + 1; dr.ellipse((x - q, y - q, x + q, y + q), fill=int(R.uniform(80, 230)))
man = np.maximum(man, nd.gaussian_filter(np.asarray(go, float) / 255, 1.2, mode='wrap')); lit = np.zeros((N, N)); lc = np.ones((N, N, 3)) * .3; im = Image.new('RGBA', (N, N)); dr = ImageDraw.Draw(im)
for _ in range(1700):
    x, y, t, q = R.random() * N, R.random() * N, R.random() * 6.28, R.uniform(2.0, 4.6); f = R.random() < .62; k = R.uniform(.7, 1.2); co = tuple(int(v * k) for v in ((118, 88, 48), (142, 112, 60), (96, 70, 44), (104, 104, 56))[R.integers(4)]) if f else tuple(int(v * k) for v in (134, 128, 118)); q = q if f else q * .45; m = 9
    dr.polygon([(x + math.cos(t + i / m * 6.283) * q * (R.uniform(.35, 1.15) if f else R.uniform(.8, 1)), y + math.sin(t + i / m * 6.283) * q * R.uniform(.5, .9)) for i in range(m)], fill=co + (255,))
im = np.asarray(im, float) / 255; lit = im[..., 3]; ix2 = nd.distance_transform_edt(lit < .5, return_distances=False, return_indices=True); lc = im[..., :3][ix2[0], ix2[1]]
p = lambda a: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5)); p(lc).save(SAL + '/desgaste_c.webp', quality=70, method=6); p(np.dstack([gri, coc, man])).save(SAL + '/desgaste_n.webp', quality=88, method=6); p(np.dstack([lit, man, man * 0])).save(SAL + '/desgaste_r.webp', quality=85, method=6)
# --- asfalto viejo sin sus grietas de serie, que se repetían cada 4 m: se tapan con trozos sanos del mismo mapa; las grietas buenas salen del desgaste
if len(sys.argv) > 3:
    A = {k: np.asarray(Image.open(f'{sys.argv[3]}/asfalto_viejo_{k}.webp').convert('RGB').resize((N, N)), float) / 255 for k in 'cnr'}; l = nd.gaussian_filter(A['c'] @ [.3, .59, .11], 2.2, mode='wrap'); lo = l / nd.gaussian_filter(l, 40, mode='wrap'); m = nd.binary_opening(lo < .90, iterations=1); lab, k = nd.label(m); z = nd.sum(m, lab, range(1, k + 1)); m = np.isin(lab, 1 + np.nonzero(z > 90)[0]); m = nd.binary_dilation(np.pad(m, 40, mode='wrap'), iterations=15)[40:-40, 40:-40]; print('grietas tapadas', m.mean())
    falta = m.copy(); idx = np.dstack(np.mgrid[0:N, 0:N])
    for _ in range(40):
        if not falta.any(): break
        dy, dx = R.integers(0, N, 2); ok = falta & ~np.roll(m, (dy, dx), (0, 1)); idx[ok] = np.dstack([(idx[..., 0] - dy) % N, (idx[..., 1] - dx) % N])[ok]; falta &= ~ok
    f = np.clip(nd.gaussian_filter(nd.binary_dilation(m, iterations=3).astype(float), 3, mode='wrap') * 1.0, 0, 1)[..., None]
    for k, a in A.items(): b = a[idx[..., 0], idx[..., 1]]; p(a * (1 - f) + b * f if k != 'c' else (a * (1 - f) + b * f) / (.35 * nd.gaussian_filter(a.mean(2) * 0 + (a * (1 - f) + b * f).mean(2), 50, mode='wrap')[..., None] / np.mean(b) + .65)).save(f'{SAL}/asfalto_viejo_{k}.webp', quality=86, method=6)
