// Renault Megane Classic 1.6 16V RXE, 1999 (berlina de cuatro puertas, fase II).
// Medidas de ficha: 4,400 x 1,699 x 1,420 m, batalla 2,580, vías 1,450/1,432, ruedas 185/60 R15.
// La carrocería es un sólido implícito (F = 0) cuyas siluetas salen de las vistas lateral, planta, frontal y trasera.
import * as THREE from 'three';
import { texture, positionGeometry, normalGeometry, positionLocal, normalLocal, vec2, vec3, vec4, float, mix, step, abs, max, min, smoothstep, uniform, frontFacing, Discard, Fn, If, length, normalView, positionViewDirection, dot, pow, sin, fract } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, sstep, curve } from './util.js';
import { ZD, ZT, RR, F, tab, smax, smin, capo, planta, perfil, morroY, techo, cabW, PARA, LUNA, elev, superficie, normalEn } from './coche/forma.js';
import { cabina } from './coche/cabina.js';
import { Mandos } from './coche/mandos.js';
import { opticas } from './coche/opticas.js';
import { accesorios, rotulos, bajos } from './coche/exterior.js';
import { hacerRuedas } from './coche/ruedas.js';
export { ZD, ZT, RR, F };
function malla(na = 330, nt = 118) {
  const pos = [], nor = [], idx = [], E0 = -1.62, E1 = 1.66, Y0 = .58, zs = []; // paso más fino en morro, zaga y arranque de cristales
  const P = Math.PI / 2, nE = Math.round(na * .23); for (let i = 0; i <= nE; i++) zs.push([E0, -P + P * i / nE]); const nc = na - 2 * nE; for (let i = 1; i < nc; i++) zs.push([lerp(E0, E1, i / nc), 0]); for (let i = 0; i <= nE; i++) zs.push([E1, P * i / nE]);
  const w = nt + 1; let prev = new Float32Array(w).fill(.7);
  zs.forEach(([ze, a]) => { for (let j = 0; j <= nt; j++) {
    const th = -P + Math.PI * j / nt, ca = Math.cos(a), dx = Math.cos(th) * ca, dy = Math.sin(th) * ca * (ca < 1 ? 1 : 1), dz = Math.sin(a), f = t => F(dx * t, Y0 + dy * t, ze + dz * t); let t0 = 0, t1 = prev[j], v1 = f(t1), k = 0; let lo = 0, hi = 2; if (v1 > 0) hi = t1; else lo = t1; const d = .02; let q = t1 + (v1 > 0 ? -d : d), vq = f(q); if (vq > 0) hi = Math.min(hi, q); else lo = Math.max(lo, q);
    while (k++ < 26 && hi - lo > 2e-5) { let m = Math.abs(vq - v1) > 1e-9 ? q - vq * (q - t1) / (vq - v1) : (lo + hi) / 2; if (!(m > lo && m < hi) || k % 5 === 0) m = (lo + hi) / 2; t1 = q; v1 = vq; q = m; vq = f(m); if (Math.abs(vq) < 1e-6) { lo = hi = m; break; } if (vq > 0) hi = m; else lo = m; }
    const t = (lo + hi) / 2; prev[j] = t; const x = Math.abs(dx * t) < 1e-6 ? 0 : dx * t, y = Y0 + dy * t, z = ze + dz * t, e = 2.5e-3, gx = x < 1e-5 ? 0 : F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
  } });
  const n = pos.length / 3; for (let i = 0; i < n; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); }
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < nt; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); idx.push(n + a, n + c, n + b, n + b, n + c, n + d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  { const A = V(pos, 0), i = idx.length >> 1, a = idx[i - i % 3], b = idx[i - i % 3 + 1], c = idx[i - i % 3 + 2], u = V(pos, b).sub(V(pos, a)).cross(V(pos, c).sub(V(pos, a))); if (u.dot(V(nor, a)) < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.setIndex(idx); } return g;
}
const V = (a, i) => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
// --- atlas de detalles: cada celda es una proyección en metros [x, y, ancho, alto, u0, v0, px/m]
const A = 4096, C = { lat: [0, 0, 4096, 1310, -2.25, 0, 910], sup: [0, 1330, 2040, 800, -2.25, -.87, 453], far: [2060, 1330, 2030, 400, .05, .57, 2150], pil: [2060, 1750, 2030, 400, -.02, .72, 1700], fro: [0, 2170, 2040, 1220, -.9, 0, 1130], tra: [2056, 2170, 2040, 1220, -.9, 0, 1130] };
// reparte los triángulos en la CPU: carrocería, cristal y sombra (sin leer el atlas en la GPU)
function repartir(g, td) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, W = td.width, px = td.getContext('2d').getImageData(0, 0, W, W).data, k_ = W / A, azul = (k, u, v) => { const [x, y, w, h, u0, v0, e] = C[k], a = (u - u0) * e + x, b = y + h - (v - v0) * e; return a > x && a < x + w && b > y && b < y + h && px[((b * k_ | 0) * W + (a * k_ | 0)) * 4 + 2] > 204; };
  const H = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x), nx = Math.abs(N[i * 3]), ny = N[i * 3 + 1], nz = N[i * 3 + 2], q = (ax + 2 - z) * .7071; H[i] = ax > .45 && Math.min(Math.hypot(z - ZD, y - RR), Math.hypot(z - ZT, y - RR)) < .336 ? 2 : (nx > Math.abs(nz) && nx > .3 && azul('lat', z, y)) || (ny > .3 && y > .7 && !(nx > Math.abs(nz)) && azul('sup', z, x)) || (z > 1.45 && y > .58 && y < .77 && azul('far', q, y)) ? 1 : 0; }
  const I = g.index.array, r = [[], [], []]; for (let t = 0; t < I.length; t += 3) { const a = H[I[t]], b = H[I[t + 1]], c = H[I[t + 2]], v = (a === 1) + (b === 1) + (c === 1), o = (a === 2) + (b === 2) + (c === 2), q = [I[t], I[t + 1], I[t + 2]]; if (v < 3 && o < 3) r[0].push(...q); if (v) r[1].push(...q); if (v < 2 && o < 2) r[2].push(...q); }
  // los triángulos de borde los afina la máscara; se añade un anillo para no perder el contorno
  return r.map(ix => { const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setIndex(ix); return o; });
}
const enAtlas = (k, u, v) => { const [x, y, w, h, u0, v0, e] = C[k]; return vec2(u.sub(u0).mul(e).add(x).div(A), float(1).sub(float(y + h).sub(v.sub(v0).mul(e)).div(A))); };
function atlas(tam) {
  const mk = f => { const c = document.createElement('canvas'); c.width = c.height = tam; const g = c.getContext('2d', { willReadFrequently: f === '#000' }); g.scale(tam / A, tam / A); if (f) { g.fillStyle = f; g.fillRect(0, 0, A, A); } return [c, g]; }; const [cc, c] = mk(), [cd, d] = mk('#000');
  const en = (g, k, f, esp) => { const [x, y, w, h, u0, v0, e] = C[k]; for (const s of esp ? [1, -1] : [1]) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x - u0 * e, y + h + v0 * e); g.scale(e * s, -e); f(g, s); g.restore(); } };
  const cam = (g, P, cerr = true) => { g.beginPath(); P.forEach((p, i) => p.length > 2 ? g.bezierCurveTo(...p) : i ? g.lineTo(...p) : g.moveTo(...p)); if (cerr) g.closePath(); }; const rell = (g, P, col) => { cam(g, P); g.fillStyle = col; g.fill(); }, traz = (g, P, w, col, cerr = false) => { cam(g, P, cerr); g.lineWidth = w; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.stroke(); }, rr = (g, x, y, w, h, r, col) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = col; g.fill(); };
  const suave = (P, cerr = true) => { const n = P.length, o = [P[0]]; for (let i = 0; i < (cerr ? n : n - 1); i++) { const a = P[(i - 1 + n) % n], b = P[i], e = P[(i + 1) % n], f = P[(i + 2) % n], q = !cerr && i === 0 ? b : a, h = !cerr && i === n - 2 ? e : f; o.push([b[0] + (e[0] - q[0]) / 6, b[1] + (e[1] - q[1]) / 6, e[0] - (h[0] - b[0]) / 6, e[1] - (h[1] - b[1]) / 6, e[0], e[1]]); } return o; };
  const NEG = '#101113', JUN = 'rgba(12,13,15,.93)', HUE = '#0000ff', CRO = '#000099', LEN = '#000055', txt = (g, t, x, y, h, col, font = 'bold', esp = 1) => { g.save(); g.translate(x, y); g.scale(esp * h / 100, -h / 100); g.fillStyle = col; g.font = `${font} 100px Arial,"Liberation Sans",sans-serif`; g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); };
  // lateral: ventanas en arco, juntas de puertas, molduras, manetas
  const VD = [[.79, .925], [.62, 1.045], [.42, 1.165], [.20, 1.268], [.02, 1.312], [-.22, 1.330], [-.285, 1.325], [-.300, 1.28], [-.300, .965], [-.285, .945], [.2, .925], [.7, .912]], VT = [[-.385, .952], [-.395, 1.0], [-.395, 1.29], [-.415, 1.326], [-.62, 1.318], [-.80, 1.283], [-.97, 1.222], [-1.10, 1.145], [-1.19, 1.058], [-1.215, 1.0], [-1.185, .972], [-1.08, .965], [-.7, .956]];
  const poli = P => P.map((p, i) => [p[0], p[1]]); const red = (P, k) => { const n = P.length, s = []; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], e = P[(i + 1) % n]; for (const t of [.18, .5, .82]) { } s.push(b); } return suaviza(s); }, suaviza = P => { const o = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; o.push(c); } const q = [o[n - 1]]; for (let i = 0; i < n; i++) { const m = o[(i + n - 1) % n], p = P[i], e = o[i]; q.push([m[0] + (p[0] - m[0]) * .82, m[1] + (p[1] - m[1]) * .82, e[0] + (p[0] - e[0]) * .82, e[1] + (p[1] - e[1]) * .82, e[0], e[1]]); } return q; };
  en(c, 'lat', g => {
    for (const P of [VD, VT]) { traz(g, red(P), .030, NEG, true); rell(g, red(P), NEG); } rell(g, [[.80, .91], [.66, .91], [.60, 1.0], [.67, 1.03]], NEG);
    traz(g, [[-.945, .955], [-.915, 1.26]], .026, NEG, false);
    // marco de puertas (junta fina alrededor del arco) y cortes
    traz(g, suave([[.865, .255], [.868, .60], [.872, .86], [.845, .935], [.66, 1.075], [.44, 1.205], [.21, 1.31], [0, 1.358], [-.25, 1.372], [-.55, 1.366], [-.80, 1.332], [-1.0, 1.265], [-1.16, 1.165], [-1.255, 1.05], [-1.262, .95], [-1.20, .84], [-1.08, .725], [-.955, .60], [-.885, .45], [-.868, .30], [-.862, .255]], false), .0052, JUN); traz(g, [[-.345, .255], [-.340, .60], [-.345, .95], [-.350, 1.37]], .0052, JUN, false); traz(g, [[.865, .255], [-.862, .255]], .0048, JUN, false);
    rr(g, -.86, .470, 1.66, .075, .030, NEG); rr(g, -.849, .500, 1.63, .004, .002, 'rgba(120,124,128,.5)'); traz(g, [[-.343, .47], [-.343, .545]], .005, '#000', false);
    traz(g, suave([[1.98, .728], [1.5, .752], [.8, .752], [0, .755], [-1, .766], [-1.80, .775]], false), .0035, 'rgba(0,0,0,.30)');
    for (const [z, y] of [[-.205, .812], [-1.02, .826]]) { g.beginPath(); g.ellipse(z, y, .098, .030, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.40)'; g.fill(); } g.beginPath(); g.arc(-.215, .752, .010, 0, 7); g.fillStyle = '#25282b'; g.fill();
    rr(g, .93, .665, .070, .036, .012, '#e0560c'); // intermitente de aleta
    for (const s of [1, -1]) { const a = s > 0 ? 1.71 : -1.60, y0 = s > 0 ? .488 : .505; rr(g, s > 0 ? a : -2.4, y0, .85, .087, .034, NEG); }
    traz(g, suave([[1.71, .600], [1.80, .602], [2.2, .604]], false), .0045, JUN); traz(g, suave([[-1.565, .612], [-1.75, .626], [-2.2, .628]], false), .0045, JUN); // paragolpes con aleta
    rr(g, -2.3, .0, 4.6, .182, 0, NEG); traz(g, [[.99, .20], [.99, .22]], .004, JUN, false); traz(g, suave([[-1.50, .80], [-1.36, .80], [-1.345, .82], [-1.345, .91], [-1.36, .93], [-1.50, .93], [-1.515, .91], [-1.515, .82]]), .0036, 'rgba(12,13,15,.6)', true);
  });
  en(d, 'lat', g => { const H = P => { g.save(); cam(g, red(P)); g.clip(); rell(g, red(P), HUE); g.restore(); }; H(VD); H(VT); rell(g, [[.82, .90], [.655, .90], [.60, 1.0], [.67, 1.05]], '#000'); traz(g, [[-.945, .94], [-.915, 1.27]], .026, '#000', false); rr(g, .93, .665, .070, .036, .012, '#00ff55'); });
  // superior: parabrisas y luneta con cenefa, capó, tapa del maletero, molduras de techo
  const PB = [[1.035, 0], [1.02, .30], [.955, .55], [.86, .70], [.80, .722], [.56, .655], [.36, .592], [.262, .555], [.248, .45], [.232, .20], [.230, 0]], LT = [[-1.695, 0], [-1.68, .30], [-1.63, .52], [-1.575, .60], [-1.52, .595], [-1.32, .568], [-1.13, .528], [-1.085, .48], [-1.092, .25], [-1.095, 0]];
  const espejo = P => P.concat(P.slice(1, -1).reverse().map(([a, b]) => [a, -b]));
  en(c, 'sup', g => {
    for (const P of [PB, LT]) { rell(g, red(espejo(P)), NEG); } for (const s of [1, -1]) { traz(g, suave([[.21, s * .565], [-.3, s * .578], [-.85, s * .562], [-1.08, s * .535]], false), .016, NEG); traz(g, suave([[1.075, s * .74], [1.35, s * .705], [1.65, s * .60], [1.88, s * .46], [2.02, s * .345], [2.10, s * .27]], false), .0060, JUN); traz(g, suave([[1.075, s * .74], [1.10, s * .5], [1.115, 0]], false), .006, JUN); for (const x of [.17, .47]) { g.beginPath(); g.ellipse(1.16, s * x, .012, .016, 0, 0, 7); g.fillStyle = NEG; g.fill(); } traz(g, suave([[-1.725, 0], [-1.715, s * .35], [-1.68, s * .60], [-1.80, s * .625], [-2.0, s * .615], [-2.15, s * .60]], false), .0058, JUN); }
    for (const [a, b] of [[.10, -.46], [-.18, -.02 + .60]]) { }
  });
  en(d, 'sup', g => { const enc = (P, k) => { const cz = P.reduce((a, p) => a + p[0], 0) / P.length; return P.map(([z, x]) => [cz + (z - cz) * (1 - k * 1.7), x * (1 - k)]); }; rell(g, red(espejo(enc(PB, .055))), HUE); rell(g, red(espejo(enc(LT, .055))), HUE); });
  // frontal
  en(c, 'fro', g => {
    rell(g, [[.05, .668], [.052, .742], [.075, .748], [.262, .738], [.285, .728], [.235, .682], [.20, .668]], '#0b0c0d'); for (let k = 0; k < 4; k++) traz(g, [[.052, .678 + k * .0185], [.215 + k * .021, .680 + k * .0175]], .0062, '#c9ced2', false); traz(g, [[.047, .664], [.050, .746]], .008, '#d9dde0', false);
    traz(g, suave([[0, .611], [.18, .613], [.27, .628], [.33, .655]], false), .0060, JUN);
    traz(g, [[0, .600], [.9, .600]], .0045, JUN, false); rr(g, 0, .488, 1, .087, 0, NEG);
    rell(g, suave([[0, .412], [.40, .408], [.455, .395], [.455, .345], [.40, .285], [.33, .262], [0, .256]]), '#08090a'); rell(g, [[0, .418], [.2, .418], [.2, .25], [0, .25]], '#08090a');
    g.save(); cam(g, suave([[0, .412], [.40, .408], [.455, .395], [.455, .345], [.40, .285], [.33, .262], [0, .256]])); g.clip(); g.globalCompositeOperation = 'destination-out'; rr(g, -.01, .335, .6, .014, .004, '#000'); for (let k = 0; k < 5; k++) rr(g, .055 + k * .092, .24, .010, .2, .002, '#000'); g.restore();
    g.beginPath(); g.ellipse(.590, .345, .078, .070, 0, 0, 7); g.fillStyle = 'rgba(0,0,0,.42)'; g.fill(); g.beginPath(); g.arc(.594, .345, .058, 0, 7); g.fillStyle = '#c9ced2'; g.fill(); const q = g.createRadialGradient(.594, .352, .004, .594, .345, .056); q.addColorStop(0, '#ffffff'); q.addColorStop(.3, '#aab0b5'); q.addColorStop(.7, '#e3e7ea'); q.addColorStop(1, '#5a6064'); g.beginPath(); g.arc(.594, .345, .051, 0, 7); g.fillStyle = q; g.fill();
    rr(g, 0, 0, 1, .205, 0, NEG);
  }, true);
  en(c, 'fro', g => { const R = (e, col) => rell(g, [[0, .705 + .052 * e], [.034 * e, .705], [0, .705 - .052 * e], [-.034 * e, .705]], col); R(1.0, '#e4e8ea'); R(.62, '#33383c'); R(.36, '#e4e8ea'); });
  en(d, 'fro', g => { for (let k = 0; k < 4; k++) traz(g, [[.052, .678 + k * .0185], [.215 + k * .021, .680 + k * .0175]], .0062, CRO, false); traz(g, [[.047, .664], [.050, .746]], .008, CRO, false); g.beginPath(); g.arc(.594, .345, .058, 0, 7); g.fillStyle = CRO; g.fill(); }, true); en(d, 'fro', g => rell(g, [[0, .757], [.034, .705], [0, .653], [-.034, .705]], CRO));
  // trasera
  en(c, 'tra', g => { rr(g, 0, .505, 1, .087, 0, NEG); traz(g, [[0, .626], [.9, .628]], .0048, JUN, false); traz(g, suave([[.600, 1.02], [.603, .90], [.592, .75], [.575, .655], [.545, .640], [0, .636]], false), .0058, JUN); rr(g, 0, 0, 1, .205, 0, NEG); rr(g, .50, .235, .10, .022, .006, '#7a0d10'); }, true);
  en(c, 'tra', g => { rr(g, -.33, .388, .66, .150, .02, '#17181a'); g.beginPath(); g.ellipse(0, .782, .052, .030, 0, 0, 7); g.fillStyle = '#1b1d1f'; g.fill(); g.beginPath(); g.ellipse(0, .782, .040, .020, 0, 0, 7); g.fillStyle = '#33373a'; g.fill(); txt(g, 'RENAULT', -.44, .672, .036, '#2a2d30', '900', 1.05); txt(g, 'Mégane', .43, .672, .044, '#2a2d30', 'italic bold'); });
  // faro (coordenada diagonal q, y): hueco con óptica real detrás
  const FA = [[.115, .612], [.21, .655], [.33, .700], [.46, .737], [.58, .754], [.69, .748], [.765, .718], [.79, .680], [.765, .645], [.69, .622], [.55, .611], [.36, .606], [.20, .604]];
  en(c, 'far', g => { rell(g, red(FA), '#17191b'); }); en(d, 'far', g => { rell(g, red(FA.map(([a, b]) => [.47 + (a - .47) * .975, .68 + (b - .68) * .90])), HUE); });
  // piloto trasero
  const PI = [[.115, .935], [.30, .938], [.52, .936], [.66, .925], [.76, .888], [.785, .845], [.74, .795], [.60, .768], [.45, .765], [.33, .785], [.23, .835], [.16, .895]];
  const pil = (g, e) => { cam(g, red(PI)); g.save(); g.clip(); const F_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }; if (!e) { F_(0, .7, 1, .3, '#8c0d14'); rell(g, suave([[.755, .80], [.77, .845], [.70, .868], [.46, .870], [.46, .772], [.62, .77]]), '#6a5a55'); rell(g, [[.41, .885], [.41, .792], [.33, .800], [.26, .868]], '#d9d3cf'); g.globalAlpha = .28; for (let i = 0; i < 70; i++) F_(0, .7 + i * .0042, 1, .0014, i % 2 ? '#fff' : '#000'); for (let i = 0; i < 160; i++) F_(i * .0052, .7, .0014, .3, '#000'); g.globalAlpha = 1; F_(.432, .7, .008, .3, '#1a0507'); } else { F_(0, .7, 1, .3, '#ff0055'); F_(.45, .7, .5, .17, '#00ff55'); F_(.24, .7, .172, .186, '#000055'); } g.restore(); if (!e) traz(g, red(PI), .007, '#2a0406', true); };
  en(c, 'pil', g => pil(g, 0)); en(d, 'pil', g => pil(g, 1));
  const t = [cc, cd].map((q, i) => { const o = new THREE.CanvasTexture(q); if (!i) o.colorSpace = THREE.SRGBColorSpace; o.premultiplyAlpha = false; o.anisotropy = 8; return o; }); return t;
}
export class Megane {
  constructor({ tam = 4096, color = '#43161b' } = {}) {
    const g = this.grupo = new THREE.Group(), [tc, td] = atlas(tam), [geo, gc] = repartir(malla(), td.image), gs = repartir(malla(110, 44), td.image)[2]; this.u = { freno: uniform(0), luz: uniform(0), izq: uniform(0), der: uniform(0), pintura: uniform(new THREE.Color(color)) }; const U = this.u;
    const p = positionGeometry, n = normalGeometry, ax = abs(p.x), nx = abs(n.x), s = step(0, p.x).mul(2).sub(1);
    // qué proyección manda en cada punto
    const zl = step(1.0, nx.div(max(abs(n.z), .001))).mul(step(.30, nx)).mul(step(.4, ax)), zf = step(0, p.z).mul(step(nx, n.z)).mul(step(1.5, p.z)).mul(step(p.y, .775)), zr = step(p.z, -1.8).mul(step(nx, n.z.negate())).mul(step(p.y, .985)), zs = step(.30, n.y).mul(float(1).sub(zf)).mul(float(1).sub(zr)).mul(step(.7, p.y)).mul(float(1).sub(zl));
    const qf = ax.add(float(2.0).sub(p.z)).mul(.7071), qr = ax.add(p.z.add(2.0)).mul(.7071), zq = step(1.45, p.z).mul(step(p.y, .77)).mul(step(.58, p.y)).mul(step(.10, qf)).mul(step(.2, nx.add(max(n.z, 0)))), zp = step(p.z, -1.55).mul(step(.74, p.y)).mul(step(p.y, .955)).mul(step(.06, qr)).mul(step(.45, nx.add(max(n.z.negate(), 0))));
    const cap = (k, u, v, z) => { const q = enAtlas(k, u, v), dx = q.dFdx(), dy = q.dFdy(); return { c: texture(tc, q).grad(dx, dy), d: texture(td, q).grad(dx, dy), z }; };
    const L = [cap('lat', p.z, p.y, zl), cap('sup', p.z, p.x, zs), cap('fro', p.x, p.y, zf), cap('tra', p.x.negate(), p.y, zr), cap('far', qf, p.y, zq), cap('pil', qr, p.y, zp)]; let col = vec3(0), cub = float(0), dat = vec3(0); for (const l of L) { const a = l.c.a.mul(l.z); col = mix(col, l.c.rgb, a); cub = max(cub, a); dat = mix(dat, l.d.rgb, max(a, step(.05, l.d.r.add(l.d.g).add(l.d.b)).mul(l.z))); }
    const hueco = step(.80, dat.b), cromo = step(.45, dat.b).mul(step(dat.b, .8)), lente = step(.15, dat.b).mul(step(dat.b, .45)); const r = c => length(vec2(p.z.sub(c), p.y.sub(RR))), arco = step(min(r(ZD), r(ZT)), .336).mul(step(.45, ax));
    const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); const grano = fract(sin(dot(p.xy.add(p.zz).mul(900).floor(), vec2(12.9, 78.2))).mul(4375.5)); const cor = max(dot(normalView, positionViewDirection), 0);
    m.maskNode = hueco.add(arco).lessThan(.5); m.colorNode = Fn(() => { const base = mix(U.pintura.mul(.82), U.pintura.mul(1.12), cor).mul(grano.mul(.10).add(.95)); return mix(mix(base, col, cub), vec3(.030, .031, .033), float(1).sub(frontFacing.select(float(1), float(0)))); })();
    m.specularIntensityNode = mix(float(1), mix(float(.35), 1, step(.15, dat.b)), cub); m.roughnessNode = mix(float(.36), mix(mix(float(.58), .12, lente), .16, cromo), cub); m.metalnessNode = mix(float(.62), cromo, cub); m.clearcoatNode = max(float(1).sub(cub), lente); m.clearcoatRoughnessNode = float(.035);
    const inter = step(0, p.x).mul(U.izq).add(step(p.x, 0).mul(U.der)); m.emissiveNode = vec3(1, .035, .02).mul(dat.r).mul(U.freno.mul(5).add(U.luz.mul(.9))).add(vec3(1, .36, .02).mul(dat.g).mul(inter).mul(9)).mul(frontFacing.select(float(1), float(0)));
    const cuerpo = new THREE.Mesh(geo, m); cuerpo.receiveShadow = true; const som = new THREE.Mesh(gs, new THREE.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); som.castShadow = true; g.add(som); g.add(cuerpo);
    // cristales: la misma superficie, solo en los huecos
    const v = new THREE.MeshPhysicalNodeMaterial({ transparent: true, side: THREE.FrontSide, roughness: .02, metalness: 0, depthWrite: false }); const faro = step(1.45, p.z), fres = pow(float(1).sub(cor), 5).mul(.9).add(.05); v.positionNode = positionLocal.sub(normalLocal.mul(.004)); v.maskNode = hueco.greaterThan(.5); v.colorNode = mix(vec3(.012, .020, .018), vec3(.6), faro); v.opacityNode = mix(max(float(.46), fres), max(float(.10), fres), faro); const cri = new THREE.Mesh(gc, v); cri.renderOrder = 3; g.add(cri); this.cristal = cri; this.geoCristal = gc;
    cabina(this, g); this.mandos = new Mandos(this, g); bajos(this, g); opticas(this, g); accesorios(this, g); rotulos(this, g); this.ruedas = hacerRuedas(this, g);
  }
  mat(c, r = .6, m = 0, e = {}) { return new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m, ...e }); }
  // M: matriz del chasis en el suelo; S: movimiento de la suspensión; h: altura del suelo relativa por rueda
  actualizar(M, S, giro, dir, h) { const g = this.grupo; g.matrixAutoUpdate = false; g.matrix.copy(M).multiply(S); g.matrixWorldNeedsUpdate = true; const inv = new THREE.Matrix4().copy(S).invert(), v = new THREE.Vector3(); this.ruedas.forEach((r, i) => { v.set(r.s * (r.del ? .725 : .716), RR + (h ? clamp(h[i], -.06, .06) : 0), r.z).applyMatrix4(inv); r.e.position.copy(v); r.e.rotation.y = r.del ? dir : 0; r.gi.rotation.x = r.s > 0 ? giro : -giro; }); }
  luces(freno, luz, izq, der) { this.u.freno.value = freno; this.u.luz.value = luz; this.u.izq.value = izq; this.u.der.value = der; }
  capa(n) { this.grupo.traverse(o => o.layers.set(n)); return this; }
}
