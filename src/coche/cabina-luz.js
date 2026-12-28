// Luz de ventanillas para las piezas que se mueven: rejilla de ocupación del habitáculo y rayos fijos por vértice. Lo fijo la trae ya calculada en el GLB.
import * as THREE from 'three';
import { clamp, lerp } from '../util.js';
import { F } from './forma.js';
const V3 = THREE.Vector3;
const anchoEn = (y, z, a = .1, b = 1.05) => { for (let i = 0; i < 15; i++) { const m = (a + b) / 2; if (F(m, y, z) > 0) b = m; else a = m; } return a; };
// --- luz de ventanillas: rejilla de ocupación y rayos fijos
const C = .03, X0 = -.93, Y0 = .15, Z0 = -1.95, NX = 62, NY = 45, NZ = 108;
export class Horno {
  constructor() {
    const G = this.G = new Uint8Array(NX * NY * NZ); // 0 libre, 1 sólido, 2 cielo, 3 chapa
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) { const y = Y0 + (j + .5) * C, z = Z0 + (k + .5) * C, w = z > 1.25 || z < -1.75 || F(0, y, z) > 0 ? 0 : anchoEn(y, z, 0, .95), abre = ax => y < .945 ? 0 : z > .23 ? (y > 1.0 - Math.max(0, z - .8) || ax < .6) && !(ax > lerp(.60, .80, clamp((z - .25) / .6, 0, 1)) - .03 && ax < lerp(.66, .86, clamp((z - .25) / .6, 0, 1))) : z > -1.09 ? y < 1.31 && !(z < -.28 && z > -.40) && !(z < -.90 && y > 1.25) : ax < .56 && y > 1.0; for (let i = 0; i < NX; i++) { const ax = Math.abs(X0 + (i + .5) * C); if (ax > w) G[i + NX * (j + NY * k)] = abre(ax) ? 2 : 3; } }
    const D = this.D = []; for (let i = 0; i < 72; i++) { const y = 1 - (i + .5) / 72 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; D.push([r * Math.cos(a), y, r * Math.sin(a)]); }
  }
  ocupa(L) { const { p, i: I } = L, G = this.G; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, l = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2])), n = Math.max(1, Math.ceil(l / .024)); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) { const e = u / n, f = v / n, g = 1 - e - f, i = (p[a] * g + p[b] * e + p[c] * f - X0) / C | 0, j = (p[a + 1] * g + p[b + 1] * e + p[c + 1] * f - Y0) / C | 0, k = (p[a + 2] * g + p[b + 2] * e + p[c + 2] * f - Z0) / C | 0, q = i + NX * (j + NY * k); if (G[q] === 0) G[q] = 1; } } }
  luz(x, y, z, nx, ny, nz) {
    let s = 0, w = 0; const G = this.G; x += nx * .034; y += ny * .034; z += nz * .034;
    for (const d of this.D) { const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c <= .05) continue; w += c; let a = x + d[0] * .012, b = y + d[1] * .012, e = z + d[2] * .012, r = 0; for (let t = 0; t < 80; t++) { const i = (a - X0) / C | 0, j = (b - Y0) / C | 0, k = (e - Z0) / C | 0; if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) break; const g = G[i + NX * (j + NY * k)]; if (g) { r = g === 2 ? (d[1] > -.05 ? 1 : .55) : g === 3 ? .27 : Math.min(.06 + t * .024, .28); break; } a += d[0] * C; b += d[1] * C; e += d[2] * C; } s += r * c; }
    return w ? Math.min(1, Math.pow(s / w, .8) * 1.35) : .1;
  }
  cuece(L) { const { p, n, d } = L; for (let i = 0; i < p.length; i += 3) d[i + 2] = this.luz(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]);
    const I = L.i, N = p.length / 3, a = new Float32Array(N), c = new Uint16Array(N); for (let k = 0; k < 3; k++) { a.fill(0); c.fill(0); for (let t = 0; t < I.length; t += 3) { const u = I[t], v = I[t + 1], w = I[t + 2], s = d[u * 3 + 2] + d[v * 3 + 2] + d[w * 3 + 2]; for (const q of [u, v, w]) { a[q] += s; c[q] += 3; } } for (let i = 0; i < N; i++) if (c[i]) d[i * 3 + 2] = a[i] / c[i]; } } // alisado por vecinos
  geometria(g, M) { const p = g.attributes.position, n = g.attributes.normal, o = new Float32Array(p.count), a = new V3(), b = new V3(), nm = M && new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); if (M) { a.applyMatrix4(M); b.applyMatrix3(nm).normalize(); } o[i] = this.luz(a.x, a.y, a.z, b.x, b.y, b.z); } g.setAttribute('luzi', new THREE.BufferAttribute(o, 1)); return g; }
}
