# Capas de 2K a partir de escaneados CC0 (Poly Haven y ambientCG). Cada capa sale en dos WebP ya volteados (v hacia arriba):
#   NOMBRE_c.webp color 2048x2048, con parte de la oclusión dentro; NOMBRE_d.webp gris 2048x5120: normal x, normal y, y abajo rugosidad | altura a 1024. En gris no hay submuestreo de croma: la normal conserva todo el detalle.
# El color medio (lineal) de las capas que ya existían se iguala al de antes: el contraste con la pintura vial, que lee el piloto, no cambia.
# Uso: python3 -I capas2k.py carpeta_ph carpeta_acg carpeta_salida [nombres...]
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
PH, ACG, SAL = sys.argv[1:4]; solo = sys.argv[4:]; N = 2048
TL = (lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4))(np.linspace(0, 1, 4096)).astype(np.float32); TS = (lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055))(np.linspace(0, 1, 16384)).astype(np.float32)
lin = lambda c: TL[(np.clip(c, 0, 1) * 4095 + .5).astype(np.int32)]; srgb = lambda c: TS[(np.clip(c, 0, 1) * 16383 + .5).astype(np.int32)]
def lee(f, gris=False, n=N):
    im = Image.open(f); a = np.asarray(im).astype(np.float32); a = a / (65535 if a.max() > 255 else 255)
    if gris and a.ndim == 3: a = a[..., 0]
    if not gris: a = np.dstack([a] * 3) if a.ndim == 2 else a[..., :3]
    if a.shape[0] != n: a = np.stack([np.asarray(Image.fromarray(a[..., k] if a.ndim == 3 else a).resize((n, n), Image.LANCZOS)) for k in range(3 if a.ndim == 3 else 1)], -1); a = a[..., 0] if gris else a
    return a
def ph(i):
    g = lambda m, q: next((lee(f'{PH}/{i}_{m}_2k.{e}', q) for e in ('jpg', 'png') if os.path.exists(f'{PH}/{i}_{m}_2k.{e}')), None)
    return dict(c=g('Diffuse', 0), n=g('nor_gl', 0), r=g('Rough', 1), o=g('AO', 1), h=g('Displacement', 1))
def acg(i, res='2K-JPG'):
    g = lambda m, q: lee(f'{ACG}/{i}/{i}_{res}_{m}.jpg', q) if os.path.exists(f'{ACG}/{i}/{i}_{res}_{m}.jpg') else None
    return dict(c=g('Color', 0), n=g('NormalGL', 0), r=g('Roughness', 1), o=g('AmbientOcclusion', 1), h=g('Displacement', 1))
MEDIA = {"asfalto": [0.24, 0.2253, 0.2127], "asfalto_viejo": [0.1136, 0.1131, 0.0996], "acera": [0.1874, 0.181, 0.1627], "baldosa": [0.2049, 0.1375, 0.0853], "hormigon": [0.1078, 0.0834, 0.0609], "grava": [0.423, 0.4036, 0.3473], "ladrillo": [0.2768, 0.138, 0.0852], "ladrillo_claro": [0.4022, 0.2771, 0.1739], "estuco": [0.6803, 0.6523, 0.63], "revoco": [0.2604, 0.1891, 0.0745], "teja": [0.3102, 0.0868, 0.027], "tierra": [0.3145, 0.186, 0.0865], "hierba": [0.1577, 0.1196, 0.0491], "seca": [0.0817, 0.0493, 0.0086], "roca": [0.232, 0.1461, 0.0839]} # color medio lineal de las capas de 1K a las que sustituyen
media = lambda k: np.array(MEDIA[k])
medias = {}
def guarda(k, q, obj=None, ao=.55, plano=0):
    c = lin(q['c']).astype(np.float32); o = q['o']
    if o is not None: c = c * (1 - ao + ao * o)[..., None]
    if plano: l = c.mean(2); b = borra(l, plano); c = c * (l.mean() / np.maximum(b, 1e-3))[..., None] # quita el sombreado de baja frecuencia, que es lo que delata la repetición
    if obj is not None:
        for _ in range(3): c = np.clip(c * (np.asarray(obj) / c.mean((0, 1))), 0, 1)
    h = q['h'] if q['h'] is not None else np.full((N, N), .5); a, b = np.percentile(h[::8, ::8], [1, 99]); h = np.clip((h - a) / max(b - a, 1e-3), 0, 1); r = q['r'] if q['r'] is not None else np.full((N, N), .85)
    medias[k] = [round(float(v), 4) for v in c.mean((0, 1))] + [round(float(r.mean()), 3)]; u = lambda a: np.uint8(np.clip(a, 0, 1) * 255 + .5); mit = lambda a: u(np.asarray(Image.fromarray(a.astype(np.float32)).resize((N // 2, N // 2), Image.BOX)))
    Image.fromarray(u(srgb(c))[::-1]).save(f'{SAL}/{k}_c.webp', quality=82, method=4); n = q['n']
    d = np.vstack([u(n[..., 0])[::-1], u(n[..., 1])[::-1], np.hstack([mit(r)[::-1], mit(h)[::-1]])]); Image.fromarray(d).save(f'{SAL}/{k}_d.webp', quality=64, method=4)
    print(k, medias[k], *(os.path.getsize(f'{SAL}/{k}_{e}.webp') // 1024 for e in 'cd'), flush=True)
def normal(h, k): return np.dstack([.5 - (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, .5 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, np.ones_like(h)])
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def g(s, sem): # ruido suave y normalizado que casa en los bordes; las escalas grandes se hacen en pequeño
    f = max(1, int(s // 4)); m = N // f; a = nd.gaussian_filter(np.random.default_rng(sem).standard_normal((m, m)).astype(np.float32), s / f, mode='wrap')
    if f > 1: a = nd.zoom(np.pad(a, 2, mode='wrap'), f, order=1)[2 * f:2 * f + m * f, 2 * f:2 * f + m * f]; a = np.pad(a, ((0, N - a.shape[0]), (0, N - a.shape[1])), mode='edge')
    return (a - a.mean()) / a.std()
def borra(l, s): # desenfoque grande hecho en pequeño
    f = 16; a = l.reshape(N // f, f, N // f, f).mean((1, 3)); a = nd.gaussian_filter(a, s / f, mode='wrap'); a = np.pad(a, 1, mode='wrap'); return np.asarray(Image.fromarray(a.astype(np.float32)).resize((N + 2 * f, N + 2 * f), Image.BILINEAR))[f:-f, f:-f]
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) + np.float32(.5)
def pieza(B, sem, base, forma, lisa=False): # losas de B x B por lado: cada una toma otro trozo del escaneado, con su tono, su inclinación, esquinas rotas, juntas sucias, chicles y manchas
    R = np.random.default_rng(sem); P = N / B; ix, iy = (xx // P).astype(int), (yy // P).astype(int); fx, fy = xx / P % 1, yy / P % 1; X, Y = xx.astype(int), yy.astype(int)
    ox, oy = R.integers(0, N, (B, B)), R.integers(0, N, (B, B)); sx, sy = (X + ox[iy, ix]) % N, (Y + oy[iy, ix]) % N; c = lin(base['c'])[sy, sx]; n = (base['n'][sy, sx] - .5); r = base['r'][sy, sx]
    bor = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 20 / 20 * 1.0; rot = (g(7, sem + 1) * .010 + g(22, sem + 2) * .012) * (.4 if lisa else .9); jun = ss(.006, .017, bor + np.minimum(rot + .006, 0)); h = forma(fx, fy) if forma else np.ones_like(fx); esq = np.hypot(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); rota = (R.random((B, B)) < (.02 if lisa else .05))[iy, ix] * ss(1, .94, (esq + g(14, sem + 3) * .03) / (.09 if lisa else .18)) * (R.random((B, B)) * 0 + 1)[iy, ix]
    H = jun * (.55 + .45 * h) * (1 - rota * .75); tono = np.clip(1 + .075 * R.standard_normal((B, B)), .8, 1.25); tono[R.random((B, B)) < .05] = 1.22; tono[R.random((B, B)) < .06] = .74; mat = 1 + R.normal(0, .022, (B, B, 1)) * np.array([1, .1, -1.2])
    l = c.mean(2, keepdims=True); c = (l + (c - l) * .6) * (tono[iy, ix][..., None] * mat[iy, ix]); hon = ss(.95, .45, H); c = c * (1 - .52 * hon)[..., None] * (1 - .10 * hon[..., None] * np.array([0, .25, .8])); mu = ss(.5, 1.7, g(90, sem + 4) + g(26, sem + 5) * .5); c = c * (1 - .24 * mu)[..., None]
    gom = np.zeros((N, N), np.float32); im = Image.fromarray(np.uint8(gom)); D = ImageDraw.Draw(im)
    for _ in range(34): a, b, e = R.integers(0, N), R.integers(0, N), R.uniform(6, 13); D.ellipse([a - e, b - e * R.uniform(.7, 1), a + e, b + e], fill=int(R.uniform(110, 255)))
    gom = nd.gaussian_filter(np.asarray(im).astype(np.float32) / 255, 1.2); c = c * (1 - .55 * gom)[..., None]; tie = ss(.35, 1.5, g(40, sem + 6)) * hon; c = c * (1 - tie * .4)[..., None] + (tie * .4)[..., None] * np.array([.066, .062, .042])
    inc = R.normal(0, .012, (B, B, 2))[iy, ix]; nh = normal(nd.gaussian_filter(H, 1.6, mode='wrap'), 1.15) - .5; n = np.dstack([n[..., 0] * (.8 if lisa else 1) + nh[..., 0] + inc[..., 0] * jun, n[..., 1] * (.8 if lisa else 1) + nh[..., 1] + inc[..., 1] * jun, n[..., 2]]) + .5
    return dict(c=srgb(np.clip(c, 0, 1)), n=n, r=np.clip(r * .5 + .42 + hon * .1 - gom * .2 - (.18 if lisa else 0) * jun, 0, 1), o=np.clip(1 - hon * .5, 0, 1), h=H)
def nueve(fx, fy): d = 1e9; q = lambda v: np.abs((v * 3) % 1 - .5) / 3; a, b = q(np.clip((fx - .03) / .94, 0, .9999)), q(np.clip((fy - .03) / .94, 0, .9999)); red = np.hypot(np.maximum(a - .105, 0), np.maximum(b - .105, 0)); return ss(.050, .028, red) # nueve pastillas
def flor(fx, fy): # panot de Barcelona: flor de cuatro pétalos en surcos
    x, y = fx - .5, fy - .5; s = np.ones_like(x); w = .012; linea = lambda d: ss(w * .45, w * 1.25, np.abs(d)); pe = np.min([np.hypot(x - a, y - b) for a, b in ((.19, 0), (-.19, 0), (0, .19), (0, -.19))], 0); cen = np.hypot(x, y)
    s = np.minimum(s, linea(pe - .185)); s = np.where(cen > .10, np.minimum(s, linea(pe - .115)), s); s = np.minimum(s, linea(cen - .075)); s = np.minimum(s, linea(cen - .43)); return s
def desatura(q, k): l = q['c'] @ np.float32([.3, .59, .11]); q['c'] = l[..., None] + (q['c'] - l[..., None]) * k; return q
F = {
 'asfalto': lambda: guarda('asfalto', desatura(acg('Asphalt031'), .5), media('asfalto'), .4, 160),
 'asfalto_viejo': lambda: guarda('asfalto_viejo', desatura(acg('Asphalt015'), .35), media('asfalto_viejo'), .6, 160),
 'asfalto_grieta': lambda: guarda('asfalto_grieta', acg('Asphalt026A'), media('asfalto_viejo') * 1.35, .5, 200),
 'acera': lambda: guarda('acera', pieza(10, 11, ph('granular_concrete'), nueve), media('acera'), .3),
 'panot': lambda: guarda('panot', pieza(10, 23, ph('granular_concrete'), flor), media('acera') * .94, .3),
 'terrazo': lambda: guarda('terrazo', pieza(5, 37, terraz(), None, True), np.array([.285, .268, .240]), .3),
 'baldosa': lambda: guarda('baldosa', ph('granite_tile_04'), media('baldosa'), .6),
 'hormigon': lambda: guarda('hormigon', ph('concrete_layers_02'), media('hormigon'), .6, 300),
 'encofrado': lambda: guarda('encofrado', ph('wood_textured_concrete'), np.array([.33, .315, .285]), .6, 300),
 'hormigon_sucio': lambda: guarda('hormigon_sucio', ph('dirty_concrete'), np.array([.30, .29, .265]), .6),
 'zahorra': lambda: guarda('zahorra', ph('stadium_limestone_gravel_floor'), None, .6, 200),
 'grava': lambda: guarda('grava', ph('gravel_floor_02'), media('grava'), .6, 200),
 'adoquin': lambda: guarda('adoquin', desatura(ph('square_cobblestone'), .55), np.array([.17, .165, .155]), .7),
 'mamposteria': lambda: guarda('mamposteria', ph('yellow_stone_wall'), None, .7, 400),
 'sillar': lambda: guarda('sillar', ph('sandstone_blocks_08'), None, .7, 400),
 'desconchado': lambda: guarda('desconchado', ph('rough_plaster_broken'), None, .7),
 'ladrillo': lambda: guarda('ladrillo', ph('red_brick'), media('ladrillo'), .7),
 'ladrillo_claro': lambda: guarda('ladrillo_claro', ph(CLARO), media('ladrillo_claro'), .7),
 'estuco': lambda: guarda('estuco', ph('white_stucco'), media('estuco'), .7),
 'revoco': lambda: guarda('revoco', ph('painted_plaster_wall'), media('revoco'), .7),
 'teja': lambda: guarda('teja', ph('clay_roof_tiles_02'), media('teja'), .7),
 'tierra': lambda: guarda('tierra', ph('dry_ground_rocks'), media('tierra'), .6, 300),
 'tierra_roja': lambda: guarda('tierra_roja', ph('gravelly_sand'), None, .6, 300),
 'hierba': lambda: guarda('hierba', ph('leafy_grass'), media('hierba'), .6, 300),
 'seca': lambda: guarda('seca', ph('withered_grass'), media('seca'), .6, 300),
 'roca': lambda: guarda('roca', ph('rock_face_03'), media('roca'), .7, 500),
}
CLARO = 'brick_wall_09'
def terraz(): t = acg('Terrazzo005'); b = ph('granular_concrete'); c = np.asarray(Image.fromarray(np.uint8(t['c'] * 255)).resize((256, 256), Image.LANCZOS)).astype(np.float32) / 255; c = np.tile(c, (8, 8, 1)); return dict(c=(c * .6 + c.mean() * .4) * .7 + b['c'] * .3, n=(b['n'] - .5) * .5 + .5, r=b['r'], o=None, h=None)
if __name__ == '__main__':
    for k, f in F.items():
        if not solo or k in solo: f(); json.dump(medias[k], open(f'{SAL}/{k}.json', 'w'))
