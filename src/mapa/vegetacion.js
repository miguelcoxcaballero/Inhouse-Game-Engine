// Dibuja lo que siembra plantas.js alrededor de la cámara, con las especies, niveles de detalle e impostores del circuito.
import * as THREE from 'three';
import { Vegetacion, DE_CALLE } from '../mundo/plantas.js';
import { ESPECIES, CEL, matas } from './plantas.js';
import { clamp } from '../util.js';
const SUB = 8, LILA = ESPECIES.indexOf('jacaranda'); // flor de adelfa teñida de lila
export class VegetacionMapa extends Vegetacion {
  constructor(red, base, escena, cal) { super(Object.assign(red, { seed: 7, L: 1 }), escena, cal); this.base = base; this.red = red; this.Z = new Map(); this.H = new Map(); this.f = 0; }
  especies() { return { ...super.especies(), ...DE_CALLE }; }
  sembrar() { for (const t of Object.values(this.tipos)) { t.M = t.C = t.P = new Float32Array(0); } }
  zona(id, P, uso) { const [tx, ty] = id.split('_').map(Number), [x0, z0] = this.base.P.esquina(tx, ty), L = this.base.L, S = Array.from({ length: SUB * SUB }, () => []); for (let i = 0; i < P.length; i += 7) S[clamp(Math.floor(P[i + 3] / L * SUB), 0, SUB - 1) * SUB + clamp(Math.floor(P[i + 1] / L * SUB), 0, SUB - 1)].push(i); this.Z.set(id, { P, uso, x0, z0, S: S.map((l, k) => ({ l, x: x0 + (k % SUB + .5) * L / SUB, z: z0 + (Math.floor(k / SUB) + .5) * L / SUB })) }); this.H.clear(); this.ult.set(1e9, 0, 0); }
  quita(id) { if (this.Z.delete(id)) this.H.clear(), this.ult.set(1e9, 0, 0); }
  uso(X, Z) { const [a, b] = this.base.P.tesela(X, Z), t = this.Z.get(a + '_' + b); return t ? t.uso[clamp(Math.floor((Z - t.z0) / this.base.L * 256), 0, 255) * 256 + clamp(Math.floor((X - t.x0) / this.base.L * 256), 0, 255)] : 1; }
  mata(i, j) { const k = i + '_' + j; let q = this.H.get(k); if (q) return q; if (this.H.size > 400) this.H.delete(this.H.keys().next().value); q = matas(this.red.sup, (x, z) => this.uso(x, z), this.red.noise, i, j); this.H.set(k, q); return q; }
  actualizar(p, s, forzar) {
    const X = p.x + this.red.ox, Zz = p.z + this.red.oz; if (!forzar && !this.ult.y && Math.hypot(X - this.ult.x, Zz - this.ult.z) < 9 && this.oo === this.red.ox + this.red.oz * 3) return; this.ult.set(X, 0, Zz); this.oo = this.red.ox + this.red.oz * 3;
    const T = ESPECIES.map(k => this.tipos[k]), cu = T.map(() => [0, 0, 0]), D = T.map(t => t.d.map(v => v * v)), F = []; for (const z of this.Z.values()) for (const q of z.S) if (q.l.length) { const d = Math.hypot(q.x - X, q.z - Zz); if (d < 2700) F.push([d, z, q]); } F.sort((a, b) => a[0] - b[0]);
    for (const [, z, q] of F) { const P = z.P, bx = z.x0 - this.red.ox, bz = z.z0 - this.red.oz; for (const i of q.l) { const k = P[i], x = P[i + 1] + bx, zz = P[i + 3] + bz, dx = x - p.x, dz = zz - p.z, d = dx * dx + dz * dz, e = D[k]; let l = d < e[0] ? 0 : d < e[1] ? 1 : d < e[2] ? 2 : -1; if (l < 0) continue; const t = T[k], c = cu[k]; if (l === 0 && c[0] >= t.b[0].max) l = 1; const o = t.b[l]; if (c[l] >= o.max) continue; const n = c[l]++, A = o.A, B = o.B, a = n * 16, E = P[i + 4], g = P[i + 5], co = Math.cos(g) * E, si = Math.sin(g) * E, w = P[i + 6]; A[a] = co; A[a + 1] = 0; A[a + 2] = -si; A[a + 3] = 0; A[a + 4] = 0; A[a + 5] = E * (1 + .12 * Math.sin(g * 5)); A[a + 6] = 0; A[a + 7] = 0; A[a + 8] = si; A[a + 9] = 0; A[a + 10] = co; A[a + 11] = 0; A[a + 12] = x; A[a + 13] = P[i + 2]; A[a + 14] = zz; A[a + 15] = 1; B[n * 3] = B[n * 3 + 1] = w; B[n * 3 + 2] = w * (.9 + .1 * Math.cos(g * 3)); if (k === LILA) { B[n * 3] *= .62; B[n * 3 + 1] *= .66; B[n * 3 + 2] *= 1.55; } } }
    T.forEach((t, k) => t.b.forEach((b, l) => this.reparte(b, cu[k][l], p)));
    const n = [0, 0, 0], R = Math.min(5, this.cal.hierba); if (R) { const i0 = Math.floor(X / CEL), j0 = Math.floor(Zz / CEL); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > (R + .5) ** 2) continue; this.mata(i0 + i, j0 + j).forEach((q, t) => { const o = this.hie[t], A = o.instanceMatrix.array, B = o.instanceColor.array; for (let k = 0; k < q.length && n[t] < o.instanceMatrix.count; k += 9) { const a = n[t] * 16, e = q[k + 3], co = Math.cos(q[k + 5]) * e, si = Math.sin(q[k + 5]) * e; A[a] = co; A[a + 1] = 0; A[a + 2] = -si; A[a + 3] = 0; A[a + 4] = 0; A[a + 5] = q[k + 4]; A[a + 6] = 0; A[a + 7] = 0; A[a + 8] = si; A[a + 9] = 0; A[a + 10] = co; A[a + 11] = 0; A[a + 12] = q[k] - this.red.ox; A[a + 13] = q[k + 1]; A[a + 14] = q[k + 2] - this.red.oz; A[a + 15] = 1; B.set([q[k + 6], q[k + 7], q[k + 8]], n[t] * 3); n[t]++; } }); } }
    this.hie.forEach((o, t) => { o.count = n[t]; o.visible = n[t] > 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; });
  }
}
