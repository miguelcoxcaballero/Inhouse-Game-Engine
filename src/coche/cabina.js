// Habitáculo fijo del Megane: salpicadero, consola, asientos y guarnecidos en cuatro mallas (plástico, tela, moqueta y rotulación) más el espejo. Lo que se mueve está en mandos.js. x+ = izquierda del conductor.
import * as THREE from 'three';
import { Lote, Horno, redondo } from './cabina-malla.js';
import { materiales } from './cabina-mat.js';
import { tablero } from './cabina-tablero.js';
import { asientos } from './cabina-asientos.js';
import { revestimiento } from './cabina-revest.js';
// sitios que se dejan libres para mandos.js: cuadro (hueco de .36 x .15 bajo la visera), base de la palanca, ranura del freno de mano y pedales
export const PUESTOS = { cuadro: [.36, .945, .60], palanca: [0, .47, .30], freno: [0, .45, -.02], pedales: { gas: [.25, .35, .95], freno: [.36, .35, .95], embrague: [.47, .35, .95] } };
export function cabina(yo, g) {
  const P = new Lote(), T = new Lote(), M = new Lote(), R = new Lote(), m = materiales(yo), h = new Horno(); tablero(P, R); asientos(P, T, M); const Me = revestimiento(P, T, M, R);
  for (const l of [P, T, M]) h.ocupa(l); for (const l of [P, T, M, R]) h.cuece(l); yo.hornear = (geo, M4) => h.geometria(geo, M4); // para que mandos dé a sus piezas la misma luz de ventanillas
  for (const [l, mat, som] of [[P, m.plas, true], [T, m.tela, true], [M, m.moq, false], [R, m.rot, false]]) g.add(l.malla(mat, som));
  const E = new Lote(); E.tinta('#ffffff', .05).losa(redondo(.212, .052, .022, 8), Me, { h: .003, r: .001 }); const e = E.malla(yo.mat('#aeb6bc', .05, 1), false); g.add(e); yo.espejoInterior = e;
}
