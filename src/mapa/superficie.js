// Dónde pisa cada rueda. En un mismo punto puede haber varias calzadas a distinta altura: se elige la que da continuidad con la altura del coche, nunca «la de más arriba».
import { proy, tin, tramoDe, alturaVia, CANTO } from './alturas.js';
import { Rejilla } from './grafo.js';
import { clamp, lerp, sstep } from '../util.js';
export class Superficie {
  constructor(terreno) { this.T = terreno; this.G = new Rejilla(32); this.D = new Rejilla(32); this.M = new Rejilla(24); this.vias = new Map(); this.r = {}; }
  meteVia(v) { this.vias.set(v.id, v); for (let i = 0; i + 1 < v.n; i++) { const m = Math.max(v.pl[i] + v.al[i], v.pr_[i] + v.ar[i], v.pl[i + 1] + v.al[i + 1], v.pr_[i + 1] + v.ar[i + 1]) + 20; this.G.mete(Math.min(v.x[i], v.x[i + 1]) - m, Math.min(v.z[i], v.z[i + 1]) - m, Math.max(v.x[i], v.x[i + 1]) + m, Math.max(v.z[i], v.z[i + 1]) + m, { v, i, w: m - 19.9 }); } }
  meteDisco(d) { let r = d.r; for (const P of d.P || []) for (const p of P) r = Math.max(r, Math.hypot(p[0] - d.x, p[1] - d.z)); r += .5; this.D.mete(d.x - r, d.z - r, d.x + r, d.z + r, d); }
  pisa(d, x, z, mar = 0) { // ¿cae (x, z) en la calzada de ese cruce, con margen?
    if (!d.P) return (x - d.x) ** 2 + (z - d.z) ** 2 < (d.r * .96 + mar) ** 2; for (const P of d.P) { let si = true; for (let k = 0; k < P.length && si; k++) { const a = P[k], b = P[(k + 1) % P.length], ex = b[0] - a[0], ez = b[1] - a[1]; if (ex * (z - a[1]) - ez * (x - a[0]) < -mar * Math.hypot(ex, ez)) si = false; } if (si) return true; } return false;
  }
  meteMuro(m) { this.M.mete(m[0], m[1], m[2], m[3], m); }
  // calzadas y aceras que cubren el punto. f(v, i, y, u, ancho, enAcera)
  cubre(x, z, f, mas = 0) {
    for (const q of this.G.en(x, z)) { const v = q.v, i = q.i, p = proy(v, i, x, z); if (p.d > q.w + mas) continue; const t = tin(v, i, x, z); if (t < -1e-4 && (i > 0 || p.tt < -.001) || t > 1.0001 && (i < v.n - 2 || p.tt > 1.001)) continue; const u = p.u, k = clamp(t, 0, 1), W = u < 0 ? lerp(v.pl[i], v.pl[i + 1], k) : lerp(v.pr_[i], v.pr_[i + 1], k), A = u < 0 ? v.al[i] : v.ar[i], d = p.d; if (d > W + A + mas) continue; f(v, i, u, d, W, A); }
  }
  // superficie bajo (x, z) para algo que está a la altura yr
  busca(x, z, yr, o = this.r) {
    let b = null, bp = -1, by = 0, bu = 0, bi = 0, bd = 0, bW = 0, al = 1e9, ay = 0, sub = 0, hay = false; const TOL = 1.3;
    this.cubre(x, z, (v, i, u, d, W, A) => { const ac = d > W + .02, y = alturaVia(v, i, x, z) + (ac && A ? .14 : 0), e = Math.abs(y - yr); if (e > TOL) { if (e < al) { al = e; ay = y; } return; } const p = e < .4 ? 2e4 + (ac ? 0 : 1000) + v.pr - v.id * 1e-7 - d * 1e-9 : 1e4 - e * 1e3; /* a su altura manda la prioridad; si no, la más cercana en altura */ if (p > bp) { bp = p; b = v; by = y; bu = u; bi = i; bd = d; bW = W; } });
    const disco = !b || bd > bW ? this.enDisco(x, z, yr) : null; if (disco) { b = disco.v; bi = disco.i; by = disco.y; const p = proy(b, bi, x, z); bu = p.u; bd = p.d; bW = 99; }
    if (b) { const t = proy(b, bi, x, z).t; o.v = b; o.i = bi; o.y = by; o.u = bu; o.d = bd; o.W = bW; o.off = false; o.tx = b.x[bi + 1] - b.x[bi]; o.tz = b.z[bi + 1] - b.z[bi]; const l = Math.hypot(o.tx, o.tz); o.tx /= l; o.tz /= l; o.s = lerp(b.s[bi], b.s[bi + 1], t); return o; }
    const T = this.dibujo?.(x, z) ?? this.suelo(x, z); o.v = null; o.i = 0; o.u = 0; o.d = 0; o.W = 0; o.off = true; o.tx = 1; o.tz = 0; o.s = 0; o.y = T; // nada a su altura: terreno, o la calzada más cercana si el terreno queda por encima (túnel) o muy por debajo
    if (al < Math.abs(T - yr) && Math.abs(T - yr) > TOL) { o.y = ay; o.off = false; } return o;
  }
  enDisco(x, z, yr) { for (const d of this.D.en(x, z)) { if (!this.pisa(d, x, z)) continue; const b = tramoDe(d.v, Math.min(d.j, d.v.n - 2), x, z); const y = alturaVia(d.v, b, x, z); if (Math.abs(y - yr) < 1.3) return { v: d.v, i: b, y }; } return null; }
  pavimento(x, z, y, no, holg = .15, bajo = 1.6, alto = 1.6) { // ¿hay otra calzada aquí entre y - bajo e y + alto?
    let r = false; this.cubre(x, z, (v, i, u, d, W) => { if (r || v === no || d > W - holg) return; const yo = alturaVia(v, i, x, z); if (yo > y - bajo && yo < y + alto) r = true; }); return r || !!this.enDisco(x, z, y); }
  // terreno encajado con las vías en superficie: taludes donde no hay muro, y siempre por debajo del firme
  suelo(x, z, celda = 4) {
    const T = this.T(x, z), m = this.cs ||= []; let nm = 0; for (const { v, i } of this.G.en(x, z)) { if (v.br[i] === 2) continue; const p = proy(v, i, x, z), d = p.d - (p.u < 0 ? v.pl[i] + v.al[i] : v.pr_[i] + v.ar[i]); if (d > 20) continue; let k = 0; while (k < nm && m[k].v !== v) k++; if (k === nm) { if (!m[nm]) m.push({ v: null, d: 0, y: 0, b: 0, mu: 0 }); nm++; } else if (d >= m[k].d) continue; const o = m[k]; o.v = v; o.d = d; o.y = lerp(v.y[i], v.y[i + 1], p.t); o.b = v.br[i]; o.mu = v.mu[i]; } if (!nm) return T;
    let n = 0, s = 0, tope = 1e9; for (let k = 0; k < nm; k++) { const q = m[k]; if (q.b === 1) { if (q.d < 1.5) tope = Math.min(tope, q.y - CANTO - .5); continue; } if (q.mu === 1 && q.d > 0) continue; const dh = q.y - T; if (q.mu === 2) { tope = Math.min(tope, q.y - .4 + Math.max(0, q.d - 1) * .8); continue; } const w = 1 - sstep(0, 3 + Math.min(17, 1.6 * Math.abs(dh)), q.d), c = 1 / (.25 + Math.max(0, q.d)) ** 2; n += w * dh * c; s += c; if (q.d < celda) tope = Math.min(tope, q.y - .4 * (1 - sstep(.4, celda, q.d)) + Math.max(0, q.d) * .6); }
    return Math.min(T + (s ? n / s : 0), tope); // junto a una calzada manda ella: la hondura de otra vecina ya no le quita la tierra de debajo
  }
}

// Altura del terreno tal como está dibujado (los mismos triángulos). D = { n, off, Y, cor } por hojas de la tesela; nulo donde hay un hueco recortado para una calzada.
export function dibujado(D, fx, fz, L) { // fx, fz en 0..1 dentro de la tesela
  const H = 32, hi = clamp(Math.floor(fx * H), 0, H - 1), hj = clamp(Math.floor(fz * H), 0, H - 1), k = hj * H + hi, n = D.n[k], a = (fx * H - hi) * n, b = (fz * H - hj) * n, i = clamp(Math.floor(a), 0, n - 1), j = clamp(Math.floor(b), 0, n - 1), u = a - i, w = b - j, o = D.off[k]; if (D.cor[o + j * (n + 1) + i]) return null;
  const y = (p, q) => D.Y[o + q * (n + 1) + p]; return u + w <= 1 ? y(i, j) + u * (y(i + 1, j) - y(i, j)) + w * (y(i, j + 1) - y(i, j)) : y(i + 1, j + 1) + (1 - u) * (y(i, j + 1) - y(i + 1, j + 1)) + (1 - w) * (y(i + 1, j) - y(i + 1, j + 1));
}
export const lectorDibujo = (P, de) => (x, z) => { const [a, b] = P.tesela(x, z), D = de(a + '_' + b); if (!D) return null; const [x0, z0] = P.esquina(a, b); return dibujado(D, (x - x0) / P.lado, (z - z0) / P.lado); };
