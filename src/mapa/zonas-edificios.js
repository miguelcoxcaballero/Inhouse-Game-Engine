// Qué estilo regional lleva cada edificio. Cajas y polígonos bastos a propósito: solo eligen fachada.
import { pinta } from './plantas.js';
import { clamp } from '../util.js';
export const CEL_E = 16, TROZO = 4; // casillas por lado de tesela (unos 115 m) y casillas por lado de trozo dibujado
const CAT = [[.16, 40.72], [.45, 40.52], [3.4, 41.6], [3.4, 42.5], [1.4, 42.9], [.65, 42.9], [.7, 42.4], [.3, 41.8], [.35, 41.3], [.2, 41.1]], MAD = [[-4.58, 40.2], [-3.9, 40.2], [-3.8, 39.95], [-3.05, 39.98], [-3.05, 40.3], [-3.3, 40.6], [-3.4, 41.1], [-3.6, 41.17], [-3.95, 40.85], [-4.12, 40.7], [-4.35, 40.58]], VAL = [[-1.5, 40.1], [-.3, 40.8], [.16, 40.72], [.6, 40.5], [.6, 38.3], [-.6, 37.4], [-1.65, 37.3], [-2.35, 38], [-1.5, 38.4], [-1.2, 38.75], [-1.5, 39.4]];
const en = (P, x, y) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > y !== P[j][1] > y && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
export function region(lat, lon) {
  if (lat < 30) return 'andalucia'; if (lon > 1.1 && lat < 40.3) return 'valencia'; if (en(CAT, lon, lat)) return 'barcelona'; if (en(VAL, lon, lat)) return 'valencia'; if (en(MAD, lon, lat)) return 'madrid';
  if (lat > 41.8 && lon < -6.75 || lat > 43 && lon < -1.2 || lat > 42.75 && lon > -3.1 && lon < -.7) return 'norte'; if (lat < 38.45 || lat < 39 && lon < -5.6) return 'andalucia'; return 'castilla';
}
export function fichar(t, mapa) { // reparte los edificios por casillas y les pone estilo
  const N = 256, L = mapa.L, mar = new Uint8Array(N * N), uso = new Uint8Array(N * N), [lat, lon] = mapa.P.aLL(t.x0 + L / 2, t.z0 + L / 2), reg = region(lat, lon); for (const f of t.agua) if (f.tipo === 3 && f.prop.class === 'ocean') pinta(mar, f, 1); for (const f of t.uso) if (f.tipo === 3) { const c = f.prop.class; if (c === 'industrial' || c === 'railway') pinta(uso, f, 1); else if (c === 'residential') pinta(uso, f, 2); }
  const C = new Map(); for (const b of t.casas) { const i = clamp(Math.floor(b.x / L * CEL_E), 0, CEL_E - 1), j = clamp(Math.floor(b.z / L * CEL_E), 0, CEL_E - 1), k = j * CEL_E + i; let c = C.get(k); if (!c) C.set(k, c = { l: [], a: 0 }); c.l.push(b); c.a += b.area; }
  const p = N / CEL_E, r = []; for (const [k, c] of C) { const i = k % CEL_E, j = Math.floor(k / CEL_E); let m = 0; for (let y = Math.max(0, j * p - 24); y < Math.min(N, (j + 1) * p + 24) && !m; y += 3) for (let x = Math.max(0, i * p - 24); x < Math.min(N, (i + 1) * p + 24); x += 3) if (mar[y * N + x]) { m = 1; break; }
    const cub = c.a / (L / CEL_E) ** 2, media = c.a / c.l.length; for (const b of c.l) { const u = uso[clamp(Math.floor(b.z / L * N), 0, N - 1) * N + clamp(Math.floor(b.x / L * N), 0, N - 1)]; b.zona = u === 1 && b.area > 220 && b.altura < 16 ? 'industrial' : m && b.altura > 19 ? 'costa' : u === 2 && cub < .24 && media < 300 && b.area < 420 && b.altura < 11 || !b.altura && cub < .24 && b.area < 420 ? 'urbanizacion' : reg; if (b.zona === 'industrial' && !b.altura) b.altura = 7.5; if (!b.altura && cub < .24 && b.zona === reg && reg !== 'castilla') b.altura = 9; if (!b.altura && b.zona !== 'urbanizacion' && b.area < 90) b.altura = reg === 'castilla' || reg === 'andalucia' ? 0 : 6; }
    r.push([k, c.l]); } return r;
}
