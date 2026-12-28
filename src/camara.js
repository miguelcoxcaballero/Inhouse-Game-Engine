// Cámaras de conducción: persecución (dos distancias), capó y conductor.
import * as THREE from 'three';
import { clamp, lerp, sstep, wrapPi } from './util.js';
const _t = new THREE.Vector3(), _q = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4();
export class Camara {
  constructor(asp) { this.c = new THREE.PerspectiveCamera(55, asp, .08, 12000); this.modo = 0; this.yaw = null; this.oy = 0; this.op = 0; this.v = new THREE.Vector3(); this.fov = 55; this.y = null; this.cab = new THREE.Vector3(); this.vcab = new THREE.Vector3(); this.giro = 0; }
  actualizar(dt, coche, ent, mat, road) {
    const c = this.c, v = Math.hypot(coche.vx, coche.vy), mira = ent.k('KeyC'); this.oy += ent.mx * .0026; this.op = clamp(this.op + ent.my * .0020, -.35, this.modo === 3 ? 1.25 : .9); if (this.modo === 3) this.oy = clamp(this.oy, -2.75, 2.75); ent.mx = ent.my = 0; if (ent.tRaton > 1.6 && v > 1.5) { const k = 1 - Math.exp(-dt * 2.4); this.oy = lerp(wrapPi(this.oy), 0, k); this.op = lerp(this.op, 0, k); }
    if (this.modo < 2) {
      const lejos = this.modo ? 7.6 : 5.7, alt = this.modo ? 2.35 : 1.75; const des = v > 3 ? Math.atan2(coche.vy, Math.abs(coche.vx)) * .55 : 0, obj = coche.yaw + des + (coche.vx < -2 ? Math.PI : 0); if (this.yaw === null) this.yaw = obj; this.yaw += wrapPi(obj - this.yaw) * (1 - Math.exp(-dt * (2.6 + v * .16)));
      const a = this.yaw + this.oy + (mira ? Math.PI : 0), pi = .10 + this.op, D = lejos + clamp(coche.ax, -8, 6) * .05 + v * .012; const px = coche.x - Math.cos(a) * D * Math.cos(pi), pz = coche.z - Math.sin(a) * D * Math.cos(pi); this.y = this.y === null ? coche.y : lerp(this.y, coche.y, 1 - Math.exp(-dt * 9)); let py = this.y + alt + Math.sin(pi) * D * .75; const s = road.surface(px, pz, coche.hint); py = Math.max(py, s.y + .45);
      c.position.set(px, py, pz); c.up.set(0, 1, 0); c.lookAt(coche.x + Math.cos(a) * 1.2, this.y + 1.05, coche.z + Math.sin(a) * 1.2); const f = 52 + clamp(v / 50, 0, 1) * 17; this.fov = lerp(this.fov, f, 1 - Math.exp(-dt * 3));
    } else if (this.modo === 3) this.dentro(dt, coche, mira, mat); else { const p = [.95, 1.18, 0], q = new THREE.Vector3(p[2], p[1], p[0]); if (mira) q.set(0, 1.2, -1.9); q.applyMatrix4(mat); c.position.copy(q); const m = new THREE.Matrix4().extractRotation(mat); const a = -this.oy * .9 + (mira ? Math.PI : 0), d = new THREE.Vector3(Math.sin(a), -this.op * .8 - .045, Math.cos(a)).applyMatrix4(m); c.up.set(0, 1, 0).applyMatrix4(m).lerp(new THREE.Vector3(0, 1, 0), .3); c.lookAt(q.add(d)); this.fov = lerp(this.fov, 60, .2); }
    // En las vistas exteriores el primer plano puede estar más lejos. Se
    // aprovecha mejor la profundidad al separar pintura, asfalto y fachadas.
    // Los ojos conservan el espacio necesario para el volante y los espejos.
    const cerca = this.modo === 3 ? .08 : this.modo === 2 ? .28 : .42;
    if (this.anterior !== this.modo) {
      this.anterior = this.modo;
      this.fov = this.modo === 3 ? 58 : this.modo === 2 ? 60 : 52 + clamp(v / 50, 0, 1) * 17;
    }
    if (c.near !== cerca || Math.abs(c.fov - this.fov) > .01) {
      c.near = cerca;
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
    c.updateMatrixWorld();
  }
  // Ojos del conductor a 1,16 m del suelo. El cuello cede con la aceleración y, al mirar atrás, la cabeza se asoma hacia el hueco entre los asientos o hacia la ventanilla.
  dentro(dt, coche, mira, mat) {
    const c = this.c, h = Math.min(dt, .05), t = _t.set(clamp(coche.ay, -9, 9) * .0042, -Math.min(.02, coche.golpe * .02), clamp(-coche.ax, -9, 9) * .0050); for (let i = 0; i < 4; i++) { const e = h / 4; this.vcab.addScaledVector(this.cab, -120 * e).addScaledVector(t, 120 * e).multiplyScalar(Math.exp(-15 * e)); this.cab.addScaledVector(this.vcab, e); }
    this.giro = lerp(this.giro, mira ? 2.72 : 0, 1 - Math.exp(-dt * 11)); const A = clamp(this.oy * .98 + this.giro, -2.75, 2.75), k = sstep(.9, 2.3, Math.abs(A)), der = A > 0, baja = Math.max(0, this.op - .5), agacha = sstep(.85, 1.2, this.op) * (1 - k); /* al mirar del todo abajo se encoge para ver los pedales por debajo del salpicadero */ // positivo = derecha
    const q = _q.set(.36 - (der ? .22 : -.13) * k, 1.16 + .015 * k - .03 * baja - .25 * agacha, -.12 + .13 * k + .05 * baja * (1 - agacha) - .07 * agacha).add(this.cab), m = _m.extractRotation(mat), d = _d.set(-Math.sin(A), -(this.op * .8 + .07 * (1 - k) - .36 * agacha), Math.cos(A)).applyMatrix4(m); q.applyMatrix4(mat); c.position.copy(q); c.up.set(0, 1, 0).applyMatrix4(m).lerp(_t.set(0, 1, 0), .3); c.lookAt(q.add(d)); this.fov = lerp(this.fov, 58, .2);
  }
}
