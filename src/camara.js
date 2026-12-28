// Cámaras de conducción: persecución (dos distancias), capó y conductor.
import * as THREE from 'three';
import { clamp, lerp, wrapPi } from './util.js';
export class Camara {
  constructor(asp) { this.c = new THREE.PerspectiveCamera(55, asp, .08, 12000); this.modo = 0; this.yaw = null; this.oy = 0; this.op = 0; this.v = new THREE.Vector3(); this.fov = 55; this.y = null; }
  actualizar(dt, coche, ent, mat, road) {
    const c = this.c, v = Math.hypot(coche.vx, coche.vy), mira = ent.k('KeyC'); this.oy += ent.mx * .0026; this.op = clamp(this.op + ent.my * .0020, -.35, .9); ent.mx = ent.my = 0; if (ent.tRaton > 1.6 && v > 1.5) { const k = 1 - Math.exp(-dt * 2.4); this.oy = lerp(wrapPi(this.oy), 0, k); this.op = lerp(this.op, 0, k); }
    if (this.modo < 2) {
      const lejos = this.modo ? 7.6 : 5.7, alt = this.modo ? 2.35 : 1.75; const des = v > 3 ? Math.atan2(coche.vy, Math.abs(coche.vx)) * .55 : 0, obj = coche.yaw + des + (coche.vx < -2 ? Math.PI : 0); if (this.yaw === null) this.yaw = obj; this.yaw += wrapPi(obj - this.yaw) * (1 - Math.exp(-dt * (2.6 + v * .16)));
      const a = this.yaw + this.oy + (mira ? Math.PI : 0), pi = .10 + this.op, D = lejos + clamp(coche.ax, -8, 6) * .05 + v * .012; const px = coche.x - Math.cos(a) * D * Math.cos(pi), pz = coche.z - Math.sin(a) * D * Math.cos(pi); this.y = this.y === null ? coche.y : lerp(this.y, coche.y, 1 - Math.exp(-dt * 9)); let py = this.y + alt + Math.sin(pi) * D * .75; const s = road.surface(px, pz, coche.hint); py = Math.max(py, s.y + .45);
      c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(coche.x + Math.cos(a) * 1.2, this.y + 1.05, coche.z + Math.sin(a) * 1.2); const f = 52 + clamp(v / 50, 0, 1) * 17; this.fov = lerp(this.fov, f, 1 - Math.exp(-dt * 3));
    } else { const p = this.modo === 2 ? [.95, 1.18, 0] : [-.10, 1.14, .36], q = new THREE.Vector3(p[2], p[1], p[0]); if (mira) q.set(0, 1.2, -1.9); q.applyMatrix4(mat); c.position.copy(q); const m = new THREE.Matrix4().extractRotation(mat); const a = -this.oy * .9 + (mira ? Math.PI : 0), d = new THREE.Vector3(Math.sin(a), -this.op * .8 - .045, Math.cos(a)).applyMatrix4(m); c.up.set(0, 1, 0).applyMatrix4(m).lerp(new THREE.Vector3(0, 1, 0), .3); c.lookAt(q.add(d)); this.fov = lerp(this.fov, this.modo === 2 ? 60 : 58, .2); }
    if (Math.abs(c.fov - this.fov) > .01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
