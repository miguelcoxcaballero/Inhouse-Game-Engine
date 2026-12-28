// Cámara 360 vista desde arriba, hecha SOLO con las imágenes de las dos cámaras y el GPS con ruido.
// Cada imagen se extiende sobre el suelo (plano) y se guarda en un mosaico fijo al mundo; el coche se mueve por encima. Lo que
// ninguna cámara ve ahora es memoria de lo que vieron antes, y lo que nunca han visto queda vacío.
// Ejes del coche: X hacia delante, Y a la derecha, en metros. h: rumbo propio, crece al girar a la derecha.
const LADO = 640, C = .04, M = LADO - 1; // 640 casillas de 4 cm: 25,6 m de lado
const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), lim = (x, a, b) => x < a ? a : x > b ? b : x;
const mod = i => ((i % LADO) + LADO) % LADO;
export class Mosaico {
  constructor(cams) { // cams: { del, tras } con w, h, f y pos, como las recibe el piloto
    this.c = {}; for (const k of ['del', 'tras']) { const c = cams[k]; this.c[k] = { w: c.w, h: c.h, f: c.f, H: c.pos[1], X0: c.pos[2], atras: k === 'tras' }; }
    const n = LADO * LADO; this.P = new Uint8ClampedArray(n * 3); this.G = new Float32Array(n); /* claridad, para casar imágenes */ this.Q = new Float32Array(n); /* píxeles por casilla cuando se vio; 0 = nunca */ this.T = new Float32Array(n); this.limpia();
  }
  limpia() { this.x = 0; this.y = 0; this.h = 0; this.v = 0; this.r = 0; this.t = null; this.sen = 1; this.hG = null; this.edadG = 9; this.Q.fill(0); this.i0 = this.j0 = null; this.casa = { n: 0, mal: 0, d: 0 }; this.n = { del: 0, tras: 0 }; }
  avanza(t) { // lleva la postura hasta el instante t con la velocidad y el giro estimados
    if (this.t === null) { this.t = t; return; } const dt = lim(t - this.t, 0, .5); if (!dt) return; this.t = t; const m = this.h + this.r * dt / 2, d = this.v * dt; this.x += d * Math.cos(m); this.y += d * Math.sin(m); this.h += this.r * dt; this.edadG += dt; this.vacia();
  }
  gps(d) { // velocidad sin signo y rumbo de la marcha, con 150 ms de retraso; marcha atrás, el rumbo sale al revés
    if (d.rumbo !== null && d.rumbo !== undefined && d.v > .6) { const e = this.hG === null ? 0 : wrap(d.rumbo - (this.h + this.hG)); if (this.hG !== null) { const at = Math.abs(e) > 2; this.sen = at ? -1 : 1; } const q = wrap(d.rumbo - this.h - (this.sen < 0 ? Math.PI : 0)); this.hG = this.hG === null ? q : this.hG + wrap(q - this.hG) * .05; }
    if (d.v < .25) { this.v *= .5; if (d.v < .12) this.r *= .5; } const v = this.sen * d.v, k = this.casa.n > 3 ? .12 : .6; if (Math.abs(v - this.v) > 4 || this.edadG > 2) this.v = v; else this.v += (v - this.v) * k; this.edadG = 0;
  }
  vacia() { // las casillas que quedan fuera al moverse se reutilizan para lo que viene
    const i = Math.floor(this.x / C) - LADO / 2, j = Math.floor(this.y / C) - LADO / 2, Q = this.Q; if (this.i0 === null || Math.abs(i - this.i0) >= LADO || Math.abs(j - this.j0) >= LADO) { Q.fill(0); this.i0 = i; this.j0 = j; return; }
    const col = a => { const c = mod(a); for (let b = 0; b < LADO; b++) Q[b * LADO + c] = 0; }, fil = b => { const c = mod(b) * LADO; Q.fill(0, c, c + LADO); };
    while (this.i0 < i) { col(this.i0); this.i0++; } while (this.i0 > i) { this.i0--; col(this.i0); } while (this.j0 < j) { fil(this.j0); this.j0++; } while (this.j0 > j) { this.j0--; fil(this.j0); }
  }
  // px: RGBA con la fila 0 arriba; fila0: primera fila que trae (se puede mandar solo la mitad de abajo). quita: cajas [x0,y0,x1,y1] de vehículos, que se dibujan pero no valen para casar el suelo porque se mueven
  imagen(cual, t, px, fila0 = 0, quita = []) {
    this.avanza(t); this.n[cual]++; if (cual === 'del' && Math.abs(this.v) > .05) this.casar(px, fila0, quita); this.extiende(cual, px, fila0, quita);
  }
  // Odometría visual: corrige la postura para que el suelo nuevo caiga sobre el ya guardado
  casar(px, fila0, quita) {
    const c = this.c.del, { w, h, f } = c, G = this.G, Q = this.Q, T = this.T, S = this.S_ ||= new Float32Array(6000); let n = 0;
    for (let d = 3.6; d < 9.4; d += .11) for (let Y = -Math.min(3.6, d * .62); Y <= Math.min(3.6, d * .62) && n < 1990; Y += .13) { const u = w / 2 + f * Y / d, v = h / 2 + f * c.H / d; if (v > h - 2 || u < 1 || u > w - 2 || tapa(quita, u, v)) continue; const k = (((v | 0) - fila0) * w + (u | 0)) * 4; S[n * 3] = c.X0 + d; S[n * 3 + 1] = Y; S[n * 3 + 2] = px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11; n++; }
    let dx = 0, dy = 0, dh = 0, bien = 0; const dt = .05;
    for (let it = 0; it < 4; it++) {
      const ch = Math.cos(this.h + dh), sh = Math.sin(this.h + dh), px0 = this.x + dx, py0 = this.y + dy; let m = 0, sR = 0; const J = this.J_ ||= new Float32Array(10000);
      for (let i = 0; i < n; i++) { const X = S[i * 3], Y = S[i * 3 + 1], wx = (px0 + X * ch - Y * sh) / C - .5, wy = (py0 + X * sh + Y * ch) / C - .5, a = Math.floor(wx), b = Math.floor(wy), fa = wx - a, fb = wy - b, a0 = mod(a), b0 = mod(b) * LADO, A1 = a0 + 1 === LADO ? 0 : a0 + 1, B1 = mod(b + 1) * LADO; if (!Q[b0 + a0] || !Q[b0 + A1] || !Q[B1 + a0] || !Q[B1 + A1] || this.t - T[b0 + a0] > 4) continue;
        const g0 = G[b0 + a0], g1 = G[b0 + A1], g2 = G[B1 + a0], g3 = G[B1 + A1], val = (g0 * (1 - fa) + g1 * fa) * (1 - fb) + (g2 * (1 - fa) + g3 * fa) * fb, gx = ((g1 - g0) * (1 - fb) + (g3 - g2) * fb) / C, gy = ((g2 - g0) * (1 - fa) + (g3 - g1) * fa) / C, e = S[i * 3 + 2] - val; J[m * 5] = gx; J[m * 5 + 1] = gy; J[m * 5 + 2] = gx * (-X * sh - Y * ch) + gy * (X * ch - Y * sh); J[m * 5 + 3] = e; m++; sR += e; }
      bien = m; if (m < 250) break; const med = sR / m; let sA = 0; for (let i = 0; i < m; i++) sA += Math.abs(J[i * 5 + 3] - med); const s = Math.max(2, sA / m * 1.4);
      // mínimos cuadrados con peso robusto y un tirón suave hacia lo que ya decían la velocidad y el giro
      const l = 1 / (s * s); let a = 1 / .06 ** 2, b = 0, cc = 0, d = 1 / .035 ** 2, e = 0, g = 1 / .012 ** 2, r0 = -dx * a, r1 = -dy * d, r2 = -dh * g; const red = Math.min(1, 160 / m); // los puntos vecinos no son independientes
      for (let i = 0; i < m; i++) { const x = J[i * 5], y = J[i * 5 + 1], z = J[i * 5 + 2], q = J[i * 5 + 3] - med, p = l * red * (Math.abs(q) > s ? s / Math.abs(q) : 1); a += p * x * x; b += p * x * y; cc += p * x * z; d += p * y * y; e += p * y * z; g += p * z * z; r0 += p * x * q; r1 += p * y * q; r2 += p * z * q; }
      const D = a * (d * g - e * e) - b * (b * g - e * cc) + cc * (b * e - d * cc); if (!(Math.abs(D) > 1e-9)) break; const sx = (r0 * (d * g - e * e) - b * (r1 * g - e * r2) + cc * (r1 * e - d * r2)) / D, sy = (a * (r1 * g - e * r2) - r0 * (b * g - e * cc) + cc * (b * r2 - r1 * cc)) / D, sz = (a * (d * r2 - r1 * e) - b * (b * r2 - r1 * cc) + r0 * (b * e - d * cc)) / D;
      dx += sx; dy += sy; dh += sz; if (Math.abs(sx) + Math.abs(sy) < .002 && Math.abs(sz) < 2e-4) break;
    }
    const pasa = bien >= 250 && Math.hypot(dx, dy) < .3 && Math.abs(dh) < .05; if (!pasa) { this.casa.mal++; this.casa.n = 0; return; } const tI = Math.max(.03, this.tI === undefined ? dt : this.t - this.tI); this.tI = this.t; if (tI < .6) { const ch = Math.cos(this.h), sh = Math.sin(this.h); this.v = lim(this.v + (dx * ch + dy * sh) / tI * .35, -12, 60); this.r = lim(this.r + dh / tI * .35, -1.2, 1.2); } this.x += dx; this.y += dy; this.h += dh; this.casa.n++; this.casa.d = Math.hypot(dx, dy); this.vacia();
  }
  extiende(cual, px, fila0, quita) { // un vehículo se guarda ya «viejo»: se ve, pero ni sirve para casar ni deja estela al irse
    const c = this.c[cual], { w, h, f, H, X0 } = c, s = c.atras ? -1 : 1, ch = Math.cos(this.h), sh = Math.sin(this.h), P = this.P, Q = this.Q, G = this.G, T = this.T, dmin = f * H / (h / 2 - 1.5), dmax = c.atras ? 7.5 : 11.5, ta = (w / 2 - 2) / f, t = this.t, Ym = Math.min(9.5, dmax * ta);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [d, y] of [[dmin, dmin * ta], [dmin, -dmin * ta], [dmax, Ym], [dmax, -Ym]]) { const X = X0 + s * d, wx = (this.x + X * ch - y * sh) / C, wy = (this.y + X * sh + y * ch) / C; a0 = Math.min(a0, wx); a1 = Math.max(a1, wx); b0 = Math.min(b0, wy); b1 = Math.max(b1, wy); }
    a0 = Math.max(Math.floor(a0), this.i0); b0 = Math.max(Math.floor(b0), this.j0); a1 = Math.min(Math.ceil(a1), this.i0 + LADO - 1); b1 = Math.min(Math.ceil(b1), this.j0 + LADO - 1);
    for (let b = b0; b <= b1; b++) { const wy = (b + .5) * C - this.y, B = mod(b) * LADO; for (let a = a0; a <= a1; a++) {
      const wx = (a + .5) * C - this.x, d = s * (wx * ch + wy * sh - X0); if (d < dmin || d > dmax) continue; const Y = -wx * sh + wy * ch, u = w / 2 + s * f * Y / d; if (u < 1.5 || u > w - 2.5) continue; const v = h / 2 + f * H / d, k = B + mod(a), q = Math.min(1, f * Math.min(1, H / d) / d * C), q0 = Q[k];
      // manda la vista más nítida; la guardada pierde fuerza con el tiempo para que lo de ahora acabe entrando
      let p = 1; if (q0) { const z = q0 * Math.exp(-(t - T[k]) / 1.6); if (q < z * .55) continue; p = q >= z ? .75 : .3; }
      const ui = u - .5, vi = v - .5, x0 = ui | 0, y0 = Math.min(vi | 0, h - 2), fx = ui - x0, fy = lim(vi - y0, 0, 1), o = ((y0 - fila0) * w + x0) * 4, o2 = o + w * 4, w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy; if (o < 0) continue;
      const R = px[o] * w0 + px[o + 4] * w1 + px[o2] * w2 + px[o2 + 4] * w3, V = px[o + 1] * w0 + px[o + 5] * w1 + px[o2 + 1] * w2 + px[o2 + 5] * w3, A = px[o + 2] * w0 + px[o + 6] * w1 + px[o2 + 2] * w2 + px[o2 + 6] * w3, K = k * 3; P[K] += (R - P[K]) * p; P[K + 1] += (V - P[K + 1]) * p; P[K + 2] += (A - P[K + 2]) * p; G[k] = P[K] * .3 + P[K + 1] * .59 + P[K + 2] * .11; Q[k] = Math.max(q, q0 * .6); T[k] = quita.length && tapa(quita, u, v) ? t - 5 : t;
    } }
  }
  // dibuja en o (RGBA, W×H) lo que hay alrededor: X de arriba a abajo desde Xm, Y de izquierda a derecha, k metros por píxel
  pinta(o, W, H, Xm, k, t = this.t) {
    const dt = lim(t - this.t, 0, .3), h = this.h + this.r * dt, m = this.h + this.r * dt / 2, x = this.x + this.v * dt * Math.cos(m), y = this.y + this.v * dt * Math.sin(m), ch = Math.cos(h), sh = Math.sin(h), P = this.P, Q = this.Q, i0 = this.i0, j0 = this.j0; let vis = 0;
    for (let j = 0; j < H; j++) { const X = Xm - (j + .5) * k; for (let i = 0; i < W; i++) { const Y = (i + .5 - W / 2) * k, wx = (x + X * ch - Y * sh) / C - .5, wy = (y + X * sh + Y * ch) / C - .5, a = Math.floor(wx), b = Math.floor(wy), q = (j * W + i) * 4; if (i0 === null || a < i0 || b < j0 || a >= i0 + LADO - 1 || b >= j0 + LADO - 1) { hueco(o, q, i, j); continue; }
      const A = mod(a), B = mod(b) * LADO, A1 = A === M ? 0 : A + 1, B1 = B === M * LADO ? 0 : B + LADO, k0 = B + A, k1 = B + A1, k2 = B1 + A, k3 = B1 + A1, fa = wx - a, fb = wy - b; let w0 = Q[k0] ? (1 - fa) * (1 - fb) : 0, w1 = Q[k1] ? fa * (1 - fb) : 0, w2 = Q[k2] ? (1 - fa) * fb : 0, w3 = Q[k3] ? fa * fb : 0; const s = w0 + w1 + w2 + w3; if (s < .35) { hueco(o, q, i, j); continue; } vis++; w0 /= s; w1 /= s; w2 /= s; w3 /= s;
      for (let c = 0; c < 3; c++) o[q + c] = P[k0 * 3 + c] * w0 + P[k1 * 3 + c] * w1 + P[k2 * 3 + c] * w2 + P[k3 * 3 + c] * w3; o[q + 3] = 255; } }
    return vis / (W * H);
  }
}
const hueco = (o, q, i, j) => { const c = (i + j) % 14 < 2 ? 46 : 33; o[q] = c; o[q + 1] = c + 2; o[q + 2] = c + 5; o[q + 3] = 255; }; // sin datos
const tapa = (L, u, v) => { for (const [x0, y0, x1, y1] of L) if (u > x0 && u < x1 && v > y0 && v < y1) return true; return false; };
