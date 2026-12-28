// Recorte por pasada: antes de cada dibujo (imagen, oclusión, sombras, espejos y cámaras) decide qué hace falta de verdad y lo deja todo como estaba al acabar.
// No cambia lo que se ve: solo se quita lo que cae fuera de cámara, lo que no puede dar sombra donde se mira esa cascada y lo que ocupa menos de un píxel.
import * as THREE from 'three';
import { SOL } from './mundo/cielo.js';
const KX = SOL.x / SOL.y, KZ = SOL.z / SOL.y; // hacia dónde cae la sombra, por metro de altura
const FINO = { metal: .7, equipo: .42, hormigon: 2.5, senales: 1.2 }; // grosor de lo que se ve de cada malla del mapa: por debajo de un píxel no se dibuja
// Malla sustituta: mismos vértices con otro índice. Junta los que caen en la misma casilla de `lado` metros y quita los triángulos que se cierran.
export function simplifica(g, lado) {
  const P = g.attributes.position, n = P.count, R = new Uint32Array(n), H = new Map(), A = n < 65536 ? Uint16Array : Uint32Array; for (let i = 0; i < n; i++) { const k = (Math.round(P.getX(i) / lado) + 512) * 1048576 + (Math.round(P.getY(i) / lado) + 512) * 1024 + Math.round(P.getZ(i) / lado) + 512, h = H.get(k); if (h === undefined) { H.set(k, i); R[i] = i; } else R[i] = h; }
  const I = g.index, m = I ? I.count : n, o = [], ya = new Set(); for (let i = 0; i < m; i += 3) { const a = R[I ? I.getX(i) : i], b = R[I ? I.getX(i + 1) : i + 1], c = R[I ? I.getX(i + 2) : i + 2]; if (a === b || b === c || a === c) continue; const q = Math.min(a, b, c), k = a === q ? [a, b, c] : b === q ? [b, c, a] : [c, a, b], s = (k[0] * n + k[1]) * n + k[2]; if (ya.has(s)) continue; ya.add(s); o.push(a, b, c); }
  const s = new THREE.BufferGeometry(); for (const k in g.attributes) s.setAttribute(k, g.attributes[k]); s.setIndex(new THREE.BufferAttribute(A.from(o), 1)); s.boundingSphere = g.boundingSphere?.clone() || null; return s;
}
export class Recorte {
  constructor(S, render, escena) {
    this.S = S; this.escena = escena; this.pila = []; this.F = new THREE.Frustum(); this.sucio = true; this.C = []; const dib = render.render; this.tam = new THREE.Vector2(); this.r = render; escena.matrixWorldAutoUpdate = false; this.mat = true; // las matrices se calculan una vez por fotograma, no una por pasada
    render.render = (e, c) => { if (e !== escena) return dib.call(render, e, c); const h = this.antes(c); try { return dib.call(render, e, c); } finally { for (let i = h.length - 3; i >= 0; i -= 3) h[i][h[i + 1]] = h[i + 2]; this.pila.pop(); } };
  }
  // el coche propio: sombra con mallas sustitutas y, visto desde fuera, conductor y habitáculo más ligeros (van detrás de los cristales tintados)
  coche(yo) {
    this.yo = yo; this.sust = []; this.fuera = []; const L = []; yo.grupo.traverse(o => { if (o.isMesh) L.push(o); }); const inv = new THREE.Matrix4(), caja = new THREE.Box3(); this.tapado = []; yo.grupo.updateMatrixWorld(true); inv.copy(yo.grupo.matrixWorld).invert(); for (const o of L) { if (o.isSkinnedMesh) continue; caja.setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (caja.max.y < .5 && !o.geometry.attributes._aux || caja.max.y < .86 && (caja.min.z > 1.6 || caja.max.z < -1.75) || o.name === 'lama') this.tapado.push(o); } /* faros, parrilla, bajos: desde el asiento los tapa el propio coche */ for (const o of L) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3, dentro = o.isSkinnedMesh || g.attributes._aux; if (!(o.castShadow && n > 3000) && !(dentro && n > 12000)) continue; g.computeBoundingSphere(); if (dentro && n > 12000) this.fuera.push([o, g, simplifica(g, .009)]); if (o.castShadow && n > 3000) this.sust.push([o, g, simplifica(g, .012)]); }
  }
  // lista de mallas sueltas con su esfera en el mundo: se rehace cada medio segundo o al cambiar el origen del mapa
  lista() {
    const S = this.S, C = this.C = [], yo = S.yo?.grupo, veg = S.veg?.grupo, M = S.mapa?.grupo, va = (o, n) => { if (o === yo || o === veg || o.isLight || o === S.cielo.esf) return; if (o.parent === M && M) n = o.name; if (o.isMesh && o.frustumCulled) { const q = o.isInstancedMesh ? o : o.geometry; if (!q.boundingSphere) q.computeBoundingSphere(); const b = q.boundingSphere.clone().applyMatrix4(o.matrixWorld); C.push({ o, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, s: o.castShadow, f: o.userData.fino || FINO[n] || 0, d: o.userData.base }); } for (const h of o.children) va(h, n); }; va(this.escena, '');
    this.flo = Object.values(S.tra?.flotas || {}).filter(f => f.body); this.veg = Object.values(S.veg?.tipos || {}).flatMap(t => t.b || []);
  }
  antes(c) {
    const S = this.S, h = []; this.pila.push(h); if (this.pila.length === 1) { if (this.mat) { this.escena.updateMatrixWorld(); this.mat = false; } else S.cielo.esf.updateMatrixWorld(); } if (this.no) return h; const pon = (o, k, v) => { if (o[k] !== v) { h.push(o, k, o[k]); o[k] = v; } }; const O = S.mapa ? S.mapa.red.ox + S.mapa.red.oz * 3 : 0; if (this.sucio || O !== this.O || S.t - this.tL > .5 || !(S.t >= this.tL)) { this.lista(); this.O = O; this.tL = S.t; this.sucio = false; }
    const casc = this.casc ||= S.cielo.sol.shadow?.shadowNode, i = casc?.luces?.findIndex(l => l.shadow.camera === c) ?? -1;
    if (i >= 0) { // cascada i: solo se consulta hasta lim metros del coche (en cuadro), así que basta lo que pueda dar sombra ahí
      const f = casc.foco, lim = casc.semis[i] * .70 + 1, den = i ? casc.semis[i - 1] * .70 * .8 : 0, baja = f.y - Math.min(lim, 25), toca = (x, y, z, r) => { const H = Math.max(0, y + r - baja), a = x - f.x, b = z - f.z, u = a - KX * H, v = b - KZ * H; return Math.min(a, u) - r < lim && Math.max(a, u) + r > -lim && Math.min(b, v) - r < lim && Math.max(b, v) + r > -lim; }; // la mancha va del objeto a donde cae su punta
      if (this.yo) if (i) pon(this.yo.grupo, 'visible', false); else for (const [o, , s] of this.sust) pon(o, 'geometry', s); // la sombra del coche propio cae siempre en la primera
      S.obj?.pasada(c, toca, 3 + i, pon);
      for (const b of this.C) if (b.s && b.o.visible) { if (!toca(b.x, b.y, b.z, b.r)) pon(b.o, 'visible', false); else if (b.d && i > 0) pon(b.o.geometry.drawRange, 'count', b.d); }
      for (const b of this.veg) for (const X of b.S) if (X.n && X[0].castShadow) this.corta(X, X.n, toca, pon);
      for (const q of this.flo) this.flota(q, (x, y, z, r) => toca(x, y, z, r) && (Math.abs(x - f.x) + r + 4 > den || Math.abs(z - f.z) + r + 4 > den), pon, true);
      return h;
    }
    const F = this.F, P = F.planes, ve = (x, y, z, r) => { for (let k = 0; k < 6; k++) { const p = P[k], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r) return false; } return true; }; F.setFromProjectionMatrix(_m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth);
    const e = c.matrixWorld.elements, x0 = e[12], y0 = e[13], z0 = e[14], prin = c === S.cam?.c, previa = c === S.img?.cp, alto = prin || previa ? this.r.getDrawingBufferSize(this.tam).y : this.r.getRenderTarget()?.height || 360, px = Math.abs(c.projectionMatrix.elements[5]) * alto / 2 / (prin ? .8 : .5);
    if (this.yo?.ruedas && S.cam && (prin || previa) && S.cam.modo === 3) { for (const w of this.yo.ruedas) pon(w.e, 'visible', false); for (const o of this.tapado) pon(o, 'visible', false); } // desde el asiento no se ven
    S.obj?.pasada(c, ve, prin ? 0 : previa ? 1 : 2, pon);
    for (const b of this.C) if (b.f && b.o.visible && (Math.hypot(b.x - x0, b.y - y0, b.z - z0) - b.r) > b.f * px) pon(b.o, 'visible', false); else if (b.d && (previa || Math.hypot(b.x - x0, b.y - y0, b.z - z0) - b.r > .05 * px)) pon(b.o.geometry.drawRange, 'count', b.d); /* postes, captafaros e hitos: solo los del trozo de alrededor */
    if (this.yo && S.cam && (prin || previa) && S.cam.modo < 2) for (const [o, , s] of this.fuera) pon(o, 'geometry', s);
    for (const b of this.veg) for (const X of b.S) { if (X.esf) { if (X.n) this.corta(X, X.n, ve, pon); } else if (previa) for (const o of X) pon(o, 'visible', false); }
    const espejo = !prin && !previa && c !== S.sens?.del.cam && c !== S.sens?.tras.cam; for (const q of this.flo) this.flota(q, ve, pon, espejo);
    return h;
  }
  corta(X, n, ve, pon) { const E = X.esf; while (n && !ve(E[n * 4 - 4], E[n * 4 - 3], E[n * 4 - 2], E[n * 4 - 1])) n--; for (const o of X) { pon(o, 'count', n); pon(o, 'visible', n > 0); } }
  flota(f, ve, pon, ligera) { const r = f.p.truck ? 14 : (f.p.L || 12) / 2 + .8; for (const l of f.lotes) { let n = l.m; if (!n) continue; const A = l.body.instanceMatrix.array; while (n && !ve(A[n * 16 - 4], A[n * 16 - 3] + 1, A[n * 16 - 2], r)) n--; if (n < l.m) for (const o of l.partes) { pon(o, 'count', o === l.wheels ? n * f.axles.length * 2 : n); if (!n) pon(o, 'visible', false); } if (n && ligera && l.ligeras) for (const [o, g] of l.ligeras) pon(o, 'geometry', g); } }
}
const _m = new THREE.Matrix4();
