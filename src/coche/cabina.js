// Habitáculo fijo del Megane. La malla y la luz de las ventanillas salen de herramientas/megane/cabina.py; aquí solo se carga y se le ponen materiales. Lo que se mueve está en mandos.js. x+ = izquierda del conductor.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Horno } from './cabina-luz.js';
import { materiales } from './cabina-mat.js';
// sitios que se dejan libres para mandos.js: cuadro (hueco de .36 x .15 bajo la visera), base de la palanca, ranura del freno de mano y pedales
export const PUESTOS = { cuadro: [.36, .945, .60], palanca: [0, .47, .30], freno: [0, .45, -.02], pedales: { gas: [.25, .35, .885], freno: [.36, .35, .885], embrague: [.47, .35, .885] } };
const G = await new GLTFLoader().loadAsync(new URL('../../recursos/modelos/megane/cabina.glb', import.meta.url).href), LUZ = await G.parser.getDependency('texture', 0); LUZ.flipY = false; LUZ.colorSpace = THREE.NoColorSpace; LUZ.generateMipmaps = false; LUZ.minFilter = LUZ.magFilter = THREE.LinearFilter; LUZ.channel = 1; LUZ.needsUpdate = true;
export function cabina(yo, g) {
  const m = materiales(yo, LUZ); let h = null; const M = []; G.scene.updateMatrixWorld(true); G.scene.traverse(o => { if (o.isMesh) M.push(o); });
  for (const q of M) { const o = new THREE.Mesh(q.geometry, m[q.name]); o.castShadow = q.name === 'plas' || q.name === 'tela'; o.receiveShadow = true; g.add(o); }
  // para que mandos dé a sus piezas la misma luz de ventanillas: atributo float 'luzi' por vértice
  yo.hornear = (geo, M4) => { if (!h) { h = new Horno(); for (const q of M) h.ocupa({ p: q.geometry.attributes.position.array, i: q.geometry.index.array }); } return h.geometria(geo, M4); };
  const e = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...Array(56)].map((_, i) => { const a = i / 28 * Math.PI, f = v => Math.sign(v) * Math.pow(Math.abs(v), .42); return new THREE.Vector2(f(Math.cos(a)) * .107, f(Math.sin(a)) * .0268); }))), yo.mat('#aeb6bc', .04, 1)), E = new THREE.Matrix4().fromArray(G.parser.json.extras.espejo); e.applyMatrix4(E); g.add(e); yo.espejoInterior = e;
}
