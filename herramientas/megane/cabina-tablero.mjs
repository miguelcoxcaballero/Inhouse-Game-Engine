// Salpicadero y consola, según las fotos del RXE gris: visera antracita de una pieza que baja del cuadro a la cápsula central, parte baja gris violáceo y consola que se estrecha.
import * as THREE from 'three';
import { clamp, lerp, sstep, curve } from '../../src/util.js';
import { altoEn, redondo, elipse, mete, marco } from './cabina-malla.mjs';
import { pbBajo } from './contornos.mjs';
import { ANT, NEG, GRI, uvAtl } from '../../src/coche/cabina-mat.js';
const cima = curve([[-.76, .935], [-.6, .965], [-.4, .985], [-.2, .994], [0, 1.017], [.2, 1.041], [.36, 1.048], [.5, 1.030], [.62, .985], [.76, .94]]); // lomo del cojín
const bocaA = curve([[-.76, .868], [-.5, .862], [-.25, .862], [-.175, .866], [-.158, .905], [-.12, .938], [-.05, .964], [.05, .991], [.2, 1.017], [.36, 1.027], [.48, 1.009], [.55, .976], [.585, .935], [.60, .895], [.66, .888], [.76, .885]]); // borde de la visera (o unión con lo gris)
const bocaB = curve([[-.76, .868], [-.5, .862], [-.25, .862], [-.175, .866], [-.158, .870], [.15, .872], [.2, .864], [.55, .862], [.585, .870], [.60, .895], [.66, .888], [.76, .885]]);
const labio = curve([[-.76, .60], [-.6, .553], [-.3, .528], [-.16, .526], [0, .530], [.2, .505], [.36, .495], [.5, .508], [.6, .530], [.76, .585]]);
const sd = (x, y, w, h, r) => { const a = Math.abs(x) - w / 2 + r, b = Math.abs(y) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
export const CON = marco([-.005, .72, .487], [-1, 0, 0], [0, .982, .189]);
const T = (M, x, y, z = 0) => M.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
const bajo = (x, y) => labio(x) + .008 - .12 * (bocaB(x) - y); // cara de la parte gris
function rejilla(P, M, w, h, n, v, prof = .02) { const Mp = P.M; P.M = null; // lamas horizontales con aletas verticales detrás; w(y) da el ancho en cada altura
  P.tinta(NEG, .5); for (let i = 0; i < n; i++) { const y = h * ((i + .5) / n - .5), a = w(y); if (a < .012) continue; P.geo(new THREE.BoxGeometry(a, .0024, .013).rotateX(.22), T(M, 0, y, -.0065)); P.geo(new THREE.CylinderGeometry(.0017, .0017, a, 8).rotateZ(Math.PI / 2), T(M, 0, y - .0012, -.0004)); }
  P.tinta('#0b0c0d', .7); for (let i = 0; i < v; i++) { const x = w(0) * ((i + .5) / v - .5); P.geo(new THREE.BoxGeometry(.0016, h * .94, .010), T(M, x, 0, -prof + .004)); } P.tinta('#030303', 1).geo(new THREE.PlaneGeometry(w(0) * 1.06, h * 1.06), T(M, 0, 0, -prof - .004)); lengueta(P, M); P.M = Mp; }
const lengueta = (P, M) => { const A = P.M; P.M = M; P.tinta('#2c2e31', .5).caja(.018, .0060, .008, 0, 0, .001, .5, 0, 0, 0, 10, 8); P.M = A; };
export function tablero(P, R) {
  // --- cojín superior
  const N = 64, X = [...Array(N + 1)].map((_, i) => lerp(-.755, .755, i / N)), pad = [], boca = []; P.tinta(ANT, .74);
  const finZ = X.map(x => { const a = Math.abs(x), b = pbBajo(x) - .004; return a < .50 ? b : lerp(b, .88, sstep(.50, .66, a)); }), yPad = (x, z, zw) => { const h = cima(x) - bocaA(x), a = labio(x) + .045 + .05 * clamp(h / .12, 0, 1), t = clamp((zw - z) / (zw - a), 0, 1); return Math.min(lerp(.936, cima(x), 1 - (1 - t) ** 2), altoEn(x, z) - .0155); };
  X.forEach((x, i) => { const zw = finZ[i], c = cima(x), yt = bocaA(x), h = c - yt, rz = .045 + .05 * clamp(h / .12, 0, 1), a = labio(x) + rz, r = []; for (let k = 0; k <= 9; k++) { const z = lerp(zw, a, k / 9), y = k === 9 ? c : yPad(x, z, zw); r.push([x, y, z, clamp(sd(x + .45, z - .735, .35, .17, .03), -.1, .1)]); } for (let k = 1; k <= 8; k++) { const t = k / 8 * Math.PI / 2; r.push([x, yt + h * Math.cos(t), labio(x) + rz * (1 - Math.sin(t))]); } pad.push(r);
    const yb = bocaB(x), H = yt - yb, f = clamp(H * 1.08, 0, .168), z0 = labio(x); boca.push([[x, yt, z0], [x, yt + Math.min(.004, H * .1), z0 + f * .10], [x, yt - H * .02, z0 + f * .5], [x, yt - H * .10, z0 + f * .97], [x, yt - H * .22, z0 + f], [x, lerp(yt, yb, .6), z0 + f * .96], [x, lerp(yt, yb, .93), z0 + f * .88], [x, yb + H * .01, z0 + f * .7], [x, yb, z0 + .006], [x, yb - .004, z0 + .012]]); });
  P.loft(pad, { hacia: [0, 2.2, -1] }); P.tinta(NEG, .8).loft(boca);
  P.tinta('#060607', .9); for (const [a, b] of [[-.62, -.22], [-.16, .20], [.26, .62]]) { const q = [[], []]; for (let i = 0; i <= 10; i++) { const x = lerp(a, b, i / 10), zw = finZ[Math.round((x + .755) / 1.51 * N)]; for (const s of [0, 1]) { const z = zw - .035 - s * .014; q[s].push([x, yPad(x, z, zw) + .0012, z]); } } P.loft(q, { hacia: [0, 3, 0] }); }
  // --- consola baja: bandeja, marco del fuelle y ranura del freno de mano (vacíos: la palanca y el freno son de mandos)
  const yc = curve([[-.30, .425], [-.15, .440], [-.02, .450], [.12, .459], [.30, .470], [.45, .474], [.64, .500]]), Q = [], hx = curve([[-.30, .072], [0, .078], [.2, .094], [.36, .104], [.64, .125]]); P.tinta('#33353a', .7); const col = [...Array(29)].map((_, i) => i / 28 * 2 - 1);
  const fila = (z, dy = 0) => { const y0 = yc(z) - dy, w = hx(z); return col.map(t => { const a = Math.abs(t), k = a < .74 ? 0 : (a - .74) / .26, x = Math.sign(t) * (a < .74 ? a / .74 * w * .86 : w * .86 + (w * .14 + .012) * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2)), yy = k ? lerp(y0, .27, Math.max(0, k - .12) ** 1.15 * 1.16) - (k ? .010 * Math.min(1, k * 4) ** 2 : 0) : y0; let y = Math.max(.265, yy); const e = sd(x, z - .485, .150, .125, .025), f = Math.hypot(x / .057, (z - .30) / .078) - 1, h = sd(x, z + .02, .044, .19, .02); if (!k) y -= .034 * sstep(.002, -.016, e) + .020 * sstep(.05, -.12, f) + .030 * sstep(.002, -.012, h); return [x, y, z]; }); };
  Q.push(fila(-.302, .155), fila(-.302, .05), fila(-.30, .012), fila(-.29, .002)); for (let i = 1; i <= 42; i++) Q.push(fila(lerp(-.29, .64, i / 42))); P.loft(Q, { hacia: [0, 2, 0] });
  const pl = (x, z, m) => new THREE.Matrix4().makeRotationX(-Math.PI / 2 - m).setPosition(x, yc(z), z); P.tinta('#2e3033', .55).losa(elipse(.138, .182, 44, .8), pl(0, .30, .06).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.006)), { h: .012, r: .005, agujeros: [elipse(.112, .156, 40, .8)], hondo: .004, filete: .004 }); P.losa(redondo(.062, .208, .026), pl(0, -.02, .068).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.006)), { h: .0095, r: .003, agujeros: [redondo(.044, .19, .02)], hondo: .004, filete: .003 });
}
