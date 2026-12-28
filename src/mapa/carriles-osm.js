// Cuántos carriles tiene de verdad cada calle. Las teselas del mapa no lo traen: sale de recursos/carriles, un extracto de OpenStreetMap (ODbL) de toda España partido en teselas z11.
// Sin gráficos: corre en el worker y en las pruebas. Si falta el archivo de una zona, esa zona se queda con la estimación por clase de grafo.js.
import { CLASES } from './grafo.js';
const Z = 2048, G = 1 / 16, CL = 40; // teselas z11, margen que trae cada archivo y lado de la celda del índice
export class CarrilesOSM {
  constructor(P, traer) { this.P = P; this.traer = traer; this.T = new Map(); this.I = new Map(); this.n = 0; }
  // x, y: tesela z14 que se va a construir
  async pide(x, y) { const k = (x >> 3) + '_' + (y >> 3); if (!this.T.has(k)) this.T.set(k, this.traer(k).then(b => { if (b) this.lee(b, x >> 3, y >> 3); else if (b === null) this.T.delete(k); }).catch(() => { this.T.delete(k); })); return this.T.get(k); }
  lee(b, X, Y) {
    const D = new DataView(b.buffer, b.byteOffset, b.byteLength), n = D.getUint32(0, true); let c = 4 + n * 6, p = c + (c & 1); const P = this.P, m = v => (v / 65535 * (1 + 2 * G) - G);
    for (let q = 0; q < n; q++) { const o = 4 + q * 6, k = b[o + 5], v = { c: b[o], ow: b[o + 1], n: b[o + 2], nb: b[o + 3], f: b[o + 4] }; let ax = 0, az = 0; for (let i = 0; i < k; i++, p += 4) { const x = ((X + m(D.getUint16(p, true))) / Z - P.mx) * P.k, z = ((Y + m(D.getUint16(p + 2, true))) / Z - P.mz) * P.k; if (i) this.mete(ax, az, x, z, v); ax = x; az = z; } this.n++; }
  }
  mete(ax, az, bx, bz, v) { const s = [ax, az, bx, bz, v]; for (let i = Math.floor(Math.min(ax, bx) / CL); i <= Math.floor(Math.max(ax, bx) / CL); i++) for (let j = Math.floor(Math.min(az, bz) / CL); j <= Math.floor(Math.max(az, bz) / CL); j++) { const k = (i + 65536) * 131072 + j + 65536, l = this.I.get(k); if (l) l.push(s); else this.I.set(k, [s]); } }
  // carriles en un punto del eje que avanza hacia (tx, tz): [a favor, en contra, ¿uno solo para los dos sentidos?] o nulo
  en = (x, z, tx, tz, e) => {
    let b = null, m = 8, inv = false; const r = CLASES[e.c].r, i0 = Math.floor((x - 7) / CL), i1 = Math.floor((x + 7) / CL), j0 = Math.floor((z - 7) / CL), j1 = Math.floor((z + 7) / CL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const s of this.I.get((i + 65536) * 131072 + j + 65536) || []) {
      const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz, v = s[4]; if (L < .01) continue; const co = (dx * tx + dz * tz) / Math.sqrt(L); if (Math.abs(co) < .88 || v.ow && e.ow && co < 0) continue;
      const t = Math.min(1, Math.max(0, ((x - s[0]) * dx + (z - s[1]) * dz) / L)), d = Math.hypot(s[0] + dx * t - x, s[1] + dz * t - z), rv = v.c > 9 ? v.c - 10 : v.c, w = d + (v.c > 9 !== !!e.ramp ? 3.5 : 0) + Math.min(3, Math.abs(rv - r) * 1.5) + (!!(v.f & 16) !== (e.br === 'bridge') || !!(v.f & 32) !== (e.br === 'tunnel') ? 1.2 : 0) + (v.ow !== e.ow ? 2 : 0) + (1 - Math.abs(co)) * 8; if (d < 6 && w < m) { m = w; b = v; inv = co < 0; }
    }
    if (!b) return null; if (e.ow) return [b.n + b.nb, 0, 0]; if (b.f & 1) return [1, 1, 1]; if (b.ow) return b.n > 1 ? [b.n >> 1, b.n >> 1, 0] : null; return inv ? [b.nb || 1, b.n || 1, 0] : [b.n || 1, b.nb || 1, 0];
  };
}
// Carriles muestra a muestra de una vía (la muestra i vale para el tramo i-1 -> i): rellena huecos cortos y quita los pedazos en los que no da tiempo ni a verlos.
export function repartos(v, en) {
  const n = v.n, C = new Array(n).fill(null), K = q => q ? q[0] * 32 + q[1] * 2 + q[2] : 0; let hay = false; for (let i = 1; i < n; i++) { if (v.e[i].ramp) continue; const x = (v.x[i - 1] + v.x[i]) / 2, z = (v.z[i - 1] + v.z[i]) / 2, l = v.s[i] - v.s[i - 1] || 1; C[i] = en(x, z, (v.x[i] - v.x[i - 1]) / l, (v.z[i] - v.z[i - 1]) / l, v.e[i]); if (C[i]) hay = true; } if (!hay) return null;
  const racha = () => { const L = []; for (let i = 1, a = 1; i <= n; i++) if (i === n || i > a && (K(C[i]) !== K(C[a]) || v.e[i].ow !== v.e[a].ow || v.e[i].ramp !== v.e[a].ramp)) { L.push([a, i - 1, v.s[i - 1] - v.s[a - 1]]); a = i; } return L; }, mismo = (a, b) => a && b && v.e[a].ow === v.e[b].ow && v.e[a].ramp === v.e[b].ramp;
  for (let r = racha(), q = 0; q < r.length; q++) { const [a, b, l] = r[q]; if (C[a] || v.e[a].ramp || l > 70) continue; const p = r[q - 1], s = r[q + 1], A = p && mismo(a, p[1]) && C[p[1]], B = s && mismo(a, s[0]) && C[s[0]]; const w = A && B ? (K(A) <= K(B) ? A : B) : A || B; if (w && v.e[a].c === v.e[A ? p[1] : s[0]].c) for (let i = a; i <= b; i++) C[i] = w; }
  for (let vuelta = 0; vuelta < 40; vuelta++) { const r = racha(); let k = -1; for (let q = 0; q < r.length; q++) if (C[r[q][0]] && r[q][2] < 22 && (k < 0 || r[q][2] < r[k][2]) && (q && mismo(r[q][0], r[q - 1][1]) && C[r[q - 1][1]] || q + 1 < r.length && mismo(r[q][0], r[q + 1][0]) && C[r[q + 1][0]])) k = q; if (k < 0) break; const p = r[k - 1], s = r[k + 1], a = r[k][0], P = p && mismo(a, p[1]) && C[p[1]] ? p : null, S = s && mismo(a, s[0]) && C[s[0]] ? s : null, w = C[(!S || P && P[2] >= S[2] ? P[1] : S[0])]; for (let i = a; i <= r[k][1]; i++) C[i] = w; }
  // en autovía, un carril de más que nace o muere en un ramal es el de aceleración o deceleración: ese lo hace enlaces.js con su cuña, aquí contaría dos veces
  { const r = racha(), ram = i => { for (let k = 0; k < n; k++) if (v.nd[k] && Math.abs(v.s[k] - v.s[i]) < 45 && v.nd[k].a.some(e => e.ramp)) return true; return false; }; for (let q = 0; q < r.length; q++) { const [a, b, l] = r[q], N = C[a]; if (!N || !v.e[a].ow || CLASES[v.e[a].c].r < 8 || l > 650) continue; const A = r[q - 1] && C[r[q - 1][1]], B = r[q + 1] && C[r[q + 1][0]], ma = Math.min(A ? A[0] : 99, B ? B[0] : 99); if (ma < N[0] && (ram(a - 1) || ram(b))) { const w = A && A[0] === ma ? A : B; for (let i = a; i <= b; i++) C[i] = w; } } }
  C[0] = C[1]; return C;
}
