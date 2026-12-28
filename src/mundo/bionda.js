// Biondas del circuito, sin three para poder probarlas (pruebas/biondas.mjs): dónde van y qué malla llevan. La onda mira siempre a la calzada que protege y el poste queda detrás.
import { DS } from '../road.js';
export const PERFIL = [[0, .44], [-.05, .47], [-.055, .52], [-.005, .565], [-.005, .60], [-.055, .645], [-.05, .70], [0, .73]], ABATE = 6; // sección (x hacia la calzada en negativo, altura) y muestras que tarda en hundirse el extremo: 12 m
export function planBiondas(road) { // bar[i]: 1 izquierda, 2 derecha, 4 mediana
  const n = road.n, bar = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const P = road.P[i]; if (P.aut > .6) { bar[i] |= 4 | 1 | 2; continue; } if (P.city > .2 || P.kind === 'V' || P.kind === 'S') continue; for (const l of [-1, 1]) { const p = road.at(i * DS, l * (P.out + 9)), cae = road.y[i] - road.ground(p.x, p.z); if (cae > 1.7 || (Math.abs(road.k[i]) > .0045 && Math.sign(road.k[i]) !== l)) bar[i] |= l > 0 ? 2 : 1; } }
  for (const b of [1, 2]) { for (let i = 0; i < n; i++) if (bar[i] & b) for (let j = 1; j < 14; j++) if (bar[(i + j) % n] & b) for (let q = 1; q < j; q++) bar[(i + q) % n] |= b; let ini = -1; for (let i = 0; i <= n; i++) { const e = i < n && bar[i] & b; if (e && ini < 0) ini = i; if (!e && ini >= 0) { if (i - ini < 9 && ini > 0 && i < n) for (let q = ini; q < i; q++) bar[q] &= ~b; ini = -1; } } }
  return bar;
}
export const uBarrera = P => P.edge + P.sh + .55, uMediana = P => P.m - .55;
// Cuatro líneas: [bit, posición con signo, lado de la calzada respecto a la valla (+1 = hacia u creciente)]
export const LINEAS = [[2, P => uBarrera(P), -1], [1, P => -uBarrera(P), 1], [4, P => uMediana(P), 1], [4, P => -uMediana(P), -1]];
export function tramosBionda(road, bar) { // [{ pos, uv, idx, postes: [[i, u, hundido]] }]
  const n = road.n, w = PERFIL.length, L = []; for (const [b, uf, mira] of LINEAS) { const hay = i => bar[(i + n) % n] & b; let i = 0;
    while (i < n) { if (!hay(i)) { i++; continue; } const a = i; while (i < n && hay(i) && i - a < 100) i++; const pos = [], uv = [], idx = [], postes = [], hun = k => { let d = ABATE; for (let e = 0; e < ABATE; e++) if (!hay(k - e - 1) || !hay(k + e)) { d = e; break; } const t = 1 - d / ABATE; return .80 * t * t * (3 - 2 * t); }; for (let k = a; k <= i; k++) { const q = k % n, u = uf(road.P[q]), h = hun(k); PERFIL.forEach(([x, y], j) => { const uu = u - x * mira; pos.push(road.x[q] - road.tz[q] * uu, road.y[q] + y - h, road.z[q] + road.tx[q] * uu); uv.push(k * DS, j / 8); }); if (k < i) for (let j = 0; j < w - 1; j++) { const o = (k - a) * w + j; mira < 0 ? idx.push(o, o + 1, o + w, o + 1, o + w + 1, o + w) : idx.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); } if (k < i && k % 2 === 0 && h < .5) postes.push([q, u - mira * .07, h]); } L.push({ b, mira, pos, uv, idx, postes }); } } return L;
}
