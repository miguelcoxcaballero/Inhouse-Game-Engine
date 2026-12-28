// Qué estilo regional lleva cada edificio. Cajas y polígonos bastos a propósito: solo eligen fachada.
import { pinta } from './plantas.js';
import { clamp } from '../util.js';
import { repartir } from './comercios.js';
import { medir } from './plantas-lidar.js';
export const CEL_E = 16, TROZO = 4; // casillas por lado de tesela (unos 115 m) y casillas por lado de trozo dibujado
const CAT = [[.16, 40.72], [.45, 40.52], [3.4, 41.6], [3.4, 42.5], [1.4, 42.9], [.65, 42.9], [.7, 42.4], [.3, 41.8], [.35, 41.3], [.2, 41.1]], MAD = [[-4.58, 40.2], [-3.9, 40.2], [-3.8, 39.95], [-3.05, 39.98], [-3.05, 40.3], [-3.3, 40.6], [-3.4, 41.1], [-3.6, 41.17], [-3.95, 40.85], [-4.12, 40.7], [-4.35, 40.58]], VAL = [[-1.5, 40.1], [-.3, 40.8], [.16, 40.72], [.6, 40.5], [.6, 38.3], [-.6, 37.4], [-1.65, 37.3], [-2.35, 38], [-1.5, 38.4], [-1.2, 38.75], [-1.5, 39.4]];
const en = (P, x, y) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
export function region(lat, lon) {
  if (lat < 30) return 'andalucia'; if (lon > 1.1 && lat < 40.3) return 'valencia'; if (en(CAT, lon, lat)) return 'barcelona'; if (en(VAL, lon, lat)) return 'valencia'; if (en(MAD, lon, lat)) return 'madrid';
  if (lat > 41.8 && lon < -6.75 || lat > 43 && lon < -1.2 || lat > 42.75 && lon > -3.1 && lon < -.7) return 'norte'; if (lat < 38.45 || lat < 39 && lon < -5.6) return 'andalucia'; return 'castilla';
}
// OSM no trae la altura de la mayoría de los edificios (en Vitoria, Vigo o Palma, más del 70 %). Se deduce de los vecinos que sí la tienen, pesando los cercanos y de planta parecida,
// y de dónde está: centro de ciudad, ensanche, pueblo o aldea. `pobl`: [{ x, z, c: clase, r: rango }] de la tesela de poco detalle.
const azar1 = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
export function plantasTipicas(pobl, x, z, area) { // cuántas plantas suele tener una casa de esa planta en ese sitio
  let n = 2, b = 1e9; for (const p of pobl || []) { const d = Math.hypot(p.x - x, p.z - z), R = p.c === 'city' ? p.r <= 4 ? 8000 : p.r <= 7 ? 3200 : p.r <= 9 ? 2300 : 1500 : p.c === 'town' ? p.r <= 12 ? 800 : 500 : 200; if (d / R > b) continue; b = d / R; const alto = p.c === 'city' ? p.r <= 7 ? 6.2 : 5.6 : p.c === 'town' ? p.r <= 12 ? 3.2 : 2.6 : 2; n = b < 1 ? alto : Math.max(2, alto - (b - 1) * 2.2); }
  return area < 60 ? Math.min(n, 1.4) : area < 130 ? n * .72 : area > 2600 ? Math.min(n, 3) : area > 330 && n > 4.5 ? n * 1.22 : n;
}
const DE_PLANTAS = new Map(); for (let n = 2; n < 60; n++) DE_PLANTAS.set(Math.ceil(n * 3.66), 4 + 3 * (n - 1)); // OpenMapTiles pasa building:levels a metros con 3,66 por planta: salían un 20 % altos
function deducir(t, pobl, R) {
  let sesgo = 0; for (const b of t.casas) if (b.altura) b.altura = DE_PLANTAS.get(b.altura) ?? b.altura;
  if (R) { const E = []; const C = t.casas.filter(b => b.altura && b.area > 120 && b.altura < 40), p = Math.max(1, Math.floor(C.length / 250)); /* repartidos: la tesela los trae ordenados por altura */ for (let i = 0; i < C.length; i += p) { const b = C[i], n = medir(R, b.planta, R.L); if (n) E.push((b.altura - 1) / 3 - n); } if (E.length > 4) { E.sort((a, b) => a - b); sesgo = Math.max(-2.5, Math.min(2.5, E[E.length >> 1] * E.length / (E.length + 12))); } } // cada vuelo LiDAR tira un poco a alto o a bajo: se corrige con los edificios de la zona que sí traen dato
  for (const b of t.casas) { if (b.altura) continue; const n = R && b.area > 45 ? medir(R, b.planta, R.L) : 0; if (!n) continue; const m = Math.max(1, Math.round(n + sesgo)); b.altura = m === 1 ? 3.8 : 4 + 3 * (m - 1) + azar1(b.x + 7, b.z) * .4; b.medida = true; t.medidas = (t.medidas || 0) + 1; }
  const L = t.casas, C = 90, G = new Map(), k = (i, j) => i * 4096 + j; for (const b of L) if (b.altura > 3.3 && b.area > 40) { const q = k(Math.floor(b.x / C), Math.floor(b.z / C)); let l = G.get(q); if (!l) G.set(q, l = []); l.push(b); }
  for (const b of L) { if (b.altura) continue; const tip = plantasTipicas(pobl, b.x + t.x0, b.z + t.z0, b.area), i0 = Math.floor(b.x / C), j0 = Math.floor(b.z / C), v = [[tip, .9]]; let w = .9; for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const o of G.get(k(i, j)) || []) { const d = Math.hypot(o.x - b.x, o.z - b.z), f = Math.abs(Math.log(o.area / b.area)), p = Math.exp(-d / 70 - f * .9); if (p > .01) { v.push([Math.max(1, (o.altura - 4) / 3 + 1), p]); w += p; } }
    v.sort((a, c) => a[0] - c[0]); let q = w * (.3 + .4 * azar1(b.x, b.z)), n = tip; for (const [h, p] of v) { n = h; if ((q -= p) <= 0) break; } n = Math.max(1, Math.round(n + (azar1(b.z, b.x) - .5) * 1.1)); if (b.area < 45) n = 1; b.deducida = true; b.altura = n === 1 ? 3.6 : 4 + 3 * (n - 1) + azar1(b.x + 7, b.z) * .5; } // se saca al azar entre los del medio, no la media: así no salen todas iguales
}
export function fichar(t, mapa, pobl, R) { // reparte los edificios por casillas y les pone estilo
  const N = 256, L = mapa.L, mar = new Uint8Array(N * N), uso = new Uint8Array(N * N), [lat, lon] = mapa.P.aLL(t.x0 + L / 2, t.z0 + L / 2), reg = region(lat, lon), gal = reg === 'norte' && lon < -6.75; for (const f of t.agua) if (f.tipo === 3 && f.prop.class === 'ocean') pinta(mar, f, 1); for (const f of t.uso) if (f.tipo === 3) { const c = f.prop.class; if (c === 'industrial' || c === 'railway') pinta(uso, f, 1); else if (c === 'residential') pinta(uso, f, 2); }
  if (R) R.L = L; deducir(t, pobl, R); repartir(t, L); const C = new Map(); for (const b of t.casas) { const i = clamp(Math.floor(b.x / L * CEL_E), 0, CEL_E - 1), j = clamp(Math.floor(b.z / L * CEL_E), 0, CEL_E - 1), k = j * CEL_E + i; let c = C.get(k); if (!c) C.set(k, c = { l: [], a: 0 }); c.l.push(b); c.a += b.area; }
  const p = N / CEL_E, r = []; for (const [k, c] of C) { const i = k % CEL_E, j = Math.floor(k / CEL_E); let m = 0; for (let y = Math.max(0, j * p - 24); y < Math.min(N, (j + 1) * p + 24) && !m; y += 3) for (let x = Math.max(0, i * p - 24); x < Math.min(N, (i + 1) * p + 24); x += 3) if (mar[y * N + x]) { m = 1; break; }
    const cub = c.a / (L / CEL_E) ** 2, media = c.a / c.l.length, sinA = b => b.deducida || !b.altura; for (const b of c.l) { const u = uso[clamp(Math.floor(b.z / L * N), 0, N - 1) * N + clamp(Math.floor(b.x / L * N), 0, N - 1)]; b.zona = u === 1 && b.area > 220 && b.altura < 16 ? 'industrial' : m && b.altura > 19 ? 'costa' : u === 2 && cub < .24 && media < 300 && b.area < 420 && b.altura < 11 || sinA(b) && cub < .24 && b.area < 420 && b.altura < 11 ? 'urbanizacion' : reg; if (gal) b.obra = 'galicia'; if (b.zona === 'industrial' && b.deducida) b.altura = 7.5; if (b.zona === 'urbanizacion' && b.deducida) b.altura = b.area < 45 ? 3 : 6.4; }
    r.push([k, c.l]); } return r;
}
