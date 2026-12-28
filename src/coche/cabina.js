// Habitáculo fijo: asientos, salpicadero, consola, guarnecidos. Lo que se mueve está en mandos.js. x+ = izquierda del conductor.
import * as THREE from 'three';
import { vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../util.js';
import { ZD, ZT, RR, F, perfil, superficie, normalEn } from './forma.js';
import { taller, hue } from './taller.js';
export function cabina(yo, g) {
  const { P, add } = taller(), G = [];
  for (const x of [.36, -.36]) { add(hue(.50, .16, .52), x, .50, .02, -.12, 0, 0, G); add(hue(.48, .62, .15), x, .80, -.30, -.28, 0, 0, G); add(hue(.27, .16, .09, .6), x, 1.17, -.42, -.2, 0, 0, G); } add(hue(1.22, .16, .50), 0, .52, -.80, -.1, 0, 0, G); add(hue(1.22, .56, .15), 0, .80, -1.10, -.36, 0, 0, G); for (const x of [.36, -.36]) add(hue(.26, .13, .08, .6), x, 1.09, -1.20, -.2, 0, 0, G);
  add(hue(1.40, .26, .52, .5), 0, .80, .74); add(hue(.42, .11, .28, .6), .36, .925, .62); add(new THREE.BoxGeometry(1.44, .02, .36), 0, .925, -1.42); add(new THREE.BoxGeometry(1.5, .03, 2.6), 0, .27, -.2); add(new THREE.BoxGeometry(.24, .22, 1.0), 0, .40, .25); 
  add(hue(.23, .07, .05, .7), 0, 1.235, .40); add(new THREE.BoxGeometry(.02, .07, .02), 0, 1.285, .42);
  const o = new THREE.Mesh(mergeGeometries(P), yo.mat('#1d1f21', .8)), t = new THREE.Mesh(mergeGeometries(G), yo.mat('#3a3e43', .95)); for (const q of [o, t]) { q.castShadow = true; q.receiveShadow = true; g.add(q); }
}
