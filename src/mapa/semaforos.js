// Semáforos. Las teselas (esquema OpenMapTiles) no traen highway=traffic_signals: ESTIMADOS en los cruces urbanos de una calle de clase 6 o superior con otra de clase 5 o superior.
// La misma regla sirve en el worker (línea de detención) y en el hilo principal (luces y tráfico). El piloto no recibe nada de aquí: si acaso los ve por la cámara, como cualquiera.
//   Los nudos a menos de 32 m son un solo cruce (avenidas de dos calzadas): un reloj, dos fases, y entre sus calzadas no se para nadie.
import * as THREE from 'three';
import { esCruce, interior } from './cruces.js';
import { lerp } from '../util.js';
export const CICLO = 60, FASES = [[0, 28], [33, 55]], AMBAR = 3; // [verde desde, hasta] de cada fase; tras el ámbar, 2 s de todo rojo
export const luz = (o, t) => { const q = (((t + o.des) % CICLO) + CICLO) % CICLO, [a, b] = FASES[o.g]; return q >= a && q < b ? 2 : q >= b && q < b + AMBAR ? 1 : 0; }; // 0 rojo, 1 ámbar, 2 verde
export class Semaforos {
  constructor(tra, escena) { this.tra = tra; this.t = 0; this.n = -1; this.A = new Map(); this.L = []; if (escena) this.piezas(escena); }
  rehacer() { // la red crece por teselas: se recalcula al cambiar
    const K = this.tra.K, vias = this.tra.red.sup.vias; if (this.n === vias.size) return; this.n = vias.size; const N = []; for (const [id, l] of K.N) { const B = l.filter(a => vias.get(a.v.id) === a.v); if (esCruce(B)) N.push({ id, l: B, x: B[0].v.x[B[0].i], z: B[0].v.z[B[0].i], c: null }); }
    N.sort((a, b) => a.x - b.x || a.z - b.z); const G = []; for (const n of N) { let c = G.find(c => c.some(m => Math.hypot(m.x - n.x, m.z - n.z) < 32)); if (!c) G.push(c = []); c.push(n); n.c = c; }
    this.A.clear(); this.L = []; const sem = new Set(N.map(n => n.id)); for (const c of G) { let e = null; for (const n of c) for (const a of n.l) if (!e || a.v.pr > e.v.pr) e = a; const ex = e.v.tx[e.i], ez = e.v.tz[e.i], des = Math.abs(Math.round(c[0].x * .7 + c[0].z * 1.3)) % CICLO;
      for (const n of c) for (const a of n.l) for (const s of [1, -1]) { const v = a.v, j = s > 0 ? a.i - 1 : a.i; if (j < 0 || j >= v.n - 1 || v.cl[j] < 4 || !K.cuantos(v, j, s) || interior(v, a.i, s, sem, i => v.nudo.get(i))) continue;
        const r = this.tra.radio(a, -s, K.N.get(n.id)) + 5, S = v.s[a.i] - s * r, o = { g: Math.abs(v.tx[j] * ex + v.tz[j] * ez) > .7 ? 0 : 1, des, v, s, r, S }; this.A.set(n.id + '_' + v.id + '_' + a.i + '_' + s, o); if (S < 1 || S > v.L - 1) continue; let k = j; while (k > 0 && v.s[k] > S) k--; while (k < v.n - 2 && v.s[k + 1] < S) k++; if (v.br[k]) continue;
        const t = (S - v.s[k]) / (v.s[k + 1] - v.s[k]), I = q => lerp(v[q][k], v[q][k + 1], t), W = s > 0 ? I('pr_') : I('pl'), ac = s > 0 ? v.ar[k] : v.al[k], h = Math.hypot(I('tx'), I('tz')) || 1, tx = I('tx') / h * s, tz = I('tz') / h * s, u = W + (ac > .9 ? .5 : .9), nc = K.cuantos(v, k, s), an = K.lado(v, k, t, s, 1)[1]; Object.assign(o, { x: I('x') - tz * u, z: I('z') + tx * u, y: I('y') + (ac > .9 ? .14 : 0), tx, tz, brazo: nc > 1 || W > 5 ? Math.min(5.5, u - (s > 0 ? I('ir') : I('il')) + an * Math.min(nc, 2) * .75) : 0 }); if (!this.tra.red.sup.pavimento(o.x, o.z, o.y, null, .1)) this.L.push(o); } }
  }
  de(id, v, i, s) { return this.A.get(id + '_' + v.id + '_' + i + '_' + s) || null; }
  piezas(escena) {
    const gris = new THREE.MeshStandardMaterial({ color: '#8d9296', roughness: .55, metalness: .5 }), negro = new THREE.MeshStandardMaterial({ color: '#121314', roughness: .6 }), foco = new THREE.MeshBasicMaterial({ color: '#ffffff' }), cil = new THREE.CylinderGeometry(.06, .1, 1, 10).translate(0, .5, 0), bra = new THREE.CylinderGeometry(.045, .07, 1, 8).rotateZ(Math.PI / 2).translate(-.5, 0, 0), caja = new THREE.BoxGeometry(.4, 1.12, .2), vis = new THREE.CylinderGeometry(.17, .17, .24, 14, 1, true, Math.PI * .5, Math.PI).rotateX(Math.PI / 2).translate(0, 0, .22), len = new THREE.CircleGeometry(.15, 18).translate(0, 0, .108); negro.side = THREE.DoubleSide;
    const M = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.castShadow = m !== foco; escena.add(o); return o; }; this.m = { col: M(cil, gris, 64), bra: M(bra, gris, 64), caja: M(caja, negro, 128), vis: M(vis, negro, 384), len: M(len, foco, 384) }; for (let i = 0; i < 384; i++) this.m.len.setColorAt(i, new THREE.Color(0)); this.c = [[.012, .002, .002], [2.6, .05, .03], [.012, .008, .002], [2.4, 1.05, .04], [.002, .01, .005], [.06, 2.1, .75]].map(q => new THREE.Color(...q)); this.f = new THREE.Matrix4(); this.g = new THREE.Matrix4();
  }
  dibujar(yo) { // ejes de cada semáforo: x = derecha de la marcha, z = hacia quien llega
    if (!this.m) return; const { ox, oz } = this.tra.red, m = this.m, L = this.L.map(o => [Math.hypot(o.x - ox - yo.x, o.z - oz - yo.z), o]).filter(q => q[0] < 300).sort((a, b) => a[0] - b[0]).slice(0, 64), n = { col: 0, bra: 0, caja: 0, len: 0 }, X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), { f, g } = this;
    const pon = (k, i, x, y, z, sx, sy, sz) => { g.makeScale(sx, sy, sz).setPosition(x, y, z).premultiply(f); m[k].setMatrixAt(i, g); };
    for (const [, o] of L) { f.makeBasis(X.set(-o.tz, 0, o.tx), Y, Z.set(-o.tx, 0, -o.tz)).setPosition(o.x - ox, o.y, o.z - oz); pon('col', n.col++, 0, 0, 0, 1, o.brazo ? 6.4 : 3.4, 1); if (o.brazo) pon('bra', n.bra++, 0, 6.2, 0, o.brazo, 1, 1); const l = luz(o, this.t); for (const [x, y, e] of o.brazo ? [[-o.brazo, 6.05, 1], [0, 2.75, .68]] : [[0, 2.85, .68]]) { pon('caja', n.caja++, x, y, .16, e, e, e); for (let q = 0; q < 3; q++) { const h = y + (1 - q) * .35 * e; pon('vis', n.len, x, h, .16, e, e, e); pon('len', n.len, x, h, .16, e, e, e); m.len.setColorAt(n.len++, this.c[q * 2 + (l === q ? 1 : 0)]); } } }
    m.col.count = n.col; m.bra.count = n.bra; m.caja.count = n.caja; m.vis.count = m.len.count = n.len; for (const k in m) m[k].instanceMatrix.needsUpdate = true; m.len.instanceColor.needsUpdate = true;
  }
}
