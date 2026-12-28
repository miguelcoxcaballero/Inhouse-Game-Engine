// Trazado procedural: un anillo de unos 9 km con autovía, avenida, calle y puerto de montaña.
// s = distancia a lo largo del eje (m). u = distancia lateral al eje (m), positiva a la derecha.
import { TAU, clamp, lerp, sstep, makeNoise, rng } from './util.js';
export const DS = 2;
const T = { // sección tipo por sentido: mediana, arcén interior, carril izq., carril der., arcén, aparcamiento, acera
  A: { m: 2.0, is: 1.0, w2: 3.5, w1: 3.5, sh: 2.5, pk: 0, sw: 0, city: 0, aut: 1 },
  C: { m: 0, is: 0, w2: 0, w1: 3.5, sh: 1.3, pk: 0, sw: 0, city: 0, aut: 0 },
  V: { m: 1.6, is: .4, w2: 3.25, w1: 3.35, sh: .3, pk: 2.2, sw: 4.2, city: 1, aut: 0 },
  S: { m: 0, is: 0, w2: 0, w1: 3.4, sh: .3, pk: 2.2, sw: 2.8, city: 1, aut: 0 },
};
export class Road {
  constructor(seed) {
    this.seed = seed; const r = rng(seed), N = this.noise = makeNoise(seed + 11);
    const ph = [...Array(12)].map(() => r() * TAU);
    // tramos por fracción de vuelta
    this.sec = [['A', 0], ['C', .405], ['V', .495], ['S', .605], ['C', .69], ['A', .985]];
    const env = (f, a, b, w = .03) => sstep(a - w, a + w, f) * (1 - sstep(b - w, b + w, f));
    const M = 6000, P = []; const R = 1420;
    for (let i = 0; i < M; i++) {
      const f = i / M, th = f * TAU, L = f * TAU * R;
      let q = R * (1 + .06 * Math.sin(2 * th + ph[0]) + .025 * Math.sin(3 * th + ph[1]) + .013 * Math.sin(5 * th + ph[2]));
      const mt = env(f, .73, .95), ci = env(f, .47, .68);
      q += mt * (34 * Math.sin(L * TAU / 430 + ph[3]) + 9 * Math.sin(L * TAU / 235 + ph[4]) + 22 * Math.sin(L * TAU / 820 + ph[5]));
      q += ci * (17 * Math.sin(L * TAU / 520 + ph[6]) + 4 * Math.sin(L * TAU / 270 + ph[7]));
      P.push([Math.cos(th) * q, Math.sin(th) * q]);
    }
    let len = [0]; for (let i = 0; i < M; i++) { const a = P[i], b = P[(i + 1) % M]; len.push(len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const n = this.n = Math.round(len[M] / DS); this.L = n * DS; const k = len[M] / n;
    const X = this.x = new Float32Array(n), Z = this.z = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++) { const d = i * k; while (len[j + 1] < d) j++; const t = (d - len[j]) / (len[j + 1] - len[j]), a = P[j], b = P[(j + 1) % M]; X[i] = lerp(a[0], b[0], t); Z[i] = lerp(a[1], b[1], t); }
    // tangentes y curvatura (positiva = gira a la derecha)
    const tx = this.tx = new Float32Array(n), tz = this.tz = new Float32Array(n), K = this.k = new Float32Array(n), W = i => (i + n * 4) % n;
    for (let i = 0; i < n; i++) { const a = W(i - 1), b = W(i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
    for (let i = 0; i < n; i++) { const a = W(i - 4), b = W(i + 4); K[i] = Math.asin(clamp(tx[a] * tz[b] - tz[a] * tx[b], -1, 1)) / (8 * DS); }
    // perfil longitudinal: el terreno natural suavizado
    let Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = this.natural(X[i], Z[i]);
    for (let p = 0; p < 3; p++) { const w = 45, Q = new Float32Array(n); let s = 0; for (let j = -w; j <= w; j++) s += Y[W(j)]; for (let i = 0; i < n; i++) { Q[i] = s / (2 * w + 1); s += Y[W(i + w + 1)] - Y[W(i - w)]; } Y = Q; }
    const g = .07 * DS; for (let p = 0; p < 3; p++) { for (let i = 1; i < 2 * n; i++) { const a = W(i - 1), b = W(i); Y[b] = clamp(Y[b], Y[a] - g, Y[a] + g); } for (let i = 2 * n; i > 0; i--) { const a = W(i), b = W(i - 1); Y[b] = clamp(Y[b], Y[a] - g, Y[a] + g); } }
    for (let p = 0; p < 2; p++) { const Q = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = -12; j <= 12; j++) s += Y[W(i + j)]; Q[i] = s / 25; } Y = Q; }
    this.y = Y;
    // secciones
    this.P = []; for (let i = 0; i < n; i++) this.P.push(this._prof(i / n));
    this.city = [.495 * this.L, .69 * this.L];
    // calles laterales de la ciudad
    this.side = []; for (let s = this.city[0] + 70; s < this.city[1] - 40; s += r.range(72, 118)) this.side.push(s);
    // señales de límite por sentido: [s, límite, sentido]
    this.signs = [];
    const add = (f, v, d) => this.signs.push({ s: f * this.L, v, d });
    add(.015, 120, 1); add(.13, 120, 1); add(.27, 120, 1); add(.385, 90, 1); add(.408, 70, 1); add(.478, 50, 1); add(.55, 50, 1); add(.60, 30, 1); add(.70, 60, 1); add(.735, 70, 1); add(.84, 70, 1); add(.95, 70, 1);
    for (const [f, v] of [[.045, 120], [.075, 120], [.18, 120], [.225, 120], [.32, 120], [.43, 70], [.455, 70], [.515, 50], [.578, 50], [.635, 30], [.665, 30], [.77, 70], [.805, 70], [.875, 70], [.915, 70]]) add(f, v, 1); // reiteradas
    add(.99, 80, -1); add(.975, 70, -1); add(.85, 70, -1); add(.715, 50, -1); add(.695, 30, -1); add(.602, 50, -1); add(.485, 70, -1); add(.40, 120, -1); add(.25, 120, -1); add(.1, 120, -1);
  }
  _prof(f) {
    const S = this.sec; let i = S.length - 1; while (i > 0 && f < S[i][1]) i--;
    const cur = T[S[i][0]]; let o = { ...cur };
    const nx = S[(i + 1) % S.length], nf = i + 1 < S.length ? nx[1] : 1.0001, b = T[nx[0]], w = cur.city ? .020 : nx[0] === 'S' ? .009 : .034;
    if (f > nf - w && nx[0] !== S[i][0]) { // dos fases: un carril que se acaba lo hace con el derecho recto, y luego la calzada se junta (al abrirse, al revés)
      const t = (f - nf + w) / w, t1 = sstep(0, .5, t), t2 = sstep(.5, 1, t), cierra = cur.w2 > b.w2;
      for (const k in o) o[k] = lerp(cur[k], b[k], cierra ? t2 : t1);
      if (cierra) { o.w2 = lerp(cur.w2, 0, t1); o.m = lerp(cur.m + cur.w2 * t1, b.m, t2); }
      else if (b.w2 > cur.w2) { o.w2 = lerp(0, b.w2, t2); o.m = lerp(cur.m, b.m + b.w2 * (1 - t2), t1); }
    }
    o.kind = S[i][0]; o.inner = o.m + o.is; o.div = o.inner + o.w2; o.edge = o.div + o.w1; o.pave = o.edge + o.sh + o.pk; o.out = o.pave + o.sw; return o;
  }
  natural(x, z) {
    const N = this.noise, r = Math.hypot(x, z), th = (Math.atan2(z, x) / TAU + 1) % 1;
    const c = Math.exp(-(((th - .59) / .10) ** 2)) * (1 - sstep(1900, 2600, r));
    const mt = Math.exp(-(((th - .84) / .11) ** 2));
    let h = 14 * N.fbm(x / 900, z / 900, 3) + 5 * N.fbm(x / 210 + 9, z / 210, 3);
    h += mt * sstep(500, 1500, r) * 150 * N.ridge(x / 900 + 3, z / 900, 5);
    h += sstep(1750, 3700, r) * (170 + 470 * N.ridge(x / 1900 + 7, z / 1900 + 2, 5)) * (1 - .55 * c);
    h += (1 - sstep(300, 1050, r)) * 95 * N.ridge(x / 700, z / 700 + 4, 5);
    return lerp(h, h * .15, c);
  }
  wrap(s) { s %= this.L; return s < 0 ? s + this.L : s; }
  idx(s) { return Math.floor(this.wrap(s) / DS) % this.n; }
  prof(s) { return this.P[this.idx(s)]; }
  delta(a, b) { let d = this.wrap(b - a); return d > this.L / 2 ? d - this.L : d; } // de a hasta b con signo
  at(s, u = 0) { // punto en el mundo
    s = this.wrap(s); const i = Math.floor(s / DS) % this.n, j = (i + 1) % this.n, t = s / DS - Math.floor(s / DS);
    let tx = lerp(this.tx[i], this.tx[j], t), tz = lerp(this.tz[i], this.tz[j], t); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    return { x: lerp(this.x[i], this.x[j], t) - tz * u, z: lerp(this.z[i], this.z[j], t) + tx * u, y: lerp(this.y[i], this.y[j], t), tx, tz, k: this.k[i], grade: (this.y[j] - this.y[i]) / DS };
  }
  laneU(s, lane, dir = 1) { const p = this.prof(s); const c = p.div + p.w1 / 2; return dir * (lane === 1 && p.w2 > .05 ? Math.min(c, p.inner + Math.max(p.w2, Math.min(p.w1, 3.5) - .1) / 2) : c); } // el carril izquierdo que se acaba sigue su borde hasta juntarse con el derecho
  project(x, z, hint = -1) { // (x,z) -> s,u,d
    let bi = 0, bd = 1e18; const n = this.n, X = this.x, Z = this.z;
    if (hint < 0) { for (let i = 0; i < n; i += 24) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } } hint = bi; }
    bd = 1e18; for (let k = -26; k <= 26; k++) { const i = (hint + k + n) % n, d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    const dx = x - X[bi], dz = z - Z[bi], a = dx * this.tx[bi] + dz * this.tz[bi], u = -dx * this.tz[bi] + dz * this.tx[bi];
    return { i: bi, s: this.wrap(bi * DS + a), u, d: Math.sqrt(bd) };
  }
  isSide(s, margin = 0) { for (const q of this.side) if (Math.abs(s - q) < 4.2 + margin) return true; return false; }
  // altura del terreno ya encajado con la carretera
  ground(x, z, q) {
    q = q || this.project(x, z); const P = this.P[q.i], o = P.out + 1, n = this.natural(x, z); const a = Math.abs(q.u), d = Math.max(q.d, a) - o, y = this.y[q.i];
    if (d <= 0) return y; const w = lerp(28 + Math.abs(n - y) * 1.6, 130, P.city); return lerp(y - .12 * Math.min(d, 1) * (1 - P.city), n, sstep(0, w, d));
  }
  // altura de rodadura (calzada, bordillo, cuneta)
  surface(x, z, hint) {
    const q = this.project(x, z, hint), P = this.P[q.i], a = Math.abs(q.u), g = this.at(q.s, q.u); let y = g.y, off = false;
    if (a > P.out + 1 || q.d > a + 3) { y = this.ground(x, z, q); off = true; } else if (P.sw > .5 && a > P.pave && !this.isSide(q.s)) y += .14; else if (a > P.edge + P.sh + .6 && P.city < .5) off = true;
    return { y, off, ...q, P, grade: g.grade, tx: g.tx, tz: g.tz };
  }
}
