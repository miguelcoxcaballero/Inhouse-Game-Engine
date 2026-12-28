// Dinámica del coche: modelo de bicicleta con neumáticos que saturan, transferencia de carga, suspensión y colisiones.
// Parámetros del Megane Classic 1.6 16V RXE de 1999 (km77) y equilibrio de agarre de Forja (data/handling/cars.toml, "sedan").
import { clamp, lerp, sstep, wrapPi } from './util.js';
export const MEGANE = { masa: 1095 + 75, wb: 2.58, a: 1.02, vias: 1.441, hcg: .54, Iz: 1750, r: .3015, L: 4.40, W: 1.699, ejeDel: 1.37, grip: .87, gripTras: 1.06, B: 10.5, C: 1.42, par: 148, pot: 79000, marchas: [3.36, 1.86, 1.32, 1.03, .82], final: 3.95, freno: 11200, reparto: .66, cda: .31 * 2.0 * .5 * 1.2, girMax: .60, dir: 16.5 };
const G = 9.81;
export class Coche {
  static V3 = class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } };
  constructor(road, s, carril = 2) { this.road = road; this.p = MEGANE; this.colocar(s, carril); }
  colocar(s, carril = 2, dir = 1) { const q = this.road.at(s, this.road.laneU(s, carril, dir)); Object.assign(this, { x: q.x, z: q.z, y: q.y, yaw: Math.atan2(q.tz * dir, q.tx * dir), vx: 0, vy: 0, w: 0, dir: 0, gas: 0, freno: 0, mano: 0, marcha: 1, rpm: 800, rueda: 0, ax: 0, ay: 0, atras: false, hint: q ? this.road.idx(s) : 0, cab: 0, vcab: 0, bal: 0, vbal: 0, alt: 0, valt: 0, golpe: 0, choque: 0, fuera: false, derrape: 0, tCambio: 0, hSuelo: 0 }); const f = this.road.surface(this.x, this.z, this.hint); this.y = f.y; this.info = f; this.pit = 0; this.rol = 0; }
  // ordenes: gas 0..1, freno 0..1, dir en radianes de rueda (positivo = derecha), mano 0..1
  paso(dt, o) {
    const p = this.p, m = p.masa; let { vx, vy, w } = this; const v = Math.hypot(vx, vy); this.gas = o.gas; this.freno = o.freno; this.mano = o.mano; this.dir += clamp(o.dir - this.dir, -1.5 * dt, 1.5 * dt); const d = this.dir;
    const f = this.road.surface(this.x, this.z, this.hint); this.hint = f.i; this.info = f; this.fuera = f.off; const mu = p.grip * (f.off ? .62 : 1);
    // cargas por eje con transferencia longitudinal
    const b = p.wb - p.a, dz = m * this.ax * p.hcg / p.wb, Nf = Math.max(400, m * G * b / p.wb - dz), Nr = Math.max(400, m * G * p.a / p.wb + dz);
    // motor
    const signo = this.atras ? -1 : 1, rel = this.atras ? 3.55 : p.marchas[this.marcha - 1], vr = Math.abs(vx) / p.r; this.rpm = lerp(this.rpm, Math.max(800 + this.gas * 900 * (v < 3 ? 1 : 0), vr * rel * p.final * 9.549), 1 - Math.exp(-dt * 14)); this.tCambio = Math.max(0, this.tCambio - dt);
    if (!this.atras && this.tCambio <= 0) { const q = vr * rel * p.final * 9.549, sube = lerp(2500, 6050, Math.pow(this.gas, 1.3)); if (q > sube && this.marcha < 5) { this.marcha++; this.tCambio = .28; } else if (this.marcha > 1 && vr * p.marchas[this.marcha - 2] * p.final * 9.549 < sube * .70) { this.marcha--; this.tCambio = .22; } }
    const curva = r => r < 3750 ? lerp(.68, 1, clamp((r - 800) / 2950, 0, 1)) : r < 6200 ? Math.min(1, (p.pot / (r / 9.549)) / p.par) : Math.max(0, 1 - (r - 6200) / 300); let Fm = 0; if (this.tCambio <= .08) Fm = this.gas * p.par * curva(this.rpm) * rel * p.final * .90 / p.r * signo; if (this.gas < .02 && v > 2 && !this.atras) Fm = -(28 + this.rpm * .006) * rel * p.final / p.r * .55 * clamp(v / 6, 0, 1);
    const sv = Math.sign(vx) * clamp(Math.abs(vx) / .35, 0, 1), Fb = this.freno * p.freno * sv; let Ff = Fm - Fb * p.reparto, Fr = -Fb * (1 - p.reparto) - this.mano * mu * Nr * .95 * sv;
    const cf = mu * Nf, cr = mu * p.gripTras * Nr * (1 - .35 * this.mano); Ff = clamp(Ff, -cf * .97, cf * .92); Fr = clamp(Fr, -cr * (this.mano > .05 ? 1 : .68), cr); // ABS y control de tracción suaves
    // fuerzas laterales
    const vxs = Math.max(Math.abs(vx), 2.2), af = Math.atan2(vy + p.a * w, vxs) - d * Math.sign(vx || 1) * (vx < -.2 ? -1 : 1) * (vx < 0 ? -1 : 1), ar = Math.atan2(vy - b * w, vxs), my = (al, c, lon) => -c * Math.sin(p.C * Math.atan(p.B * al)) * Math.sqrt(Math.max(.06, 1 - (lon / c) ** 2)); let Yf = my(vx < 0 ? Math.atan2(vy + p.a * w, vxs) + d : af, cf, Ff), Yr = my(ar, cr, Fr);
    const res = p.cda * vx * Math.abs(vx) + (f.off ? 480 : 165) * sv, pend = -m * G * f.grade * (Math.cos(this.yaw) * f.tx + Math.sin(this.yaw) * f.tz), cd = Math.cos(d), sd = Math.sin(d); const ax = (Ff * cd - Yf * sd + Fr - res + pend) / m, ay = (Yf * cd + Ff * sd + Yr) / m, aw = (p.a * (Yf * cd + Ff * sd) - b * Yr) / p.Iz;
    vx += (ax + w * vy) * dt; vy += (ay - w * vx) * dt; w += aw * dt;
    { const k = sstep(4, 1.2, Math.abs(vx)), wc = vx * Math.tan(d) / p.wb; w = lerp(w, wc, k * Math.min(1, dt * 30)); vy = lerp(vy, wc * b, k * Math.min(1, dt * 30)); } // a baja velocidad, cinemático
    if (Math.abs(vx) < .25 && this.gas < .03 && (this.freno > .05 || this.mano > .1 || Math.abs(f.grade) < .012)) { vx *= Math.exp(-dt * 12); if (this.freno > .05 || this.mano > .1) vx = Math.abs(vx) < .06 ? 0 : vx; }
    this.ax = lerp(this.ax, ax, Math.min(1, dt * 12)); this.ay = lerp(this.ay, vx * w, Math.min(1, dt * 12)); this.derrape = Math.max(0, Math.abs(ar) - .10) * sstep(3, 8, v) + (this.freno > .9 && v > 5 ? .05 : 0) + (this.mano > .3 && v > 3 ? .12 : 0);
    this.yaw = wrapPi(this.yaw + w * dt); const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.x += (vx * c - vy * s) * dt; this.z += (vx * s + vy * c) * dt; this.vx = vx; this.vy = vy; this.w = w; this.rueda += vx / p.r * dt; this._muros(f, dt); this._chasis(dt, f, v);
  }
  // convenio: yaw en el plano (x,z), eje lateral positivo a la derecha
  _muros(f) { // biondas y fachadas: rebote lateral con pérdida de velocidad
    const road = this.road, P = f.P, i = f.i, B = road.bar ? road.bar[i] : 0, hw = P.city > .4 ? .95 : .92, u = f.u; let lim = 1e9, lo = -1e9; const d = road.uBarrera ? road.uBarrera(P) : 1e9, giro = Math.abs(Math.sin(this.yaw - Math.atan2(f.tz, f.tx))) * 1.25; if (B & 2 && u < d + 1) lim = d - .06 - hw - giro; if (B & 1 && u > -d - 1) lo = -(d - .06 - hw - giro); if (B & 4) { const q = P.m - .55 + .06 + hw + giro; if (u > 0) lo = Math.max(lo, q); else lim = Math.min(lim, -q); }
    if (P.city > .5 && road.edif) for (const [a, b, l] of road.edif) if (f.s > a - 1 && f.s < b + 1) { if (l > 0) lim = Math.min(lim, P.out - hw - giro * .8); else lo = Math.max(lo, -(P.out - hw - giro * .8)); }
    let pen = 0; if (u > lim) pen = u - lim; else if (u < lo) pen = u - lo; if (!pen || Math.abs(pen) > 5) return; const nx = f.tz * Math.sign(pen), nz = -f.tx * Math.sign(pen); this.x += nx * Math.abs(pen); this.z += nz * Math.abs(pen); this.impulso(nx, nz, .15, .18);
  }
  velMundo() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.vx * c - this.vy * s, this.vx * s + this.vy * c]; }
  impulso(nx, nz, rest, roz, vox = 0, voz = 0, reparto = 1) { let [X, Z] = this.velMundo(); const vn = (X - vox) * nx + (Z - voz) * nz; if (vn >= 0) return 0; const j = -(1 + rest) * vn * reparto; X += nx * j; Z += nz * j; const tx = -nz, tz = nx, vt = X * tx + Z * tz, q = clamp(-vt * roz, -Math.abs(vn) * .5, Math.abs(vn) * .5); X += tx * q; Z += tz * q; const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.vx = X * c + Z * s; this.vy = -X * s + Z * c; const lado = nx * c + nz * s; this.w += clamp((-nx * s + nz * c) * lado * -vn * .10, -1.2, 1.2) * reparto; this.w *= .9; if (-vn > .8) this.choque = Math.max(this.choque, -vn); return -vn; }
  _chasis(dt, f, v) { // altura, cabeceo y balanceo con muelles; el firme mete baches
    const p = this.p, c = Math.cos(this.yaw), s = Math.sin(this.yaw), N = this.road.noise, h = (ax, ay) => { const x = this.x + c * ax - s * ay, z = this.z + s * ax + c * ay, q = this.road.surface(x, z, this.hint), r = f.off ? .035 : .0045 + .004 * q.P.city; return q.y + r * N.n2(x * 1.9, z * 1.9) + (f.off ? .05 : .006) * N.n2(x * .45, z * .45) - (N.n2(x * .31 + 40, z * .31) > .56 && !f.off ? .012 : 0); };
    const a = p.ejeDel, b = p.wb - a, t = p.vias / 2, h1 = h(a, -t), h2 = h(a, t), h3 = h(-b, -t), h4 = h(-b, t); this.hr = [h1, h2, h3, h4]; const y0 = ((h1 + h2) * b + (h3 + h4) * a) / (2 * p.wb), pit0 = Math.atan2((h1 + h2 - h3 - h4) / 2, p.wb), rol0 = Math.atan2((h2 + h4 - h1 - h3) / 2, p.vias);
    const sub = 1; if (this.pit0 === undefined || Math.abs(y0 - this.y) > 1.5) { this.y = y0; this.valt = 0; } const K = 95, D = 2 * .32 * Math.sqrt(K); this.valt += (K * (y0 - this.y) - D * (this.valt - (y0 - (this.y0 ?? y0)) / dt)) * dt; this.y += this.valt * dt; this.y = clamp(this.y, y0 - .09, y0 + .13); this.y0 = y0;
    const kp = 88, dp = 2 * .42 * Math.sqrt(kp), tp = pit0 + this.ax * .0052; this.vcab += (kp * (tp - this.pit) - dp * this.vcab) * dt; this.pit += this.vcab * dt; const kr = 78, dr = 2 * .33 * Math.sqrt(kr), tr = rol0 + this.ay * .0082; this.vbal += (kr * (tr - this.rol) - dr * this.vbal) * dt; this.rol += this.vbal * dt; this.pit0 = pit0; this.rol0 = rol0; this.golpe = Math.abs(this.valt) + Math.abs(this.vcab);
  }
}
