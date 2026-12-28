// Vegetación mediterránea: árboles con ramas escaneadas, niveles de detalle e impostores dibujados al cargar.
import * as THREE from 'three';
import { texture, uv, vec2, vec3, vec4, float, attribute, fwidth, max, log2, normalMap, smoothstep, cameraPosition, cameraViewMatrix, positionLocal, positionWorld, sin, time, mix, normalWorldGeometry, normalViewGeometry, dot, abs, cross, dFdx, dFdy } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, capa, matNodo, mate, ruido, geo } from './base.js';
import { SOL } from './cielo.js';
import { rng, clamp, lerp, sstep, TAU } from '../util.js';
export const A2C = { v: true };
const FILAS = 5, ALTO = 4 / FILAS; // el atlas de hojas tiene 4 columnas y 5 filas (herramientas/materia/hojas.py)
const S3 = () => vec3(SOL.x, SOL.y, SOL.z), cel = i => [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / FILAS];
const E = { // celdas del atlas y forma de cada especie
  pino: { c: [0, 1], tronco: [6.2, .20, .10], copa: [0, 7.4, 0, 3.1, 1.7, 3.1], n: 300, t: 1.35, up: .55, inc: .11, seco: 5 },
  pino2: { c: [0, 1], tronco: [6.5, .16, .05], copa: [0, 4.9, 0, 2.0, 3.3, 2.0], n: 300, t: 1.2, up: .35, cono: 1, inc: .05, seco: 4, tin: [.92, .95, .90] },
  olivo: { c: [2, 3], tronco: [1.7, .27, .16], copa: [0, 2.9, 0, 2.0, 1.45, 2.0], n: 260, t: .85, up: .45, tor: 1, inc: .09 },
  naranjo: { c: [4, 5], tronco: [1.0, .11, .08], copa: [0, 2.0, 0, 1.25, 1.15, 1.25], n: 190, t: .66, up: .4 },
  cipres: { c: [6, 7], tronco: [1.2, .13, .11], copa: [0, 4.7, 0, .62, 4.4, .62], n: 300, t: .85, up: 1.6, cono: .5 },
  platano: { c: [8, 9], tronco: [3.2, .15, .10], copa: [0, 5.4, 0, 2.2, 2.4, 2.2], n: 260, t: 1.0, up: .4 },
  encina: { c: [15, 15], tronco: [1.8, .24, .16], copa: [0, 3.7, 0, 2.8, 2.0, 2.8], n: 320, t: 1.0, up: .4, tor: 1, inc: .07, tin: [.96, .92, .86] },
  adelfa: { c: [10, 10], tronco: null, copa: [0, .85, 0, .75, .7, .75], n: 60, t: .78, up: .9 },
  romero: { c: [11, 11], tronco: null, copa: [0, .42, 0, .62, .42, .62], n: 60, t: .5, up: .8 },
  lentisco: { c: [15, 11], tronco: null, copa: [0, .7, 0, .95, .65, .95], n: 80, t: .62, up: .7 },
  retama: { c: [11, 11], tronco: null, copa: [0, .95, 0, .75, .85, .75], n: 80, t: .85, up: 1.5, tin: [1.12, 1.08, .72] },
  pasto: { c: [13, 14], tronco: null, copa: [0, .22, 0, .95, .12, .95], n: 26, t: .80, up: 2.6, tin: [1.22, 1.08, .74] },
  chopo: { c: [16, 17], tronco: [2.4, .22, .12], copa: [0, 8.8, 0, 1.5, 6.8, 1.5], n: 380, t: 1.15, up: 1.5, cono: .4, inc: .03 },
  roble: { c: [16, 17, 15], tronco: [2.3, .30, .18], copa: [0, 5.4, 0, 3.3, 2.9, 3.3], n: 380, t: 1.25, up: .4, tor: 1, inc: .06, tin: [1.02, .96, .84] },
};
// árboles de calle adultos que solo usa el mapa de España (metros reales: el plátano de sombra pasa de 14 m)
export const DE_CALLE = {
  platanoG: { c: [8, 9, 18], tronco: [5.0, .33, .20], copa: [0, 9.3, 0, 4.3, 4.4, 4.3], n: 520, t: 1.75, up: .38 },
  tilo: { c: [16, 17], tronco: [2.9, .22, .13], copa: [0, 6.6, 0, 2.7, 3.7, 2.7], n: 420, t: 1.25, up: .5, cono: .45 },
  magnolio: { c: [15, 15], tronco: [2.0, .22, .14], copa: [0, 4.9, 0, 2.3, 2.9, 2.3], n: 380, t: 1.05, up: .5, cono: .3 },
  jacaranda: { c: [10, 10], tronco: [3.2, .20, .13], copa: [0, 6.0, 0, 3.4, 2.1, 3.4], n: 340, t: 1.15, up: .35 },
};
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function hojas(list) { // tarjetas combadas -> geometría con normales de copa
  const p = [], n = [], u = [], a = [], ix = [];
  for (const h of list) {
    const b = p.length / 3, [cx, cy] = cel(h.c), W = h.w, H = h.h, der = h.der, dir = h.dir, nor = h.nor;
    for (let j = 0; j <= 2; j++) for (let i = 0; i <= 1; i++) { const t = j / 2, q = i - .5, com = -h.comba * t * t; const x = h.o.x + dir.x * H * t + der.x * W * q + nor.x * com, y = h.o.y + dir.y * H * t + der.y * W * q + nor.y * com, z = h.o.z + dir.z * H * t + der.z * W * q + nor.z * com; p.push(x, y, z); const m = V3(x - h.cen.x, (y - h.cen.y) * 1.0 + .3, z - h.cen.z).normalize(); n.push(m.x, m.y, m.z); u.push(cx + (i ? .247 : .003), cy + (.003 + t * .244) * ALTO); a.push(h.som, t); }
    ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4);
  }
  return geo(p, ix, { uv: [u, 2], aH: [a, 2] }, n);
}
function arbol(e, r, k) { // k = fracción de tarjetas (nivel de detalle)
  const [x0, y0, z0, rx, ry, rz] = e.copa, L = [], cen = V3(x0, y0 - ry * .25, z0), N = Math.round(e.n * k), am = k < .6 ? 1.42 : 1; const ramas = [];
  for (let i = 0; i < N; i++) {
    const f = Math.acos(1 - 2 * (i + .5) / N), g = i * 2.39996, rad = Math.pow(r.range(.18, 1), .42); let d = V3(Math.sin(f) * Math.cos(g), Math.cos(f), Math.sin(f) * Math.sin(g)); let q = 1; if (e.cono) q = lerp(1, clamp(.95 - .85 * d.y, .12, 1.25), e.cono); let hueco = false; if (!(e.cono > .5) || e.cono === 1) { const b = .5 + .5 * Math.sin(3 * g + ry * 9 + 2.2 * f) * Math.sin(2.6 * f + rx * 7); q *= .80 + .34 * b; hueco = b < .22 && i % 9 < 4; } // copa a bultos, con huecos por donde se ve el cielo
    const o = V3(x0 + d.x * rx * rad * q * .72, y0 + d.y * ry * rad * .86, z0 + d.z * rz * rad * q * .72), dir = V3(d.x + r.range(-.35, .35), d.y * .55 + e.up + r.range(-.3, .3), d.z + r.range(-.35, .35)).normalize(); const der = V3(r.range(-1, 1), r.range(-.5, .5), r.range(-1, 1)).cross(dir).normalize(), nor = der.clone().cross(dir).normalize(); if (nor.dot(d) < 0) nor.negate();
    const t = e.t * r.range(.78, 1.15) * am; const H_ = o.addScaledVector(dir, -t * .32), cc = e.c[Math.floor(r() * e.c.length)]; if (!hueco) L.push({ o: H_, dir, der, nor, w: t, h: t, comba: t * .22, c: cc, som: clamp(.34 + .62 * rad + .16 * d.y, .22, 1), cen });
    if (i % Math.max(1, Math.round(N / 14)) === 0) ramas.push(o);
  }
  let tr = null; if (e.tronco) {
    const [h, r0, r1] = e.tronco, P = [], seg0 = k > .6 ? 10 : 6; const tubo = (a, b, ra, rb, onda) => { const seg = a.y <= 0 ? seg0 : Math.min(seg0, 5); const c = [], n = 5; for (let i = 0; i <= n; i++) { const t = i / n; c.push(V3(lerp(a.x, b.x, t) + Math.sin(t * 5 + ra * 40) * onda * (t * (1 - t) * 4), lerp(a.y, b.y, t), lerp(a.z, b.z, t) + Math.cos(t * 4 + ra * 30) * onda * (t * (1 - t) * 4))); } const cu = new THREE.CatmullRomCurve3(c), g = new THREE.TubeGeometry(cu, n * (k > .6 ? 2 : 1), ra, seg, false); const A = g.attributes.position, U = g.attributes.uv, m = n * (k > .6 ? 2 : 1); for (let i = 0; i < A.count; i++) { const t = Math.floor(i / (seg + 1)) / m, q = cu.getPointAt(t), s = lerp(ra, rb, t) / ra * (t < .12 && a.y <= 0 ? 1 + (.12 - t) * 5 : 1); A.setXYZ(i, q.x + (A.getX(i) - q.x) * s, q.y + (A.getY(i) - q.y) * s, q.z + (A.getZ(i) - q.z) * s); U.setXY(i, U.getY(i) * (ra > .1 ? 2 : 1), U.getX(i) * b.distanceTo(a) * .8); } g.computeVertexNormals(); return g.toNonIndexed(); };
    const top = V3(r.range(-.2, .2), h, r.range(-.2, .2)); P.push(tubo(V3(0, -.3, 0), top, r0, r1, e.tor ? .12 : .05)); if (k > .5) for (const q of ramas) { const d = q.clone().sub(top).length(); if (d > .5) P.push(tubo(V3(top.x, h * r.range(.72, .98), top.z), q, r1 * .62, .015, .06)); }
    if (k > .5) for (let i = 0; i < (e.seco || 0); i++) { const a = r() * TAU, y = h * r.range(.35, .8), l = r.range(.5, 1.3); P.push(tubo(V3(top.x * y / h, y, top.z * y / h), V3(Math.cos(a) * l, y + r.range(-.25, .3), Math.sin(a) * l), .032, .008, .10)); } // ramas secas sin hoja en la parte baja
    tr = mergeGeometries(P);
  }
  return { h: hojas(L), t: tr, L };
}
function impostores(esp) { // cada especie dibujada desde dos lados en un lienzo
  const N = esp.length, S = 320, c = document.createElement('canvas'); c.width = S * 4; c.height = S * Math.ceil(N / 2); const g = c.getContext('2d'), A = T.follaje.image, cs = A.width / 4, info = [];
  esp.forEach(({ e, L }, k) => {
    const R = Math.max(e.copa[3], e.copa[5]) + e.t * .85, H = e.copa[1] + e.copa[4] + e.t * .7; info.push({ R, H });
    for (let v = 0; v < 2; v++) {
      const X0 = ((k % 2) * 2 + v) * S, Y0 = Math.floor(k / 2) * S, pr = q => [X0 + S / 2 + (v ? q.z : q.x) / R * S / 2 * .98, Y0 + S - q.y / H * S]; g.save(); g.beginPath(); g.rect(X0 + 1, Y0 + 1, S - 2, S - 2); g.clip();
      if (e.tronco) { g.fillStyle = '#4d4137'; const a = pr(V3(0, 0, 0)), b = pr(V3(0, e.tronco[0] + e.copa[4] * .4, 0)), w = e.tronco[1] / R * S / 2; g.beginPath(); g.moveTo(a[0] - w, a[1]); g.lineTo(a[0] + w, a[1]); g.lineTo(b[0] + w * .4, b[1]); g.lineTo(b[0] - w * .4, b[1]); g.fill(); }
      const ord = [...L].sort((a, b) => (v ? b.o.x - a.o.x : a.o.z - b.o.z)); ord.forEach((h, i) => { const o = pr(h.o.clone().addScaledVector(h.der, -h.w / 2)), x = pr(h.o.clone().addScaledVector(h.der, h.w / 2)), y = pr(h.o.clone().addScaledVector(h.der, -h.w / 2).addScaledVector(h.dir, h.h)); g.setTransform((x[0] - o[0]) / cs, (x[1] - o[1]) / cs, (o[0] - y[0]) / cs, (o[1] - y[1]) / cs, y[0], y[1]); g.filter = `brightness(${(.26 + .92 * h.som * h.som * (.45 + .55 * i / ord.length)).toFixed(2)})`; g.drawImage(A, (h.c % 4) * cs, Math.floor(h.c / 4) * cs, cs, cs, 0, 0, cs, cs); }); g.restore();
    }
  });
  // extiende el color bajo los píxeles transparentes para que los mipmaps no oscurezcan
  const d = g.getImageData(0, 0, c.width, c.height), D = d.data; for (let k = 0; k < N; k++) { const X0 = (k % 2) * 2 * S, Y0 = Math.floor(k / 2) * S; let r = 0, q = 0, b = 0, n = 0; for (let y = 0; y < S; y += 2) for (let x = 0; x < 2 * S; x += 2) { const i = ((Y0 + y) * c.width + X0 + x) * 4; if (D[i + 3] > 200) { r += D[i]; q += D[i + 1]; b += D[i + 2]; n++; } } for (let y = 0; y < S; y++) for (let x = 0; x < 2 * S; x++) { const i = ((Y0 + y) * c.width + X0 + x) * 4; if (D[i + 3] < 12) { D[i] = r / n; D[i + 1] = q / n; D[i + 2] = b / n; } } }
  const t = new THREE.DataTexture(new Uint8Array(D.buffer), c.width, c.height); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, info, W: 4, H: Math.ceil(N / 2) };
}
const recorte = (a, tam, k = .28) => { const d = fwidth(uv().mul(tam)), l = log2(max(max(d.x, d.y), 1)); return a.mul(l.mul(k).add(1)); };
function matHoja(tex, tam, viento = 1, rel = null) {
  const m = mate(matNodo({ side: THREE.DoubleSide, alphaTest: .42 }), .02); m.alphaToCoverage = A2C.v; const t = rel ? texture(tex, uv()).bias(float(-.9)) : texture(tex, uv()), /* un nivel más fino: la acícula y la hoja no se empastan en un borrón */ h = attribute('aH', 'vec2'), q = rel ? texture(rel, uv()) : vec3(.5, .5, .75); 
  // cada hoja con su inclinación: la copa deja de sombrearse como una bola lisa
  const V = positionWorld.sub(cameraPosition).normalize(), N = rel ? normalWorldGeometry.add(vec3(q.x.sub(.5), q.y.sub(.5).mul(.7), q.x.sub(q.y).mul(.7)).mul(1.5)).normalize() : normalWorldGeometry.add(vec3(V.x.negate(), .1, V.z.negate()).mul(.85)).normalize() /* abombada hacia quien mira */, S = S3(), r = ruido(positionWorld.xz.div(90)), r2 = ruido(positionWorld.xz.div(6.1).add(positionWorld.y.div(9))); const lej = rel ? 1 : .56;
  if (rel) m.opacityNode = recorte(t.a, tam, .15); else m.opacityNode = recorte(t.a, tam).mul(smoothstep(.12, .42, abs(dot(cross(dFdx(positionWorld), dFdy(positionWorld)).normalize(), V)))); // la lámina que se ve de canto desaparece: el árbol lejano no delata que son dos cartulinas
  const col = t.rgb.mul(vec3(r2.r.sub(.5).mul(.55).add(1), r2.g.sub(.5).mul(.16).add(1), r2.b.sub(.5).mul(.30).add(1))).mul(rel ? 1 : 1); m.colorNode = col.mul(mix(.30, 1.22, h.x)).mul(viento ? h.y.mul(.42).add(.68) : 1).mul(r.r.mul(.4).add(.80)).mul(lej); m.roughnessNode = rel ? float(.60) : float(1);
  // luz que atraviesa la hoja: más amarilla, solo por fuera de la copa, y mucho más fuerte mirando hacia el sol
  const tras = dot(N, S).negate().max(0).mul(.34).add(dot(V, S).max(0).pow(5).mul(.30)); m.emissiveNode = col.mul(vec3(1.25, 1.28, .42)).mul(tras).mul(h.x.mul(h.x)).mul(q.z).mul(rel ? 1 : .30);
  m.normalNode = cameraViewMatrix.mul(vec4(N, 0)).xyz.normalize(); // sin invertir en la cara trasera: la copa se sombrea como un volumen
  if (viento) { const f = positionLocal.x.mul(1.3).add(positionLocal.z.mul(1.7)); m.positionNode = positionLocal.add(vec3(sin(time.mul(1.7).add(f)), sin(time.mul(2.3).add(f.mul(1.4))).mul(.4), sin(time.mul(1.3).add(f.mul(.8)))).mul(h.y).mul(.035)); } return m;
}
// cortezas con relieve: 'corteza' (pino, rojiza a surcos), gris para el resto y de placas para el plátano de sombra
function matCorteza(k, gris = 0, tono = vec3(1), rep = vec2(1)) {
  const m = matNodo(), c = capa(k, uv().mul(rep)), l = dot(c.c, vec3(.3, .59, .11)), n = ruido(positionWorld.xz.add(positionWorld.y.mul(.37)).div(3.3)), pie = smoothstep(.9, 0, positionLocal.y.add(n.r.mul(.5))); let q = mix(c.c, vec3(l), gris).mul(tono).mul(mix(.78, 1.16, n.g)); q = mix(q, vec3(.055, .068, .028).mul(l.mul(3).add(.5)), smoothstep(.55, .75, n.b).mul(smoothstep(.1, -.6, normalWorldGeometry.z)).mul(.55)); // musgo en la cara de umbría
  m.colorNode = q.mul(mix(1, .55, pie)); m.roughnessNode = c.r.mul(.25).add(.72); m.aoNode = c.o; m.normalNode = normalMap(vec3(c.n.mul(.5).add(.5), 1), vec2(1.3)); return m;
}
const cajaCruz = (R, H, u, W, HH) => { const p = [], n = [], q = [], a = [], ix = []; for (let v = 0; v < 2; v++) { const b = p.length / 3, x0 = ((u % 2) * 2 + v) / W, y0 = Math.floor(u / 2) / HH; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const s = (i - .5) * 2 * R; p.push(v ? 0 : s, j * H, v ? s : 0); const m = V3(v ? .5 * (i - .5) : (i - .5) * 1.4, .55 + .5 * j, v ? (i - .5) * 1.4 : .5).normalize(); n.push(m.x, m.y, m.z); q.push(x0 + (i ? .998 : .002) / W, y0 + (1 - j * .996 - .002) / HH); a.push(.92, 0); } ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } return geo(p, ix, { uv: [q, 2], aH: [a, 2] }, n); };
function palmera(r, k) {
  const L = [], H = 7.6, cen = V3(0, H - .6, 0), n = Math.round(46 * k); const P = [], N = [], U = [], A = [], I = [], [cx, cy] = cel(12);
  for (let i = 0; i < n; i++) { const a = i * 2.39996, el = lerp(1.25, -.75, Math.pow(i / n, .85)), len = r.range(2.5, 3.1), w = 1.05 * (k < .6 ? 1.3 : 1), dir = V3(Math.cos(a), 0, Math.sin(a)), der = V3(-dir.z, 0, dir.x), b = P.length / 3; let x = .1, y = H, e = el; const sg = k > .6 ? 6 : 3; for (let j = 0; j <= sg; j++) { const t = j / sg; for (const s of [-1, 0, 1]) { const o = dir.clone().multiplyScalar(x).addScaledVector(der, s * w / 2); P.push(o.x, y - (s ? .20 * Math.sin(t * 3) : 0), o.z); const m = V3(o.x, 1.1 + (y - H) * .3, o.z).normalize(); N.push(m.x, m.y, m.z); U.push(cx + .125 + s * .12, cy + (.003 + t * .244) * ALTO); A.push(clamp(.55 + .5 * (y - H + 1.2), .3, 1), t); } x += Math.cos(e) * len / sg; y += Math.sin(e) * len / sg; e -= 1.25 / sg; } for (let j = 0; j < sg; j++) for (let s = 0; s < 2; s++) { const c = b + j * 3 + s; I.push(c, c + 1, c + 3, c + 1, c + 4, c + 3); } if (i % 2 === 0) L.push({ o: V3(dir.x * .1, H, dir.z * .1), dir: V3(dir.x * Math.cos(el - .5), Math.sin(el - .5), dir.z * Math.cos(el - .5)), der: V3(-dir.z * .8, .4, dir.x * .8).normalize(), w: 1.1, h: len, c: 12, som: .8 }); }
  const g = new THREE.CylinderGeometry(.17, .24, H + .3, k > .6 ? 14 : 8, 12); { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 + .07 * Math.sin(q.getY(i) * 9) + (q.getY(i) > H / 2 - .6 ? .35 : 0); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } } g.translate(0, H / 2 - .15, 0); { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .48, u.getY(i) * 5); } g.computeVertexNormals();
  return { h: geo(P, I, { uv: [U, 2], aH: [A, 2] }, N), t: g.toNonIndexed(), L };
}
const mata = (r, c, w, h, n) => { const L = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI + r.range(-.2, .2), d = V3(Math.cos(a), 0, Math.sin(a)), nor = V3(-d.z, 0, d.x); L.push({ o: nor.clone().multiplyScalar(r.range(-.1, .1)).setY(-.03), dir: V3(nor.x * .18, 1, nor.z * .18).normalize(), der: d, nor, w, h, comba: 0, c, som: 1, cen: V3(0, -1.2, 0) }); } return hojas(L); };

function piedra() { // canto irregular de 80 caras, apoyado en el suelo
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .20 * Math.sin(x * 3.1 + y * 2.3) + .16 * Math.sin(z * 4.3 - x * 1.7 + 1) + .10 * Math.sin(y * 7 + z * 5); P.setXYZ(i, x * k, Math.max(-.25, y * k * .62), z * k * .8); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
function matPiedra() { const m = matNodo(), q = capa('roca', positionWorld.xz.add(positionWorld.y.mul(.7)).div(1.7)), r = ruido(positionWorld.xz.div(1.9)); m.colorNode = mix(vec3(dot(q.c, vec3(.3, .59, .11))), q.c, .45).mul(1.35).mul(mix(.6, 1.15, normalWorldGeometry.y.mul(.5).add(.5))).mul(r.r.mul(.4).add(.8)); m.roughnessNode = float(.93); return m; }
export class Vegetacion {
  constructor(road, escena, cal) {
    A2C.v = cal.msaa > 0;
    this.cal = cal; this.mx = 1; this.mz = 0; let T0; const r = rng(road.seed * 7 + 5), mh = matHoja(T.follaje, 2048, 1, T.follajeN), mt = matCorteza('corteza', .25, vec3(.85, .82, .80)), mg = matCorteza('corteza', .85, vec3(1.15, 1.12, 1.05)), ml = matCorteza('corteza_platano', .25, vec3(1.0, .97, .93), vec2(1, 1.2)), mp = matCorteza('corteza_palmera', .1);
    const E = this.especies(), noms = [...Object.keys(E), 'palmera'], esp = noms.map(k => { if (k === 'palmera') { const a = palmera(r, 1); return { a, b: palmera(r, .55), L: a.L, e: { copa: [0, 7.6, 0, 2.6, 1.6, 2.6], t: 1.2, tronco: [7.4, .2, .15] } }; } const a = arbol(E[k], r, 1); return { a, b: arbol(E[k], r, .42), L: a.L, e: E[k] }; });
    const im = impostores(esp), mi = matHoja(im.t, 1280, 0); this.tipos = {}; const g = this.grupo = new THREE.Group(); escena.add(g);
    const malla = (ge, m, n, som) => { const o = new THREE.InstancedMesh(ge, m, n); o.setColorAt(0, new THREE.Color(1, 1, 1)); o.count = 0; o.frustumCulled = false; o.castShadow = som; o.receiveShadow = true; /* sin DynamicDrawUsage: con él, three vuelve a subir la matriz entera en cada pasada (15 MB por fotograma) */ g.add(o); return o; };
    noms.forEach((k, i) => { const { a, b } = esp[i], mb = k === 'palmera' ? mp : /^platano/.test(k) ? ml : /^pino|cipres/.test(k) ? mt : mg, arb = !!a.t; this.tipos[k] = { e: esp[i].e, tin: esp[i].e.tin || [1, 1, 1], arb, tope: arb ? [24, 150] : [70, 400], M: [], C: [], P: [], d: (arb ? [38, 130, 2600] : [26, 75, 240]).map(v => v * (v < 1000 ? cal.lod : 1)), n: [arb ? [malla(a.h, mh, 160, true), malla(a.t, mb, 160, true)] : [malla(a.h, mh, 400, true)], arb ? [malla(b.h, mh, 1200, true), malla(b.t, mb, 1200, true)] : [malla(b.h, mh, 2500, false)], [malla(cajaCruz(im.info[i].R, im.info[i].H, i, im.W, im.H), mi, arb ? 9000 : 4000, false)]] }; const t = this.tipos[k], ms = t.n; t.b = ms.map((L, l) => { for (const o of L.slice(1)) { o.instanceMatrix.dispose?.(); o.instanceMatrix = L[0].instanceMatrix; o.instanceColor = L[0].instanceColor; } const max = L[0].instanceMatrix.count; if (l === 2) return { max, A: L[0].instanceMatrix.array, B: L[0].instanceColor.array, S: [L] }; /* delante y detrás por separado, y cada mitad ordenada por distancia: así cada pasada dibuja solo su parte (recorte.js) */ const T = L.map((o, j) => { const q = malla(o.geometry, o.material, max, o.castShadow); if (j) { q.instanceMatrix = T0.instanceMatrix; q.instanceColor = T0.instanceColor; } else T0 = q; return q; }); const b = { max, A: new Float32Array(max * 16), B: new Float32Array(max * 3), S: [L, T] }; for (const X of b.S) { let y0 = 1e9, y1 = -1e9, r = 0; for (const o of X) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); r = Math.max(r, Math.hypot(P.getX(i), P.getZ(i))); } } X.esf = new Float32Array(max * 4); X.cy = (y0 + y1) / 2; X.r = Math.hypot(r, (y1 - y0) / 2) + .1; X.n = 0; } return b; }); });
    // hierba cercana, por trozos a lo largo de la vía
    this.hie = [malla(mata(r, 13, 1.1, .62, 3), mh, 9000, false), malla(mata(r, 14, 1.0, .50, 3), mh, 9000, false), malla(piedra(), matPiedra(), 1600, false)]; this.trozos = new Map(); this.road = road; this.sembrar(road, r); this.ult = new THREE.Vector3(1e9, 0, 0);
  }
  especies() { return E; }
  detalle(k) { for (const t of Object.values(this.tipos)) { t.d0 ||= [...t.d]; t.d = t.d0.map((v, i) => i < 2 ? v * k : v); } this.kd = k; this.ult.y = 1; this.ultL = null; } // acerca o aleja el paso a mallas sencillas e impostores
  // de las plantas cercanas K [distancia², planta], las más próximas llevan la malla completa, las siguientes la sencilla y el resto la de lejos: así un bosque cerrado no cuesta más que uno claro
  niveles(t, K, a, pon) { K.sort((x, y) => x[0] - y[0]); for (let i = 0; i < K.length; i++) pon(K[i][1], K[i][0] < a && i < t.tope[0] ? 0 : i < t.tope[0] + t.tope[1] ? 1 : 2); }
  // reparte lo elegido en b (n plantas) entre las mallas de delante y las de detrás, de cerca a lejos
  reparte(b, n, p) {
    if (b.S.length === 1) { this.sube(b.S[0], n); return; } const D = this.dD ||= new Float32Array(4096), I = []; for (let i = 0; i < n; i++) { D[i] = (b.A[i * 16 + 12] - p.x) ** 2 + (b.A[i * 16 + 14] - p.z) ** 2; I.push(i); } I.sort((a, c) => D[a] - D[c]); const c = [0, 0];
    for (const i of I) { const a = i * 16, x = b.A[a + 12] - p.x, z = b.A[a + 14] - p.z, k = x * this.mx + z * this.mz > .42 * Math.sqrt(D[i]) ? 0 : 1, X = b.S[k], j = c[k]++, M = X[0].instanceMatrix.array, C = X[0].instanceColor.array; for (let q = 0; q < 16; q++) M[j * 16 + q] = b.A[a + q]; C[j * 3] = b.B[i * 3]; C[j * 3 + 1] = b.B[i * 3 + 1]; C[j * 3 + 2] = b.B[i * 3 + 2]; const h = b.A[a + 5], E = X.esf; E[j * 4] = b.A[a + 12]; E[j * 4 + 1] = b.A[a + 13] + X.cy * h; E[j * 4 + 2] = b.A[a + 14]; E[j * 4 + 3] = X.r * Math.max(h, Math.hypot(b.A[a], b.A[a + 2])); }
    b.S.forEach((X, k) => { X.n = c[k]; this.sube(X, c[k]); });
  }
  sube(X, n, de = 0) { for (const o of X) { o.count = n; o.visible = n > 0; } if (n) for (const [a, k] of [[X[0].instanceMatrix, 16], [X[0].instanceColor, 3]]) { a.clearUpdateRanges(); if (n <= de) continue; a.addUpdateRange(de * k, (n - de) * k); a.needsUpdate = true; } } // solo viaja a la gráfica lo que se usa
  // hacia dónde mira la cámara principal; devuelve si ha girado bastante como para repartir de nuevo
  mira(c) { const e = c.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, x = -e[8] / l, z = -e[10] / l; if (x * this.mx + z * this.mz < .9) { this.mx = x; this.mz = z; this.ult.y = 1; } }
  poner(k, x, y, z, e, rot, col = 1) { const t = this.tipos[k], m = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), rot), V3(e, e * (1 + .12 * Math.sin(rot * 5)), e)), I = (t.e.inc ?? .02) * e; m.elements[4] = I * Math.sin(rot * 7); m.elements[6] = I * Math.cos(rot * 13); t.M.push(...m.elements); t.P.push(x, z); t.C.push(col * t.tin[0] * (1 + .09 * Math.sin(rot * 11)), col * t.tin[1], col * t.tin[2] * (.9 + .1 * Math.cos(rot * 3))); }
  sembrar(road, r) {
    const L = road.L, N = road.noise; const suelto = (k, s, u, e, c) => { const p = road.at(s, u), q = road.project(p.x, p.z); if (Math.abs(q.u) < road.P[q.i].out + 3 && q.d < road.P[q.i].out + 4 || q.d < Math.abs(u) - 6 || road.casas?.some(([x, z, d]) => Math.abs(x - p.x) < d && Math.abs(z - p.z) < d)) return; this.poner(k, p.x, road.ground(p.x, p.z, q) - .06, p.z, e, r() * TAU, c ?? r.range(.82, 1.12)); };
    for (let s = 0; s < L; s += 4) {
      const f = s / L, P = road.prof(s), cd = P.city > .02 || (f > .485 && f < .70), mon = sstep(.70, .75, f) * (1 - sstep(.955, .985, f)), z = N.fbm(s / 260 + 5, 3.3, 3), z2 = N.fbm(s / 190 + 50, 9.1, 3);
      if (cd) continue;
      for (const lado of [-1, 1]) {
        const zz = lado > 0 ? z : z2, o = P.out + 4;
        if (mon > .3) { for (let i = 0; i < 9; i++) { const u = o + Math.pow(r(), 1.5) * 150; suelto(r() < .72 ? (r() < .7 ? 'pino2' : 'pino') : 'encina', s + r.range(0, 4), lado * u, r() < .25 ? r.range(.35, .7) : r.range(.7, 1.4)); } for (let i = 0; i < 12; i++) suelto(r.pick(['retama', 'pasto', 'romero', 'lentisco', 'romero']), s + r.range(0, 4), lado * (o - 2 + r() * 26), r.range(.7, 1.6)); }
        else {
          if (zz > .06 && s % 8 === 0) for (let u = o + 9; u < 150; u += 8) suelto('olivo', s + r.range(-.4, .4), lado * (u + r.range(-.4, .4)), r.range(.85, 1.2));
          else if (zz < -.10) for (let u = o + 9; u < 95; u += 5) suelto('naranjo', s + r.range(-.2, .2), lado * (u + r.range(-.2, .2)), r.range(.9, 1.15));
          else { for (let i = 0; i < 2; i++) if (r() < .5) suelto(r.pick(['pino', 'pino', 'encina', 'encina', 'pino2']), s + r() * 4, lado * (o + 4 + r() * 130), r.range(.5, 1.35)); for (let i = 0; i < 3; i++) suelto(r.pick(['romero', 'retama', 'lentisco', 'pasto']), s + r() * 4, lado * (o + 6 + r() * 110), r.range(.6, 1.7)); if (zz > .02 && zz < .05) suelto('cipres', s, lado * (o + 5), r.range(.85, 1.2)); }
          for (let i = 0; i < 6; i++) if (r() < .7) suelto(r.pick(['romero', 'lentisco', 'adelfa', 'romero', 'retama', 'retama', 'pasto']), s + r.range(0, 4), lado * (o - 2.4 + Math.pow(r(), 2) * 30), r.range(.6, 1.4));
        }
      }
    }
    for (let s = 6; s < L; s += 3.1) { const P = road.prof(s); if (P.aut > .9) { const p = road.at(s, r.range(-.5, .5)); this.poner('adelfa', p.x, p.y - .1, p.z, r.range(.75, 1.0), r() * TAU, r.range(.85, 1.1)); } }
    for (let s = road.city[0] + 8; s < road.city[1]; s += 10.4) { const P = road.prof(s); if (P.sw < 2.4 || road.isSide(s, 3)) continue; const k = P.kind === 'V' ? 'platano' : 'naranjo'; for (const l of [-1, 1]) { const p = road.at(s, l * (P.pave + .95)); this.poner(k, p.x, p.y + .12, p.z, r.range(.9, 1.1) * (k === 'naranjo' ? 1.35 : 1), r() * TAU, 1); } if (P.m > 1.4) { const p = road.at(s + 5, 0); this.poner('palmera', p.x, p.y + .1, p.z, r.range(.85, 1.15), r() * TAU, 1); } }
    for (const [x, y, z, f] of road.matas || []) this.poner(f < .55 ? 'romero' : f < .8 ? 'lentisco' : 'adelfa', x, y - .45, z, .55 + .9 * (f * 13 % 1), f * 40, .8 + .3 * (f * 7 % 1)); // matas de los taludes
    // bosques lejanos, solo impostores
    for (let i = 0; i < 30000; i++) { const a = r() * TAU, d = Math.sqrt(r.range(.0, 1)) * 3300, x = Math.cos(a) * d, z = Math.sin(a) * d; if (N.fbm(x / 340, z / 340, 3) < .02) continue; const q = road.project(x, z); if (q.d < 130) continue; const y = road.natural(x, z), y2 = road.natural(x + 6, z), y3 = road.natural(x, z + 6); if (Math.abs(y - y2) + Math.abs(y - y3) > 7) continue; const f = q.s / L; if (f > .47 && f < .71 && q.d < 420) continue; this.poner(r.pick(['pino2', 'pino2', 'pino', 'encina', 'encina', 'roble']), x, road.ground(x, z, q) - .15, z, r.range(.9, 1.6), r() * TAU, r.range(.75, 1.05)); }
    for (const t of Object.values(this.tipos)) { t.M = new Float32Array(t.M); t.C = new Float32Array(t.C); t.P = new Float32Array(t.P); }
  }
  trozo(k) { // 16 m de cunetas
    let q = this.trozos.get(k); if (q) return q; const road = this.road, r = rng(k * 977 + 13), out = [[[], []], [[], []], [[], []]], s0 = k * 16; const o = new THREE.Object3D();
    for (let i = 0; i < 960; i++) { const s = s0 + r() * 16, P = road.prof(s); if (P.city > .3) { continue; } const pi = i >= 890; const l = r() < .5 ? -1 : 1, u = P.pave + .5 + Math.pow(r(), 1.4) * 17, p = road.at(s, l * u); if (!pi && road.noise.fbm(p.x / 5, p.z / 5, 2) < -.12 && r() < .75) continue; const h = road.project(p.x, p.z, road.idx(s)); if (Math.abs(h.u) < P.pave + .4) continue; const y = u < P.out + 1 ? p.y - .02 : road.ground(p.x, p.z, h) - (u < P.out + 3.4 ? .1 : .03); if (pi) { const e = .035 + .20 * Math.pow(r(), 4) * sstep(.5, 3, u - P.pave), c = r.range(.7, 1.15); o.position.set(p.x, y + e * .15, p.z); o.rotation.y = r() * TAU; o.scale.set(e, e * r.range(.7, 1.1), e); o.updateMatrix(); out[2][0].push(...o.matrix.elements); out[2][1].push(c, c * .98, c * .93); continue; } o.position.set(p.x, y, p.z); o.rotation.y = r() * TAU; const e = r.range(.42, 1.3) * (r() < .06 ? 1.45 : 1) * lerp(.55, 1, sstep(0, 4, u - P.pave)); o.scale.set(e, e * r.range(.7, 1.25), e); o.updateMatrix(); const t = r() < .68 ? 0 : 1, c = r.range(.62, 1.18), v = clamp(road.noise.fbm(p.x / 23 + 7, p.z / 23, 2) * 2.2 + .35 + r.range(-.25, .25), 0, 1); /* de paja a verde por rodales */ out[t][0].push(...o.matrix.elements); out[t][1].push(c * lerp(.90, .54, v), c * lerp(.80, .76, v), c * lerp(.62, .46, v)); }
    q = out.map(a => a.map(b => new Float32Array(b))); this.trozos.set(k, q); if (this.trozos.size > 60) this.trozos.delete(this.trozos.keys().next().value); return q;
  }
  actualizar(p, s, forzar) {
    if (!forzar && !this.ult.y && Math.hypot(p.x - this.ult.x, p.z - this.ult.z) < 7) return; this.ult.set(p.x, 0, p.z);
    for (const t of Object.values(this.tipos)) {
      const c = [0, 0, 0], [a, b, d] = t.d.map(v => v * v), M = t.M, P = t.P, C = t.C, K = [], L = t.b[2], m2 = Math.min(L.max, L.max * (this.kd || 1) * 1.2);
      const pon = (i, l) => { const o = t.b[l]; if (c[l] >= (l === 2 ? m2 : o.max)) return; const k = c[l]++, A = o.A, B = o.B, k16 = k * 16, i16 = i * 16; for (let j = 0; j < 16; j++) A[k16 + j] = M[i16 + j]; B[k * 3] = C[i * 3]; B[k * 3 + 1] = C[i * 3 + 1]; B[k * 3 + 2] = C[i * 3 + 2]; };
      for (let i = 0, n = P.length / 2; i < n; i++) { const dx = P[2 * i] - p.x, dz = P[2 * i + 1] - p.z, q = dx * dx + dz * dz; if (q < b) K.push([q, i]); else if (q < d) pon(i, 2); }
      this.niveles(t, K, a, pon); t.b.forEach((b, l) => this.reparte(b, c[l], p));
    }
    const n = [0, 0, 0], k0 = Math.floor(s / 16), T_ = Math.ceil(this.road.L / 16), R = Math.round(this.cal.hierba * Math.min(1, .3 + .7 * (this.kd || 1))); if (R) for (let k = -R; k <= R; k++) { const q = this.trozo(((k0 + k) % T_ + T_) % T_); q.forEach(([m, c], t) => { const o = this.hie[t], c0 = Math.min(m.length / 16, o.instanceMatrix.count - n[t]); if (c0 <= 0) return; o.instanceMatrix.array.set(m.subarray(0, c0 * 16), n[t] * 16); o.instanceColor.array.set(c.subarray(0, c0 * 3), n[t] * 3); n[t] += c0; }); }
    this.hie.forEach((o, t) => this.sube([o], n[t]));
  }
}
