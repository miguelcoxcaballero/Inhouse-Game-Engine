// Forma de la carrocería: sólido implícito (F = 0) y curvas de sus siluetas. Metros; x a la izquierda del conductor (+), y arriba, z hacia delante; origen en el suelo, centro de la batalla.
import * as THREE from 'three';
import { curve, clamp, lerp, sstep } from '../util.js';
const ZD = 1.37, ZT = -1.21, RR = .3015;
const tab = (k, a = -2.3, b = 2.3, n = 920) => { const f = curve(k), t = new Float32Array(n + 1); for (let i = 0; i <= n; i++) t[i] = f(a + (b - a) * i / n); return x => { const u = clamp((x - a) / (b - a), 0, 1) * n, i = Math.min(n - 1, u | 0); return t[i] + (t[i + 1] - t[i]) * (u - i); }; };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k);
// --- siluetas
const capo = tab([[-2.3, .962], [-2.14, .985], [-2.06, 1.012], [-1.85, 1.032], [-1.6, 1.045], [-1.2, 1.0], [0, .96], [.95, .952], [1.15, .932], [1.4, .894], [1.65, .846], [1.85, .800], [2.0, .764], [2.1, .735], [2.16, .705], [2.3, .60]]);
const planta = tab([[-2.3, .765], [-2.1, .785], [-1.8, .815], [-1.4, .842], [-.8, .8495], [.4, .8495], [1.0, .846], [1.45, .838], [1.8, .812], [2.1, .775], [2.3, .74]]);
const perfil = tab([[.10, -.16], [.20, -.050], [.245, -.024], [.285, -.013], [.36, -.006], [.55, 0], [.68, -.004], [.80, -.022], [.90, -.050], [1.0, -.095], [1.1, -.16]], 0, 1.5, 600);
const morroY = tab([[0, -.14], [.20, -.075], [.26, -.026], [.32, -.006], [.45, 0], [.55, -.003], [.60, -.012], [.66, -.024], [.735, -.050], [.78, -.090], [.85, -.22]], 0, 1.5, 600), zagaY = tab([[0, -.20], [.24, -.13], [.32, -.045], [.40, -.010], [.50, 0], [.625, -.002], [.648, -.012], [.660, -.038], [.70, -.047], [.80, -.053], [.90, -.064], [.95, -.080], [1.02, -.12], [1.2, -.25]], 0, 1.5, 600);
const techo = tab([[-2, 1.10], [-1.5, 1.22], [-1.15, 1.360], [-.9, 1.398], [-.6, 1.416], [-.3, 1.420], [0, 1.417], [.25, 1.400], [.5, 1.365], [.9, 1.26]]);
const cabW = tab([[-2, .60], [-1.7, .665], [-1.4, .722], [-1.0, .757], [-.4, .772], [.3, .768], [.7, .748], [1.0, .715], [1.3, .67]]);
const PARA = y => 1.065 - (y - .945) * 1.86 + (y - .945) * (y - 1.36) * -.55, LUNA = y => -1.725 + (y - 1.02) * 1.72 - (y - 1.02) * (y - 1.36) * -1.2;
const elev = (d, w) => d > w ? 0 : (1 - (d / w) ** 2) ** 2;
const arista = tab([[.9, .515], [1.35, .485], [1.78, .400], [2.05, .305], [2.3, .20]]); // borde del abultamiento central del capó
const nervio = tab([[-2.3, .835], [-1.5, .822], [-.98, .800], [-.1, .772], [.5, .756], [1.15, .738], [1.5, .728], [1.8, .705], [2.3, .68]]), moldura = z => .480 - .0165 * z; // línea de nervio y eje de la moldura de puertas
const redondeo = z => { const d = Math.min(.915 - z, z + .785) / .024; return d <= 0 ? 0 : d >= 1 ? 1 : Math.sqrt(1 - (1 - d) ** 2); }; // extremos redondos de la moldura
const suave0 = (d, r) => d < -r ? 0 : d > r ? d : (d + r) ** 2 / (4 * r), CUENCOS = [[.035, .758], [-1.06, .786]]; // cazoletas de los tiradores
function F(x, y, z, liso) { // liso: la chapa de debajo, sin molduras
  const ax = Math.abs(x), px = ax / .85; let w = planta(z) + perfil(y); // aletas ensanchadas sobre las ruedas, nervio y molduras
  for (const zc of [ZD, ZT]) { const r = Math.hypot(z - zc, y - RR); w += .009 * Math.exp(-(((r - .352) / .034) ** 2)) * sstep(.12, .3, y); }
  { let hu = 0; const e = sstep(1.72, 1.35, z) * sstep(-2.10, -2.03, z); for (const [zc, yc] of CUENCOS) { const q = ((z - zc) / .078) ** 2 + ((y - yc) / .034) ** 2; if (q < 1) { w -= .017 * (1 - q); hu = sstep(1, .80, q); } } if (e > 0) { const d = nervio(z) - y, b = d <= 0 ? 1 - .75 * sstep(.09, .17, -d) : d < .009 ? 1 - Math.sqrt(1 - (1 - d / .009) ** 2) : 0; w -= e * lerp(.0055 * b + .0022 * Math.max(0, 1 - Math.abs(d + .0004) / .0022), .0055 * sstep(.022, -.022, d), hu); } } // dentro de la cazoleta el escalón del nervio se funde
  if (z < 1.06 && z > -.88) w += .0045 * sstep(.308, .298, y) * sstep(1.06, .99, z) * sstep(-.88, -.80, z); // talonera algo salida bajo las puertas
  if (!liso && z < .92 && z > -.79) { const m = moldura(z); w += .012 * Math.sqrt(1 - Math.min(1, Math.abs(y - m) / .026) ** 4) * redondeo(z); }
  const c = capo(z) - (.026 + .016 * sstep(-.6, .6, z) + .118 * sstep(1.65, 2.1, z)) * px * px - .03 * px ** 6 + (z > .95 ? (.009 - .15 * suave0(ax - arista(z), .006)) * sstep(.98, 1.30, z) * sstep(2.14, 1.98, z) : 0);
  const fm = z - (2.2 + morroY(y) - .30 * Math.pow(px, 2.7) - .035 * px * px + (y > .6 && y < .80 ? .012 * sstep(.085, .035, ax) * sstep(.60, .66, y) : 0)), fz = -z - (2.2 + zagaY(y) - .17 * Math.pow(px, 3.2) - .03 * px * px + .016 * sstep(.916, .934, y) * sstep(1.02, .96, y) * sstep(.53, .47, ax));
  let paragM = 0; if (!liso) { const d = Math.abs(y - (z > 0 ? .482 : .553)) / .039; if (d < 1 && Math.abs(z) > 1.6) paragM = .013 * Math.sqrt(1 - d ** 4) * sstep(z > 0 ? 1.735 : 1.61, z > 0 ? 1.775 : 1.66, Math.abs(z)); }
  let b = smax(ax - w - paragM, y - c, .075); b = smax(b, fm - paragM, .10); b = smax(b, fz - paragM, .09); b = smax(b, bajo(z) - y, .034);
  if (y > .80) { const t = clamp((y - .93) / .42, -.08, 1.2), wg = cabW(z) - .175 * t - .028 * t * t; let g = smax(ax - wg, y - (techo(z) - .036 * (ax / .6) ** 2), .075); g = smax(g, (z - (PARA(y) - .17 * (ax / .7) ** 2)) * .50, .045); g = smax(g, (-z + (LUNA(y) + .075 * (ax / .65) ** 2)) * .52, .055); b = smin(b, g, .018 + .020 * sstep(.95, .55, z) * sstep(-1.40, -1.0, z)); }
  return b;
}
// --- malla: rayos desde una espina interior; solo medio coche y espejo
const superficie = (x, y, d) => { let a = d * 1.2, b = d * 2.4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (F(x, y, m) > 0) b = m; else a = m; } return a; }; // z de la chapa por delante (1) o por detrás (-1)
const normalEn = (x, y, z) => { const e = 2e-3; return new THREE.Vector3(F(x + e, y, z) - F(x - e, y, z), F(x, y + e, z) - F(x, y - e, z), F(x, y, z + e) - F(x, y, z - e)).normalize(); };
const bajo = z => .222 + (z > 0 ? .030 * sstep(1.55, 1.75, z) : .090 * sstep(1.45, 1.85, -z)); // altura del canto inferior
export { VD, VT, PB, LT, FA, PI, PAR, TOMA, red, suave, espejo } from './contornos.js'; // contornos de lunas y ópticas: los usan también la cabina y las ópticas
export { ZD, ZT, RR, tab, smax, smin, capo, planta, perfil, morroY, techo, cabW, PARA, LUNA, elev, F, superficie, normalEn, nervio, moldura, bajo, redondeo, arista, CUENCOS };
