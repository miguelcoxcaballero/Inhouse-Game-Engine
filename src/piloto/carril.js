// Detección y seguimiento del carril con los píxeles de la cámara delantera.
// Las dos líneas se ajustan juntas: paralelas, a distancia w, sobre un firme con cabeceo y curvatura vertical.
// Estado: [y0, psi, c, c1, w, cab, g, g1] — centro del carril en la cámara (m, + derecha), rumbo, curvatura, su variación, ancho, cabeceo, curvatura vertical y su variación (badenes y cambios de rasante bruscos).
import { clamp, inversa } from './mat.js';
const N = 8, SIG0 = [.35, .05, .006, .0002, .25, .02, .0012, .00006], KS = [-1.5, -.5, .5, 1.5];
export class Carril {
  constructor(cam) { // cam: { w, h, f, alt } — calibración propia
    this.cam = cam; this.x = null; this.P = null; this.odo = 0; this.conf = 0; this.perdido = 9; this.R = new Float32Array(cam.w * cam.h); this.filas = []; const y0 = cam.h / 2; for (let v = y0 + 5; v < cam.h - 2; v += v < y0 + 45 ? 1 : v < y0 + 90 ? 2 : 3) this.filas.push(v);
    this.oc = KS.map(() => ({ h: new Float32Array(400), n: new Float32Array(400) })); this.tipo = KS.map(() => ({ clase: 'nada', per: 0, p: 0 })); this.ultCelda = 0;
  }
  X(v, cab, g, g1 = 0) { const { h, f, alt } = this.cam, q = (v - h / 2) / f + cab, d = q * q + 2 * g * alt; if (q <= .004 || d <= 0) return -1; let X = 2 * alt / (q + Math.sqrt(d)); if (g1) for (let i = 0; i < 3; i++) { const p = -alt / (X * X) - g / 2 - g1 * X / 3; if (p > -1e-5) return -1; X -= clamp((alt / X - g * X / 2 - g1 * X * X / 6 - q) / p, -X * .4, X * .4); } return X > 0 && X < 160 ? X : -1; } // fila -> distancia
  Y(x, k, X) { return x[0] + k * x[4] + X * (x[1] + X * (x[2] / 2 + X * x[3] / 6)); }
  fila(X, x) { return this.cam.h / 2 + this.cam.f * ((this.cam.alt - X * X * (x[6] / 2 + x[7] * X / 6)) / X - x[5]); }
  // crestas claras del ancho de una marca, por filas
  crestas(px, cajas) {
    const { w, h, f, alt } = this.cam, S = this.S ||= new Float32Array(w + 1), r = this.r ||= new Float32Array(w), cab = this.x ? this.x[5] : 0, g = this.x ? this.x[6] : 0, g1 = this.x ? this.x[7] : 0; this.pk = [];
    for (const v of this.filas) {
      const X = this.X(v, cab, g, g1), L = { v, X, u: [], r: [], a: [] }; this.pk.push(L); if (X < 0 || X > 90) continue; let o = v * w * 4; for (let u = 0; u < w; u++, o += 4) { const R = px[o], G = px[o + 1], B = px[o + 2], M = Math.max(R, G, B), m = Math.min(R, G, B); S[u + 1] = S[u] + (R + G + B) / 3 - .8 * Math.max(0, M - m - 22); }
      const a = Math.max(1, .15 * f / X), me = a / 2, m0 = Math.max(1, Math.round(me)), b0 = Math.round(me + Math.max(1, a * .35)), b1 = Math.round(me + Math.max(3, a * 1.5)), ap = 2 * m0 - 1, bl = b1 - b0;
      r.fill(0); const cj = cajas ? cajas.filter(c => v >= c[1] && v <= c[3]) : []; for (let u = b1 + 1; u < w - b1 - 1; u++) { const c = (S[u + m0] - S[u - m0 + 1]) / ap, i = (S[u - b0 + 1] - S[u - b1 + 1]) / bl, d = (S[u + b1] - S[u + b0]) / bl; r[u] = c - Math.max(i, d); }
      const med = S[w] / w; const um = Math.max(7, med * .075); for (let u = 2; u < w - 2; u++) if (r[u] > um && r[u] >= r[u - 1] && r[u] > r[u + 1]) { if (cj.some(c => u > c[0] - 3 && u < c[2] + 3)) continue; const d = r[u - 1] - 2 * r[u] + r[u + 1], s = d < -1e-6 ? clamp(.5 * (r[u - 1] - r[u + 1]) / d, -.5, .5) : 0; L.u.push(u + s); L.r.push(r[u]); }
    }
  }
  adquirir(cab) { // barrido de rumbo y curvatura: el histograma lateral más afilado con dos líneas a distancia de carril
    const { w, f } = this.cam, pts = []; for (const L of this.pk) { const D = cab === undefined ? L.X : this.X(L.v, cab, 0); if (D > 4 && D < 32) L.u.forEach((u, i) => { const Y = (u - w / 2) / f * D; if (Math.abs(Y) < 7) pts.push([D, Y, Math.min(L.r[i] / 25, 1.6) * Math.min(1.5, Math.sqrt(D / 8))]); }); } if (pts.length < 25) return null;
    let mejor = null, H = new Float32Array(300); for (let c = -.02; c <= .0201; c += .0025) for (let p = -.14; p <= .1401; p += .014) {
      H.fill(0); for (const [X, Y, q] of pts) { const y = (Y - p * X - c * X * X / 2 + 7.5) * 20, i = y | 0; if (i > 0 && i < 299) { H[i] += q * (1 - y + i); H[i + 1] += q * (y - i); } }
      for (let i = 60; i < 150; i++) { if (H[i] < 4) continue; const li = H[i - 1] + H[i] + H[i + 1]; for (let d = 62; d <= 76; d++) { const j = i + d; if (j > 298) break; const y0 = ((i + j) / 2) / 20 - 7.5; if (Math.abs(y0) > 1.75) continue; const lj = H[j - 1] + H[j] + H[j + 1], s = Math.min(li, lj) * 1.4 + Math.max(li, lj) - Math.abs(y0) * 3 - Math.abs(p) * 25 - Math.abs(c) * 120; if (lj > 5 && li > 5 && (!mejor || s > mejor.s)) mejor = { s, x: [y0, p, c, 0, d / 20, 0, 0, 0] }; } }
    } return mejor && mejor.s > 24 ? mejor.x : null;
  }
  ajustar(x0, P0, vent, its) { // Gauss-Newton robusto con la predicción como observación previa
    const { w, f } = this.cam, Pi = inversa(P0, N); if (!Pi) return null; let x = x0.slice(), info; const J = new Float64Array(N), dx = [.01, .001, .0002, .00001, .01, .0005, .00003, .000002];
    const pred = (x, k, v) => { const X = this.X(v, x[5], x[6], x[7]); return X < 0 ? NaN : w / 2 + f * this.Y(x, k, X) / X; };
    for (let it = 0; it < its; it++) {
      const H = Float64Array.from(Pi), b = new Float64Array(N), vt = vent * Math.max(.35, 1 - it * .22); info = { n: [0, 0], e: [0, 0], cerca: [0, 0], lejos: 0, nota: 0 }; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) b[i] += Pi[i * N + j] * (x0[j] - x[j]);
      for (const L of this.pk) { const X = this.X(L.v, x[5], x[6], x[7]); if (X < 0 || X > 75) continue; for (let l = this.une > 0 ? 1 : 0; l < 2; l++) { // al incorporarse solo vale el borde derecho
        const k = l - .5, u = pred(x, k, L.v); if (!(u > 3 && u < w - 3)) continue; if (X < 30) info.e[l]++; const win = Math.max(2.5, vt * f / X); let bi = -1, bs = 0; for (let i = 0; i < L.u.length; i++) { const d = Math.abs(L.u[i] - u); if (d < win) { const s = L.r[i] * (1 - .7 * d / win); if (s > bs) { bs = s; bi = i; } } } if (bi < 0) continue;
        const e = L.u[bi] - u, sg = .9 + .035 * f / X, q = Math.min(1, L.r[bi] / 22) / (sg * sg) / (1 + (e / (2.2 * sg)) ** 2) * .45; if (X < 30) { info.n[l]++; } info.nota += Math.min(1, L.r[bi] / 22) / (1 + (e / (1.6 * sg)) ** 2); if (Math.abs(e) < 2.5 * sg) info.lejos = Math.max(info.lejos, X);
        for (let i = 0; i < N; i++) { const t = x[i]; x[i] = t + dx[i]; const up = pred(x, k, L.v); x[i] = t; J[i] = isNaN(up) ? 0 : (up - u) / dx[i]; } for (let i = 0; i < N; i++) { b[i] += q * J[i] * e; for (let j = 0; j < N; j++) H[i * N + j] += q * J[i] * J[j]; }
      } }
      if (Math.min(info.n[0], info.n[1]) < 4) { const q5 = 1 / .006 ** 2, q4 = 1 / .06 ** 2; H[5 * N + 5] += q5; b[5] += q5 * ((this.cabM || 0) - x[5]); H[4 * N + 4] += q4; b[4] += q4 * ((this.anM || 3.5) - x[4]); if (this.unaM > 8) { const q6 = 1 / .0006 ** 2, q7 = 1 / .00003 ** 2; H[6 * N + 6] += q6; b[6] -= q6 * x[6]; H[7 * N + 7] += q7; b[7] -= q7 * x[7]; } } // con una sola línea no se distingue cabeceo, ancho y desplazamiento: mandan los últimos valores vistos con las dos
      const P = inversa(H, N); if (!P) return null; let m = 0; for (let i = 0; i < N; i++) { let s = 0; for (let j = 0; j < N; j++) s += P[i * N + j] * b[j]; x[i] += s; m = Math.max(m, Math.abs(s) / SIG0[i]); } x[2] = clamp(x[2], -.03, .03); x[4] = clamp(x[4], 2.9, 4.0); x[5] = clamp(x[5], -.08, .08); x[6] = clamp(x[6], -.006, .006); x[7] = clamp(x[7], -.0004, .0004); info.P = P; if (m < .002) break;
    } info.x = x; return info;
  }
  predecir(dt, v, r, lc) { // movimiento propio: velocidad estimada y guiñada esperada por las propias órdenes
    if (!this.x) return; const x = this.x, P = this.P, ds = v * dt, F = new Float64Array(N * N); for (let i = 0; i < N; i++) F[i * N + i] = 1; F[1] = ds; F[2] = ds * ds / 2; F[N + 2] = ds; F[2 * N + 3] = ds; F[6 * N + 7] = ds;
    x[0] += x[1] * ds + x[2] * ds * ds / 2 - r * dt * lc; x[1] += x[2] * ds - r * dt; x[2] += x[3] * ds; x[3] *= Math.exp(-ds / 60); x[5] *= Math.exp(-dt / 1.5); x[6] = (x[6] + x[7] * ds) * Math.exp(-ds / 90); x[7] *= Math.exp(-ds / 25);
    const A = new Float64Array(N * N), B = new Float64Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) A[i * N + j] += F[i * N + k] * P[k * N + j]; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) B[i * N + j] += A[i * N + k] * F[j * N + k];
    const Q = [.05 * dt + .02 * ds, .035 * dt + .0008 * ds, .0002 * ds, .000012 * ds, .004 * ds, .035 * dt, .00004 * ds, .000006 * ds]; for (let i = 0; i < N; i++) B[i * N + i] = Math.min(B[i * N + i] + Q[i] * Q[i] / Math.max(dt, .02) * .1, SIG0[i] ** 2 * 4); this.P = B; this.odo += ds;
  }
  // px: RGBA; dt desde la imagen anterior; v, r: velocidad y guiñada estimadas por el piloto
  paso(px, dt, v, r, lc = 1.71, cajas = null) {
    this.predecir(dt, v, r, lc); this.crestas(px, cajas); let s = null;
    if (this.x) { this.cabecear(); s = this.ajustar(this.x, this.P, .55, 5); if (s) s = this.dudar(s, dt); if (s && this.brusco(s, v)) s = null; if (s && !this.valido(s)) { if (this.sola(s)) s.una = true; else s = null; } this.unaM = s?.una ? (this.unaM || 0) + v * dt : s && Math.min(s.n[0], s.n[1]) < 4 ? this.unaM || 0 : 0; if (!s) { this.perdido += dt; this.x[5] = clamp(this.x[5], (this.cabM || 0) - .03, (this.cabM || 0) + .03); } }
    // contraste periódico: si buscando desde cero encaja mucho mejor, el seguimiento se había enganchado a otra cosa
    this.rev = (this.rev || 0) + dt; if (this.une > 0) { this.une -= v * dt; this.rev = 0; if (s && Math.abs(s.x[0]) < .5) this.une = 0; } if (s && this.rev > (s.lejos < 30 ? .35 : .6)) { this.rev = 0; const a = this.adquirir(); if (a) { const P = new Float64Array(N * N); for (let i = 0; i < N; i++) P[i * N + i] = SIG0[i] ** 2; a[5] = s.x[5]; const q = this.ajustar(a, P, .5, 8), n = o => o.n[0] + o.n[1]; if (q && this.valido(q) && !this.brusco(q, v) && (n(q) > n(s) * 1.1 && q.lejos > s.lejos + 10 || q.nota > s.nota * 1.15 + 4) && (Math.abs(q.x[0] - s.x[0]) < 1.2 || s.lejos < 25) && !this.salta(q.x, s.x)) { s = q; for (const o of this.oc) { o.h.fill(0); o.n.fill(0); } } } }
    if (!this.x || this.perdido > (this.conf > .9 ? .5 : .12)) { const a = this.adquirir(); if (a) { const P = new Float64Array(N * N); for (let i = 0; i < N; i++) P[i * N + i] = SIG0[i] ** 2; const q = this.ajustar(a, P, .5, 8); if (q && this.valido(q) && !this.brusco(q, v) && !(this.x && this.perdido < 1.2 && this.salta(q.x, this.x))) { s = q; for (const o of this.oc) { o.h.fill(0); o.n.fill(0); } } } }
    if (s) s = this.seAcaba(s, v * dt);
    if (s && Math.min(s.n[0], s.n[1]) > 12) { const k = Math.min(1, dt / 1.2); this.cabM = (this.cabM || 0) * (1 - k) + s.x[5] * k; this.anM = (this.anM || 3.5) * (1 - k) + s.x[4] * k; }
    if (s) { this.x = s.x; this.P = s.P; this.perdido = 0; this.inf = s; const c = Math.min(this.unaM > 0 ? .5 : 1, (s.n[0] + s.n[1]) / 28); this.conf += (c - this.conf) * Math.min(1, dt * 5); this.ocupar(); this.pintura(px, dt); } else this.conf *= Math.exp(-dt / .5); if (this.perdido > 1.6) { this.x = null; this.conf = 0; this.pt = null; } return this.salida();
  }
  // Con una sola línea bien puesta, cabeceo, rumbo y ancho se compensan entre sí y el ajuste se va poco a poco. Si la otra línea casi no encaja o el cabeceo es raro, se prueba a empezar de otra forma y gana lo que mejor explica las dos.
  puntos(s) { return s.nota + 45 * Math.min(1, Math.min(s.n[0] / Math.max(8, s.e[0]), s.n[1] / Math.max(8, s.e[1])) / .28); }
  dudar(s, dt) {
    const r = Math.min(s.n[0] / Math.max(8, s.e[0]), s.n[1] / Math.max(8, s.e[1])), cm = this.cabM || 0, raro = r < .16 || Math.abs(s.x[5] - cm) > .035; this.duda = raro ? (this.duda || 0) + dt : 0; if (this.une > 0 || this.duda < .25) return s; let b = s, pb = this.puntos(s) * 1.12 + 4; const P = new Float64Array(N * N), ini = []; for (let i = 0; i < N; i++) P[i * N + i] = SIG0[i] ** 2; { const y = this.x.slice(); y[5] = cm; y[6] = y[7] = 0; y[4] = this.anM || 3.5; ini.push(y); } const a = this.adquirir(cm); if (a) { a[5] = cm; ini.push(a); }
    for (const y of ini) { const q = this.ajustar(y, P, .5, 8); if (q && this.valido(q) && Math.abs(q.x[0] - s.x[0]) < 1.6 && !this.salta(q.x, s.x) && this.puntos(q) > pb) { b = q; pb = this.puntos(q); } } return b;
  }
  // Mi carril se acaba por la izquierda: la discontinua de la derecha desaparece y solo quedan los dos bordes. El carril pasa a ser el que va pegado al borde derecho.
  seAcaba(s, ds) {
    const f0 = s.n[0] / Math.max(8, s.e[0]), f1 = s.n[1] / Math.max(8, s.e[1]); if (this.tipo[2].clase === 'discontinua' && this.tipo[1].clase === 'continua' && f1 > .3) this.huboDisc = 90; else this.huboDisc = Math.max(0, (this.huboDisc || 0) - ds);
    if (!(this.huboDisc > 0) || f0 < .5 || f1 > .12) { this.sinSep = 0; return s; } this.sinSep = (this.sinSep || 0) + ds; if (this.sinSep < 16) return s;
    const { w, f } = this.cam, x = s.x, H = new Map(), R = this.pk.filter(L => L.X > 5 && L.X < 28); let m = null; for (let p = -.05; p <= .0501; p += .01) { H.clear(); for (const L of R) { const X = this.X(L.v, x[5], x[6], x[7]), vi = new Set(); for (const u of L.u) { const d = Math.round(((u - w / 2) / f * X - this.Y(x, 0, X) - p * X) * 10); if (d > x[4] * 5 + 3 && d < x[4] * 17) { vi.add(d); vi.add(d - 1); vi.add(d + 1); } } for (const d of vi) H.set(d, (H.get(d) || 0) + 1); } for (const [d, n] of H) if (!m || n > m.n) m = { n, d: d / 10 + .05, p }; }
    if (!m || m.n < R.length * .4) return s; const y = x.slice(), P = new Float64Array(N * N); for (let i = 0; i < N; i++) P[i * N + i] = SIG0[i] ** 2; this.une = 160; y[0] += m.d - x[4] / 2; y[1] += m.p; const q = this.ajustar(y, P, .5, 8); if (!q || q.n[1] < q.e[1] * .5 || Math.abs(q.x[0]) > 4.2) { this.une = 0; return s; }
    this.sinSep = 0; this.huboDisc = 0; for (const o of this.oc) { o.h.fill(0); o.n.fill(0); } this.tipo = KS.map((_, i) => ({ clase: i === 2 ? 'continua' : 'nada', per: 0, p: i === 2 ? 1 : 0 })); return q;
  }
  cabecear() { // el morro sube y baja al frenar o acelerar: se busca antes el cabeceo que mejor encaja con las crestas
    const { w, f } = this.cam, x = this.x, c0 = x[5], y = x.slice(); let m0 = 0, mb = -1, cb = c0; for (let j = -8; j <= 8; j++) { y[5] = c0 + j * .005; let s = 0; for (const L of this.pk) { const X = this.X(L.v, y[5], y[6], y[7]); if (X < 6 || X > 60) continue; for (const k of [-.5, .5]) { const u = w / 2 + f * this.Y(y, k, X) / X, win = Math.max(2.5, .12 * f / X); let b = 0; for (let i = 0; i < L.u.length; i++) { const d = Math.abs(L.u[i] - u); if (d < win) b = Math.max(b, Math.min(1, L.r[i] / 22) * (1 - d / win)); } s += b; } } s -= Math.abs(j) * .15; if (!j) m0 = s; if (s > mb) { mb = s; cb = y[5]; } }
    if (cb !== c0 && mb > m0 * 1.12 + 1.5) { x[5] = cb; this.P[5 * N + 5] = Math.max(this.P[5 * N + 5], .006 ** 2); }
  }
  salta(a, b) { const d = a[0] - b[0], T = this.tipo; return d < -1.1 && T[1].clase === 'continua' && T[1].p > .6 || d > 1.1 && T[2].clase === 'continua' && T[2].p > .6; } // el carril propio no puede pasar de golpe al otro lado de una línea continua
  brusco(s, v) { const x = this.x; return !!x && this.conf > .4 && this.perdido < .6 && this.odo > 12 && !(this.une > 0) && v > 14 && Math.abs(s.x[1] - x[1]) > .075; } // a esta velocidad el rumbo respecto al carril no cambia tanto entre dos imágenes: es una mala lectura (rasante brusca) y vale más lo previsto
  valido(s) { const x = s.x; return s.n[0] + s.n[1] >= 14 && Math.max(s.n[0] / Math.max(8, s.e[0]), s.n[1] / Math.max(8, s.e[1])) > .33 && Math.abs(x[0]) < (this.une > 0 ? 4.4 : 3.2) && x[4] > 2.95 && x[4] < 3.86 && Math.abs(x[5]) < .075; }
  // ¿Es pintura? Una marca tiene asfalto parecido a los dos lados y sus puntos caen en una curva limpia (1-3 cm). Un bordillo, una sombra, unas baldosas o los bajos de un coche, no.
  pintura(px, dt) {
    const { w, f } = this.cam, x = this.x, pt = this.pt ||= [0, 0]; for (const l of [0, 1]) { let n = 0, sm = 0, e1 = 0, e2 = 0; for (const L of this.pk) { const X = this.X(L.v, x[5], x[6], x[7]); if (X < 4.5 || X > 22) continue; const u = w / 2 + f * this.Y(x, l - .5, X) / X, k = f / X; let b = -1, bd = .12 * k + 1.5; for (let i = 0; i < L.u.length; i++) { const d = Math.abs(L.u[i] - u); if (d < bd) { bd = d; b = L.u[i]; } } if (b < .5 * k || b > w - 1 - .5 * k) continue;
        const lum = (p, q) => { let s = 0, c = 0; for (let j = Math.round(b + p * k); j <= Math.round(b + q * k); j++) { const o = (L.v * w + j) * 4; s += px[o] + px[o + 1] + px[o + 2]; c++; } return s / c / 3; }, c = lum(-.03, .03), a = c - lum(-.45, -.2), d = c - lum(.2, .45), e = (b - u) / k; n++; sm += Math.min(a, d) / Math.max(a, d, 1); e1 += e; e2 += e * e; }
      if (n < 3) continue; const r = Math.sqrt(Math.max(0, e2 / n - (e1 / n) ** 2)), q = sm / n, si = q > .8 ? r < .055 : q > .4 ? r < .03 : q > .25 && r < .022; /* la doble línea central tiene la otra al lado: poca simetría, pero muy limpia */ pt[l] += ((si ? 1 : 0) - pt[l]) * Math.min(1, dt * 6); }
  }
  // Venía viendo las dos líneas y ahora solo queda una (se acaban los bordes al entrar en un pueblo): vale para guiarse mientras se avisa y se frena, no para seguir conduciendo
  sola(s) { const l = s.n[0] > s.n[1] ? 0 : 1, x = s.x; return this.pt?.[l] > .5 && (this.unaM || 0) < 160 && s.n[l] >= 9 && s.n[l] / Math.max(8, s.e[l]) > .11 && Math.abs(x[0]) < 1.6 && x[4] > 2.95 && x[4] < 3.86 && Math.abs(x[5]) < .05 && Math.abs(x[0] - this.x[0]) < .5; }
  ocupar() { // ¿hay marca en cada medio metro recorrido? Distingue continua de discontinua y mide su periodo
    const { w, f } = this.cam, x = this.x, n = 400, base = Math.floor((this.odo + 34) / .5); for (let c = this.ultCelda + 1; c <= base; c++) for (const o of this.oc) o.h[(c % n + n) % n] = o.n[(c % n + n) % n] = 0; this.ultCelda = Math.max(this.ultCelda, base);
    for (const L of this.pk) { const X = this.X(L.v, x[5], x[6], x[7]); if (X < 4.5 || X > 30) continue; const c = Math.floor((this.odo + X) / .5) % n; KS.forEach((k, q) => { const u = w / 2 + f * this.Y(x, k, X) / X; if (u < 6 || u > w - 6) return; const win = Math.max(2.5, (Math.abs(k) > 1 ? .32 : .22) * f / X); const s = L.u.some(a => Math.abs(a - u) < win) ? 1 : 0, p = 6 / X; this.oc[q].h[c] += s * p; this.oc[q].n[c] += p; }); }
    const fin = Math.floor((this.odo + 24) / .5); KS.forEach((k, q) => { const o = this.oc[q], a = []; for (let i = 0; i < 130; i++) { const c = ((fin - i) % n + n) % n; a.push(o.n[c] > .12 ? o.h[c] / o.n[c] * 2 - 1 : 0); } const N_ = a.reduce((s, v) => s + (v !== 0), 0), T = this.tipo[q]; if (N_ < 24) return; const media = a.reduce((s, v) => s + v, 0) / N_; let m = { p: media, clase: 'continua', per: 0 }; if (-media > m.p) m = { p: -media, clase: 'nada', per: 0 };
      for (const [per, on] of [[17, 5], [12.5, 3.5], [7.5, 2]]) for (let d = 0; d < per; d += .5) { let s = 0; for (let i = 0; i < 130; i++) if (a[i]) s += (((i * .5 + d) % per) < on ? 1 : -1) * a[i]; s /= N_; if (s > m.p + (m.clase === 'nada' ? .04 : 0)) m = { p: s, clase: 'discontinua', per }; }
      // las continuas cercanas mandan: si los últimos 12 m están llenos, ya no se puede cruzar
      let ll = 0, nn = 0; for (let i = 0; i < 26; i++) if (a[i]) { nn++; ll += a[i] > 0; } if (nn > 14 && ll / nn > .82) m = { p: ll / nn, clase: 'continua', per: 0 }; if (m.p > .3) Object.assign(T, m); });
  }
  salida() { if (!this.x) return { ok: false, conf: 0, perdido: this.perdido }; const [y0, psi, c, c1, w, cab, g, g1] = this.x; return { ok: this.perdido < 1 && this.conf > .25, conf: this.conf, perdido: this.perdido, y0, psi, c, c1, w, cab, g, g1, una: this.unaM > 0, alcance: this.inf?.lejos || 0, izq: { ...this.tipo[1], pinta: this.pt?.[0] ?? 0 }, der: { ...this.tipo[2], pinta: this.pt?.[1] ?? 0 }, izq2: { ...this.tipo[0] }, der2: { ...this.tipo[3] } }; }
  cambiar(d) { if (!this.x) return; if (this.pt) this.pt = d > 0 ? [this.pt[1], 0] : [0, this.pt[0]]; this.x[0] += d * this.x[4]; if (d > 0) { this.oc.push(this.oc.shift()); this.oc[3].h.fill(0); this.oc[3].n.fill(0); } else { this.oc.unshift(this.oc.pop()); this.oc[0].h.fill(0); this.oc[0].n.fill(0); } this.tipo = KS.map((k, i) => { const j = i + d; return j >= 0 && j < 4 ? this.tipo[j] : { clase: 'nada', per: 0, p: 0 }; }); } // el carril de al lado pasa a ser el propio
}
