// Señales de límite: aro rojo en la imagen, interior claro y número por correlación con plantillas. Vota entre fotogramas.
import { LADO, PLANTILLAS } from './plantillas.js';
const deco = s => { const b = atob(s), a = new Float32Array(b.length); let m = 0; for (let i = 0; i < a.length; i++) m += a[i] = b.charCodeAt(i); m /= a.length; let q = 0; for (let i = 0; i < a.length; i++) { a[i] -= m; q += a[i] * a[i]; } q = Math.sqrt(q); for (let i = 0; i < a.length; i++) a[i] /= q; return a; };
const T = Object.entries(PLANTILLAS).map(([v, s]) => [+v, deco(s)]);
export class Senales {
  constructor(cam) { this.cam = cam; this.votos = {}; this.t = -9; this.rec = null; this.vistas = []; }
  aros(px) { // componentes conexas de rojo en la mitad superior
    const { w, h } = this.cam, H = Math.floor(h * .66), M = this.M ||= new Uint8Array(w * h), pila = this.pila ||= new Int32Array(w * h); M.fill(0); for (let i = 0, n = w * H; i < n; i++) { const R = px[i * 4], G = px[i * 4 + 1], B = px[i * 4 + 2]; if (R > 62 && R - G > 34 + R * .12 && R - B > 30 + R * .10 && Math.abs(G - B) < 42) M[i] = 1; }
    const out = []; for (let i = 0, n = w * H; i < n; i++) if (M[i] === 1) { let k = 0, a = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; pila[k++] = i; M[i] = 2; while (k) { const j = pila[--k], x = j % w, y = (j / w) | 0; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, q = Y * w + X; if (X >= 0 && X < w && Y >= 0 && Y < H && M[q] === 1) { M[q] = 2; pila[k++] = q; } } } const W = x1 - x0 + 1, A = y1 - y0 + 1; if (W >= 11 && A >= 11 && W < 130 && W / A > .72 && W / A < 1.35 && a / (W * A) > .14 && a / (W * A) < .62) out.push([x0, y0, W, A]); }
    return out;
  }
  leer(px, [x0, y0, W, A]) {
    const { w } = this.cam, cx = x0 + W / 2, cy = y0 + A / 2, rx = W / 2 / 125 * 80, ry = A / 2 / 125 * 80, N = LADO, a = new Float32Array(N * N); let m = 0, mx = 0; const lum = (x, y) => { const i = (y * w + x) * 4; return .5 * px[i + 1] + .5 * px[i + 2]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const X = cx - .5 + ((i + .5) / N * 2 - 1) * rx, Y = cy - .5 + ((j + .5) / N * 2 - 1) * ry, xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, v = (lum(xi, yi) * (1 - fx) + lum(xi + 1, yi) * fx) * (1 - fy) + (lum(xi, yi + 1) * (1 - fx) + lum(xi + 1, yi + 1) * fx) * fy; a[j * N + i] = v; m += v; mx = Math.max(mx, v); }
    m /= N * N; let q = 0; for (let i = 0; i < a.length; i++) { a[i] -= m; q += a[i] * a[i]; } q = Math.sqrt(q); if (q / N < 9 || mx < 60) return null; const s = T.map(([v, t]) => { let e = 0; for (let i = 0; i < t.length; i++) e += t[i] * a[i]; return [e / q, v]; }).sort((a, b) => b[0] - a[0]); return { v: s[0][1], p: s[0][0], m: s[0][0] - s[1][0] };
  }
  paso(px, t) { // devuelve el límite cuando la lectura es firme
    this.vistas = []; for (const c of this.aros(px)) { const r = this.leer(px, c); if (!r || r.p < .55) continue; this.vistas.push({ c, ...r }); if (t - this.t > 2.5) { this.votos = {}; this.nv = {}; } (this.nv ||= {})[r.v] = (this.nv[r.v] || 0) + 1; this.t = t; const peso = (r.p - .45) * Math.min(1, c[2] / 22) * (.3 + Math.min(1, r.m * 6)) * 4; this.votos[r.v] = (this.votos[r.v] || 0) + peso; }
    const o = Object.entries(this.votos).sort((a, b) => b[1] - a[1]); const nv = this.nv || {}, tot = Object.values(nv).reduce((a, b) => a + b, 0); if (this.vistas.length && o.length && (o[0][1] > 1.6 || (nv[o[0][0]] >= 3 && nv[o[0][0]] > .7 * tot && o[0][1] > .35)) && o[0][1] > 1.6 * (o[1]?.[1] || 0) && this.rec !== o[0][0] + '@' + this.serie(t)) { this.rec = o[0][0] + '@' + this.serie(t); return +o[0][0]; } return null;
  }
  serie(t) { if (t - (this.ts ?? -9) > 2.5) this.ns = (this.ns || 0) + 1; this.ts = t; return this.ns; }
}
