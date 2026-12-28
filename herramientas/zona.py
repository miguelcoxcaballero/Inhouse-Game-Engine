# Baja una zona real y la guarda en pruebas/zonas con el formato que lee zona() de pruebas/mapa.mjs.
# Uso: python3 herramientas/zona.py nombre lat lon [radio en teselas]. Datos © OpenStreetMap; altitud MDT CC BY 4.0 scne.es (Mapterhorn).
import sys, json, gzip, io, math, urllib.request
import numpy as np
from PIL import Image
n, lat, lon = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); R = int(sys.argv[4]) if len(sys.argv) > 4 else 1; N = 128
def baja(u):
    try: return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8'}), timeout=30).read()
    except urllib.error.HTTPError as e:
        if e.code in (404, 204): return b''
        raise
plan = json.loads(baja('https://tiles.openfreemap.org/planet'))['tiles'][0]; Z = 2 ** 14
cx = int((lon + 180) / 360 * Z); f = math.radians(lat); cy = int((1 - math.log(math.tan(f) + 1 / math.cos(f)) / math.pi) / 2 * Z)
lista = [[cx + a, cy + b] for a in range(-R, R + 1) for b in range(-R, R + 1)]; T = []; D = b''
for x, y in lista:
    p = baja(plan.replace('{z}', '14').replace('{x}', str(x)).replace('{y}', str(y))); p = gzip.decompress(p) if p[:2] == b'\x1f\x8b' else p
    d = np.asarray(Image.open(io.BytesIO(baja(f'https://tiles.mapterhorn.com/14/{x}/{y}.webp'))).convert('RGB')).astype(float); H = d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768
    k = H.shape[0] // N; H = np.round(H.reshape(N, k, N, k).mean((1, 3)) * 10).astype(np.int32); q = H.copy(); q[:, 1:] = H[:, 1:] - H[:, :-1]; q[1:, 0] = H[1:, 0] - H[:-1, 0]
    q[0, 0] = H[0, 0]; T.append([x, y, len(p)]); D += p + q.astype('<i2').tobytes()
open(f'pruebas/zonas/{n}.bin.gz', 'wb').write(gzip.compress(json.dumps({'lat': lat, 'lon': lon, 'nd': N, 'lista': lista, 't': T}).encode() + b'\n' + D, 9)); print(n, len(lista), 'teselas')
