// Renault Megane Classic 1.6 16V RXE, 1999 (berlina de cuatro puertas, fase II).
// Medidas de ficha: 4,400 x 1,699 x 1,420 m, batalla 2,580, vías 1,450/1,432, ruedas 185/60 R15.
// La carrocería es un sólido implícito (F = 0) cuyas siluetas salen de las vistas lateral, planta, frontal y trasera.
import * as THREE from 'three';
import { texture, positionGeometry, normalGeometry, positionLocal, normalLocal, vec2, vec3, vec4, float, mix, step, abs, max, min, smoothstep, uniform, frontFacing, Discard, Fn, If, length, normalView, positionViewDirection, dot, pow, sin, fract, pmremTexture, positionWorld } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, sstep, curve } from './util.js';
import { ZD, ZT, RR, F, tab, smax, smin, capo, planta, perfil, morroY, techo, cabW, PARA, LUNA, elev, superficie, normalEn, nervio, moldura } from './coche/forma.js';
import { taller } from './coche/taller.js';
import { cabina } from './coche/cabina.js';
import { Mandos } from './coche/mandos.js';
import { opticas } from './coche/opticas.js';
import { accesorios, rotulos, bajos } from './coche/exterior.js';
import { hacerRuedas } from './coche/ruedas.js';
export { ZD, ZT, RR, F };
// malla del medio coche por rayos desde una espina; las filas se pegan a molduras y nervio para que sus aristas salgan rectas
function malla(na = 316, k = 1) {
  const pos = [], nor = [], idx = [], E0 = -1.62, E1 = 1.66, zs = [], P = Math.PI / 2, nE = Math.round(na * .23); for (let i = 0; i <= nE; i++) zs.push([E0, -P + P * i / nE]); const nc = na - 2 * nE; for (let i = 1; i < nc; i++) zs.push([lerp(E0, E1, i / nc), 0]); for (let i = 0; i <= nE; i++) zs.push([E1, P * i / nE]);
  const G = k < 1 ? [0] : [-.0065, -.0030, -.0008, .0008, .0030, .0065], nS = [18, 5, 11, 52].map(v => Math.max(2, Math.round(v * k))), nt = nS.reduce((a, b) => a + b) + 3 * (G.length - 1), w = nt + 1; let prev = new Float32Array(w).fill(.7);
  const rayo = (dx, dy, dz, Y0, ze, t1) => { const f = t => F(dx * t, Y0 + dy * t, ze + dz * t); let v1 = f(t1), n = 0, lo = 0, hi = 2; if (v1 > 0) hi = t1; else lo = t1; const d = .02; let q = t1 + (v1 > 0 ? -d : d), vq = f(q); if (vq > 0) hi = Math.min(hi, q); else lo = Math.max(lo, q);
    while (n++ < 26 && hi - lo > 2e-5) { let m = Math.abs(vq - v1) > 1e-9 ? q - vq * (q - t1) / (vq - v1) : (lo + hi) / 2; if (!(m > lo && m < hi) || n % 5 === 0) m = (lo + hi) / 2; t1 = q; v1 = vq; q = m; vq = f(m); if (Math.abs(vq) < 1e-6) return m; if (vq > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
  let anc = [-.13, -.06, .22]; zs.forEach(([ze, a]) => { const ca = Math.max(Math.cos(a), 1e-5), sa = Math.sin(a), Y0 = ze > 0 ? lerp(.56, .482, sstep(.9, E1, ze)) : lerp(.56, .553, sstep(-1, E0, ze));
    // ángulos que tocan las tres alturas de interés
    const zr = ze + sa * .5, m0 = Math.abs(zr) > 1.52, ej = m0 ? (zr > 0 ? .482 : .553) : moldura(zr), h = m0 ? .039 : .026; const Ys = [ej - h, ej + h, ze > 0 && a > .3 ? .62 : nervio(zr)];
    if (ca > .02) anc = anc.map((th, i) => { for (let n = 0; n < 3; n++) { const t = rayo(Math.cos(th) * ca, Math.sin(th) * ca, sa, Y0, ze, .75); th = Math.asin(clamp((Ys[i] - Y0) / (ca * t), -.96 + i * .02, .92 + i * .02)); } return th; }); for (let i = 1; i < 3; i++) anc[i] = Math.max(anc[i], anc[i - 1] + .03);
    const L = [-P]; let ini = -P; anc.forEach((c, i) => { const dd = G.map(g => c + g / .85), n = nS[i]; for (let j = 1; j <= n; j++) L.push(lerp(ini, Math.max(dd[0], ini + 1e-3), j / n)); for (let j = 1; j < dd.length; j++) L.push(Math.max(dd[j], L[L.length - 1] + 1e-4)); ini = L[L.length - 1]; }); for (let j = 1; j <= nS[3]; j++) L.push(lerp(ini, P, j / nS[3]));
    for (let j = 0; j <= nt; j++) { const th = L[j], dx = Math.cos(th) * ca, dy = Math.sin(th) * ca, t = prev[j] = rayo(dx, dy, sa, Y0, ze, prev[j]);
      const x = Math.abs(dx * t) < 1e-6 || j === 0 || j === nt ? 0 : dx * t, y = Y0 + dy * t, z = ze + sa * t, e = 1.5e-3, gx = x < 1e-5 ? 0 : F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l); } });
  const n = pos.length / 3; for (let i = 0; i < n; i++) { pos.push(-pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nor.push(-nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); }
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < nt; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); idx.push(n + a, n + c, n + b, n + b, n + c, n + d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  { const i = idx.length >> 1, a = idx[i - i % 3], b = idx[i - i % 3 + 1], c = idx[i - i % 3 + 2], u = V(pos, b).sub(V(pos, a)).cross(V(pos, c).sub(V(pos, a))); if (u.dot(V(nor, a)) < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.setIndex(idx); } return g;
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
// contornos frontales medidos sobre la foto (medio frontal, x e y): boca de la parrilla y toma de aire
const PAR = [[.062, .735], [.15, .7335], [.25, .727], [.345, .722], [.372, .716], [.340, .694], [.285, .668], [.225, .652], [.165, .646], [.105, .646], [.078, .662], [.066, .695]], TOMA = [[-.02, .414], [.20, .414], [.40, .418], [.485, .418], [.500, .398], [.492, .358], [.455, .330], [.36, .312], [.18, .300], [-.02, .298]];
function atlas(tam) {
  const mk = f => { const c = document.createElement('canvas'); c.width = c.height = tam; const g = c.getContext('2d', { willReadFrequently: f === '#000' }); g.scale(tam / A, tam / A); if (f) { g.fillStyle = f; g.fillRect(0, 0, A, A); } return [c, g]; }; const [cc, c] = mk(), [cd, d] = mk('#000');
  const en = (g, k, f, esp) => { const [x, y, w, h, u0, v0, e] = C[k]; for (const s of esp ? [1, -1] : [1]) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x - u0 * e, y + h + v0 * e); g.scale(e * s, -e); f(g, s); g.restore(); } };
  const cam = (g, P, cerr = true) => { g.beginPath(); P.forEach((p, i) => p.length > 2 ? g.bezierCurveTo(...p) : i ? g.lineTo(...p) : g.moveTo(...p)); if (cerr) g.closePath(); }; const rell = (g, P, col) => { cam(g, P); g.fillStyle = col; g.fill(); }, traz = (g, P, w, col, cerr = false) => { cam(g, P, cerr); g.lineWidth = w; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.stroke(); }, rr = (g, x, y, w, h, r, col) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = col; g.fill(); };
  const suave = (P, cerr = true) => { const n = P.length, o = [P[0]]; for (let i = 0; i < (cerr ? n : n - 1); i++) { const a = P[(i - 1 + n) % n], b = P[i], e = P[(i + 1) % n], f = P[(i + 2) % n], q = !cerr && i === 0 ? b : a, h = !cerr && i === n - 2 ? e : f; o.push([b[0] + (e[0] - q[0]) / 6, b[1] + (e[1] - q[1]) / 6, e[0] - (h[0] - b[0]) / 6, e[1] - (h[1] - b[1]) / 6, e[0], e[1]]); } return o; };
  const NEG = '#0d0e10', ANT = '#34393e', JUN = 'rgba(7,6,7,.96)', LUZ = 'rgba(190,150,150,.16)', HUE = '#0000ff', CRO = '#000099', LEN = '#000055', txt = (g, t, x, y, h, col, font = 'bold', esp = 1) => { g.save(); g.translate(x, y); g.scale(esp * h / 100, -h / 100); g.fillStyle = col; g.font = `${font} 100px Arial,"Liberation Sans",sans-serif`; g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); };
  // lateral: ventanas en arco, juntas de puertas, molduras, manetas
  const VD = [[.72, .908], [.645, .965], [.575, 1.062], [.47, 1.148], [.375, 1.204], [.25, 1.262], [.124, 1.304], [0, 1.330], [-.12, 1.343], [-.255, 1.346], [-.272, 1.330], [-.240, 1.23], [-.172, 1.09], [-.098, .945], [-.080, .924], [-.03, .918], [.343, .907], [.62, .899]], VT = [[-.385, 1.325], [-.405, 1.341], [-.62, 1.324], [-.86, 1.268], [-1.06, 1.178], [-1.185, 1.085], [-1.225, 1.028], [-1.212, .988], [-1.15, .970], [-1.02, .955], [-.58, .938], [-.26, .924], [-.222, .934], [-.236, .985], [-.30, 1.13], [-.355, 1.255]];
  const poli = P => P.map((p, i) => [p[0], p[1]]); const red = (P, k) => { const n = P.length, s = []; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], e = P[(i + 1) % n]; for (const t of [.18, .5, .82]) { } s.push(b); } return suaviza(s); }, suaviza = P => { const o = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; o.push(c); } const q = [o[n - 1]]; for (let i = 0; i < n; i++) { const m = o[(i + n - 1) % n], p = P[i], e = o[i]; q.push([m[0] + (p[0] - m[0]) * .82, m[1] + (p[1] - m[1]) * .82, e[0] + (p[0] - e[0]) * .82, e[1] + (p[1] - e[1]) * .82, e[0], e[1]]); } return q; };
  const junta = (g, P, e = .0044, dy = -.0042) => { traz(g, P.map(p => p.length > 2 ? p.map((v, i) => i % 2 ? v + dy : v) : [p[0], p[1] + dy]), .0032, LUZ); traz(g, P, e, JUN); };
  en(c, 'lat', g => {
    for (const P of [VD, VT]) { traz(g, red(P), .026, NEG, true); traz(g, red(P), .0285, 'rgba(12,12,13,.35)', true); rell(g, red(P), NEG); } rell(g, [[.80, .892], [.63, .892], [.56, 1.04], [.60, 1.055]], NEG);
    traz(g, [[-.862, .955], [-.894, 1.28]], .024, NEG, false);
    // puertas: contorno exterior, junta central y talonera
    junta(g, suave([[.945, .306], [.965, .37], [.982, .50], [.982, .65], [.968, .79], [.930, .885], [.870, .942], [.79, 1.002], [.66, 1.108], [.50, 1.222], [.32, 1.312], [.15, 1.366], [0, 1.386], [-.3, 1.397], [-.55, 1.391], [-.80, 1.366], [-1.02, 1.318], [-1.20, 1.232], [-1.295, 1.150], [-1.330, 1.075], [-1.315, .995], [-1.262, .910], [-1.195, .815], [-1.115, .718], [-1.035, .620], [-.93, .500], [-.80, .385], [-.70, .325], [-.60, .306]], false));
    junta(g, suave([[-.195, .306], [-.150, .46], [-.136, .65], [-.145, .79], [-.172, .92], [-.262, 1.15], [-.325, 1.31], [-.352, 1.394]], false)); traz(g, [[.945, .306], [-.60, .306]], .0050, JUN, false); traz(g, [[.94, .3015], [-.60, .3015]], .0036, LUZ, false);
    { const n = 40, P = []; for (let i = 0; i <= n; i++) { const z = lerp(.915, -.785, i / n), q = Math.sqrt(clamp(Math.min(i, n - i) / 1.2, .1, 1)); P.push([z, moldura(z) + .0265 * q]); } for (let i = n; i >= 0; i--) { const z = lerp(.915, -.785, i / n), q = Math.sqrt(clamp(Math.min(i, n - i) / 1.2, .1, 1)); P.push([z, moldura(z) - .0265 * q]); } rell(g, P, ANT); traz(g, P, .0024, 'rgba(6,6,7,.9)', true); } traz(g, [[-.150, moldura(-.15) - .026], [-.146, moldura(-.15) + .026]], .005, '#050506', false);
    { const P = []; for (let z = 1.80; z > -1.95; z -= .06) P.push([z, nervio(z) + .001]); g.globalAlpha = .55; traz(g, suave(P, false), .0026, JUN); g.globalAlpha = 1; }
    g.beginPath(); g.ellipse(0, .660, .0085, .0125, 0, 0, 7); g.fillStyle = '#8d9195'; g.fill(); g.beginPath(); g.ellipse(0, .660, .0015, .006, 0, 0, 7); g.fillStyle = '#08080a'; g.fill();
    rr(g, 1.002, .592, .078, .042, .014, NEG); rr(g, 1.006, .596, .070, .034, .011, '#c8480a'); // intermitente de aleta
    rr(g, 1.750, .443, 1, .078, .036, ANT); traz(g, [[1.785, .443], [2.3, .443]], .0026, 'rgba(6,6,7,.9)', false); rr(g, -2.65, .514, 1.02, .078, .036, ANT); traz(g, [[-1.665, .514], [-2.3, .514]], .0026, 'rgba(6,6,7,.9)', false);
    junta(g, suave([[1.62, .5765], [1.80, .5755], [1.905, .575], [1.955, .578], [1.985, .600]], false)); junta(g, suave([[-1.40, .612], [-1.55, .622], [-1.75, .635], [-1.95, .646], [-2.10, .651]], false)); // paragolpes con aleta
    rr(g, 1.60, .222, .8, .050, .010, ANT);
  });
  en(d, 'lat', g => { const H = P => { g.save(); cam(g, red(P)); g.clip(); rell(g, red(P), HUE); g.restore(); }; H(VD); H(VT); rell(g, [[.82, .88], [.63, .88], [.55, 1.04], [.60, 1.065]], '#000'); traz(g, [[-.862, .94], [-.894, 1.29]], .024, '#000', false); rr(g, 1.006, .596, .070, .034, .011, '#00ff55'); });
  // superior: parabrisas y luneta con cenefa, capó, tapa del maletero, molduras de techo
  const PB = [[1.062, 0], [1.050, .28], [.995, .47], [.935, .585], [.895, .632], [.835, .645], [.624, .603], [.42, .548], [.31, .512], [.266, .485], [.250, .40], [.242, .2], [.240, 0]], LT = [[-1.655, 0], [-1.645, .30], [-1.605, .50], [-1.560, .572], [-1.50, .575], [-1.32, .548], [-1.13, .512], [-1.085, .465], [-1.088, .25], [-1.090, 0]];
  const espejo = P => P.concat(P.slice(1, -1).reverse().map(([a, b]) => [a, -b]));
  en(c, 'sup', g => {
    { const Q = [[1.165, 0], [1.145, .30], [1.075, .50], [.975, .63], [.90, .665], [.90, .5], [.95, .3], [.95, 0]]; rell(g, red(espejo(Q)), '#131416'); for (let k = 0; k < 9; k++) traz(g, suave([[1.158 - k * .011, 0], [1.136 - k * .011, .30], [1.066 - k * .011, .49], [.98 - k * .011, .60]].flatMap(([a, b]) => [[a, b]]), false), .0035, '#2a2c2f'), traz(g, suave([[1.158 - k * .011, 0], [1.136 - k * .011, -.30], [1.066 - k * .011, -.49], [.98 - k * .011, -.60]], false), .0035, '#2a2c2f'); } // rejilla de la base del parabrisas
    for (const P of [PB, LT]) { traz(g, red(espejo(P)), .012, NEG, true); rell(g, red(espejo(P)), NEG); }
    for (const s of [1, -1]) { traz(g, suave([[.245, s * .497], [.10, s * .530], [-.3, s * .548], [-.80, s * .535], [-1.06, s * .500]], false), .013, NEG);
      traz(g, suave([[1.165, 0], [1.145, s * .30], [1.075, s * .505], [.985, s * .628], [1.00, s * .640], [1.34, s * .620], [1.60, s * .625], [1.89, s * .620], [1.95, s * .575]], false), .0052, JUN);
      { const P = []; for (let z = 1.2; z < 2.0; z += .1) P.push([z, s * (Math.max(.3, .485 - Math.max(0, z - 1.35) * .23))]); } for (const x of [.17, .47]) { g.beginPath(); g.ellipse(1.21, s * x, .008, .013, 0, 0, 7); g.fillStyle = NEG; g.fill(); }
      traz(g, suave([[-1.735, 0], [-1.728, s * .32], [-1.752, s * .42], [-1.86, s * .495], [-2.0, s * .545], [-2.12, s * .565]], false), .0050, JUN); }
  });
  en(d, 'sup', g => { const enc = (P, k) => { const cz = P.reduce((a, p) => a + p[0], 0) / P.length; return P.map(([z, x]) => [cz + (z - cz) * (1 - k * 1.7), x * (1 - k)]); }; rell(g, red(espejo(enc(PB, .050))), HUE); rell(g, red(espejo(enc(LT, .055))), HUE); });
  // frontal: los huecos de parrilla y toma de aire se recortan de verdad (detrás van piezas)
  en(c, 'fro', g => {
    traz(g, red(PAR), .0060, '#0a0a0b', true); rell(g, red(PAR), '#0a0a0b'); traz(g, red(TOMA), .004, '#070708', true); rell(g, red(TOMA), '#070708');
    traz(g, suave([[0, .5765], [.12, .5775], [.25, .588], [.30, .604], [.33, .612]], false), .0052, JUN); traz(g, suave([[.60, .603], [.69, .604], [.74, .576], [.80, .575]], false), .0046, JUN);
    rr(g, -.1, .443, 1.1, .078, 0, ANT); traz(g, [[0, .443], [.9, .443]], .0026, 'rgba(6,6,7,.9)', false); traz(g, [[0, .521], [.9, .521]], .0020, 'rgba(6,6,7,.7)', false);
    g.beginPath(); g.ellipse(.598, .364, .072, .066, 0, 0, 7); g.fillStyle = 'rgba(4,4,5,.55)'; g.fill(); g.beginPath(); g.arc(.602, .366, .056, 0, 7); g.fillStyle = '#08090a'; g.fill(); const q = g.createRadialGradient(.602, .376, .004, .602, .366, .052); q.addColorStop(0, '#ffffff'); q.addColorStop(.3, '#9aa0a5'); q.addColorStop(.72, '#dfe4e7'); q.addColorStop(1, '#5a6064'); g.beginPath(); g.arc(.602, .366, .050, 0, 7); g.fillStyle = q; g.fill();
    rr(g, 0, 0, 1, .278, 0, ANT);
  }, true);
  en(d, 'fro', g => { rell(g, red(PAR), HUE); rell(g, red(TOMA), HUE); g.beginPath(); g.arc(.602, .366, .050, 0, 7); g.fillStyle = CRO; g.fill(); }, true);
  // trasera
  en(c, 'tra', g => { rr(g, 0, .514, 1, .078, 0, ANT); traz(g, [[0, .514], [.9, .514]], .0026, 'rgba(6,6,7,.9)', false); traz(g, [[0, .592], [.9, .592]], .0020, 'rgba(6,6,7,.7)', false); traz(g, suave([[0, .6530], [.545, .6530], [.75, .652], [.9, .645]], false), .0052, JUN); traz(g, suave([[.548, 1.02], [.556, .92], [.562, .80], [.548, .70], [.540, .655]], false), .0050, JUN); rr(g, .50, .345, .10, .020, .006, '#7a0d10'); }, true);
  en(c, 'tra', g => { rr(g, -.33, .388, .66, .150, .02, '#17181a'); g.beginPath(); g.ellipse(0, .752, .056, .030, 0, 0, 7); g.fillStyle = '#101214'; g.fill(); g.beginPath(); g.ellipse(0, .752, .045, .021, 0, 0, 7); g.fillStyle = '#2b2f32'; g.fill(); txt(g, 'RENAULT', -.41, .682, .034, '#b9bec2', '900', 1.05); txt(g, 'Mégane', .43, .682, .040, '#b9bec2', 'italic bold'); });
  // faro (coordenada diagonal q, y): hueco con óptica real detrás
  const FA = [[.100, .610], [.135, .636], [.195, .676], [.285, .706], [.385, .720], [.490, .720], [.550, .703], [.588, .678], [.583, .645], [.530, .615], [.465, .604], [.30, .604], [.17, .606]];
  en(c, 'far', g => { rell(g, red(FA), '#17191b'); }); en(d, 'far', g => { rell(g, red(FA.map(([a, b]) => [.36 + (a - .36) * .972, .66 + (b - .66) * .905])), HUE); });
  // piloto trasero
  const PI = [[.128, .908], [.27, .929], [.40, .928], [.500, .916], [.555, .888], [.578, .846], [.560, .800], [.490, .763], [.340, .755], [.235, .768], [.170, .815]], PI2 = [[.215, .868], [.31, .868], [.545, .862], [.552, .832], [.520, .795], [.440, .781], [.300, .776], [.245, .795]];
  const pil = (g, e) => { cam(g, red(PI)); g.save(); g.clip(); const F_ = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, C2 = .336; if (!e) { F_(0, .7, 1, .3, '#8a0a12'); F_(C2, .872, .3, .034, '#4d0a10'); F_(.19, .872, C2 - .245, .034, '#4d0a10'); F_(C2 - .055, .860, .055, .055, '#d5141c'); g.save(); cam(g, red(PI2)); g.clip(); F_(0, .7, 1, .3, '#5d5552'); F_(C2 + .008, .7, .10, .165, '#7d7673'); F_(C2 - .058, .7, .058, .165, '#d8d4d0'); g.restore(); g.globalAlpha = .20; for (let i = 0; i < 70; i++) F_(0, .7 + i * .0042, 1, .0014, i % 2 ? '#fff' : '#000'); for (let i = 0; i < 160; i++) F_(i * .0052, .7, .0014, .3, '#000'); g.globalAlpha = 1; F_(C2 - .003, .7, .006, .3, '#0c0304'); } else { F_(0, .7, 1, .3, '#a00055'); F_(C2 - .055, .860, .055, .055, '#ff0055'); F_(C2 + .02, .868, .22, .04, '#ff0055'); g.save(); cam(g, red(PI2)); g.clip(); F_(0, .7, 1, .164, '#000055'); F_(C2 + .02, .7, .5, .164, '#00ff55'); g.restore(); } g.restore(); if (!e) traz(g, red(PI), .006, '#160305', true); };
  en(c, 'pil', g => pil(g, 0)); en(d, 'pil', g => pil(g, 1));
  const t = [cc, cd].map((q, i) => { const o = new THREE.CanvasTexture(q); if (!i) o.colorSpace = THREE.SRGBColorSpace; o.premultiplyAlpha = false; o.anisotropy = 8; return o; }); return t;
}
// Reflejos creíbles sin sondas: el cielo real del entorno, más una franja irregular de árboles y casas en el horizonte y un asfalto que se oscurece bajo el coche. Vale para la laca y para los cristales.
const entorno = m => { const base = m.setupEnvironment; m.setupEnvironment = function (b) {
  const e = base.call(this, b); if (!e || !e.envNode) return e; const cielo = e.envNode.isTextureNode ? pmremTexture(e.envNode.value) : e.envNode;
  e.envNode = Fn(b => { const d = b.context.getUV(null, b), niv = b.context.getTextureLevel(null), w = niv.mul(.6).add(.010), h = d.xz.div(length(d.xz).add(1e-4)), f = positionWorld.xz.mul(.045), a = sin(h.x.mul(9).add(h.y.mul(5)).add(f.x)).mul(.030).add(sin(h.x.mul(23).sub(h.y.mul(17)).add(f.y.mul(2))).mul(.020)).add(sin(h.x.mul(61).add(h.y.mul(47))).mul(.010)).add(.085);
    const suelo = mix(vec3(.21, .205, .195), vec3(.035, .034, .034), smoothstep(-.02, -.55, d.y)), monte = vec3(.085, .090, .072), bajo = mix(suelo, monte, smoothstep(w.mul(-1).sub(.015), w, d.y)); return mix(cielo, bajo, smoothstep(a.add(w), a.sub(w), d.y)); })(); return e; }; return m; };
// chapa: escamas metálicas granates bajo una laca lisa; de frente más vino, de canto casi negra
const laca = (pint, extra = {}) => { const m = entorno(new THREE.MeshPhysicalNodeMaterial({ metalness: .78, roughness: .40, clearcoat: 1, clearcoatRoughness: .02, ...extra })); m.colorNode = pint; return m; };
export class Megane {
  constructor({ tam = 4096, color = '#3f1419' } = {}) {
    const g = this.grupo = new THREE.Group(), [tc, td] = atlas(tam), [geo, gc] = repartir(malla(), td.image), gs = repartir(malla(110, .45), td.image)[2]; this.u = { freno: uniform(0), luz: uniform(0), izq: uniform(0), der: uniform(0), pintura: uniform(new THREE.Color(color)) }; const U = this.u;
    const p = positionGeometry, n = normalGeometry, ax = abs(p.x), nx = abs(n.x), s = step(0, p.x).mul(2).sub(1);
    // qué proyección manda en cada punto
    const zl = step(1.0, nx.div(max(abs(n.z), .001))).mul(step(.30, nx)).mul(step(.4, ax)), zf = step(0, p.z).mul(step(nx, n.z)).mul(step(1.5, p.z)).mul(step(p.y, .775)), zr = step(p.z, -1.8).mul(step(nx, n.z.negate())).mul(step(p.y, .985)), zs = step(.30, n.y).mul(float(1).sub(zf)).mul(float(1).sub(zr)).mul(step(.7, p.y)).mul(float(1).sub(zl));
    const qf = ax.add(float(2.0).sub(p.z)).mul(.7071), qr = ax.add(p.z.add(2.0)).mul(.7071), zq = step(1.45, p.z).mul(step(p.y, .77)).mul(step(.58, p.y)).mul(step(.10, qf)).mul(step(.2, nx.add(max(n.z, 0)))), zp = step(p.z, -1.55).mul(step(.74, p.y)).mul(step(p.y, .955)).mul(step(.06, qr)).mul(step(.45, nx.add(max(n.z.negate(), 0))));
    const cap = (k, u, v, z) => { const q = enAtlas(k, u, v), dx = q.dFdx(), dy = q.dFdy(); return { c: texture(tc, q).grad(dx, dy), d: texture(td, q).grad(dx, dy), z }; };
    const L = [cap('lat', p.z, p.y, zl), cap('sup', p.z, p.x, zs), cap('fro', p.x, p.y, zf), cap('tra', p.x.negate(), p.y, zr), cap('far', qf, p.y, zq), cap('pil', qr, p.y, zp)]; let col = vec3(0), cub = float(0), dat = vec3(0); for (const l of L) { const a = l.c.a.mul(l.z); col = mix(col, l.c.rgb, a); cub = max(cub, a); dat = mix(dat, l.d.rgb, max(a, step(.05, l.d.r.add(l.d.g).add(l.d.b)).mul(l.z))); }
    const hueco = step(.80, dat.b), cromo = step(.45, dat.b).mul(step(dat.b, .8)), lente = step(.15, dat.b).mul(step(dat.b, .45)); const r = c => length(vec2(p.z.sub(c), p.y.sub(RR))), arco = step(min(r(ZD), r(ZT)), .336).mul(step(.45, ax));
    const m = new THREE.MeshPhysicalNodeMaterial({ side: THREE.DoubleSide }); entorno(m); const fuera = frontFacing.select(float(1), float(0)); this.pint = laca(U.pintura); const grano = fract(sin(dot(p.xy.add(p.zz).mul(900).floor(), vec2(12.9, 78.2))).mul(4375.5)); const cor = max(dot(normalView, positionViewDirection), 0);
    m.maskNode = hueco.add(arco).lessThan(.5); m.colorNode = Fn(() => { const base = mix(U.pintura.mul(.55), U.pintura.mul(1.15), pow(cor, 1.4)).mul(grano.mul(.12).add(.94)); return mix(vec3(.030, .031, .033), mix(base, col, cub), fuera); })();
    m.specularIntensityNode = mix(float(.25), mix(float(1), mix(float(.75), 1, step(.15, dat.b)), cub), fuera); m.roughnessNode = mix(float(.95), mix(float(.40), mix(mix(float(.56), .12, lente), .16, cromo), cub), fuera); m.metalnessNode = mix(float(.78), cromo, cub).mul(fuera); m.clearcoatNode = max(float(1).sub(cub), lente).mul(fuera); m.clearcoatRoughnessNode = float(.02);
    const inter = step(0, p.x).mul(U.izq).add(step(p.x, 0).mul(U.der)); m.emissiveNode = vec3(1, .035, .02).mul(dat.r).mul(U.freno.mul(5).add(U.luz.mul(.9))).add(vec3(1, .36, .02).mul(dat.g).mul(inter).mul(9)).mul(frontFacing.select(float(1), float(0)));
    const cuerpo = new THREE.Mesh(geo, m); cuerpo.receiveShadow = true; const som = new THREE.Mesh(gs, new THREE.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); som.castShadow = true; g.add(som); g.add(cuerpo);
    // cristales: la misma superficie 4 mm por dentro; el reflejo se suma entero y la opacidad solo es el tinte (por eso la mezcla propia)
    const v = entorno(new THREE.MeshPhysicalNodeMaterial({ transparent: true, side: THREE.FrontSide, roughness: .02, metalness: 0, ior: 1.75, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); const faro = step(1.45, p.z), fres = pow(float(1).sub(cor), 5).mul(.85).add(.05);
    v.positionNode = positionLocal.sub(normalLocal.mul(.004)); v.colorNode = mix(vec3(.006, .012, .010), vec3(.05), faro); v.opacityNode = mix(max(float(.40), fres), max(float(.06), fres), faro); const cri = new THREE.Mesh(gc, v); cri.renderOrder = 3; g.add(cri); this.cristal = cri; this.geoCristal = gc;
    this.frente(g);
    cabina(this, g); this.mandos = new Mandos(this, g); bajos(this, g); opticas(this, g); accesorios(this, g); rotulos(this, g); this.ruedas = hacerRuedas(this, g);
  }
  // piezas de chapa con volumen: parrilla, rombo, toma de aire y pestañas de los pasos de rueda
  frente(g) {
    const { add } = taller(), CR = [], NE = [], GR = [], PI = [], sf = (x, y, o = 0) => { const z = superficie(x, y, 1), n = normalEn(x, y, z); return new THREE.Vector3(x, y, z).addScaledVector(n, o); };
    // tira: tubo aplastado que sigue una curva sobre la chapa
    const tira = (P, r, o, L, cerr = true, n = P.length * 5) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(([x, y, e = 0]) => sf(x, y, o + e)), cerr, 'centripetal'), n, r, 7, cerr), 0, 0, 0, 0, 0, 0, L);
    const paño = (x0, x1, y0, y1, o, L, nx = 16, ny = 5) => { const q = new THREE.PlaneGeometry(1, 1, nx, ny), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const v = sf(lerp(x0, x1, A.getX(i) + .5), lerp(y0, y1, A.getY(i) + .5), o); A.setXYZ(i, v.x, v.y, v.z); } q.computeVertexNormals(); add(q, 0, 0, 0, 0, 0, 0, L); };
    // extremos de un contorno a una altura dada
    const corte = (P, y) => { const X = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] - y) * (b[1] - y) < 0) X.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return [Math.min(...X), Math.max(...X)]; };
    for (const s of [1, -1]) { const E = P => P.map(([x, y, e]) => [s * x, y, e]); tira(E(PAR), .0052, .0005, CR); tira(E([[.074, .728], [.071, .700], [.080, .670], [.098, .654]]), .0095, -.001, CR, false); // marco cromado, más ancho junto al rombo
      paño(s * .05, s * .39, .635, .745, -.030, NE); for (let k = 0; k < 5; k++) { const y = .661 + k * .0148, [a, b] = corte(PAR, y); tira(E([[a, y], [lerp(a, b, .33), y], [lerp(a, b, .66), y], [b, y]]), .0036, -.010, GR, false, 14); } }
    paño(-.52, .52, .285, .430, -.045, NE, 30, 5); for (const y of [.340, .378]) { const [, b] = corte(TOMA, y), P = []; for (let i = 0; i <= 10; i++) P.push([lerp(-b, b, i / 10), y]); tira(P, .0058, -.014, GR, false, 30); } for (let k = -4; k <= 4; k++) if (k) tira([[k * .1, .305], [k * .1, .36], [k * .1, .412]], .004, -.020, GR, false, 6);
    { const n = normalEn(0, .69, superficie(0, .69, 1)), c = sf(0, .690, .002), R = new THREE.Shape(), rb = (q, a, b) => { q.moveTo(0, b); q.lineTo(a, 0); q.lineTo(0, -b); q.lineTo(-a, 0); q.closePath(); }; rb(R, .0285, .0395); const h = new THREE.Path(); rb(h, .0135, .0195); R.holes.push(h); add(new THREE.ExtrudeGeometry(R, { depth: .003, bevelEnabled: true, bevelThickness: .005, bevelSize: .0045, bevelSegments: 2, curveSegments: 1 }), c.x, c.y, c.z, -Math.asin(n.y), 0, 0, CR); }
    for (const zc of [ZD, ZT]) for (const s of [1, -1]) { // pestaña: de la chapa hacia dentro, con el canto pintado
      const v = [], N = 56, xs = (y, z) => { let a = .5, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (F(m, y, z) > 0) b = m; else a = m; } return a; }; let pr = null; for (let i = 0; i <= N; i++) { const a = -.28 + (Math.PI + .56) * i / N, ca = Math.cos(a), sa = Math.sin(a), y = RR + .336 * sa, z = zc + .336 * ca, x = xs(Math.max(y, .235), z), at = (X, R) => [s * X, RR + R * sa, zc + R * ca]; const f = [at(x - .0012, .3375), at(x - .010, .3335), at(x - .030, .3345), at(.79, .345)]; if (pr) for (let k = 0; k < 3; k++) { const q = [pr[k], f[k], pr[k + 1], pr[k + 1], f[k], f[k + 1]]; v.push(...(s > 0 ? q : q.reverse()).flat()); } pr = f; } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); PI.push(q); }
    const cro = this.mat('#d5d9dc', .14, 1), neg = this.mat('#050506', .9, 0, { side: THREE.DoubleSide }), gri = this.mat('#1c1e21', .42); this.pintD = laca(this.u.pintura, { side: THREE.DoubleSide });
    for (const [L, m] of [[CR, cro], [NE, neg], [GR, gri], [PI, this.pintD]]) { const o = new THREE.Mesh(mergeGeometries(L), m); o.receiveShadow = true; g.add(o); }
  }
  mat(c, r = .6, m = 0, e = {}) { return new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m, ...e }); }
  // M: matriz del chasis en el suelo; S: movimiento de la suspensión; h: altura del suelo relativa por rueda
  actualizar(M, S, giro, dir, h) { const g = this.grupo; g.matrixAutoUpdate = false; g.matrix.copy(M).multiply(S); g.matrixWorldNeedsUpdate = true; const inv = new THREE.Matrix4().copy(S).invert(), v = new THREE.Vector3(); this.ruedas.forEach((r, i) => { v.set(r.s * (r.del ? .725 : .716), RR + (h ? clamp(h[i], -.06, .06) : 0), r.z).applyMatrix4(inv); r.e.position.copy(v); r.e.rotation.y = r.del ? dir : 0; r.gi.rotation.x = r.s > 0 ? giro : -giro; }); }
  luces(freno, luz, izq, der) { this.u.freno.value = freno; this.u.luz.value = luz; this.u.izq.value = izq; this.u.der.value = der; }
  capa(n) { this.grupo.traverse(o => o.layers.set(n)); return this; }
}
