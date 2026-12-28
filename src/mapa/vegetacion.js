// Dibuja lo que siembra plantas.js alrededor de la cámara, con las especies, niveles de detalle e impostores del circuito.
import * as THREE from 'three';
import { Vegetacion, DE_CALLE } from '../mundo/plantas.js';
import { ESPECIES, CEL, matas } from './plantas.js';
import { clamp } from '../util.js';
const SUB = 8, LILA = ESPECIES.indexOf('jacaranda'); // flor de adelfa teñida de lila
export class VegetacionMapa extends Vegetacion {
  constructor(red, base, escena, cal) { super(Object.assign(red, { seed: 7, L: 1 }), escena, cal); this.base = base; this.red = red; this.cerca = 130 * cal.lod + 255; this.Z = new Map(); this.H = new Map(); this.f = 0; }
  especies() { return { ...super.especies(), ...DE_CALLE }; }
  sembrar() { for (const t of Object.values(this.tipos)) { t.M = t.C = t.P = new Float32Array(0); } }
  zona(id, P, uso) { const [tx, ty] = id.split('_').map(Number), [x0, z0] = this.base.P.esquina(tx, ty), L = this.base.L, S = Array.from({ length: SUB * SUB }, () => []); for (let i = 0; i < P.length; i += 7) S[clamp(Math.floor(P[i + 3] / L * SUB), 0, SUB - 1) * SUB + clamp(Math.floor(P[i + 1] / L * SUB), 0, SUB - 1)].push(i); this.Z.set(id, { P, uso, x0, z0, S: S.map((l, k) => ({ l, x: x0 + (k % SUB + .5) * L / SUB, z: z0 + (Math.floor(k / SUB) + .5) * L / SUB })) }); this.H.clear(); this.ult.set(1e9, 0, 0); this.ultL = null; }
  quita(id) { if (this.Z.delete(id)) this.H.clear(), this.ult.set(1e9, 0, 0), this.ultL = null; }
  uso(X, Z) { const [a, b] = this.base.P.tesela(X, Z), t = this.Z.get(a + '_' + b); return t ? t.uso[clamp(Math.floor((Z - t.z0) / this.base.L * 256), 0, 255) * 256 + clamp(Math.floor((X - t.x0) / this.base.L * 256), 0, 255)] : 1; }
  mata(i, j) { const k = i + '_' + j; let q = this.H.get(k); if (q) return q; if (this.H.size > 400) this.H.delete(this.H.keys().next().value); q = matas(this.red.sup, (x, z) => this.uso(x, z), this.red.noise, i, j); this.H.set(k, q); return q; }
  // una planta de la tesela z en el sitio n de los vectores A (matriz) y B (tono)
  pinta(A, B, n, z, P, i, t, placa) {
    const a = n * 16, E = P[i + 4], g = P[i + 5], co = Math.cos(g) * E, si = Math.sin(g) * E, w = P[i + 6], I = (t.e.inc ?? .02) * E, T = t.tin; A[a] = co; A[a + 1] = 0; A[a + 2] = -si; A[a + 3] = 0; A[a + 4] = I * Math.sin(g * 7); A[a + 5] = E * (1 + .12 * Math.sin(g * 5)); A[a + 6] = I * Math.cos(g * 13); A[a + 7] = 0; A[a + 8] = si; A[a + 9] = 0; A[a + 10] = co; A[a + 11] = 0; A[a + 12] = P[i + 1] + z.x0 - this.red.ox; A[a + 13] = P[i + 2]; A[a + 14] = P[i + 3] + z.z0 - this.red.oz; A[a + 15] = 1;
    B[n * 3] = w * T[0] * (1 + .09 * Math.sin(g * 11)); B[n * 3 + 1] = w * T[1]; B[n * 3 + 2] = w * T[2] * (.9 + .1 * Math.cos(g * 3)); if (placa) { A[a + 4] = A[a + 6] = 0; A[a + 5] = 1; } /* la placa saca la altura y la inclinación del giro */ if (P[i] === LILA) { B[n * 3] *= .62; B[n * 3 + 1] *= .66; B[n * 3 + 2] *= 1.55; }
  }
  // Árboles lejanos: se eligen cada 60 m y a trozos de medio milisegundo, en vectores aparte que se cambian de golpe al acabar. `cerca`: hasta dónde llegan los cuadros que se reparten cada 9 m: la malla más lejana, medio cuadro y lo que se recorre mientras tanto
  *lejanos(X, Z) {
    const T = ESPECIES.map(k => this.tipos[k]), F = [], cer = [], n = T.map(() => 0), k = Math.min(1, (this.kd || 1) * 1.2); for (const z of this.Z.values()) for (const q of z.S) if (q.l.length) { const d = Math.hypot(q.x - X, q.z - Z); if (d < this.cerca) cer.push([z, q]); else if (d < 2700) F.push([d, z, q]); } F.sort((a, b) => a[0] - b[0]);
    let c = 0; for (const [, z, q] of F) { const P = z.P; for (const i of q.l) { const e = P[i], t = T[e]; if (!t.arb) continue; const b = t.b[2]; if (n[e] >= b.max * .8 * k) continue; b.FA ||= new Float32Array(b.max * 16); b.FB ||= new Float32Array(b.max * 3); this.pinta(b.FA, b.FB, n[e]++, z, P, i, t, true); if (++c % 1500 === 0) yield; } }
    T.forEach((t, e) => { const b = t.b[2]; b.fijas = n[e]; if (n[e]) { b.A.set(b.FA.subarray(0, n[e] * 16)); b.B.set(b.FB.subarray(0, n[e] * 3)); } }); this.cer = cer; this.todo = true;
  }
  actualizar(p, s, forzar) {
    const X = p.x + this.red.ox, Zz = p.z + this.red.oz, O = this.red.ox + this.red.oz * 3, nuevo = forzar || !this.cer || this.oo !== O; if (nuevo || !this.ultL || !this.gen && Math.hypot(X - this.ultL[0], Zz - this.ultL[1]) > 60) { this.gen = this.lejanos(X, Zz); this.ultL = [X, Zz]; if (nuevo) while (!this.gen.next().done); }
    if (this.gen && (nuevo || this.gen.next().done)) this.gen = null; if (!nuevo && !this.todo && !this.ult.y && Math.hypot(X - this.ult.x, Zz - this.ult.z) < 9) return; this.ult.set(X, 0, Zz); this.oo = O; const todo = this.todo; this.todo = false;
    const T = ESPECIES.map(k => this.tipos[k]), cu = T.map(t => [0, 0, t.b[2].fijas || 0]), D = T.map(t => t.d.map(v => v * v)), K = T.map(() => []);
    const pon = (k, z, i, l) => { const t = T[k], b = t.b[l]; if (cu[k][l] < b.max) this.pinta(b.A, b.B, cu[k][l]++, z, z.P, i, t, l === 2); }; for (const [z, q] of this.cer) { const dq = Math.hypot(q.x - X, q.z - Zz); if (dq > this.cerca + 240) continue; const P = z.P, bx = z.x0 - X, bz = z.z0 - Zz; for (const i of q.l) { const k = P[i], dx = P[i + 1] + bx, dz = P[i + 3] + bz, d = dx * dx + dz * dz, e = D[k]; if (d < e[1]) K[k].push([d, i, z]); else if (d < e[2]) pon(k, z, i, 2); } }
    T.forEach((t, k) => { const L = K[k]; L.sort((a, b) => a[0] - b[0]); const [m, de] = this.borde(t, L, t.d[1], q => Math.sqrt(q[0])); for (let j = 0; j < L.length; j++) { const [d, i, z] = L[j]; if (j < m) pon(k, z, i, d < D[k][0] && j < t.tope[0] ? 0 : 1); if (j >= m || Math.sqrt(d) > de) pon(k, z, i, 2); } });
    T.forEach((t, k) => { this.reparte(t.b[0], cu[k][0], p); this.reparte(t.b[1], cu[k][1], p); this.sube(t.b[2].S[0], cu[k][2], todo ? 0 : t.b[2].fijas || 0); });
    const n = [0, 0, 0], R = Math.min(5, Math.round(this.cal.hierba * Math.min(1, .3 + .7 * (this.kd || 1)))); if (R) { const i0 = Math.floor(X / CEL), j0 = Math.floor(Zz / CEL); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > (R + .5) ** 2) continue; this.mata(i0 + i, j0 + j).forEach((q, t) => { const o = this.hie[t], A = o.instanceMatrix.array, B = o.instanceColor.array; for (let k = 0; k < q.length && n[t] < o.instanceMatrix.count; k += 9) { const a = n[t] * 16, e = q[k + 3], co = Math.cos(q[k + 5]) * e, si = Math.sin(q[k + 5]) * e; A[a] = co; A[a + 1] = 0; A[a + 2] = -si; A[a + 3] = 0; A[a + 4] = 0; A[a + 5] = q[k + 4]; A[a + 6] = 0; A[a + 7] = 0; A[a + 8] = si; A[a + 9] = 0; A[a + 10] = co; A[a + 11] = 0; A[a + 12] = q[k] - this.red.ox; A[a + 13] = q[k + 1]; A[a + 14] = q[k + 2] - this.red.oz; A[a + 15] = 1; B.set([q[k + 6], q[k + 7], q[k + 8]], n[t] * 3); n[t]++; } }); } }
    this.hie.forEach((o, t) => this.sube([o], n[t]));
  }
}
