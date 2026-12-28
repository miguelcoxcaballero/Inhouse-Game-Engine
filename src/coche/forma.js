// Forma de la carrocería: sólido implícito (F = 0) y curvas de sus siluetas. Metros; x a la izquierda del conductor (+), y arriba, z hacia delante; origen en el suelo, centro de la batalla.
import * as THREE from 'three';
import { curve, clamp, lerp, sstep } from '../util.js';
const ZD = 1.37, ZT = -1.21, RR = .3015;
const tab = (k, a = -2.3, b = 2.3, n = 920) => { const f = curve(k), t = new Float32Array(n + 1); for (let i = 0; i <= n; i++) t[i] = f(a + (b - a) * i / n); return x => { const u = clamp((x - a) / (b - a), 0, 1) * n, i = Math.min(n - 1, u | 0); return t[i] + (t[i + 1] - t[i]) * (u - i); }; };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k);
// --- siluetas
const capo = tab([[-2.3, .955], [-2.14, .972], [-2.06, 1.000], [-1.85, 1.018], [-1.6, 1.03], [-1.2, 1.0], [0, .96], [.95, .952], [1.15, .932], [1.4, .892], [1.65, .838], [1.85, .782], [2.0, .728], [2.1, .678], [2.16, .632], [2.3, .54]]);
const planta = tab([[-2.3, .765], [-2.1, .785], [-1.8, .815], [-1.4, .842], [-.8, .8495], [.4, .8495], [1.0, .846], [1.45, .838], [1.8, .812], [2.1, .775], [2.3, .74]]);
const perfil = tab([[.10, -.12], [.17, -.055], [.24, -.030], [.36, -.010], [.55, 0], [.68, -.004], [.80, -.022], [.90, -.050], [1.0, -.095], [1.1, -.16]], 0, 1.5, 600);
const morroY = tab([[0, -.10], [.17, -.075], [.23, -.030], [.32, -.006], [.45, 0], [.585, -.004], [.62, -.030], [.68, -.058], [.76, -.135], [.85, -.30]], 0, 1.5, 600), zagaY = tab([[0, -.16], [.20, -.10], [.27, -.03], [.38, -.004], [.50, 0], [.605, -.004], [.645, -.040], [.80, -.052], [.93, -.082], [1.02, -.15], [1.2, -.25]], 0, 1.5, 600);
const techo = tab([[-2, 1.10], [-1.5, 1.22], [-1.15, 1.335], [-.9, 1.385], [-.6, 1.412], [-.3, 1.420], [0, 1.410], [.25, 1.378], [.5, 1.33], [.9, 1.2]]);
const cabW = tab([[-2, .60], [-1.7, .665], [-1.4, .722], [-1.0, .757], [-.4, .772], [.3, .768], [.7, .748], [1.0, .715], [1.3, .67]]);
const PARA = y => 1.03 - (y - .945) * 1.86 + (y - .945) * (y - 1.36) * -.55, LUNA = y => -1.70 + (y - 1.02) * 1.72 - (y - 1.02) * (y - 1.36) * -1.2;
const elev = (d, w) => d > w ? 0 : (1 - (d / w) ** 2) ** 2;
function F(x, y, z) {
  const ax = Math.abs(x), px = ax / .85; let w = planta(z) + perfil(y); // aletas ensanchadas sobre las ruedas, nervio y molduras
  for (const zc of [ZD, ZT]) { const r = Math.hypot(z - zc, y - RR); w += .013 * Math.exp(-(((r - .352) / .030) ** 2)) * sstep(.12, .3, y); }
  w += .0022 * Math.tanh((.748 + .012 * (z < 0 ? -z * .35 : 0) - y) / .006);
  if (z < .80 && z > -.86) w += .011 * sstep(0, .012, Math.min(y - .470, .545 - y)) * sstep(0, .03, Math.min(.80 - z, z + .86));
  const c = capo(z) - (z > 0 ? .055 : .035) * px * px - .03 * px ** 6 + (z > 1 ? .010 * sstep(.16, .10, Math.abs(ax - .20 - (2.2 - z) * .16)) * sstep(2.15, 1.7, z) : 0);
  const fm = z - (2.2 + morroY(y) - .30 * Math.pow(px, 2.7) - .035 * px * px + (y > .6 && y < .80 ? .030 * sstep(.105, .045, ax) * sstep(.61, .66, y) : 0)), fz = -z - (2.2 + zagaY(y) - .17 * Math.pow(px, 3.2) - .03 * px * px);
  let paragM = 0; if (y > .485 && y < .60) { const q = sstep(0, .014, Math.min(y - (z > 0 ? .488 : .505), (z > 0 ? .575 : .592) - y)); paragM = .012 * q; }
  let b = smax(ax - w - (Math.abs(z) > 1.70 ? paragM : 0), y - c, .075); b = smax(b, fm - paragM, .10); b = smax(b, fz - paragM, .09); b = smax(b, .165 + .05 * sstep(1.6, 2.2, Math.abs(z)) - y, .05);
  if (y > .80) { const t = clamp((y - .93) / .42, -.4, 1.2), wg = cabW(z) - .175 * t - .028 * t * t; let g = smax(ax - wg, y - (techo(z) - .052 * (ax / .6) ** 2), .085); g = smax(g, (z - (PARA(y) - .17 * (ax / .7) ** 2)) * .50, .045); g = smax(g, (-z + (LUNA(y) + .10 * (ax / .65) ** 2)) * .52, .055); b = smin(b, g, .030); }
  return b;
}
// --- malla: rayos desde una espina interior; solo medio coche y espejo
const superficie = (x, y, d) => { let a = d * 1.2, b = d * 2.4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (F(x, y, m) > 0) b = m; else a = m; } return a; }; // z de la chapa por delante (1) o por detrás (-1)
const normalEn = (x, y, z) => { const e = 2e-3; return new THREE.Vector3(F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)).normalize(); };
export { ZD, ZT, RR, tab, smax, smin, capo, planta, perfil, morroY, techo, cabW, PARA, LUNA, elev, F, superficie, normalEn };
