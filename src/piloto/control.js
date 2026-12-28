// Leyes de conducción portadas de Forja (engine/crates/forja_vehicle/src/driver.rs): IDM, MOBIL y persecución pura.
import { clamp } from './mat.js';
import { COCHE, fuerzaMax, inercia } from './estado.js';
export const CONDUCTOR = { a: 1.6, b: 2.0, T: 1.3, s0: 2.0, delta: 4, cortesia: .3, umbral: .2, bSeg: 3 }; const EMERGENCIA = 9;
export const idmLibre = (p, v, v0) => { v0 = Math.max(v0, .1); return v <= v0 ? p.a * (1 - (v / v0) ** p.delta) : -p.b * (1 - (v0 / v) ** (p.a * p.delta / p.b)); };
export function idm(p, v, v0, hueco, vl) { const li = idmLibre(p, v, v0); if (hueco === null || hueco === undefined) return li; const s = p.s0 + Math.max(0, v * p.T + v * (v - vl) / (2 * Math.sqrt(p.a * p.b))); return Math.max(-EMERGENCIA, Math.min(li, p.a) - p.a * (s / Math.max(hueco, .1)) ** 2); }
// IDM frena a fondo en cuanto falta hueco, aunque el de delante vaya casi igual de rápido: con medidas de cámara eso son frenazos. Tope: lo que de verdad hace falta para no alcanzarlo, con margen
export function seguir(p, v, v0, hueco, vl, sv = 0) { const a = idm(p, v, v0, hueco, vl), dv = Math.max(0, v - Math.max(0, vl - Math.min(sv, 2.5))), h = Math.max(hueco - 2.5, .3), falta = clamp(1 - hueco / (.6 * v + 2.5), 0, 1); return Math.max(a, -(1.3 + 2.1 * dv * dv / (2 * h) + 4.5 * falta)); }
export function mobil(p, yo, atrasN, atrasV, sesgo = 0) { // yo: [antes, después]; atrasN/atrasV: [antes, después] de los de detrás
  if (atrasN && atrasN[1] < -p.bSeg) return false; if (yo[1] < -p.bSeg) return false; const d = q => q ? q[1] - q[0] : 0; return yo[1] - yo[0] + p.cortesia * (d(atrasN) + d(atrasV)) > p.umbral - sesgo; }
export const persecucion = (wb, lx, ly) => { const ld = Math.hypot(lx, ly); return clamp(Math.atan(2 * wb * (ly / ld) / ld), -.6, .6); };
// aceleración pedida -> pedales, con la perturbación b estimada (pendiente, marcha)
export function pedales(a, v, b) { const q = a - b, ine = inercia(v); if (q >= ine) return { gas: clamp((COCHE.masa * q + COCHE.cda * v * v + COCHE.rod) / fuerzaMax(v), 0, 1), freno: 0 }; return { gas: 0, freno: clamp((ine - q) * COCHE.masa / COCHE.freno, 0, 1) }; }
// volante para seguir el carril: persecución pura sobre la curva vista, con compensación de subviraje e integral del desvío
export class Lateral {
  constructor() { this.i = 0; this.d = 0; }
  paso(dt, L, v, desv) { const cm = 4.5 / Math.max(v * v, 20); if (Math.abs(L.c) > cm) L = { ...L, c: clamp(L.c, -cm, cm), c1: 0 }; /* una curva imposible a esta velocidad es una mala lectura: no se da el volantazo */ const ld = clamp(.62 * v + 3.2, 5.2, 24), X = ld - COCHE.camEje, der = clamp(COCHE.deriva * v * v * L.c, -.05, .05) /* el eje trasero desliza: el coche no va justo hacia donde apunta */, y = L.y0 + desv + X * (L.psi + der + X * (L.c / 2 + X * L.c1 / 6)), wb = COCHE.wb + COCHE.sub * v * v; if (Math.abs(desv) < .2 && v > 2 && Math.abs(L.y0 + desv) < .5) /* con errores grandes no acumula: luego se pasaría de largo */ this.i = clamp(this.i + (L.y0 + desv) * dt * .22, -.35, .35); const o = persecucion(wb, ld, y + this.i * ld / 10); const m = .55 * dt * (v < 12 ? 1.6 : 1); this.d += clamp(o - this.d, -m, m); return this.d; }
  reset(d = 0) { this.i = 0; this.d = d; }
}
