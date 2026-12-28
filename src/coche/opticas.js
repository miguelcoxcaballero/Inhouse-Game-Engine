// Ópticas delanteras y pilotos: reflectores, lámparas y fondo.
import * as THREE from 'three';
import { vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../util.js';
import { ZD, ZT, RR, F, perfil, superficie, normalEn } from './forma.js';
import { taller, hue } from './taller.js';
export function opticas(yo, g) {
  const { add } = taller();
  const R = [], B = [], K = []; for (const s of [1, -1]) { for (const [q, y, r, f] of [[.60, .680, .056, 1], [.700, .684, .047, 1], [.49, .668, .032, 0]]) { const a = [], z = superficie(s * q, y, 1), n = normalEn(s * q, y, z), h = r * .9, o = new THREE.Vector3(s * q, y, z).addScaledVector(n, -h - .006 - r * r * 1.5); for (let i = 0; i <= 14; i++) { const t = i / 14; a.push(new THREE.Vector2(.005 + r * t, h * .8 * t * t)); } const l = new THREE.LatheGeometry(a, 36); l.rotateX(Math.PI / 2); add(l, o.x, o.y, o.z, -n.y * .6, Math.atan2(n.x, n.z) * .75, 0, R); if (f) add(new THREE.SphereGeometry(.011, 14, 10), o.x, o.y, o.z + .018, 0, 0, 0, B); } }
  { const A = yo.geoCristal, p = A.attributes.position.array, n = A.attributes.normal.array, I = A.index.array, v = []; for (let t = 0; t < I.length; t += 3) if (p[I[t] * 3 + 2] > 1.45 && p[I[t] * 3 + 1] < .8) for (let k = 0; k < 3; k++) { const i = I[t + k] * 3; v.push(p[i] - n[i] * .062, p[i + 1] - n[i + 1] * .02, p[i + 2] - n[i + 2] * .062); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); K.push(q); }
  const cr = yo.mat('#e8ebee', .10, 1, { side: THREE.DoubleSide }); g.add(new THREE.Mesh(mergeGeometries(R), cr), new THREE.Mesh(mergeGeometries(K), yo.mat('#a9afb4', .22, 1, { side: THREE.DoubleSide }))); const bm = yo.mat('#ffffff', .2); bm.emissiveNode = vec3(1, .95, .85).mul(yo.u.luz.mul(22).add(.15)); g.add(new THREE.Mesh(mergeGeometries(B), bm)); yo.cromo = cr;
}
