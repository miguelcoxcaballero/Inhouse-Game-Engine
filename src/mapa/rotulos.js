// Dibuja las señales que decide senales.js con las piezas de src/mundo/obras.js y via.js.
import * as THREE from 'three';
import { banderola, lateral, portico, hitoKm, materiales } from '../mundo/obras.js';
import { juego, lote } from '../mundo/senales-es.js';
import { matNodo } from '../mundo/base.js';
const pinta = (g, c) => { g = g.toNonIndexed(); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }; // conserva uv, que el galvanizado necesita
let poste, placa, jgo;
const pieza = o => { // en ejes locales: x = derecha de la marcha, y = arriba, z = hacia quien conduce, origen en el eje de la calzada
  const g = new THREE.Group();
  if (o.k === 'hito') { poste ||= pinta(new THREE.BoxGeometry(.08, 1.5, .05), '#fff'); placa ||= new THREE.PlaneGeometry(.5, .75); const p = new THREE.Mesh(poste, materiales().galva), t = hitoKm(o.vias, o.km), a = new THREE.Mesh(placa, matNodo({ map: t, roughness: .4 })); p.position.set(o.u, o.dy + .55, 0); a.position.set(o.u, o.dy + 1.2, .03); p.castShadow = true; g.add(p, a); }
  else if (o.k === 'banderola') { const b = banderola(0, o.c); b.position.set(o.u, 0, 0); g.add(b); }
  else if (o.k === 'lateral') { const b = lateral(0, o.c, 1.7), c = new THREE.Box3().setFromObject(b); b.position.set(o.W + 1.4 - c.min.x, o.dy, 0); g.add(b); }
  else if (o.k === 'portico') { const w = o.W + o.izq, c = (o.W - o.izq) / 2, a = 4.4, ex = Math.min(o.W - 1.4, c + w * .27); g.add(portico(-o.izq, o.u, [{ x: c - w * .24, ...o.P, flechas: o.n > 2 ? [-.55, .55] : [0], ancho: Math.min(a, w * .44), letra: .34 }, { x: ex, ...o.c, letra: .3 }])); }
  return g;
};
export function rotular(o, x0, z0) { const g = pieza(o), X = new THREE.Vector3(-o.tz, 0, o.tx), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(-o.tx, 0, -o.tz); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o.x - x0, o.y, o.z - z0)); return g; }
export const soltar = g => g.traverse(m => { const t = m.material?.map; if (m.liberar) return m.liberar(); if (jgo?.material === m.material) return m.geometry.dispose(); if (!t) { if (m.geometry && m.geometry !== poste && m.geometry !== placa) m.geometry.dispose(); return; } /* postes y vigas: hechos a medida para cada señal */ t.dispose(); m.material.dispose(); if (m.geometry !== placa) m.geometry.dispose(); });
// Señales verticales del catálogo: las de siempre comparten atlas y material en todo el mapa; las de poblado, que llevan nombre, van en un lote propio por grupo.
const FIJAS = ['R-1', 'R-2', 'S-13', 'S-1', 'S-1a', 'S-2', 'S-2a', 'P-13a', 'P-13b', 'P-14a', 'P-14b', 'S-26a', 'S-26b', 'S-26c', 'S-991b', 'R-305', 'R-502', 'B-VERTICE', 'R-402', 'P-4', { codigo: 'B-CURVA', datos: { galones: 4, sentido: 'derecha' } }, { codigo: 'P-18', datos: { obras: true } }, ...['derecha', 'izquierda'].map(sentido => ({ codigo: 'B-CURVA', datos: { galones: 1, sentido } })), ...[20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120].map(velocidad => ({ codigo: 'R-301', datos: { velocidad } }))];
export function senalar(L, x0, z0) { const X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), g = new THREE.Group(), E = L.map(o => ({ codigo: o.c, datos: o.d, via: o.via, matriz: new THREE.Matrix4().makeBasis(X.set(-o.tz, 0, o.tx), Y, Z.set(-o.tx, 0, -o.tz)).setPosition(o.x - x0 - o.tz * o.u, o.y + o.dy, o.z - z0 + o.tx * o.u) })), A = E.filter(e => !e.datos.poblado), B = E.filter(e => e.datos.poblado); jgo ||= juego(FIJAS, { maximo: 2048, resolucion: 256, sombras: true }); if (A.length) g.add(jgo.colocar(A)); if (B.length) g.add(lote(B, { maximo: 1024, resolucion: 512, sombras: true })); let mx = 0, mz = 0, r = 0; for (const o of L) { mx += o.x / L.length; mz += o.z / L.length; } for (const o of L) r = Math.max(r, Math.hypot(o.x - mx, o.z - mz)); g.name = 'lote'; g.userData = { x: mx, z: mz, r }; return g; }
