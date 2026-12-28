// Dibuja las señales que decide senales.js con las piezas de src/mundo/obras.js y via.js.
import * as THREE from 'three';
import { banderola, lateral, portico, hitoKm, materiales } from '../mundo/obras.js';
import { señalLimite } from '../mundo/via.js';
import { matNodo } from '../mundo/base.js';
const pinta = (g, c) => { g = g.toNonIndexed(); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }; // conserva uv, que el galvanizado necesita
const disco = {}, chapa = v => disco[v] ||= matNodo({ map: señalLimite(v), roughness: .38, alphaTest: .5 }); let palo, cara, dorso, poste, placa;
const pieza = o => { // en ejes locales: x = derecha de la marcha, y = arriba, z = hacia quien conduce, origen en el eje de la calzada
  const g = new THREE.Group();
  if (o.k === 'limite') { palo ||= pinta(new THREE.CylinderGeometry(.038, .038, 3.4, 10), '#fff'); cara ||= new THREE.CircleGeometry(.45, 40); dorso ||= pinta(new THREE.CylinderGeometry(.45, .45, .025, 40).rotateX(Math.PI / 2), '#b9bec1'); const p = new THREE.Mesh(palo, materiales().galva), a = new THREE.Mesh(cara, chapa(o.v)), b = new THREE.Mesh(dorso, materiales().galva); p.position.set(o.u, o.dy + 1.3 * o.R, 0); p.scale.y = .92 * o.R; a.position.set(o.u, o.dy + 2.35 * o.R, .066); b.position.set(o.u, o.dy + 2.35 * o.R, .05); a.scale.setScalar(o.R); b.scale.set(o.R, o.R, 1); p.castShadow = b.castShadow = true; g.add(p, a, b); }
  else if (o.k === 'hito') { poste ||= pinta(new THREE.BoxGeometry(.08, 1.5, .05), '#fff'); placa ||= new THREE.PlaneGeometry(.5, .75); const p = new THREE.Mesh(poste, materiales().galva), t = hitoKm(o.vias, o.km), a = new THREE.Mesh(placa, matNodo({ map: t, roughness: .4 })); p.position.set(o.u, o.dy + .55, 0); a.position.set(o.u, o.dy + 1.2, .03); p.castShadow = true; g.add(p, a); }
  else if (o.k === 'banderola') { const b = banderola(0, o.c); b.position.set(o.u, 0, 0); g.add(b); }
  else if (o.k === 'lateral') { const b = lateral(0, o.c, 1.7), c = new THREE.Box3().setFromObject(b); b.position.set(o.W + 1.4 - c.min.x, o.dy, 0); g.add(b); }
  else if (o.k === 'portico') { const w = o.W + o.izq, c = (o.W - o.izq) / 2, a = 4.4, ex = Math.min(o.W - 1.4, c + w * .27); g.add(portico(-o.izq, o.u, [{ x: c - w * .24, ...o.P, flechas: o.n > 2 ? [-.55, .55] : [0], ancho: Math.min(a, w * .44), letra: .34 }, { x: ex, ...o.c, letra: .3 }])); }
  return g;
};
export function rotular(o, x0, z0) { const g = pieza(o), X = new THREE.Vector3(-o.tz, 0, o.tx), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(-o.tx, 0, -o.tz); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o.x - x0, o.y, o.z - z0)); return g; }
export const soltar = g => g.traverse(m => { const t = m.material?.map; if (!t || Object.values(disco).includes(m.material)) return; t.dispose(); m.material.dispose(); if (m.geometry !== placa) m.geometry.dispose(); });
