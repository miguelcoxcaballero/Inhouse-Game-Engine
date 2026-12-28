# Monte visto desde arriba, para que las laderas lejanas se lean como arbolado y matorral. «copas»: 128 m por lado, copas de 2 a 4,5 m de radio; «matas»: 32 m, matas de 0,3 a 1,2 m. Generado, sin fotos. El azul de _r dice dónde hay planta.
# Uso: python3 -I copas.py carpeta_salida
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
SAL = sys.argv[1]; N = 1024; R = np.random.default_rng(23)
def g(s): a = nd.gaussian_filter(R.standard_normal((N, N)), s, mode='wrap'); return a / a.std()
def capa(nom, n, r0, r1, pal, claro, alto):
    H = np.zeros((N, N)); C = np.ones((N, N, 3)) * np.array(pal[0]) * .5; A = np.zeros((N, N)); den = g(70); f1, f2, f3 = g(7) * .5 + g(3) * .5, g(1.5), g(14)
    for _ in range(n):
        x, y = R.random(2) * N
        if den[int(y), int(x)] < claro and R.random() < .8: continue
        r = r0 + (r1 - r0) * R.random() ** 1.6; w = int(r * 1.35) + 2; j, i = np.mgrid[-w:w + 1, -w:w + 1]; J, I = (j + int(y)) % N, (i + int(x)) % N; a, ph = np.arctan2(j, i), R.random(3) * 6.28; rr = r * (1 + .16 * np.sin(3 * a + ph[0]) + .10 * np.sin(5 * a + ph[1]) + .08 * np.sin(9 * a + ph[2]) + .10 * f1[J, I]); d = np.hypot(j, i) / rr
        h = np.sqrt(np.clip(1 - d * d, 0, 1)) * r * alto * R.uniform(.8, 1.2) * (1 + .12 * f1[J, I]) + r * .3 * (d < 1); m = (d < 1) & (h > H[J, I]); c = np.array(pal[R.integers(len(pal))]) * R.uniform(.72, 1.22)
        H[J[m], I[m]] = h[m]; C[J[m], I[m]] = c; A[J[m], I[m]] = 1
    H += (f1 * 1.6 + f2 * .7) * A; hs = nd.gaussian_filter(H, 1, mode='wrap'); oc = np.clip(1 - (nd.gaussian_filter(H, 11, mode='wrap') - H) / (r1 * alto) * 1.5, .22, 1); C = C * (1 + .20 * f1 + .16 * f2)[..., None] * (.50 + .50 * oc)[..., None]
    nx, ny = (np.roll(hs, 1, 1) - np.roll(hs, -1, 1)) * .16, (np.roll(hs, -1, 0) - np.roll(hs, 1, 0)) * .16; q = np.sqrt(nx * nx + ny * ny + 1); al = nd.gaussian_filter(A, .7, mode='wrap'); print(nom, 'cubre', round(A.mean(), 2))
    i = nd.distance_transform_edt(A < .5, return_distances=False, return_indices=True); C = C[i[0], i[1]]; im = lambda a: Image.fromarray(np.uint8(np.clip(a, 0, 1) * 255 + .5))
    im(C).save(f'{SAL}/{nom}_c.webp', quality=82, method=6); im(np.dstack([nx / q * .5 + .5, ny / q * .5 + .5, np.ones((N, N))])).save(f'{SAL}/{nom}_n.webp', quality=82, method=6); im(np.dstack([oc, np.ones((N, N)) * .95, al])).save(f'{SAL}/{nom}_r.webp', quality=82, method=6)
capa('copas', 1500, 14, 36, [(.24, .30, .15), (.27, .33, .16), (.21, .28, .15), (.30, .34, .19), (.25, .29, .17), (.33, .36, .18)], -.75, .75)
capa('matas', 1500, 7, 34, [(.31, .34, .19), (.27, .32, .18), (.36, .37, .22), (.40, .39, .23), (.29, .31, .20), (.44, .41, .24)], -.1, .7)
