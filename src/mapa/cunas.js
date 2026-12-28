// Cambios de número de carriles sin saltos. La banda de carriles se ancla a la línea que separa los sentidos (o al borde izquierdo si es de sentido único): esas líneas siguen rectas y el carril que nace o muere
// se abre por fuera en una cuña, dentro del tramo que tiene menos. v.il / v.ir = bordes con la cuña incluida; v.cuna[i * 4 ...] = cuña izquierda al empezar y al acabar el tramo i -> i + 1, y lo mismo a la derecha.
import { clamp, lerp } from '../util.js';
const largo = (e, urb, v) => urb ? 28 : clamp((v - 20) * 1.35, 28, 135); // urbana: 28 m; carretera: cuña de la tabla 8.1 de la 3.1-IC (50 km/h, 40 m; 90, 95 m; 120, 135 m)
const media = (v, A, H) => { const n = v.n, o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, w = 0; const h = Math.min(H, Math.max(8, Math.min(v.s[i], v.L - v.s[i]))); for (let k = i; k >= 0 && v.s[i] - v.s[k] <= h; k--) { const p = 1 - (v.s[i] - v.s[k]) / (h + 1); s += A[k] * p; w += p; } for (let k = i + 1; k < n && v.s[k] - v.s[i] <= h; k++) { const p = 1 - (v.s[k] - v.s[i]) / (h + 1); s += A[k] * p; w += p; } o[i] = s / w; } return o; };
export function cunas(v, CLASES) {
  const n = v.n, S = v.sec, W = new Float32Array(n), A = new Float32Array(n), cu = v.cuna = new Float32Array(n * 4); let hay = false;
  for (let i = 0; i < n; i++) { const s = S[i]; W[i] = (s.il + s.ir) / Math.max(1, s.n + s.nb); A[i] = s.nb * W[i] - s.il; if (i > 1 && (s.n !== S[i - 1].n || s.nb !== S[i - 1].nb)) hay = true; }
  if (!hay) return false; const R = []; for (let i = 1, a = 1; i <= n; i++) if (i === n || S[i].n !== S[a].n || S[i].nb !== S[a].nb) { R.push([a, i - 1, v.s[i - 1] - v.s[a - 1]]); a = i; }
  let rapida = 0; for (let i = 1; i < n; i++) if (!S[i].urb) rapida = Math.max(rapida, CLASES[v.e[i].c].v); const w = media(v, W, 25), a = media(v, A, rapida >= 90 ? 90 : 40);
  // f(d): parte de la cuña abierta a d metros del cambio
  for (let q = 0; q + 1 < R.length; q++) { const P = R[q], Q = R[q + 1], b = P[1]; /* muestra del cambio */ for (const der of [0, 1]) { const N = r => der ? S[r[0]].n : S[r[0]].nb, d = N(Q) - N(P); if (!d) continue; const bajo = d > 0 ? P : Q, sec = S[bajo[0]], L = Math.min(largo(v.e[bajo[0]], sec.urb, CLASES[v.e[bajo[0]].c].v), Math.max(12, bajo[2] * .5)), D = Math.abs(d);
    for (let i = bajo[0] - 1; i < bajo[1]; i++) for (const t of [0, 1]) { const f = 1 - Math.abs(v.s[i + t] - v.s[b]) / L; if (f > 0) cu[i * 4 + der * 2 + t] = Math.max(cu[i * 4 + der * 2 + t], f * D * w[i + t]); } } }
  for (let i = 0; i < n; i++) { const t = i ? i - 1 : 0, s = S[Math.max(1, i)], o = i ? 1 : 0, ml = S[i].pl - S[i].il, mr = S[i].pr - S[i].ir; let xl = cu[t * 4 + o], xr = cu[t * 4 + 2 + o]; v.il[i] = s.nb * w[i] - a[i] + xl; v.ir[i] = s.n * w[i] + a[i] + xr; v.pl[i] = v.il[i] + ml; v.pr_[i] = v.ir[i] + mr; }
  for (const [K, I, h] of [['pl', 'il', 'hi'], ['pr_', 'ir', 'hd']]) { const m = v[K].map((p, i) => p - v[I][i]); for (let p = 0; p < 8; p++) { const o = m.slice(); for (let i = 1; i < n - 1; i++) m[i] = (o[i - 1] + 2 * o[i] + o[i + 1]) / 4; } for (let i = 0; i < n; i++) { const tope = (S[i][h] ?? 1e3) - .9; /* hasta la fachada, menos un resto de acera */ v[K][i] = Math.max(v[I][i], Math.min(v[I][i] + m[i], S[i].urb ? tope : 1e3)); } }
  return true;
}
// ancho de cuña en el punto t del tramo i: [izquierda, derecha]. Si después alguien ha estrechado la calzada, la cuña cede antes que los carriles
export function cunaEn(v, i, t, n, nb) { const c = v.cuna; if (!c) return [0, 0]; const il = lerp(v.il[i], v.il[i + 1], t), ir = lerp(v.ir[i], v.ir[i + 1], t); let l = lerp(c[i * 4], c[i * 4 + 1], t), r = lerp(c[i * 4 + 2], c[i * 4 + 3], t); if (l + r <= 0) return [0, 0]; const sobra = Math.max(0, il + ir - (n + nb) * 2.3), k = Math.min(1, sobra / (l + r)); return [l * k, r * k]; }
