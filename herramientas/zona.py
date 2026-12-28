# Baja una zona real y la guarda en pruebas/zonas con el formato que lee zona() de pruebas/mapa.mjs.
# Uso: python3 herramientas/zona.py nombre lat lon [radio en teselas] [fuente: lidar | mapterhorn] [carpeta]. Datos © OpenStreetMap; altitud LiDAR-PNOA, CC BY 4.0 scne.es (WCS del IGN o Mapterhorn).
import sys, json, gzip, io, math, re, urllib.request
import numpy as np
from PIL import Image
n, lat, lon = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); R = int(sys.argv[4]) if len(sys.argv) > 4 else 1; FU = sys.argv[5] if len(sys.argv) > 5 else 'lidar'; CAR = sys.argv[6] if len(sys.argv) > 6 else 'pruebas/zonas'; N = 512; ESC = 100; M = 20037508.342789244
def baja(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8'}), timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code in (404, 204): return b''
            if i == 3: raise
        except OSError:
            if i == 3: raise
def mh(z, x, y): d = np.asarray(Image.open(io.BytesIO(baja(f'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'))).convert('RGB')).astype(float); return d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768
def fino(x, y): H = np.vstack([np.hstack([mh(15, 2 * x + a, 2 * y + b) for a in (0, 1)]) for b in (0, 1)]); k = H.shape[0] // N; return H.reshape(N, k, N, k).mean((1, 3))
def wcs(x, y): # MDT de 2 m del IGN, ya reproyectado a la tesela
    s = 2 * M / 2 ** 14; x0 = -M + x * s; y1 = M - y * s; c = 'http://www.opengis.net/def/crs/EPSG/0/3857'; cob = 'Elevacion4083_2' if lat < 30 else 'Elevacion25830_2'
    t = baja(f'https://servicios.idee.es/wcs-inspire/mdt?service=WCS&version=2.0.1&request=GetCoverage&coverageId={cob}&subsettingCrs={c}&outputCrs={c}&subset=x({x0},{x0 + s})&subset=y({y1 - s},{y1})&format=application/asc&scalesize=x({N}),y({N})&interpolation=BILINEAR'); i = t.index(b'cellsize'); L = t[i:].split(b'\r\n--wcs')[0].split(b'\n--wcs')[0].split(b'\n', 1)[1]; m = re.match(rb'NODATA_value\s+(\S+)\s', L); nod = float(m[1]) if m else -9999; L = L[m.end():] if m else L
    H = np.array(L.split()[:N * N], float).reshape(N, N); return np.where((H == nod) | (H < -100) | (H > 4000), np.nan, H)
def mdt5(x, y): d = np.asarray(Image.open(io.BytesIO(baja(f'https://xyz-mdt.idee.es/1.0.0/raster-dem/14/{x}/{y}.png'))).convert('RGB')).astype(float); return (d[..., 0] * 65536 + d[..., 1] * 256 + d[..., 2]) * .1 - 10000
def arbitra(H, I): # igual que en src/mapa/lidar.js
    D = np.abs(H - I); J = np.zeros_like(H, bool); a = np.abs(np.diff(H, axis=1)) > 9; b = np.abs(np.diff(H, axis=0)) > 9; J[:, 1:] |= a; J[:, :-1] |= a; J[1:] |= b; J[:-1] |= b; V = J & (D >= 12); L = D > 7
    while True:
        W = V.copy(); W[:, 1:] |= V[:, :-1]; W[:, :-1] |= V[:, 1:]; W[1:] |= V[:-1]; W[:-1] |= V[1:]; W &= L | V
        if (W == V).all(): break
        V = W
    return np.where(V, H + (I - H) * np.clip((D - 7) / 5, 0, 1), H), int(V.sum())
plan = json.loads(baja('https://tiles.openfreemap.org/planet'))['tiles'][0]; Z = 2 ** 14
cx = int((lon + 180) / 360 * Z); f = math.radians(lat); cy = int((1 - math.log(math.tan(f) + 1 / math.cos(f)) / math.pi) / 2 * Z)
lista = [[cx + a, cy + b] for a in range(-R, R + 1) for b in range(-R, R + 1)]; T = []; D = b''
for x, y in lista:
    p = baja(plan.replace('{z}', '14').replace('{x}', str(x)).replace('{y}', str(y))); p = gzip.decompress(p) if p[:2] == b'\x1f\x8b' else p; H = mh(14, x, y) if FU == 'mapterhorn' else fino(x, y)
    if FU == 'lidar': # el borde se funde con la otra fuente, igual que en src/mapa/obrero.js
        W = wcs(x, y); i = np.minimum(np.arange(N), np.arange(N)[::-1]) + .5; d = np.minimum(i[:, None], i[None, :]); w = np.clip(d / 16, 0, 1); w = w * w * (3 - 2 * w); w = np.where(np.isnan(W), 0, w); H = H + (np.nan_to_num(W) - H) * w
    if FU == 'lidar': H, k = arbitra(H, mdt5(x, y)); k and print('  manchas corregidas en', x, y, k, 'celdas')
    H = np.round(H * ESC).astype(np.int64); b = int(H[0, 0]); q = H.copy(); q[:, 1:] = H[:, 1:] - H[:, :-1]; q[1:, 0] = H[1:, 0] - H[:-1, 0]; q[0, 0] = 0
    T.append([x, y, len(p), b]); D += p + np.clip(q, -32768, 32767).astype('<i2').tobytes()
open(f'{CAR}/{n}.bin.gz', 'wb').write(gzip.compress(json.dumps({'lat': lat, 'lon': lon, 'nd': N, 'esc': ESC, 'lista': lista, 't': T}).encode() + b'\n' + D, 9)); print(n, len(lista), 'teselas')
