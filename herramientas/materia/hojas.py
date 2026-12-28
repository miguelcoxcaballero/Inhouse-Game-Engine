# Rehace el atlas de follaje: ramas de plátano de sombra y de tilo con hojas pequeñas, huecos y tonos distintos, y un segundo atlas con la inclinación de cada hoja (RG) y lo que deja pasar de luz (B).
# Hojas escaneadas: ambientCG LeafSet027 y LeafSet004 (CC0). Uso: python3 -I hojas.py carpeta_descargas atlas_actual.webp carpeta_salida
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
DL, VIEJO, SAL = sys.argv[1:4]; random.seed(11); np.random.seed(11); S = 512; M = 2  # se dibuja al doble y se reduce
def piezas(n, k):
    b = f'{DL}/L{n}/LeafSet{n}_2K-JPG_'; c = np.asarray(Image.open(b + 'Color.jpg').convert('RGB'), float) / 255; a = np.asarray(Image.open(b + 'Opacity.jpg').convert('L'), float) / 255; g = np.asarray(Image.open(b + 'NormalGL.jpg').convert('RGB'), float) / 255
    lab, m = nd.label(a > .5); o = []
    for i, s in enumerate(nd.find_objects(lab)):
        q = lab[s] == i + 1
        if q.sum() < 9000: continue
        l = c[s] @ [.3, .59, .11]; l = l / np.median(l[q]); al = a[s] * nd.binary_dilation(q, iterations=2)
        o.append((np.dstack([np.clip(l, .35, 1.9)] * 3), al, g[s]))
    print(n, len(o), [x[1].shape for x in o]); return o[:k]
def hoja(p, ang, tam, col, luz, tilt):  # -> parche RGBA de color, y normal en el plano de la tarjeta
    l, al, g = p; h, w = al.shape; k = tam / h; W, H = max(2, int(w * k)), max(2, int(h * k)); esc = random.uniform(.6, 1.0); W = max(2, int(W * esc))  # hojas vistas de lado
    r = lambda x, md=Image.LANCZOS: Image.fromarray(np.uint8(np.clip(x, 0, 1) * 255)).resize((W, H), md)
    im = Image.merge('RGBA', [*r(np.clip(l * .5, 0, 1)).split(), r(al)]); R = 2 * H + 4; c = Image.new('RGBA', (R, R)); c.paste(im, ((R - W) // 2, 2)); n = Image.new('RGB', (R, R), (128, 128, 255)); n.paste(r(g), ((R - W) // 2, 2)); c = c.rotate(ang, Image.BICUBIC); n = n.rotate(ang, Image.BICUBIC, fillcolor=(128, 128, 255))
    c = np.asarray(c, float) / 255; n = np.asarray(n, float) / 255 * 2 - 1; t = math.radians(ang); nx, ny = n[..., 0] * math.cos(t) - n[..., 1] * math.sin(t), n[..., 0] * math.sin(t) + n[..., 1] * math.cos(t)
    return np.clip(c[..., :3] * 2 * np.array(col) * luz, 0, 1), c[..., 3], np.dstack([nx * .8 + tilt[0], ny * .8 + tilt[1]])
def rama(ps, n, tam, paleta, sub, abre, haz=1.0):
    T = S * M; O = 220 * M // 2; L = T + 2 * O; C = np.zeros((L, L, 3)); A = np.zeros((L, L)); N = np.zeros((L, L, 2)); X = np.zeros((L, L)); segs = []
    im = Image.new('L', (L, L)); d = ImageDraw.Draw(im)
    def br(x, y, a, l, w, dep):
        px, py = x, y
        for i in range(9):
            a += random.uniform(-.16, .16); nx, ny = px + math.sin(a) * l / 9, py - math.cos(a) * l / 9; d.line((px, py, nx, ny), fill=255, width=max(1, int(w * (1 - i / 12)))); segs.append((px, py, nx, ny, a, dep, i)); px, py = nx, ny
            if dep < 2 and i > (0 if dep else -1) and random.random() < (1 if not dep else sub / 12): br(px, py, a * .4 + ((-1) ** i if not dep else random.choice([-1, 1])) * random.uniform(.5, 1.1), l * random.uniform(.36, .56) * (1 - .35 * i / 9), w * .55, dep + 1)
    br(O + T / 2, O + T - 6, 0, T * .86, 7 * M / 2, 0); k = np.asarray(im, float) / 255; C[:] = np.array([.30, .25, .19]) * .8; A = np.maximum(A, k); X[:] = 0
    fin = [s for s in segs if s[5] > 0 or s[6] > 2]; L_ = []
    for i in range(n):
        s = random.choice(fin); t = random.random(); L_.append((s[0] + (s[2] - s[0]) * t, s[1] + (s[3] - s[1]) * t, s[4] + random.choice([-1, 1]) * random.uniform(.2, abre)))
    for i, (x, y, a) in enumerate(L_):
        f = i / n; z = tam * M * random.uniform(.55, 1.2); ex, ey = x + math.sin(a) * z, y - math.cos(a) * z
        if not (O + 8 < min(x, ex) - z * .45 and max(x, ex) + z * .45 < O + T - 8 and O + 8 < min(y, ey) - z * .3 and max(y, ey) < O + T - 4): continue
        col = random.choice(paleta); u = random.uniform(.84, 1.14); col = [v * u * random.uniform(.96, 1.04) for v in col]; ti = np.random.normal(0, .42, 2)
        c, al, no = hoja(random.choice(ps), -math.degrees(a), z, col, (.50 + .55 * f) * haz, ti); h = c.shape[0]; x0, y0 = int(x - h / 2), int(y - h / 2); q = (slice(y0, y0 + h), slice(x0, x0 + h)); som = nd.gaussian_filter(al, 3 * M)[..., None] * .45  # sombra de la hoja sobre las de debajo
        C[q] = C[q] * (1 - som); C[q] = C[q] * (1 - al[..., None]) + c * al[..., None]; N[q] = N[q] * (1 - al[..., None]) + no * al[..., None]; X[q] = X[q] * (1 - al) + al * (.55 + .45 * f); A[q] = np.maximum(A[q], al)
    s = (slice(O, O + T), slice(O, O + T)); red = lambda a: nd.zoom(nd.uniform_filter(a, M), 1 / M, order=0) if a.ndim == 2 else np.dstack([nd.zoom(nd.uniform_filter(a[..., i], M), 1 / M, order=0) for i in range(a.shape[2])])
    return C[s][::1], A[s], N[s], X[s]
def reduce(a): return a.reshape(S, M, S, M, -1).mean((1, 3))
arce, tilo = piezas('027', 9), piezas('004', 6)
verdes = [(.29, .41, .15), (.34, .45, .18), (.25, .37, .15), (.38, .48, .19), (.31, .42, .21), (.27, .40, .13)]; plat = verdes * 6 + [(.45, .50, .20), (.50, .48, .18), (.41, .49, .30)] ; tl = [(.27, .37, .14), (.31, .41, .16), (.24, .33, .13), (.35, .44, .18)] * 4 + [(.44, .46, .2)]
V = Image.open(VIEJO).convert('RGBA').crop((0, 0, 2048, 2048)); G = np.zeros((2560, 2048, 4)); G[:2048] = np.asarray(V, float) / 255; H = np.zeros((2560, 2048, 3)); H[..., :2] = .5; H[..., 2] = .8
lum = nd.gaussian_filter(G[..., :3] @ [.3, .59, .11], 1.2); H[..., 0] = np.clip(.5 - nd.sobel(lum, 1) * 1.1, 0, 1); H[..., 1] = np.clip(.5 + nd.sobel(lum, 0) * 1.1, 0, 1)  # los dibujos anteriores no tienen relieve: se saca de sus sombras
for cel, (ps, n, t, pal, sub, ab) in {8: (arce, 420, 58, plat, 6.5, 1.3), 9: (arce, 360, 62, plat, 5.5, 1.5), 16: (tilo, 480, 46, tl, 6.5, 1.3), 17: (tilo, 420, 50, tl, 5.5, 1.5), 18: (arce, 260, 60, plat, 5, 1.6), 19: (tilo, 300, 50, tl, 5, 1.6)}.items():
    C, A, N, X = rama(ps, n, t, pal, sub, ab); w = A[..., None] + 1e-4; a = reduce(A)[..., 0]; r = reduce(np.dstack([C, N, X]) * w) / reduce(w); y, x = cel // 4 * S, cel % 4 * S
    G[y:y + S, x:x + S, :3] = r[..., :3]; G[y:y + S, x:x + S, 3] = a; H[y:y + S, x:x + S, 0] = np.clip(.5 + r[..., 3] * .5, 0, 1); H[y:y + S, x:x + S, 1] = np.clip(.5 + r[..., 4] * .5, 0, 1); H[y:y + S, x:x + S, 2] = r[..., 5]; print(cel, 'cubre', round((a > .4).mean(), 2))
for y in range(0, 2560, S):  # el color de la hoja más cercana bajo lo transparente: sin halos en los mipmaps
    for x in range(0, 2048, S):
        q = (slice(y, y + S), slice(x, x + S)); i = nd.distance_transform_edt(G[q][..., 3] < .35, return_distances=False, return_indices=True); G[q][..., :3] = G[q][..., :3][i[0], i[1]]; H[q] = H[q][i[0], i[1]]
Image.fromarray(np.uint8(np.clip(G, 0, 1) * 255 + .5), 'RGBA').save(SAL + '/follaje.webp', quality=86, exact=True, method=6); Image.fromarray(np.uint8(np.clip(H, 0, 1) * 255 + .5)).resize((1024, 1280), Image.BOX).save(SAL + '/follaje_n.webp', quality=86, method=6)
