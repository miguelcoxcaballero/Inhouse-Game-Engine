# Atlas de calcas: 4 x 4 celdas de 512 px en una capa más de las matrices de 2K. En esta capa la "rugosidad" es la opacidad. Tapas, rejilla y desconchones: ambientCG (CC0); grietas, betún, aceite, frenazos, papeles y chicles: generados.
# Uso: python3 -I calcas2k.py carpeta_acg carpeta_salida
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
ACG, SAL = sys.argv[1:3]; C = 512; R = np.random.default_rng(8); M = 18
yy, xx = np.mgrid[0:C, 0:C].astype(np.float32); X, Y = (xx + .5) / C * 2 - 1, (yy + .5) / C * 2 - 1; ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ru(s, sem): a = nd.gaussian_filter(np.random.default_rng(sem).standard_normal((C, C)), s, mode='wrap'); return (a / a.std()).astype(np.float32)
def lee(i, m, res='2K-JPG', caja=None):
    im = Image.open(f'{ACG}/{i}/{i}_{res}_{m}.jpg'); im = im.convert('RGB') if m in ('Color', 'NormalGL') else im.convert('L'); w = im.size[0]; im = im.crop([int(v * w) for v in caja]) if caja else im; return np.asarray(im.resize((C - 2 * M, C - 2 * M), Image.LANCZOS)).astype(np.float32) / 255
def marco(a, v): o = np.zeros((C, C) + a.shape[2:], np.float32) + np.float32(v); o[M:-M, M:-M] = a; return o
gris = lambda c, k: (c @ np.float32([.3, .59, .11]))[..., None] * (1 - k) + c * k
nor = lambda h, k: np.dstack([.5 - (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, .5 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k])
borde = ss(1, .93, np.maximum(abs(X), abs(Y))); L = []
def pon(c, a, n=None, tope=None): c = np.broadcast_to(np.asarray(c, np.float32), (C, C, 3)); c = np.minimum(c, tope) if tope else c; L.append((c, a * borde, n if n is not None else np.full((C, C, 2), .5, np.float32)))
def foto(i, k, luz, tono=(1, 1, 1), redonda=1, opac=False, caja=None, res='2K-JPG'):
    c = marco(gris(lee(i, 'Color', res, caja), k), .2); c = np.clip((c - c.mean()) * 1.1 + c.mean(), 0, 1) * (luz / c.mean()) * np.float32(tono); n = marco(lee(i, 'NormalGL', res, caja), .5)[..., :2]; a = marco(lee(i, 'Opacity', res, caja), 0) if opac else ss(redonda, redonda - .02, np.hypot(X, Y)); pon(np.clip(c, 0, .62), a, n)
for i, k, r in (('ManholeCover009', .35, .87), ('ManholeCover001', .3, .885), ('ManholeCover008', .1, .93)): foto(i, k, .27, (1.02, 1, .96), r)
foto('Grate001', .3, .24, opac=False, redonda=9, caja=(.28, .27, .77, .76))
def linea(pts, w, d=None): im = Image.new('L', (C * 2, C * 2)); D = ImageDraw.Draw(im) if d is None else d; D.line([(x * 2, y * 2) for x, y in pts], fill=255, width=int(w * 2), joint='curve'); return np.asarray(im.resize((C, C), Image.LANCZOS)).astype(np.float32) / 255
def camino(y0, am, sem, x0=0, x1=C, paso=6):
    r = np.random.default_rng(sem); y, v, P = y0, 0, []
    for x in range(x0, x1 + paso, paso): v = v * .8 + r.normal(0, am); v -= (y - y0) * .01; y += v; P.append((x, y + r.normal(0, am * .5)))
    return P
# 4: junta sellada con betún, brillante y con rebabas. 5: grieta con ramales. 6: piel de cocodrilo
p = camino(256, 2.2, 3); s = linea(p, 11); s = np.clip(nd.gaussian_filter(s, 2.5) * 1.5 + ru(5, 4) * .10 * (s > .01), 0, 1); s = ss(.35, .6, s); pon(np.float32([.085, .085, .09]) * (1 + .12 * ru(3, 5))[..., None], s * .93, nor(nd.gaussian_filter(s, 3), 2.2))
g = linea(camino(250, 3.2, 6), 2.6); 
for q in range(9): x0 = int(R.integers(20, 420)); y0 = 250 + R.normal(0, 10); d = R.choice([-1, 1]); P = [(x0, y0)]; [P.append((P[-1][0] + R.uniform(1, 9), P[-1][1] + d * R.uniform(3, 12))) for _ in range(int(R.integers(5, 17)))]; g = np.maximum(g, linea(P, 1.5) * .8)
hal = nd.gaussian_filter(g, 5); pon(np.float32([.10, .098, .092]), np.clip(g * 1.1 + ss(.02, .3, hal) * .28, 0, 1), nor(-nd.gaussian_filter(g, 1.2), 1.6))
pts = R.uniform(-30, C + 30, (330, 2)); from scipy.spatial import cKDTree; t = cKDTree(pts); q = np.stack([xx + ru(9, 7) * 3, yy + ru(9, 8) * 3], -1).reshape(-1, 2); d, _ = t.query(q, k=2); e = (d[:, 1] - d[:, 0]).reshape(C, C); g = ss(3.2, .8, e); m = ss(.95, .45, np.hypot(X * .95, Y * 1.1) + ru(26, 9) * .10); pon(np.float32([.115, .112, .105]) * (1 + .06 * ru(4, 10))[..., None], np.clip(g * .95 + .16, 0, 1) * m, nor(-nd.gaussian_filter(g, 1), 1.4))
foto('AsphaltDamageSet001', 0, .20, opac=True) # 7: capa levantada
b = lambda s, sem, r=.75: ss(r, r - .55, np.hypot(X, Y) + ru(34, sem) * .13 + ru(9, sem + 1) * .035); a = b(1, 12, .85); pon(np.float32([.09, .085, .08]), a * (.62 + .2 * ss(-.5, 1, ru(20, 14)))) # 8: aceite
a = np.zeros((C, C), np.float32)
for _ in range(150): x, y, r = R.uniform(-.92, .92), R.normal(0, .16), R.gamma(2, .010) + .006; a = np.maximum(a, ss(r * 1.25, r * .7, np.hypot(X - x, (Y - y) * 1.1)) * R.uniform(.35, .85))
pon(np.float32([.08, .078, .075]), a) # 9: goteo a lo largo
rib = .55 + .45 * (np.sin(Y * 34) > -.5); a = ss(.42, .30, abs(Y + .03 * X)) * ss(-1, .1, X) * ss(1, .8, X) * rib * (.75 + .16 * ru(3, 16)) * .62; pon(np.float32([.07, .07, .072]), np.clip(a, 0, 1)) # 10: frenazo de una rueda
j = np.maximum(abs(X) / .93, abs(Y) / .93) + ru(5, 17) * .006; a = ss(1, .985, j); be = ss(.94, .965, j) * a; c = np.float32([.225, .225, .23]) * (1 + .22 * ru(1.0, 18) + .05 * ru(30, 19))[..., None]; c = c * (1 - be[..., None] * .62); pon(c, a * .95, nor(ru(1.0, 18) * .05 + nd.gaussian_filter(a, 3) * .8, 1.2)) # 11: parche con el borde sellado
foto('ScatteredLeaves008', .55, .30, (1.12, .90, .72), res='1K-JPG', redonda=9); c, a, n = L[-1]; o = marco(lee('ScatteredLeaves008', 'Displacement', '1K-JPG'), 0); L[-1] = (np.clip(c * 1.1, 0, .6), ss(np.percentile(o, 55), np.percentile(o, 68), o) * ss(.98, .4, np.hypot(X, Y) + ru(30, 21) * .14), n) # 12: hojas
im = Image.new('RGBA', (C * 2, C * 2)); D = ImageDraw.Draw(im) # 13: colillas, tiques y papeles arrugados
for _ in range(9): x, y, t = *R.uniform(120, 900, 2), R.uniform(0, 6.3); c, s = np.cos(t), np.sin(t); D.line([(x, y), (x + 34 * c, y + 34 * s)], fill=(196, 192, 182, 255), width=10); D.line([(x, y), (x + 13 * c, y + 13 * s)], fill=(176, 118, 62, 255), width=10)
for col, w, h in (((188, 186, 178), 92, 52), ((150, 52, 44), 60, 60), ((178, 172, 158), 120, 40)): x, y, t = *R.uniform(200, 820, 2), R.uniform(0, 6.3); c, s = np.cos(t), np.sin(t); D.polygon([(x + a * c - b * s, y + a * s + b * c) for a, b in ((-w, -h * .9), (w * .3, -h), (w, -h * .7), (w * .92, h), (-w * .2, h * .85), (-w * .95, h))], fill=col + (255,))
q = np.asarray(im.resize((C, C), Image.LANCZOS)).astype(np.float32) / 255; h = ru(7, 23); pon(q[..., :3] / np.maximum(q[..., 3:], .01) * (.88 + .10 * np.clip(h, -1.5, 1.5))[..., None], q[..., 3], nor(h * .5, .5) * q[..., 3:] + .5 * (1 - q[..., 3:]))
a = np.zeros((C, C), np.float32)
for _ in range(26): x, y, r = *R.uniform(-.9, .9, 2), R.uniform(.018, .034); a = np.maximum(a, ss(1.1, .8, np.hypot((X - x) / r, (Y - y) / r * R.uniform(.85, 1.2)) + ru(6, 25) * .12) * R.uniform(.45, .9))
pon(np.float32([.16, .155, .15]), a) # 14: chicles pisados
a = b(1, 30, .95); an = ss(.12, .35, a) * ss(.75, .4, a); pon(np.float32([.17, .16, .145]), a * .30 + an * .22) # 15: cerco de agua y mugre
assert len(L) == 16; col, op, no = np.zeros((2048, 2048, 3), np.float32), np.zeros((2048, 2048), np.float32), np.full((2048, 2048, 2), .5, np.float32)
for i, (c, a, n) in enumerate(L):
    x, y = i % 4 * C, (3 - i // 4) * C; med = (c * a[..., None]).sum((0, 1)) / max(a.sum(), 1); col[y:y + C, x:x + C] = np.where(a[..., None] > .01, c, med); op[y:y + C, x:x + C] = a; no[y:y + C, x:x + C] = n
u = lambda a: np.uint8(np.clip(a, 0, 1) * 255 + .5); mit = lambda a: np.asarray(Image.fromarray(u(a)).resize((1024, 1024), Image.BOX))
Image.fromarray(u(col)[::-1]).save(f'{SAL}/calcas_c.webp', quality=88, method=4); Image.fromarray(np.vstack([u(no[..., 0])[::-1], u(no[..., 1])[::-1], np.hstack([mit(op)[::-1], mit(op)[::-1]])])).save(f'{SAL}/calcas_d.webp', quality=84, method=4); json.dump([.05, .05, .05, 0], open(f'{SAL}/calcas.json', 'w'))
v = col * op[..., None] + .42 * (1 - op[..., None]); Image.fromarray(u(v)).resize((1024, 1024)).save(sys.argv[3], quality=88) if len(sys.argv) > 3 else 0
