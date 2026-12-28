# Fabrica recursos/tex/edificios/muros_c.webp y muros_n.webp: una tira vertical de capas de 512 px con los muros a escala real.
# Color dividido por su media (el tono lo pone cada edificio) y rugosidad; normales xy, rugosidad y oclusión. Fuentes: Poly Haven (CC0) y dibujo propio.
# python3 herramientas/fachadas/muros.py carpeta_para_las_descargas
import json, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter
N = 512; D = sys.argv[1]; os.makedirs(D, exist_ok=True); R = np.random.default_rng(7); OUT = os.path.join(os.path.dirname(__file__), '../../recursos/tex/edificios/')
def baja(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'textures/1.0'}), timeout=90).read()
def foto(n, giro=0):
    r = []; F = None
    for k, s in (('Diffuse', 'd'), ('nor_gl', 'n'), ('Rough', 'r')):
        f = f'{D}/{n}_{s}.jpg'
        if not os.path.exists(f):
            F = F or json.loads(baja('https://api.polyhaven.com/files/' + n)); open(f, 'wb').write(baja(F[k]['1k']['jpg']['url']))
        r.append(np.asarray(Image.open(f).convert('RGB').resize((N, N), Image.LANCZOS)).astype(float) / 255)
    c, m, q = r; return c, m[..., :2], q[..., 0]
def borroso(a, s): # con envoltura
    p = int(s * 3) + 1; im = Image.fromarray((np.pad(a, p, mode='wrap') * 255).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(s)); return np.asarray(im).astype(float)[p:-p, p:-p] / 255
def grano(s, k=1): a = borroso(R.random((N, N)), s); return (a - a.mean()) / (a.std() + 1e-6) * k
def normal(h, k): # h en píxeles; y hacia arriba
    return np.stack([(np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k * .5 + .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * .5 + .5], -1).clip(0, 1)
def piezas(nx, ny, junta, traba, varia, mortero, bisel=1.2): # aparejo de piezas iguales con tono propio
    y, x = np.mgrid[0:N, 0:N].astype(float); f = np.floor(y / N * ny); u = x / N * nx + (f % 2) * traba; c = np.floor(u) % nx; W, H = N / nx, N / ny
    dx = np.minimum(u % 1, 1 - u % 1) * W; dy = np.minimum(y / H % 1, 1 - y / H % 1) * H; d = np.minimum(dx, dy) - junta / 2; m = (d / bisel + .5).clip(0, 1)
    T = (R.normal(0, varia, (ny, nx)))[f.astype(int), c.astype(int)]; H2 = R.normal(0, varia * .35, (ny, nx, 3))[f.astype(int), c.astype(int)]; A = R.normal(0, .35, (ny, nx, 2))[f.astype(int), c.astype(int)]; return m, T, H2, A, d
def ladrillo(): # caravista español: 24 x 5 cm con llaga de 1 cm; la capa mide 1,5 m
    m, T, H, A, d = piezas(6, 24, 3.4, .5, .085, 0); g = grano(.8, .035) + grano(5, .02); c = (1 + T + g)[..., None] + H; c = c * m[..., None] + np.array([1.22, 1.3, 1.4]) * (.86 + grano(1, .05))[..., None] * (1 - m[..., None]); c *= (1 - .22 * np.exp(-((d + .2) / 1.3) ** 2))[..., None]
    n = normal(borroso(m, .8) * 2.2 + g * 3 + A[..., 0] * 0, .55); n += (A * .05) * m[..., None]; return c * .6, n, .86 - .1 * m + g
def azulejo(): # pieza vidriada de 15 cm; la capa mide 1,5 m
    m, T, H, A, d = piezas(10, 10, 1.6, 0, .028, 0, 1.6); g = grano(20, .012); c = (1 + T + g)[..., None] + H * .5; c = c * m[..., None] + .72 * (1 - m[..., None]); n = normal(borroso(m, 1.1) * 2 + g * 8, .5); n += A * .035 * m[..., None]; return c * .7, n, .62 - .45 * m
def rasilla(): # baldosín de azotea, 28 x 14 cm; la capa mide 2,24 m
    m, T, H, A, d = piezas(8, 16, 2.4, .5, .11, 0); g = grano(1, .04) + grano(16, .05); c = (1 + T + g)[..., None] + H; c = c * m[..., None] + .8 * (1 - m[..., None]); return c * .6, normal(borroso(m, .8) * 1.5 + g * 2, .5), .9 + g * .5
def chapa(): # grecada, onda de 25 cm; la capa mide 2 m
    x = np.mgrid[0:N, 0:N][1] / N * 8 % 1; h = np.interp(x, [0, .1, .18, .5, .58, 1], [0, 0, 1, 1, 0, 0]); g = grano(24, .02) + grano(1, .008); c = np.repeat((1 + g - .1 * (h < .5) - .14 * ((h > .02) & (h < .98)))[..., None], 3, 2); return c * .7, normal(borroso(h, 1) * 5, .4), .45 + g
CAPAS = [lambda: foto('painted_plaster_wall'), ladrillo, lambda: foto('sandstone_blocks_05'), lambda: foto('stone_wall_04'), lambda: foto('white_stucco'), lambda: foto('concrete_wall_008'), lambda: foto('clay_roof_tiles_02'), chapa, azulejo, lambda: foto('white_plaster_02'), rasilla, lambda: foto('medieval_blocks_03')]
K, Z = [], []
for i, f in enumerate(CAPAS):
    c, n, r = f(); lin = c.clip(0, 9) ** 2.2; lum = lin.mean(); med = lin.mean((0, 1)); q = lin / med
    if i in (2, 3, 6, 11): q = q * .4 + (lin.mean(-1) / lum)[..., None] * .6 # sin esto, repartir el color por canales tiñe de azul las piezas claras
    if i in (0, 4, 9): # los revocos casi no llevan dibujo: se les da el justo para que se note de cerca, sin manchas grandes que se repitan
        g = q.mean(-1); baja_f = borroso((g / 3).clip(0, 1), 40) * 3; q = q / baja_f[..., None]
    if i in (2, 3, 11): q = q ** .62; q /= q.mean((0, 1)) # la piedra de las fotos viene demasiado contrastada para una calle
    q = (q * .5).clip(0, 1) ** (1 / 2.2) # 0,5 lineal = tono del edificio tal cual
    s = 0; n = np.dstack([n, r.clip(0, 1), np.zeros((N, N))]); K.append((q * 255).round().astype('uint8')); Z.append((n * 255).clip(0, 255).round().astype('uint8')[..., :3]); print(i, 'media', q.mean((0, 1)).round(2), 'desv', q.std().round(3), 'n', n[..., :2].std().round(3), 'rug', r.mean().round(2))
Image.fromarray(np.concatenate(K)).save(OUT + 'muros_c.webp', quality=84, method=6); Image.fromarray(np.concatenate(Z)).save(OUT + 'muros_n.webp', quality=88, method=6)
