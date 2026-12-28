// Semáforos. Las teselas (esquema OpenMapTiles) no traen highway=traffic_signals: ESTIMADOS en los cruces urbanos de una calle de clase 6 o superior con otra de clase 5 o superior.
// La misma regla sirve en el worker (línea de detención) y en el hilo principal (luces y tráfico). El piloto no recibe nada de aquí: si acaso los ve por la cámara, como cualquiera.
//   Los nudos a menos de 32 m son un solo cruce (avenidas de dos calzadas): un reloj, dos fases, y entre sus calzadas no se para nadie.
import * as THREE from 'three';
import { esCruce, interior } from './cruces.js';
import { lerp } from '../util.js';
import { ALTO, BRAZOS, CABEZA, GRANDE } from '../mundo/derivadas.js';
const vuelo = d => BRAZOS.reduce((m, b) => Math.abs(b - d) < Math.abs(m - d) ? b : m), FOCO = [3.009, 2.719, 2.429]; // altura de cada foco en el modelo: rojo, ámbar, verde
export const CICLO = 60, FASES = [[0, 28], [33, 55]], AMBAR = 3; // [verde desde, hasta] de cada fase; tras el ámbar, 2 s de todo rojo
export const luz = (o, t) => { const q = (((t + o.des) % CICLO) + CICLO) % CICLO, [a, b] = FASES[o.g]; return q >= a && q < b ? 2 : q >= b && q < b + AMBAR ? 1 : 0; }; // 0 rojo, 1 ámbar, 2 verde
export class Semaforos {
  constructor(tra, escena) { this.tra = tra; this.t = 0; this.n = -1; this.A = new Map(); this.L = []; if (escena) this.piezas(escena); }
  rehacer() { // la red crece por teselas: se recalcula al cambiar
    const K = this.tra.K, vias = this.tra.red.sup.vias; if (this.n === vias.size) return; this.n = vias.size; const N = []; for (const [id, l] of K.N) { const B = l.filter(a => vias.get(a.v.id) === a.v); if (esCruce(B)) N.push({ id, l: B, x: B[0].v.x[B[0].i], z: B[0].v.z[B[0].i], c: null }); }
    N.sort((a, b) => a.x - b.x || a.z - b.z); const G = []; for (const n of N) { let c = G.find(c => c.some(m => Math.hypot(m.x - n.x, m.z - n.z) < 32)); if (!c) G.push(c = []); c.push(n); n.c = c; }
    this.A.clear(); this.L = []; const sem = new Set(N.map(n => n.id)); for (const c of G) { let e = null; for (const n of c) for (const a of n.l) if (!e || a.v.pr > e.v.pr) e = a; const ex = e.v.tx[e.i], ez = e.v.tz[e.i], des = Math.abs(Math.round(c[0].x * .7 + c[0].z * 1.3)) % CICLO;
      for (const n of c) for (const a of n.l) for (const s of [1, -1]) { const v = a.v, j = s > 0 ? a.i - 1 : a.i; if (j < 0 || j >= v.n - 1 || v.cl[j] < 4 || !K.cuantos(v, j, s) || interior(v, a.i, s, sem, i => v.nudo.get(i))) continue;
        const li = v.rojas?.find(q => q[0] === a.i && q[1] === s), r = li ? Math.abs(v.s[a.i] - li[2]) + .6 : this.tra.radio(a, -s, K.N.get(n.id)) + 5, S = li ? li[2] + s * .35 : v.s[a.i] - s * r, o = { g: Math.abs(v.tx[j] * ex + v.tz[j] * ez) > .7 ? 0 : 1, des, v, s, r, S }; this.A.set(n.id + '_' + v.id + '_' + a.i + '_' + s, o); if (S < 1 || S > v.L - 1) continue; let k = j; while (k > 0 && v.s[k] > S) k--; while (k < v.n - 2 && v.s[k + 1] < S) k++; if (v.br[k]) continue;
        const t = (S - v.s[k]) / (v.s[k + 1] - v.s[k]), I = q => lerp(v[q][k], v[q][k + 1], t), W = s > 0 ? I('pr_') : I('pl'), ac = s > 0 ? v.ar[k] : v.al[k], h = Math.hypot(I('tx'), I('tz')) || 1, tx = I('tx') / h * s, tz = I('tz') / h * s, u = W + (ac > .9 ? .5 : .9), nc = K.cuantos(v, k, s), an = K.lado(v, k, t, s, 1)[1]; Object.assign(o, { x: I('x') - tz * u, z: I('z') + tx * u, y: I('y') + (ac > .9 ? .14 : 0), tx, tz, brazo: nc > 1 || W > 5 ? vuelo(u - (s > 0 ? I('ir') : I('il')) + an * Math.min(nc, 2) * .75) : 0 }); if (!this.tra.red.sup.pavimento(o.x, o.z, o.y, null, .1)) this.L.push(o); } }
  }
  peaton(v, s, T) { // ¿puede empezar a cruzar la vía v por el paso del km s alguien que tarda T? null si el paso no tiene semáforo
    let hay = false; for (const o of this.A.values()) if (o.v === v && Math.abs(o.S - s) < 9) { hay = true; for (let q = 0; q <= T; q += .5) if (luz(o, this.t + q)) return false; } return hay ? true : null;
  }
  de(id, v, i, s) { return this.A.get(id + '_' + v.id + '_' + i + '_' + s) || null; }
  piezas(escena) { // postes, báculos y cabezas son objetos del catálogo (sin llamadas propias); aquí solo se dibuja el foco encendido, un disco por cabeza
    const m = this.m = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 128); m.frustumCulled = false; m.count = 0; m.name = 'focos'; escena.add(m); for (let i = 0; i < 128; i++) m.setColorAt(i, new THREE.Color(0)); this.c = [[2.6, .05, .03], [2.4, 1.05, .04], [.06, 2.1, .75]].map(q => new THREE.Color(...q)); this.f = new THREE.Matrix4(); this.g = new THREE.Matrix4();
  }
  planta() { // siembra los postes, una zona por cruce
    const O = this.obj; if (!O?.listo || this.puesto === this.L) return; for (const k of this.zo || []) O.quita(k); this.zo = []; this.puesto = this.L; const Z = new Map(); for (const o of this.L) { const k = 'sem' + Math.round(o.x / 60) + '_' + Math.round(o.z / 60); if (!Z.has(k)) Z.set(k, []); Z.get(k).push({ p: o.brazo ? 'baculo_' + o.brazo : 'semaforo', x: o.x, y: o.y - .02, z: o.z, g: Math.atan2(-o.tx, -o.tz), e: 1, t: 1 }); } for (const [k, l] of Z) { O.siembra(k, l); this.zo.push(k); }
  }
  dibujar(yo) { // ejes de cada semáforo: x = derecha de la marcha, z = hacia quien llega
    if (!this.m) return; this.planta(); const m = this.m; if (!this.puesto) { m.count = 0; return; } const { ox, oz } = this.tra.red, X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), { f, g } = this; let n = 0;
    for (const o of this.L) { const dx = o.x - ox - yo.x, dz = o.z - oz - yo.z; if (dx * dx + dz * dz > 9e4 || n > 126) continue; f.makeBasis(X.set(-o.tz, 0, o.tx), Y, Z.set(-o.tx, 0, -o.tz)).setPosition(o.x - ox, o.y - .02, o.z - oz); const l = luz(o, this.t), y = FOCO[l]; for (let k = o.brazo ? 0 : 1; k < 2; k++) { k ? g.makeScale(.096, .096, 1).setPosition(0, y, .262) : g.makeScale(.096 * GRANDE, .096 * GRANDE, 1).setPosition(-o.brazo, (y - CABEZA) * GRANDE + ALTO, (.262 + .059) * GRANDE + .035); m.setMatrixAt(n, g.premultiply(f)); m.setColorAt(n++, this.c[l]); } }
    m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
}
