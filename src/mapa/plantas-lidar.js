// Plantas de los edificios sin altura en OSM, medidas en el modelo de superficies LiDAR del IGN. El servicio solo da un mapa pintado, pero en los edificios el rojo se oscurece con la altura
// sobre el suelo de la misma manera en toda España. Calibrado con 13.500 edificios de Málaga, Santander, Burgos, Granada, Salamanca, Córdoba, Valencia y Valladolid que sí tienen plantas en OSM,
// dejando fuera la ciudad que se mide: error mediano de 0,9 a 1,2 plantas (unos 3 m) a este tamaño de tesela, y una planta o menos en dos de cada tres.
const WMTS = 'https://wmts-mapa-lidar.idee.es/lidar?service=WMTS&request=GetTile&version=1.0.0&layer=EL.GridCoverageDSM&style=default&format=image/png&tilematrixset=GoogleMapsCompatible&tilematrix=15', N = 512;
export const plantasDeRojo = r => Math.max(1, Math.min(24, 10.077 + 2.615 * r / 100 - 3.44 * r * r / 1e4));
export async function lamina(baja, x, y) { // tesela z14 -> rojo de cada píxel que es edificio, 0 donde no lo es
  const o = new OffscreenCanvas(N, N), g = o.getContext('2d', { willReadFrequently: true }); let n = 0; await Promise.all([0, 1, 2, 3].map(async k => { const i = k & 1, j = k >> 1, r = await baja(`${WMTS}&tilerow=${y * 2 + j}&tilecol=${x * 2 + i}`); if (!r) return; n++; const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); g.drawImage(b, i * 256, j * 256); b.close(); }));
  if (!n) return null; const d = g.getImageData(0, 0, N, N).data, R = new Uint8Array(N * N); for (let i = 0; i < R.length; i++) { const a = d[i * 4]; if (a - d[i * 4 + 1] > 35 && d[i * 4 + 3]) R[i] = a; } return R;
}
const dentro = (P, x, y) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
export function medir(R, planta, L) { // plantas del edificio (planta en metros desde la esquina de la tesela, de lado L), o 0 si no hay píxeles bastantes
  const k = N / L, P = planta.map(p => [p[0] * k, p[1] * k]); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(N - 1, Math.floor(x1)); y1 = Math.min(N - 1, Math.floor(y1));
  const paso = Math.max(1, Math.floor(Math.sqrt((x1 - x0 + 1) * (y1 - y0 + 1) / 900))), V = [], W = []; for (let y = y0; y <= y1; y += paso) for (let x = x0; x <= x1; x += paso) { const r = R[y * N + x]; if (!r || !dentro(P, x + .5, y + .5)) continue; W.push(r); if (dentro(P, x + .1, y + .1) && dentro(P, x + .9, y + .1) && dentro(P, x + .1, y + .9) && dentro(P, x + .9, y + .9)) V.push(r); }
  const Q = V.length > 3 ? V : W.length > 3 ? W : null; if (!Q) return 0; Q.sort((a, b) => a - b); return plantasDeRojo(Q[Math.floor(Q.length * .7)]);
}
