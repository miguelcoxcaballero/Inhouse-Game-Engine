// Movimiento propio estimado con el GPS y las órdenes que da el propio piloto. No lee velocímetro ni posición real.
import { clamp, lerp, wrap } from './mat.js';
export const COCHE = { masa: 1170, wb: 2.58, sub: .000446, deriva: .0074, cda: .372, rod: 165, freno: 11200, camEje: 1.71 }; // ficha del coche; camEje: de la cámara al eje trasero
export const fuerzaMax = v => Math.min(3900, 58000 / Math.max(v, 6)), inercia = v => v < .3 ? 0 : -(COCHE.cda * v * v + COCHE.rod + 330 * clamp(v / 6, 0, 1)) / COCHE.masa; // aceleración con el pie levantado
export const guinada = (v, d) => v * Math.tan(d) / (COCHE.wb + COCHE.sub * v * v);
export class Movimiento {
  constructor() { this.v = 0; this.b = 0; this.r = 0; this.t = null; this.h = []; this.dist = 0; this.g = null; this.rg = 0; this.edad = 9; this.rumbo = null; }
  paso(t, ord) { // ord = órdenes propias, o null si conduce la persona
    if (this.t === null) { this.t = t; return; } const dt = clamp(t - this.t, 0, .2); this.t = t; this.edad += dt; let a = 0;
    if (ord) { a = (ord.gas > .01 ? (ord.gas * fuerzaMax(this.v) - COCHE.cda * this.v ** 2 - COCHE.rod) / COCHE.masa : inercia(this.v)) - ord.freno * COCHE.freno / COCHE.masa * (this.v > .05 ? 1 : 0) + this.b; this.r = guinada(this.v, ord.dir); } else { this.b *= Math.exp(-dt); a = this.b; this.r = this.rg; }
    this.a = a; this.v = Math.max(0, this.v + a * dt); if (ord && ord.freno > .15 && this.v < .15) this.v = 0; this.dist += this.v * dt; if (this.rumbo !== null) this.rumbo = wrap(this.rumbo + this.r * dt); this.h.push([t, this.v, this.r, this.dist]); if (this.h.length > 240) this.h.splice(0, 120);
  }
  en(t) { const h = this.h; for (let i = h.length - 1; i >= 0; i--) if (h[i][0] <= t) return h[i]; return h[0] || [t, this.v, this.r, this.dist]; }
  gps(d, ord) { const h = this.en(d.t), e = d.v - h[1]; if (this.edad > 2 || Math.abs(e) > 4) { /* 4 m/s de golpe no los da ningún coche: lo equivocado es la estimación */ this.v = d.v; this.b = 0; this.h = [[d.t, d.v, this.r, this.dist]]; } else { const k = e * (ord ? .22 : .5); this.v = Math.max(0, this.v + k); this.b = clamp(this.b + e * (ord ? .22 : .9), -2.5, 2.5); for (let i = this.h.length - 1; i >= 0 && this.h[i][0] >= d.t - .3; i--) this.h[i][1] += k; }
    if (d.rumbo !== null && this.g && this.g.rumbo !== null && d.t > this.g.t) { const r = wrap(d.rumbo - this.g.rumbo) / (d.t - this.g.t); this.rg = lerp(this.rg, clamp(r, -1, 1), .35); } if (d.rumbo !== null) { const p = wrap(d.rumbo + this.r * .15); this.rumbo = this.rumbo === null ? p : wrap(this.rumbo + wrap(p - this.rumbo) * .15); } this.g = d; this.edad = 0; }
}
