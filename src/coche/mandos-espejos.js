// Espejos de verdad para la vista interior: cada uno dibuja la carretera desde el ojo reflejado, con la imagen encajada en su cristal. Se actualiza uno por fotograma.
// No los ve el piloto: los cristales están en la capa 1, la del coche propio, y las texturas no salen de aquí.
import * as THREE from 'three';
import { texture, uniform, uv, vec2, vec3, float, mix, abs, max, min, length, smoothstep, clamp } from 'three/tsl';
const OJO = new THREE.Vector3(.36, 1.16, -.12), V = (...a) => new THREE.Vector3(...a), CIELO = 9000;
const pot = (v, e) => Math.sign(v) * Math.abs(v) ** e, vuelta = (n, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI)));
// contorno del cristal lateral, el mismo que en exterior.js
const lateral = s => vuelta(48, (c, d) => { const x = .0755 * pot(c * s, .6), t = Math.min(1, Math.max(0, (-.03 - x) / .05)); return [s * x, .0505 * pot(d, .6) * (1 - .10 * t * t * (3 - 2 * t))]; });
class Espejo {
  // c: centro, n: normal del cristal, P: contorno [derecha del conductor negada = +x del coche, arriba], mira: hacia dónde debe verse, conv: 1 plano; menos, convexo; capas que dibuja
  constructor(yo, { c, n, P, mira, conv, w, h, coche, luneta }) {
    this.c = c; this.conv = conv; const u0 = V(0, 1, 0).addScaledVector(n, -n.y).normalize(), r0 = n.clone().cross(u0); let a = 0, b = 0, y0 = 1e9, y1 = -1e9; for (const [x, y] of P) { a = Math.max(a, Math.abs(x)); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } b = (y1 - y0) / 2; this.c = c.clone().addScaledVector(u0, (y0 + y1) / 2); this.a = a; this.b = b;
    const pos = [], uvs = [], idx = [], pon = (x, y) => { const p = c.clone().addScaledVector(r0, x).addScaledVector(u0, y); pos.push(p.x, p.y, p.z); uvs.push((x + a) / 2 / a, (y - y0) / 2 / b); }; pon(0, (y0 + y1) / 2); P.forEach(p => pon(...p)); const m = P.length; for (let i = 0; i < m; i++) idx.push(0, (i + 1) % m + 1, i + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
    // el conductor ya lo ha ajustado: la normal óptica es la que lleva su mirada hacia «mira»
    this.n = this.c.clone().sub(OJO).normalize().negate().add(mira.clone().normalize()).normalize(); this.u = V(0, 1, 0).addScaledVector(this.n, -this.n.y).normalize(); this.r = this.n.clone().cross(this.u);
    this.rt = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); const k = this.cam = new THREE.PerspectiveCamera(30, w / h, .1, 1200), q = this.q = { l: -1, r: 1, t: 1, b: -1 }; k.layers.set(0); if (coche) k.layers.enable(1); k.matrixAutoUpdate = k.matrixWorldAutoUpdate = false; k.updateProjectionMatrix = function () { this.projectionMatrix.makePerspective(q.l, q.r, q.t, q.b, this.near, this.far, this.coordinateSystem, this.reversedDepth); this.projectionMatrixInverse.copy(this.projectionMatrix).invert(); }; k.updateProjectionMatrix = k.updateProjectionMatrix.bind(k);
    const t = texture(this.rt.texture, vec2(uv().x, float(1).sub(uv().y))); let col = t.rgb.min(40).mul(vec3(.80, .83, .84)); this.uo = uniform(V(0, 0, 0)); if (luneta) { // lo que tapa el coche por dentro: marco de la luneta, reposacabezas y techo
      const d = vec3(uniform(this.c)).add(vec3(uniform(this.r)).mul(uv().x.sub(.5).mul(2 * a))).add(vec3(uniform(this.u)).mul(uv().y.sub(.5).mul(2 * b))).sub(this.uo), o = this.uo, en = z => o.xy.add(d.xy.mul(float(z).sub(o.z).div(d.z))), T = float(-1.70).add(o.y.sub(1.02).mul(1.72)).sub(o.z).div(d.z.sub(d.y.mul(1.72))), L = o.xy.add(d.xy.mul(T)), an = mix(float(.60), float(.49), clamp(L.y.sub(1.0).div(.33), 0, 1)), e = vec2(abs(L.x).sub(an.sub(.05)), abs(L.y.sub(1.165)).sub(.115)), hue = length(max(e, 0)).add(min(max(e.x, e.y), 0)).sub(.05), cab = (z, x, y, w2, h2) => { const p = en(z), k2 = vec2(abs(abs(p.x).sub(x)).sub(w2 - .05), abs(p.y.sub(y)).sub(h2 - .05)); return length(max(k2, 0)).add(min(max(k2.x, k2.y), 0)).sub(.05); }, dentro = smoothstep(-.004, .004, hue).max(smoothstep(-.004, .004, cab(-1.24, .36, 1.05, .125, .075)).oneMinus()).max(smoothstep(-.003, .003, cab(-.44, .36, 1.12, .125, .085)).oneMinus()), techo = clamp(L.y.sub(1.33).mul(3), 0, 1), termica = smoothstep(.0004, .0016, abs(L.y.mul(28).fract().sub(.5)).div(28)).oneMinus().mul(.16); col = mix(col.mul(.80).mul(float(1).sub(termica)), mix(vec3(.040, .040, .043), vec3(.13, .13, .135), techo), dentro); }
    const mt = new THREE.MeshBasicNodeMaterial(); mt.colorNode = col; this.malla = new THREE.Mesh(g, mt); this.malla.layers.set(1); this.malla.visible = false; yo.grupo.add(this.malla);
  }
  dibujar(R, escena, M, ojo) { // M: marco del coche; ojo: cámara en ese marco
    const { c, n, r, u, a, b, cam: k, q } = this, E = _a.copy(ojo).sub(c).multiplyScalar(this.conv).add(c), d0 = _b.copy(E).sub(c).dot(n); E.addScaledVector(n, -2 * d0); this.uo.value.copy(E); const v = _b.copy(c).sub(E), x = v.dot(r), y = v.dot(u), d = Math.max(.03, v.dot(n)), f = d > .1 ? 1 : .1 / d; q.l = (x - a) * f; q.r = (x + a) * f; q.t = (y + b) * f; q.b = (y - b) * f; k.near = d * f; k.updateProjectionMatrix();
    k.matrix.makeBasis(r, u, _c.copy(n).negate()).setPosition(E).premultiply(M); k.matrixWorld.copy(k.matrix); k.matrixWorldInverse.copy(k.matrix).invert(); R.setRenderTarget(this.rt); R.render(escena, k);
  }
}
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4();
export class Espejos {
  constructor(render, escena, cielo, yo, cal = {}) {
    this.R = render; this.escena = escena; this.cielo = cielo; this.yo = yo; this.L = []; this.i = 0; this.ms = 0; this.dib = 0; const q = cal.dpr >= 1 && cal.msaa ? 1 : .5, tam = (w, h) => ({ w: w * q, h: h * q });
    const I = yo.espejoInterior; if (I) { // cristal central: plano; su sitio sale de la malla de cabina
      const P = I.geometry.attributes.position, N = I.geometry.attributes.normal, n = V(), c = V(), v = V(); let k = 0, m = -1e9; I.updateMatrix(); const H = {}; for (let i = 0; i < N.count; i++) { v.fromBufferAttribute(N, i).transformDirection(I.matrix); if (v.z < -.9) { const q = v.toArray().map(t => t.toFixed(3)).join(); H[q] = (H[q] || 0) + 1; if (H[q] > k) { k = H[q]; n.copy(v); } } } n.normalize(); /* la normal que más se repite es la de la cara; los biseles no cuentan */ I.geometry.computeBoundingBox(); I.geometry.boundingBox.getCenter(c).applyMatrix4(I.matrix); for (let i = 0; i < P.count; i++) m = Math.max(m, v.fromBufferAttribute(P, i).applyMatrix4(I.matrix).sub(c).dot(n)); c.addScaledVector(n, m + .0004);
      if (k) this.L.push(new Espejo(yo, { c, n, P: vuelta(56, (a, b) => [pot(a, .42) * .1062, pot(b, .42) * .0260]), mira: V(0, -.018, -1), conv: 1, ...tam(512, 128), luneta: true })); }
    // la altura del cristal lateral se mide en la malla de exterior.js: su plano es z = .6345 - .1 (|x| - .947) - .0022
    let y0 = 9, y1 = 0; yo.grupo.traverse(o => { const P = o.isMesh && o.geometry.attributes.position; if (P) for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); if (x > .86 && x < 1.035 && y > .88 && y < 1.10 && Math.abs(P.getZ(i) - .6323 + .1 * (x - .947)) < .0003) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); } } }); const yc = y1 - y0 > .08 && y1 - y0 < .12 ? (y0 + y1) / 2 : .994;
    for (const s of [1, -1]) { const n = V(-s * .10, 0, -1).normalize(), c = V(s * .947, yc, .6345 - .0022).addScaledVector(n, .0006); this.L.push(new Espejo(yo, { c, n, P: lateral(s), mira: V(s * .13, -.035, -1), conv: .40, ...tam(256, 176), coche: true })); }
  }
  // lo de dentro del coche no se ve en los laterales: fuera del reflejo
  dentro(si) { if (!this.D) { this.D = []; this.yo.grupo.traverse(o => { if (o.isMesh && (o.isSkinnedMesh || o.geometry.attributes._aux) && o.visible) this.D.push(o); }); } for (const o of this.D) o.visible = si; }
  // después de dibujar la imagen principal, para aprovechar sus sombras
  paso(dentro, camara) {
    for (const e of this.L) e.malla.visible = dentro && !!e.lista; if (!dentro || !this.L.length) { if (!dentro) for (const e of this.L) e.lista = false; return; }
    const e = this.L[this.i = (this.i + 1) % this.L.length], t = performance.now(), R = this.R, a = R.getRenderTarget(), M = this.yo.grupo.matrix, esf = this.cielo.esf, n0 = R.info.render.drawCalls, t0 = R.info.render.triangles; const ojo = _c.copy(camara.position).applyMatrix4(_m.copy(M).invert()).clone(); if (ojo.distanceTo(OJO) > .5) ojo.copy(OJO);
    for (const q of this.L) q.malla.visible = false; this.dentro(false); this.cielo.congelar(true); esf.scale.setScalar(1000); esf.updateMatrixWorld(); e.dibujar(R, this.escena, M, ojo); R.setRenderTarget(a); esf.scale.setScalar(CIELO); esf.updateMatrixWorld(); this.cielo.congelar(false); e.lista = true; this.dentro(true); for (const q of this.L) q.malla.visible = !!q.lista; this.ms = this.ms * .9 + (performance.now() - t) * .1; this.dib = R.info.render.drawCalls - n0; this.tri = R.info.render.triangles - t0;
  }
}
