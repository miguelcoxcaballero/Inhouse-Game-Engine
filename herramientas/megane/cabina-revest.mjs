// Guarnecidos: puertas, pilares, techo, parasoles, moqueta, alfombrillas, cinturones, bandeja y retrovisor. Todo sale de la propia chapa (F) metido hacia dentro.
import * as THREE from 'three';
import { clamp, lerp, sstep, curve } from '../../src/util.js';
import { F } from '../../src/coche/forma.js';
import { anchoEn, altoEn, redondo, elipse, marco } from './cabina-malla.mjs';
import { ANT, NEG, GRI, GRO, uvAtl } from '../../src/coche/cabina-mat.js';
import { VEL, VED } from './cabina-asientos.mjs';
const sd = (x, y, w, h, r) => { const a = Math.abs(x) - w / 2 + r, b = Math.abs(y) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
const antepecho = curve([[-1.25, .965], [-1.1, .952], [-.7, .944], [-.3, .946], [.2, .918], [.70, .904], [.86, .90]]); // borde inferior de las ventanillas
const alto = curve([[-1.235, 1.0], [-1.19, 1.078], [-1.10, 1.166], [-.97, 1.243], [-.80, 1.303], [-.62, 1.338], [-.40, 1.347], [-.22, 1.350], [.02, 1.332], [.20, 1.288], [.42, 1.186], [.62, 1.066], [.74, .972], [.80, .93]]); // y superior
const parabrisas = curve([[.20, .56], [.262, .572], [.36, .612], [.56, .675], [.80, .742], [.90, .705]]), luneta = curve([[-1.66, .56], [-1.62, .600], [-1.52, .612], [-1.32, .588], [-1.13, .548], [-1.07, .50]]);
const rayo = (z, a, d) => { const c = Math.cos(a), s = Math.sin(a); let lo = .1, hi = 1; for (let i = 0; i < 15; i++) { const m = (lo + hi) / 2; if (F(c * m, 1 + s * m, z) > 0) hi = m; else lo = m; } return [c * (lo - d), 1 + s * (lo - d), z]; }, ang = p => Math.atan2(p[1] - 1, p[0]); // desde el eje del coche a esa z
const lado = z => [anchoEn(alto(z), z), alto(z), z];
export function revestimiento(P, Tq, Mo, R) {
  const memo = new Map(), X = (y, z) => { const k = Math.round(y * 400) * 4000 + Math.round((z + 2) * 400); let v = memo.get(k); if (v === undefined) memo.set(k, v = anchoEn(y, z)); return v; };
  const finTras = curve([[.25, -.862], [.45, -.878], [.60, -.945], [.725, -1.06], [.84, -1.17], [.95, -1.235]]);
  const hol = (y, z, t) => { const del = z > -.34, m = del ? sstep(-.27, -.18, z) * sstep(.50, .36, z) : sstep(-.98, -.88, z) * sstep(-.40, -.50, z), b = del ? sstep(-.22, -.12, z) * sstep(.47, .40, z) : 0; return .050 - .012 * sstep(.68, .74, y) + m * (del ? .050 : .036) * sstep(.585, .635, y) * sstep(.718, .672, y) + b * .038 * sstep(.462, .438, y); };
  for (const s of [1, -1]) {
    // escuadra del retrovisor
    { const g = []; for (let i = 0; i <= 6; i++) { const u = i / 6, z = lerp(.80, .645, u), yb = antepecho(z) - .004, yt = Math.min(alto(z) + .012, lerp(.935, 1.045, u)); g.push([0, .2, .5, .8, 1].map(v => { const y = lerp(yb, Math.max(yt, yb + .01), v); return [s * (X(y, z) - .010 - .016 * Math.sin(Math.PI * Math.min(1, v + .12)) * Math.min(1, u * 5, (1 - u) * 5)), y, z]; })); } P.tinta(ANT, .7).loft(g); }
    // costado fijo junto al respaldo y paso de rueda forrado
    { const g = []; for (let j = 0; j <= 10; j++) { const y = lerp(.62, .962, j / 10), za = finTras(Math.min(.95, y)) + .006; g.push([...Array(13)].map((_, i) => { const z = lerp(za, -1.72, i / 12); return [s * (X(y, z) - .030), y, z]; })); } P.tinta(GRI, .8).loft(g); Mo.tinta('#2a2a2d', .8).caja(.285, .44, .47, s * .667, .475, -1.09, .22, 0, 0, 0, 20, 14); }
    // costado del hueco de los pies
    { const g = []; for (let j = 0; j <= 8; j++) { const y = lerp(.262, .93, j / 8); g.push([...Array(6)].map((_, i) => { const z = lerp(.840, 1.035, i / 5); return [s * (X(Math.min(y, .88), z) - .052), y, z]; })); } Mo.tinta('#2b2b2e', .8).loft(g); }
    // montante central y cinturón
    { const g = [], c = []; for (let j = 0; j <= 26; j++) { const y = lerp(.262, 1.342, j / 26), a = sstep(.88, .97, y), t9 = sstep(1.20, 1.33, y), o = lerp(lerp(.040, .020, a), .009, t9), w = lerp(.030, .052, a) - .012 * t9; g.push([...Array(9)].map((_, i) => { const t = i / 8 * 2 - 1, z = -.342 + t * w; return [s * (X(y, z) - o - .010 * (1 - .7 * t9) * (1 - t ** 4) + (Math.abs(t) > .99 ? o * .8 : 0)), y, z]; })); if (y > .35 && y < 1.19) c.push([X(y, -.342) - o - .013, y]); } P.tinta(GRO, .8).loft(g);
      const cin = []; for (const [x, y] of c) cin.push([-1, 0, 1].map(k => [s * (x - (k ? 0 : .0012)), y, -.342 + k * .0235])); Tq.tinta('#1e1f22', 0); Tq.seam = -.1; Tq.loft(cin); const [xt, yt] = c[c.length - 1], M = marco([s * (xt - .002), yt + .012, -.342], [0, 0, s], [0, 1, 0]); P.tinta('#2a2b2e', .5).losa(redondo(.062, .072, .016), M.clone().multiply(new THREE.Matrix4().makeTranslation(0, .012, -.010)), { h: .018, r: .006 }); P.tinta('#121315', .4).caja(.012, .010, .054, s * (xt - .012), yt + .002, -.342, .5, 0, 0, 0, 12, 8); P.caja(.012, .042, .052, s * (c[8][0] - .006), c[8][1] + .05, -.342, .4, 0, 0, 0, 12, 8); }
    // montantes delantero y trasero: banda entre la ventanilla y la luna
    const banda = (A, B, n, m, col, o1) => { const g = []; for (let i = 0; i <= n; i++) { const p = A(i / n), q = B(i / n); g.push([...Array(m + 1)].map((_, j) => { const v = j / m, z = lerp(p[2], q[2], v), x = lerp(p[0], q[0], v), y = lerp(p[1], q[1], v), a = Math.atan2(y - 1, x), r = rayo(z, a, .004 + o1 * Math.pow(Math.sin(Math.PI * v), .6)); return [s * r[0], r[1], r[2]]; })); } P.tinta(col, .8).loft(g); };
    banda(t => lado(lerp(.755, .10, t)), t => { const z = lerp(.865, .243, t), x = parabrisas(z); return [x, altoEn(x, z), z]; }, 22, 8, GRO, .024); banda(t => lado(lerp(-1.225, -1.03, t)), t => { const z = lerp(-1.60, -1.078, t), x = luneta(z); return [x, altoEn(x, z), z]; }, 16, 10, GRO, .022);
    // asideros
    if (s < 0 || 1) for (const z of s > 0 ? [-.72] : [-.02, -.72]) { const a = ang(lado(z)) + .10, Q = [[-.085, .026], [-.078, .046], [-.055, .060], [0, .064], [.055, .060], [.078, .046], [.085, .026]].map(([k, o]) => { const r = rayo(z + k, a, o); return [s * r[0], r[1], r[2]]; }); P.tinta('#aeaaa3', .75).tubo(Q, .0085, 10, 22); }
    // parasol
    const pr = altoEn(.34, .135) - .045; Tq.tinta('#bbb7af', 0); Tq.seam = -.1; Tq.caja(.37, .017, .135, s * .335, pr, .135, .28, .20, 0, -s * .05, 28, 14); P.tinta('#aeaaa3', .6).tubo([[s * .12, pr + .008, .198], [s * .30, pr + .002, .200], [s * .50, pr - .008, .198]], .0045, 8, 8);
  }
  // techo
  { const g = [], n = 34, m = 30; for (let i = 0; i <= n; i++) { const z = lerp(.243, -1.078, i / n), q = z > .10 ? (z - .10) / .143 : 0, a = q ? (() => { const A = lado(.10), x = parabrisas(.243), B = [x, altoEn(x, .243), .243]; return Math.atan2(lerp(A[1], B[1], q) - 1, lerp(A[0], B[0], q)); })() : z < -1.03 ? lerp(ang(lado(-1.03)), Math.atan2(altoEn(.5, -1.078) - 1, luneta(-1.078)), (-1.03 - z) / .048) : ang(lado(z)), bz = Math.min(1, i / 2, (n - i) / 2), r = [], half = []; for (let j = 0; j <= m / 2; j++) { const t = j / (m / 2), o = .004 + .022 * bz * Math.min(1, t * 5); half.push(rayo(z, lerp(a, Math.PI / 2, t), o)); } for (const p of half) r.push(p); for (let j = m / 2 - 1; j >= 0; j--) r.push([-half[j][0], half[j][1], half[j][2]]); g.push(r); } Mo.tinta('#cbc7bf', .14).loft(g); }
  { const y = altoEn(0, .14) - .040; P.tinta('#aeaaa3', .7).caja(.125, .030, .085, 0, y, .14, .35, .16); P.tinta('#d8d6cf', .3).caja(.060, .012, .050, .018, y - .012, .137, .3, .16, 0, 0, 14, 8); P.tinta('#3a3b3d', .5).caja(.018, .010, .026, -.040, y - .013, .137, .4, .16, 0, 0, 10, 8); }
  // moqueta, mamparo y alfombrillas
  { const Z = [[-.95, .255], [-.72, .255], [-.68, .300], [-.62, .285], [-.55, .262], [-.3, .256], [0, .255], [.3, .255], [.6, .256], [.82, .262], [.90, .275], [.96, .310], [1.005, .380], [1.022, .46], [1.03, .60], [1.03, .75], [1.02, .90]], f = tabla2(Z), g = []; for (let i = 0; i <= 44; i++) { const u = i / 44 * (Z.length - 1), z = f[0](u), y = f[1](u); g.push([...Array(37)].map((_, j) => { const x = lerp(-.80, .80, j / 36), t = Math.exp(-((x / .13) ** 4)), b = sstep(.735, .775, Math.abs(x)); return [x, y + Math.max(0, .14 * t * sstep(.9, .5, y)) + b * .045 * sstep(.6, .3, y), z]; })); } Mo.tinta('#212124', 1).loft(g, { hacia: [0, .8, .2] }); }
  for (const s of [1, -1]) { const M = marco([s * .395, .2565, .60], [1, 0, 0], [0, 0, -1]); Mo.tinta('#161618', 1).losa(redondo(.44, .50, .06), M, { h: .012, r: .004 }); if (s > 0) P.tinta('#121214', .8).losa(redondo(.20, .16, .015, 5, .01, -.13), M, { h: .0145, r: .002 }); const M2 = marco([s * .37, .2575, -.47], [1, 0, 0], [0, 0, -1]); Mo.losa(redondo(.44, .24, .05), M2, { h: .012, r: .004 }); }
  // bandeja trasera con altavoces
  { const g = []; for (let i = 0; i <= 14; i++) { const z = lerp(-1.285, -1.715, i / 14); g.push([...Array(31)].map((_, j) => { const t = j / 30 * 2 - 1, w = X(.94, z) - .028; return [t * w, .938 + .006 * sstep(.9, 1, Math.abs(t)) - (i === 0 ? .06 : 0), z]; })); } Mo.tinta('#35353a', .6).loft(g, { hacia: [0, 2, -1.4] }); for (const s of [1, -1]) P.tinta(ANT, .7).losa(redondo(.21, .13, .05), marco([s * .44, .938, -1.50], [1, 0, 0], [0, 0, -1]), { h: .008, r: .004 }); }
  // retrovisor interior: la cámara del piloto queda detrás y por encima
  P.tinta('#17181a', .55).caja(.236, .072, .050, 0, 1.232, .400, .42, .10, .16, 0, 30, 18); P.caja(.022, .075, .020, 0, 1.280, .432, .4, -.45, 0, 0, 10, 10); P.tinta('#0e0f10', .5).caja(.020, .012, .014, 0, 1.193, .392, .5, 0, 0, 0, 10, 8);
  return marco([-.0037, 1.2345, .3752], [-Math.cos(.16), 0, Math.sin(.16)], [0, Math.cos(.10), Math.sin(.10)]);
}
const tabla2 = L => L[0].map((_, k) => curve(L.map((f, i) => [i, f[k]])));
