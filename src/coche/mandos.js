// Mandos que se mueven: volante, palancas de la columna, palanca de cambios con fuelle, pedales, freno de mano y agujas del cuadro.
// Todo va en una sola malla con huesos rígidos (una llamada de dibujo); la lógica está en mandos-logica.js y las esferas en mandos-cuadro.js.
import * as THREE from 'three';
import { attribute, uniform, vec3, float, positionGeometry, normalGeometry, normalLocal, transformNormalToView, dot, mix } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cargar, grano } from './mandos-glb.js';
import * as CM from './cabina-mat.js';
import { Logica } from './mandos-logica.js';
import { Cuadro, SIGNOS, ovalo, PX, en, RPM, VEL, GAS, TEM } from './mandos-cuadro.js';
// puestos en el marco del coche: [x, y, z, inclinación en x]. La parte de arriba del volante y del cuadro se aleja del conductor.
export const SITIO = { volante: [.36, .90, .36, .42], cuadro: [.36, .945, .60, .42], palanca: [0, .47, .30, 0], mano: [0, .45, -.13, 0], gas: [.25, .35, .885, 0], freno: [.36, .35, .885, 0], embrague: [.47, .35, .885, 0] };
const PIVOTE = .255, E = new THREE.Euler(), MX = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(E.set(rx, ry, rz)).setPosition(x, y, z);
// marco local de cada puesto: x a la derecha del conductor, y arriba, z hacia sus ojos
const marco = ([x, y, z, i]) => MX(x, y, z, i).multiply(MX(0, 0, 0, 0, Math.PI));
const HUESOS = ['fijo', 'aro', 'cojin', 'palI', 'anillo', 'palD', 'palanca', 'gas', 'freno', 'embrague', 'mano', 'nRpm', 'nVel', 'nGas', 'nTem'];
// materiales: [color, rugosidad, metal, luz nocturna]
const NEG = ['#121314', .5], NEG2 = ['#1a1b1d', .72], CUERO = ['#141415', .58], BLA = ['#e9e9e6', .5], AGU = ['#efefec', .5, 0, 1], TAPA = ['#0b0b0c', .4];
const placa = (borde, anillos, alto, n = 240) => { // placa estrellada: borde(φ) = [x, y], alto(t, x, y) = z de cada anillo
  const pos = [], idx = []; anillos.forEach(t => { for (let i = 0; i < n; i++) { const [x, y] = borde(i / n * 2 * Math.PI), z = alto(t, x, y); pos.push(x * z[1], y * z[1], z[0]); } }); for (let k = 0; k < anillos.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const RAD = Math.PI / 180, pot = (v, e) => Math.sign(v) * Math.abs(v) ** e;
// piezas modeladas en herramientas/megane/mandos.py, una por hueso y en su marco local
const PIEZAS = await cargar(new URL('../../recursos/modelos/megane/mandos.glb', import.meta.url));
export class Mandos {
  constructor(yo, g) {
    this.logica = new Logica(); const D = this.D = {}, vol = marco(SITIO.volante), cua = marco(SITIO.cuadro), agu = P => { const [x, y] = en(...P); return cua.clone().multiply(MX(x, y, 0)); }, ped = n => marco(SITIO[n]).multiply(MX(0, PIVOTE, -.03));
    Object.assign(D, { fijo: new THREE.Matrix4(), aro: vol, cojin: vol, palI: vol.clone().multiply(MX(-.058, -.016, -.118)), palD: vol.clone().multiply(MX(.058, -.016, -.118)), palanca: marco(SITIO.palanca).multiply(MX(0, -.035, 0)), mano: marco(SITIO.mano), gas: ped('gas'), freno: ped('freno'), embrague: ped('embrague'), nRpm: agu(RPM), nVel: agu(VEL), nGas: agu(GAS), nTem: agu(TEM) }); D.anillo = D.palI;
    const L = [], add = (q, h, mat, M = null, pesos = null, base = D[h]) => { // mat = null: la pieza del GLB ya trae color, oclusión y material
      const A = q.attributes.position, n = A.count, C = new Float32Array(n * 4), R = new Float32Array(n * 4), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), id = HUESOS.indexOf(h), co = mat && new THREE.Color(mat[0]), c = q.attributes.color, mr = q.attributes._mr;
      for (let i = 0; i < n; i++) { const w = mat ? pesos ? pesos(A.getX(i), A.getY(i), A.getZ(i)) : 1 : mr.getW(i); if (mat) { C.set([co.r, co.g, co.b, 1], i * 4); R.set([mat[1], mat[2] || 0, mat[3] || 0, mat[4] || 0], i * 4); } else { C.set([c.getX(i), c.getY(i), c.getZ(i), c.getW(i)], i * 4); R.set(h === 'aro' ? [.50, 0, 0, 1.7] : [mr.getX(i), mr.getY(i), 0, mr.getZ(i)], i * 4); } I[i * 4] = id; W[i * 4] = w; W[i * 4 + 1] = 1 - w; }
      if (!q.index) q.setIndex(Array.from({ length: n }, (_, i) => i)); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); if (M) q.applyMatrix4(M); q.applyMatrix4(base); for (const [k, v] of [['color', C], ['mr', R], ['skinIndex', I], ['skinWeight', W]]) q.setAttribute(k, new THREE.BufferAttribute(v, 4)); L.push(q); };
    for (const [n, q] of PIEZAS) add(q.clone(), n === 'fijo_col' ? 'fijo' : n, null, null, null, n === 'fijo_col' ? vol : undefined); this._costura(add); this._cambio(add); this._freno(add); this._agujas(add, cua);
    const geo = mergeGeometries(L); yo.hornear?.(geo, new THREE.Matrix4()); this.noche = uniform(0); const m = new THREE.MeshStandardNodeMaterial(), mr = attribute('mr', 'vec4'), co = attribute('color', 'vec4'), g3 = grano(positionGeometry, normalGeometry, mr.w.greaterThan(1.1).select(float(52), float(95)) /* el aro lleva el grano gordo de la espuma */), n = normalLocal;
    m.colorNode = mix(co.rgb, vec3(.5, .10, .004), mr.z.mul(this.noche)).mul(g3.w.sub(.5).mul(mr.w).mul(.34).add(1)).mul(mix(float(.62), float(1), co.w)); m.roughnessNode = mr.x.add(float(.5).sub(g3.w).mul(mr.w).mul(.25)); m.metalnessNode = mr.y; m.emissiveNode = vec3(1, .20, .006).mul(mr.z).mul(this.noche).mul(1.1);
    m.normalNode = transformNormalToView(n.sub(g3.xyz.sub(n.mul(dot(n, g3.xyz))).mul(mr.w)).normalize()); const lz = attribute('luzi', 'float'); m.aoNode = geo.attributes.luzi ? (CM.curvaLuz ? CM.curvaLuz(lz) : lz).mul(co.w) : co.w; CM.interior?.(m); // la misma luz de cabina que el salpicadero
    // los huesos no cuelgan de la escena: trabajan en el marco del coche y no pierden precisión lejos del origen del mapa
    this.huesos = HUESOS.map(n => { const b = new THREE.Bone(); b.name = n; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; b.matrixWorld.copy(D[n]); return b; }); const o = this.malla = new THREE.SkinnedMesh(geo, m); o.bindMode = THREE.DetachedBindMode; o.bind(new THREE.Skeleton(this.huesos, HUESOS.map(n => D[n].clone().invert())), new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; g.add(o);
    const c = new THREE.Group(); c.matrixAutoUpdate = false; c.matrix.copy(cua); g.add(c); this.cuadro = new Cuadro(c); this.paso({ dir: 0, gas: 0, freno: 0, mano: 0, embrague: 0, marcha: 0, vx: 0, rpm: 800 }, 1e-3);
  }
  _costura(add) { // el aro es espuma moldeada de una pieza: la unión del molde deja un cordón fino por dentro y por fuera
    class C extends THREE.Curve { constructor(s) { super(); this.s = s; } getPoint(t, o = new THREE.Vector3()) { const f = t * 2 * Math.PI, x = Math.cos(f), y = Math.sin(f), a = Math.atan2(y, Math.abs(x)), r = .183 + this.s * (.0166 * (1 + .085 * Math.exp(-(((a - .60) / .26) ** 2))) + .00005); return o.set(x * r, y * r, 0); } }
    for (const s of [-1, 1]) add(new THREE.TubeGeometry(new C(s), 160, .00055, 4, true), 'aro', ['#3b3d40', .42]);
  }
  _cambio(add) {
    // esquema grabado en la tapa del pomo (1-3-5 delante, 2-4-R detrás)
    const T = MX(0, .186, .001, .20), tr = (a, b, w) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) + w * .8, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; add(new THREE.BoxGeometry(l, .0004, w), 'palanca', BLA, T.clone().multiply(MX(x, .00005 - 9 * (x * x + z * z), z, 0, -Math.atan2(b[1] - a[1], b[0] - a[0])))); }; for (const x of [-.0074, 0, .0074]) tr([x, -.0062], [x, x > .001 ? .0062 : .0062], .0011); tr([-.0074, 0], [.0074, 0], .0011);
    for (const [c, x, z] of [['1', -.0074, -.0102], ['3', 0, -.0118], ['5', .0074, -.0102], ['2', -.0074, .0102], ['4', 0, .0118], ['R', .0074, .0102]]) for (const P of SIGNOS[c]) for (let i = 0; i < P.length - 1; i++) { const e = .00042, o = c === '1' ? 1.8 : 3; tr([x + (P[i][0] - o) * e, z + (P[i][1] - 5) * e], [x + (P[i + 1][0] - o) * e, z + (P[i + 1][1] - 5) * e], .00062); }
    add(new THREE.TorusGeometry(.0150, .0026, 10, 28), 'palanca', CUERO, MX(0, .0945, 0, Math.PI / 2)); add(placa(a => { const c = Math.cos(a), s = Math.sin(a); return [pot(c, .5) * .064, pot(s, .5) * .079]; }, [.82, .88, .97, 1], t => [t < .85 ? 0 : t < .9 ? .005 : t < .99 ? .003 : -.004, t], 72), 'fijo', NEG2, MX(0, 0, 0, -Math.PI / 2), null, marco(SITIO.palanca));
  }
  _freno(add) { // palanca entre los asientos: eje detrás, empuñadura hacia delante
    add(placa(a => { const c = Math.cos(a), s = Math.sin(a); return [pot(c, .5) * .026, pot(s, .5) * .098]; }, [0, .55, .75, .92, 1], t => [t < .6 ? .002 : t < .95 ? .010 : -.006, t], 48), 'fijo', NEG2, MX(0, .002, -.085, -Math.PI / 2), null, this.D.mano);
  }
  _agujas(add, cua) {
    const ag = (h, r0, r1, w0, w1, cap) => { const s = new THREE.Shape(); s.moveTo(r0 * PX, -w0 * PX); s.lineTo(r1 * PX, -w1 * PX); s.lineTo(r1 * PX, w1 * PX); s.lineTo(r0 * PX, w0 * PX); add(new THREE.ExtrudeGeometry(s, { depth: .0008, bevelEnabled: false }), h, AGU, MX(0, 0, -.0065)); add(new THREE.CylinderGeometry(cap * .92 * PX, cap * PX, .009, 28), h, TAPA, MX(0, 0, -.006, Math.PI / 2)); add(new THREE.BoxGeometry(cap * 1.5 * PX, cap * .9 * PX, .006), h, TAPA, MX(-cap * .75 * PX, 0, -.007)); };
    ag('nRpm', 10, 200, 6.5, 3.2, 34); ag('nVel', 10, 160, 6, 2.6, 32); ag('nGas', 2, 74, 5, 2.6, 15); ag('nTem', 2, 74, 5, 2.6, 15);
    // tapa ovalada común: pared negra desde la esfera hasta el cristal y labio exterior
    const n = 96, A = [[1, -.0125], [1.008, .012], [1.030, .0155], [1.050, .010], [1.050, -.012]], pos = [], idx = []; for (const [k, z] of A) for (let i = 0; i < n; i++) { const [x, y] = ovalo(i / n * 2 * Math.PI, k); pos.push(x, y, z); } for (let k = 0; k < A.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, 'fijo', TAPA, null, null, cua); const [bx, by] = en(1012, 545); add(new THREE.CylinderGeometry(.0026, .0026, .014, 14), 'fijo', TAPA, MX(bx, by, -.005, Math.PI / 2), null, cua); // pulsador del parcial
  }
  // e: coche de fisica.js (dir en rad de rueda, + a la derecha; gas, freno, mano, embrague, marcha, atras, vx, rpm); x: { izq, der, on, faros, claxon, limpia }
  paso(e, dt, x = {}) {
    const L = this.logica.paso(e, Math.min(dt, .1), x), p = L.palanca, A = this.D, q = {
      aro: MX(0, 0, 0, 0, 0, -L.aro), palI: MX(0, 0, 0, 0, 0, -.17 * L.inter), palD: MX(0, 0, 0, 0, 0, .12 * L.limpia), palanca: MX(0, 0, 0, -p.largo * .19, 0, -p.lado * .15), gas: MX(0, 0, 0, L.ped.gas * .20), freno: MX(0, 0, 0, L.ped.freno * .19), embrague: MX(0, 0, 0, L.ped.embrague * .28), mano: MX(0, 0, 0, .06 + L.mano * .40), nRpm: MX(0, 0, 0, 0, 0, L.angRpm * RAD), nVel: MX(0, 0, 0, 0, 0, L.angVel * RAD), nGas: MX(0, 0, 0, 0, 0, L.angGas * RAD), nTem: MX(0, 0, 0, 0, 0, L.angTemp * RAD) };
    q.cojin = q.aro.clone().multiply(MX(0, 0, -.0035 * L.claxon)); q.anillo = q.palI.clone().multiply(MX(0, 0, 0, L.luz * .7)); this.huesos.forEach(b => { b.matrixWorld.copy(A[b.name]); if (q[b.name]) b.matrixWorld.multiply(q[b.name]); }); this.noche.value = L.noche; this.cuadro.paso(L);
  }
}
