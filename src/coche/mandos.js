// Mandos que se mueven: volante y, por hacer, palanca de cambios, pedales, freno de mano, palancas de luces y agujas del cuadro.
import * as THREE from 'three';
import { vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp } from '../util.js';
import { ZD, ZT, RR, F, perfil, superficie, normalEn } from './forma.js';
import { taller, hue } from './taller.js';
export class Mandos {
  constructor(yo, g) {
    // volante: gira alrededor de la columna; su eje es el z local del grupo
    const { P, add } = taller(), v = this.volante = new THREE.Group(), e = this.eje = new THREE.Group(); e.position.set(.36, .90, .36); e.rotation.x = -.42; e.add(v); g.add(e);
    add(new THREE.TorusGeometry(.185, .017, 12, 40), 0, 0, 0); add(hue(.13, .10, .05, .7), 0, 0, .005); for (const a of [.3, 2.84, 4.71]) add(new THREE.BoxGeometry(.17, .03, .02).translate(.09, 0, 0).rotateZ(a), 0, 0, 0);
    v.add(new THREE.Mesh(mergeGeometries(P), yo.mat('#1d1f21', .8))); const C = []; add(new THREE.CylinderGeometry(.03, .035, .32, 12), .36, .84, .52, 1.15, 0, 0, C); const c = new THREE.Mesh(mergeGeometries(C), yo.mat('#1d1f21', .8)); g.add(c); for (const q of [v.children[0], c]) q.castShadow = q.receiveShadow = true;
  }
  // e: { dir (rad de rueda, + a la derecha), gas, freno, mano, embrague, marcha (-1 atrás, 0 punto, 1-5), v (m/s), rpm, luces, izq, der, claxon }
  paso(e, dt) { this.volante.rotation.z = e.dir * 16.5; }
}
