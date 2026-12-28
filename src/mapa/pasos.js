// Pasos de peatones, líneas de detención y quién cede en cada cruce. Las teselas no traen ni pasos ni prioridades: ESTIMADO por tipo de vía y forma del cruce. Sin three: corre en el worker.
//   v.pasos = [{ s, k, i, a, cebra: [s0, s1] | null, linea: 0 | 1 (stop) | 2 (ceda) | 3 (ceda de incorporación, solo la señal), sl }]: s = punto kilométrico del nudo, a = lado de la vía en que está el ramal (+1: más allá del nudo),
//   sl = dónde está la línea. Quien se acerca al nudo por ese ramal circula en sentido -a.
import { CLASES } from './grafo.js';
import { esCruce, interior } from './cruces.js';
import { lerp } from '../util.js';
const azar = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 7, 0xc2b2ae35); h ^= h >>> 13; return ((Math.imul(h, 0x27d4eb2f) ^ h >>> 15) >>> 0) / 4294967296; };
export const tramoS = (v, s) => { let a = 0, b = v.n - 1; while (b - a > 1) { const m = a + b >> 1; v.s[m] > s ? b = m : a = m; } return a; };
export function pasos(vias, S) {
  const N = new Map(); for (const v of vias) for (let i = 0; i < v.n; i++) if (v.nd[i]) { let l = N.get(v.nd[i]); if (!l) N.set(v.nd[i], l = []); l.push([v, i]); }
  const sem = new Set(); for (const [n, l] of N) if (esCruce(l.map(([v, i]) => ({ v, i })))) sem.add(n); let nc = 0, nl = 0; for (const v of vias) { v.pasos = []; const nudos = []; for (let i = 0; i < v.n; i++) if (v.nd[i]) nudos.push(i);
    for (let q = 0; q < nudos.length; q++) { const i = nudos[q], n = v.nd[i], l = N.get(n) || [], otras = l.filter(o => o[0] !== v); if (!otras.length) continue; const C = o => CLASES[o[0].e[Math.min(o[1] + 1, o[0].n - 1)].c].r;
      const manda = otras.reduce((m, o) => Math.max(m, o[0].e[Math.min(o[1] + 1, o[0].n - 1)].ramp ? 0 : C(o)), 0), ramales = l.reduce((m, o) => m + (o[1] > 0) + (o[1] < o[0].n - 1), 0); if (ramales < 3) continue;
      for (const a of [1, -1]) { const j = a > 0 ? i : i - 1; if (j < 0 || j >= v.n - 1 || v.br[j] || v.mu[j]) continue; const e = v.e[j + 1], r = CLASES[e.c].r, sec = v.sec[j + 1], hasta = q + a >= 0 && q + a < nudos.length ? Math.abs(v.s[nudos[q + a]] - v.s[i]) : a > 0 ? v.L - v.s[i] : v.s[i];
        if (r < 2 || r === 3 || r > 7 && !e.ramp) continue; let D = -1, libre = 0; const pd = e.ramp && manda >= 8 ? 3 : 1; for (let d = 1; d <= Math.min(pd > 1 ? 170 : 24, hasta - 1); d += pd) { const s = v.s[i] + a * d, k = tramoS(v, s), t = (s - v.s[k]) / (v.s[k + 1] - v.s[k]), x = lerp(v.x[k], v.x[k + 1], t), z = lerp(v.z[k], v.z[k + 1], t), y = lerp(v.y[k], v.y[k + 1], t); let mal = false; for (const u of [-(v.pl[k] - .4), 0, v.pr_[k] - .4]) S.cubre(x - v.tz[k] * u, z + v.tx[k] * u, (o, m, uu, dd, W) => { if (o !== v && dd < W + .1 && Math.abs(o.y[m] - y) < 2.5) mal = true; }); if (mal) { libre = 0; D = -1; } else { if (!libre++) D = d; if (libre >= 6) break; } }
        if (D < 0 || libre < 6) continue; const cede = manda > r || e.ramp && manda >= r, entra = a > 0 ? sec.nb > 0 : sec.n > 0, sec4 = l.some(o => o[0] !== v && o[0].sec[Math.min(o[1] + 1, o[0].n - 1)].urb && C(o) >= 4), largo = r >= 5 ? 4 : 3;
        const cebra = sec.urb && r >= 4 && r <= 7 && !e.ramp && sec4 && hasta > D + largo + 4 && Math.max(v.pl[j], v.pr_[j]) > 1.8 && (r >= 5 || manda >= 5 || azar(n.id ?? i, v.id) < .55); const c = cebra ? [D + .6, D + .6 + largo] : null, rojo = entra && r >= 4 && sem.has(n) && !interior(v, i, -a, sem, k => v.nd[k]), linea = rojo ? 1 : !entra || !cede || r < 4 && !e.ramp && manda < 5 ? 0 : e.ramp && manda >= 8 ? 3 : e.ramp || manda < 6 || azar(v.id, i) < .62 ? 2 : 1, dl = c ? c[1] + 1 : D + .5; if (!c && !linea || v.pasos.some(o => Math.abs(o.sl - v.s[i] - a * dl) < 14)) continue; if (hasta < dl + 1.5) continue;
        if (c) nc++; if (linea) nl++; v.pasos.push({ s: v.s[i], i, a, cebra: c && (a > 0 ? [v.s[i] + c[0], v.s[i] + c[1]] : [v.s[i] - c[1], v.s[i] - c[0]]), linea, sl: v.s[i] + a * dl, entra, rojo }); } } }
  return { cebras: nc, lineas: nl };
}
// lo que hay pintado en el tramo i -> i + 1: [centro de la cebra, medio largo, línea, tipo con signo del sentido de quien se detiene]
export function pintado(v, i) { let r = null; const a = v.s[i] - 3, b = v.s[i + 1] + 3; for (const p of v.pasos || []) { const c = p.cebra, m = c ? Math.min(c[0], p.sl) : p.sl, M = c ? Math.max(c[1], p.sl) : p.sl; if (M < a || m > b) continue; const mid = (v.s[i] + v.s[i + 1]) / 2, d = Math.abs((m + M) / 2 - mid); if (!r || d < r.d) r = { d, v: [c ? (c[0] + c[1]) / 2 : -1e4, c ? (c[1] - c[0]) / 2 : 0, p.linea && p.linea < 3 ? p.sl : -1e4, p.linea * -p.a] }; } return r ? r.v : NADA; }
const NADA = [-1e4, 0, -1e4, 0];
