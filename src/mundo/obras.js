// Carteles de destino, pórticos, banderolas y pasos superiores con la estética de las autovías españolas.
// Las formas y proporciones salen de mirar fotos de la A-7 y la A-4; los dibujos y la geometría son propios.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uv, vec2, vec3, mix, smoothstep, float, normalView, positionWorld, normalMap, dot, step } from 'three/tsl';
import { capa, matNodo, geo, ruido, franja } from './base.js';
import { roto, hormigon } from './desgaste.js';
import { tesela } from './teselado.js';
import { fwidth } from 'three/tsl';
import { clamp, lerp } from '../util.js';

const AZUL = '#0b4da2', BLANCO = '#f4f4f0', NEGRO = '#17181a', LETRA = 'Overpass,"Arial Narrow",Arial,"Liberation Sans",sans-serif';
let fuente; export const cargarLetra = () => fuente ||= (async () => { const f = new FontFace('Overpass', `url(${new URL('../../recursos/fuentes/overpass-700.woff2', import.meta.url).href})`, { weight: '700' }); document.fonts.add(await f.load()); })().catch(() => { });
// color de cada tipo de vía en su cajetín: europea verde, estatal roja, autonómica naranja, local amarilla
const cajetin = v => /^E-/.test(v) ? ['#0a7a3d', '#fff'] : /^N-/.test(v) ? ['#c01722', '#fff'] : /^(A|AP|R|V|MU|CS|M|Z|B)-\d{1,2}$/.test(v) ? [AZUL, '#fff'] : /^(CV|A)-\d{3}$/.test(v) ? ['#e8891c', NEGRO] : ['#f1c21b', NEGRO];

// Un cartel: { fondo:'azul'|'blanco', vias:[], textos:[], salida, dist, flechas:[-1..1]|'salida', cabecera }. Devuelve { ancho, alto, textura } en metros.
export function cartel(o, ppm = 150) {
  const hl = o.letra || .40, blanco = o.fondo === 'blanco', fg = blanco ? NEGRO : '#fff', bg = blanco ? BLANCO : AZUL, c = document.createElement('canvas'), g = c.getContext('2d'), F = h => `700 ${h * 1.36 * ppm}px ${LETRA}`, mide = (t, h) => { g.font = F(h); g.letterSpacing = `${h * .09 * ppm}px`; return g.measureText(t).width / ppm; };
  const T = o.textos || [], alt = t => /^[A-ZÀ-Ý' /-]+$/.test(t) ? hl * .92 : hl, vias = o.vias || [], wV = vias.reduce((a, v) => a + mide(v, hl * .8) + hl * .95, 0), abajo = Array.isArray(o.flechas), lado = o.flechas === 'salida', sub = o.salida || o.dist || o.cabecera;
  const w = Math.max(o.ancho || 0, wV + .5, ...T.map(t => mide(t, alt(t)) + hl * 1.9 + (lado ? hl * 2.4 : 0)), o.salida && o.dist ? 2.9 * hl / .4 : 0, o.cabecera ? mide(o.cabecera, hl * .62) + hl * 2.6 : 0), hs = sub ? hl * 1.85 : 0, hv = vias.length ? hl * 1.75 : 0, h = hs + hl * .75 + hv + T.length * hl * 1.62 + (abajo ? hl * 1.75 : hl * .25);
  c.width = Math.round(w * ppm); c.height = Math.round(h * ppm); g.scale(ppm, ppm); g.textBaseline = 'alphabetic';
  const caja = (x, y, a, b) => { const r = hl * .38, e = hl * .14; g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); g.strokeStyle = fg; g.lineWidth = e; g.beginPath(); g.roundRect(x + e * 1.05, y + e * 1.05, a - e * 2.1, b - e * 2.1, r * .72); g.stroke(); };
  const pon = (t, x, y, hh, col = fg, al = 'left') => { g.save(); g.scale(1 / ppm, 1 / ppm); g.font = F(hh); g.letterSpacing = `${hh * .09 * ppm}px`; g.textAlign = al; g.fillStyle = col; g.fillText(t, x * ppm, y * ppm); g.restore(); };
  const flecha = (x, y, a, e) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fg; g.beginPath(); for (const [p, q] of [[-.13, -.55], [.13, -.55], [.13, .02], [.42, -.16], [.42, .14], [0, .55], [-.42, .14], [-.42, -.16], [-.13, .02]]) g.lineTo(p * e, q * e); g.closePath(); g.fill(); g.restore(); };
  const icono = (x, y, e) => { g.save(); g.translate(x, y); g.scale(e, e); g.fillStyle = fg; const P = a => { g.beginPath(); a.forEach(([p, q]) => g.lineTo(p, q)); g.closePath(); g.fill(); }; P([[0, 1], [.12, 0], [.28, 0], [.30, 1]]); P([[.42, 1], [.40, 0], [.56, 0], [.66, 1]]); P([[.58, .62], [.86, .26], [.76, .16], [1.12, .02], [1.08, .40], [.97, .32], [.68, .72]]); g.restore(); }; // calzada con ramal de salida
  let y = 0; if (sub) {
    if (o.cabecera) { caja(0, 0, w, hs); g.strokeStyle = fg; g.lineWidth = hl * .05; g.beginPath(); g.arc(hl * .95, hs / 2, hl * .34, 0, 7); g.stroke(); pon(o.cabecera, hl * 1.6, hs / 2 + hl * .23, hl * .62); }
    else { const p = o.salida && o.dist ? w * .44 : 0; if (o.dist) { caja(0, 0, o.salida ? p : w, hs); pon(o.dist, (o.salida ? p : w) / 2, hs / 2 + hl * .36, hl * .82, fg, 'center'); } if (o.salida) { caja(p, 0, w - p, hs); icono(p + hl * .5, hs * .22, hs * .56); pon(o.salida, w - hl * .55, hs / 2 + hl * .36, hl * .82, fg, 'right'); } }
    y = hs; }
  caja(0, y, w, h - y); y += hl * .5; const cx = lado ? (w - hl * 1.9) / 2 : w / 2;
  if (vias.length) { let x = cx - wV / 2 + hl * .16; for (const v of vias) { const a = mide(v, hl * .8) + hl * .62, [cb, cf] = cajetin(v); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, a, hl * 1.34, hl * .14); g.fill(); g.fillStyle = cb; const e = hl * .07; g.beginPath(); g.roundRect(x + e, y + e, a - 2 * e, hl * 1.34 - 2 * e, hl * .1); g.fill(); pon(v, x + a / 2 + hl * .04, y + hl * 1.03, hl * .8, cf, 'center'); x += a + hl * .33; } y += hv; }
  for (const t of T) { pon(t, cx, y + hl * 1.18, alt(t), fg, 'center'); y += hl * 1.62; }
  if (abajo) for (const f of o.flechas) flecha(w * (.5 + f * .5), h - hl * 1.05, 0, hl * 1.25); if (lado) flecha(w - hl * 1.25, h - hl * 1.55 - (T.length > 1 ? hl * .5 : 0), -Math.PI * .75, hl * 2.1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { ancho: w, alto: h, textura: t };
}

const pinta = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bloque = (w, h, d, x, y, z, c = '#fff') => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return pinta(g, c); };
const tubo = (r0, r1, h, x, y, z, seg = 8, c = '#fff') => { const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.rotateY(Math.PI / seg); g.translate(x, y + h / 2, z); return pinta(g, c); };
let mats; export function materiales() {
  if (mats) return mats; const galva = matNodo({ metalness: .72, roughness: .46, vertexColors: true }), r = ruido(uv().mul(.9)); galva.colorNode = vec3(.62, .65, .67).mul(r.r.mul(.22).add(.86)); galva.roughnessNode = r.g.mul(.2).add(.36);
  const horm = matNodo({ roughness: .86 }), p = uv(), h = hormigon(p, { tono: vec3(.44, .425, .39), tablas: step(.5, ruido(p.div(97)).b) }), junta = franja(p.x.div(2.5).fract().mul(2.5), .02, .018, fwidth(p.x)); // juntas de encofrado cada 2,5 m
  horm.colorNode = h.c.mul(junta.mul(.35).oneMinus()); horm.roughnessNode = h.r; horm.aoNode = h.o;
  return mats = { galva, horm };
}
const chapaMat = t => { const m = matNodo({ map: t, roughness: .42, metalness: 0, alphaTest: .5, transparent: false }); return m; };
// panel montado: cara, dorso con largueros y canto. (x, y) = centro
function montar(o, x, y, z = .30) { const k = cartel(o), g = new THREE.Group(), cara = new THREE.Mesh(new THREE.PlaneGeometry(k.ancho, k.alto), chapaMat(k.textura)), M = materiales(), G = [bloque(k.ancho - .03, k.alto - .03, .035, 0, 0, -.022, '#b9bec1')]; for (let q = -k.ancho / 2 + .35; q <= k.ancho / 2 - .3; q += Math.max(.9, (k.ancho - .7) / 3)) G.push(bloque(.07, k.alto - .1, .08, q, 0, -.08)); for (let q = -k.alto / 2 + .175; q < k.alto / 2; q += .35) G.push(bloque(k.ancho - .06, .012, .05, 0, q, -.05, '#9aa0a3')); const d = new THREE.Mesh(mergeGeometries(G), M.galva); cara.castShadow = d.castShadow = true; g.add(cara, d); g.position.set(x, y, z); return { g, ancho: k.ancho, alto: k.alto }; }

// Pórtico de un tubo sobre la calzada: x0 poste de la mediana, x1 poste del margen. paneles: [{ x, ...cartel }]
export function portico(x0, x1, paneles, galibo = 5.6) {
  const o = new THREE.Group(), M = materiales(), P = paneles.map(p => montar(p, p.x, 0)), alto = Math.max(...P.map(p => p.alto)), yv = galibo + 1.05; for (const p of P) p.g.position.y = galibo + p.alto / 2;
  const G = [bloque(x1 - x0 + .3, .34, .30, (x0 + x1) / 2, yv, 0), bloque(.02, .44, .42, (x0 + x1) / 2 - .012, yv, 0), bloque(.02, .44, .42, (x0 + x1) / 2 + .012, yv, 0)];
  for (const x of [x0, x1]) { G.push(tubo(.23, .17, yv + .12, x, 0, 0), bloque(.62, .04, .62, x, .20, 0), bloque(.44, .05, .44, x, yv - .20, 0)); for (const a of [-1, 1]) for (const b of [-1, 1]) G.push(bloque(.045, .09, .045, x + a * .25, .26, b * .25), bloque(.016, .26, .10, x + a * .22, .34, 0)); }
  P.forEach((p, i) => { for (const s of [-1, 1]) G.push(bloque(.09, .9, .12, paneles[i].x + s * p.ancho * .3, yv, .19)); }); // bridas a la viga
  const m = new THREE.Mesh(mergeGeometries(G), M.galva), z = new THREE.Mesh(mergeGeometries([x0, x1].map(x => bloque(1.1, 1.7, 1.1, x, -.66, 0))), M.horm); m.castShadow = z.castShadow = z.receiveShadow = true; o.add(m, z, ...P.map(p => p.g)); o.userData.alto = galibo + alto; return o;
}
// Banderola: un poste en el margen y el cartel volado hacia la calzada
export function banderola(x, spec, galibo = 5.6) { const o = new THREE.Group(), p = montar(spec, 0, 0, .22), M = materiales(), xc = x - .75 - p.ancho / 2; p.g.position.set(xc, galibo + p.alto / 2, .22); const y1 = galibo + p.alto * .28, y2 = galibo + p.alto * .72, G = [tubo(.24, .16, y2 + .25, x, 0, 0), bloque(.62, .04, .62, x, .20, 0), bloque(.12, y2 - y1, .1, x - .5, (y1 + y2) / 2, 0)]; for (const y of [y1, y2]) G.push(bloque(p.ancho * .8 + .75, .16, .13, x - (p.ancho * .8 + .75) / 2, y, 0), bloque(.4, .26, .4, x, y, 0)); const m = new THREE.Mesh(mergeGeometries(G), M.galva), z = new THREE.Mesh(bloque(1.2, 1.7, 1.2, x, -.66, 0), M.horm); m.castShadow = z.receiveShadow = true; o.add(m, z, p.g); return o; }
// Cartel lateral sobre postes IPN
export function lateral(x, spec, base = 1.9, suelo = 0) { const p = montar(spec, x, 0, .12), o = new THREE.Group(), M = materiales(), G = [], n = p.ancho > 3.4 ? 3 : 2; p.g.position.y = suelo + base + p.alto / 2; for (let i = 0; i < n; i++) { const q = x + p.ancho * .74 * (i / (n - 1) - .5), h = base + p.alto + 1.2; G.push(bloque(.10, h, .012, q, suelo + h / 2 - 1.2, .05), bloque(.10, h, .012, q, suelo + h / 2 - 1.2, -.09), bloque(.012, h, .14, q, suelo + h / 2 - 1.2, -.02)); } const m = new THREE.Mesh(mergeGeometries(G), M.galva); m.castShadow = true; o.add(m, p.g); return o; }

// Tablero de losa aligerada: media sección [z, y] desde la barrera hasta el eje; y = 0 en la rasante
export const seccionLosa = (w, canto) => [[w - .32, .02], [w - .32, .24], [w, .24], [w, -.46], [w - .12, -.46], [w - .12, -.20], [w * .60, -.36], [w * .44, -canto], [0, -canto]];
// Paso superior completo. alt(x): cota de la rasante sobre el origen; suelo(x, z): cota del terreno; pilas: posiciones x
export function pasoSuperior({ xe, alt, suelo, pilas, w = 4.7, canto = 1.05 }) {
  const o = new THREE.Group(), M = materiales(), H = [], me = seccionLosa(w, canto), sec = [...me, ...me.slice(0, -1).reverse().map(([z, y]) => [-z, y])];
  { const pos = [], uvs = [], idx = [], n = 32; let d = 0; for (let j = 0; j < sec.length - 1; j++) { const [z0, y0] = sec[j], [z1, y1] = sec[j + 1], l = Math.hypot(z1 - z0, y1 - y0); for (let i = 0; i <= n; i++) { const x = lerp(-xe, xe, i / n), y = alt(x); pos.push(x, y + y0, z0, x, y + y1, z1); uvs.push(x + 40, d, x + 40, d + l); if (i < n) { const a = pos.length / 3 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } d += l; } H.push(geo(pos, idx, { uv: [uvs, 2] }).toNonIndexed()); }
  const col = (x, z, r, y0, y1) => { const g = new THREE.CylinderGeometry(r, r, y1 - y0, 28, 1); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 6.28, u.getY(i) * (y1 - y0)); g.translate(x, (y0 + y1) / 2, z); return g.toNonIndexed(); }, cub = (a, b, c, x, y, z) => { const g = new THREE.BoxGeometry(a, b, c), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(a, c), u.getY(i) * b); g.translate(x, y, z); return g.toNonIndexed(); };
  for (const x of pilas) for (const z of [-w * .29, w * .29]) { const t = alt(x) - canto; H.push(col(x, z, .46, suelo(x, z) - 2, t - .07), col(x, z, .33, t - .09, t + .05)); } // dos fustes con aparato de apoyo
  for (const s of [-1, 1]) { const x = s * xe, y = alt(x); H.push(cub(1.1, 1.3, w * 2, x + s * .35, y - canto - .62, 0), cub(.30, canto + .1, w * 2 - .2, x + s * .72, y - canto / 2 - .06, 0)); for (const l of [-1, 1]) H.push(cub(4.2, 1.9, .28, x + s * 2.2, y - .92, l * (w - .14))); } // estribo y aletas
  const h = new THREE.Mesh(mergeGeometries(H), M.horm); h.castShadow = h.receiveShadow = true; o.add(h);
  // pretil metálico de tres tubos con postes en ala
  const G = [], paso = 2, xb = xe + 4, viga = (x0, x1, y, z, e) => { const a = alt(clamp(x0, -xe, xe)) + (Math.abs(x0) > xe ? alt(x0) - alt(clamp(x0, -xe, xe)) : 0) + y, b = alt(x1) + y, l = Math.hypot(x1 - x0, b - a), g = new THREE.BoxGeometry(l + .02, e, e * .8); g.rotateZ(Math.atan2(b - a, x1 - x0)); g.translate((x0 + x1) / 2, (a + b) / 2, z); return pinta(g, '#fff'); };
  for (const l of [-1, 1]) for (let x = -xb; x < xb - .01; x += paso) { const z = l * (w - .17); G.push(bloque(.09, .98, .13, x, alt(x) + .70, z)); for (const [y, e] of [[.52, .09], [.82, .09], [1.16, .12]]) G.push(viga(x, x + paso, y, z - l * .06, e)); }
  const b = new THREE.Mesh(mergeGeometries(G), M.galva); b.castShadow = true; o.add(b); return o;
}

// Circuito: pasos superiores con sus terraplenes, pórticos y carteles propios de la A-7 en Castellón y Valencia
export function obras(road, g) {
  const D = (s, d, o) => { const q = new THREE.Group(); q.applyMatrix4(road.Mt(s, 0, 0, d > 0 ? Math.PI : 0)); q.add(o); g.add(q); return q; }, A7 = ['E-15', 'A-7'], L = road.L, sitio = f => road.prof(f * L), x1 = P => P.edge + P.sh + 1.35, eje = (P, i) => i ? P.div + P.w1 / 2 : P.inner + P.w2 / 2;
  const uno = (f, d, hacer) => { const P = sitio(f); if (P.aut > .9) D(f * L, d, hacer(P)); }, margen = (f, d, x) => { const p = road.at(f * L, d * x); return road.surface(p.x, p.z).y - road.at(f * L, 0).y; };
  const medio = (t, v = A7) => P => { const c = (P.inner + P.edge) / 2; return portico(.0, x1(P), [{ x: c, vias: v, textos: t, flechas: [-.55, .55], ancho: 4.6 }]); };
  uno(.040, 1, medio(['Sagunt', 'València'])); uno(.215, 1, medio(['Sagunt', 'València'])); uno(.350, -1, medio(['Castelló', 'Barcelona'])); uno(.130, -1, medio(['Castelló', 'Barcelona']));
  uno(.330, 1, P => banderola(x1(P), { dist: '1000 m', salida: '287', vias: ['CV-230'], textos: ['Moncofa', "La Vall d'Uixó"], flechas: 'salida' })); // la autovía termina en la convencional de verdad
  uno(.372, 1, P => portico(0, x1(P), [{ x: eje(P, 0) - .35, vias: ['A-7'], textos: ['València'], flechas: [0], ancho: 2.9, letra: .36 }, { x: eje(P, 1) + .75, fondo: 'blanco', salida: '287', vias: ['CV-230'], textos: ['MONCOFA', "LA VALL D'UIXÓ"], flechas: [0], ancho: 3.3, letra: .33 }]));
  const lat = (f, d, spec, base = 1.7) => uno(f, d, P => { const x = x1(P) + 3.2; return lateral(x, spec, base, clamp(margen(f, d, x), -2.5, 3)); });
  lat(.022, 1, { cabecera: 'Red de Carreteras del Estado', vias: A7, textos: ['Autovía', 'del Mediterráneo'], letra: .34 }); lat(.105, 1, { vias: A7, textos: ['Sagunt   21', 'València   46'], letra: .34 }); lat(.262, 1, { vias: A7, textos: ['Sagunt   18', 'València   43'], letra: .34 }); lat(.375, -1, { cabecera: 'Red de Carreteras del Estado', vias: A7, textos: ['Autovía', 'del Mediterráneo'], letra: .34 }); lat(.29, -1, { vias: A7, textos: ['Castelló   24', 'Tarragona   201'], letra: .34 });
  // pasos superiores: donde el terreno acompaña, lejos de las torres eléctricas y de los pórticos
  const torre = s => { const q = (s - .03 * L) / 230; return Math.abs(q - Math.round(q)) * 230; }, ocupado = [.022, .04, .105, .13, .215, .262, .29, .33, .35, .372], S = []; road.pasos = S;
  for (const [a, b] of [[.055, .098], [.142, .205], [.225, .255], [.298, .325]]) { let mj = null; for (let f = a; f < b; f += .0012) { const s = f * L, y = road.at(s, 0).y, c = Math.max(...[-90, -60, -35, 35, 60, 90].map(u => { const p = road.at(s, u); return Math.abs(road.ground(p.x, p.z) - y); })) + Math.abs(road.k[Math.floor(s / 2) % road.n]) * 3000 + (torre(s) < 55 ? 9 : 0) + (ocupado.some(q => Math.abs(q - f) * L < 90) ? 9 : 0); if (!mj || c < mj.c) mj = { s, c }; } if (mj.c < 9) S.push(mj.s); }
  const tierra = matNodo({ roughness: .95 }), p = uv(), r2 = ruido(p.div(37)), a = capa('seca', p.div(3.1)), b = capa('tierra', p.div(2.7)), k = smoothstep(.42, .62, r2.g.mul(.6).add(ruido(p.div(6)).r.mul(.4))); const rr = capa('roca', p.div(6.3)), gr = capa('grava', p.div(2.1)), r3 = ruido(p.div(2.9)), pd = positionWorld.xz, mt_ = roto(pd), t1 = smoothstep(.50, .66, r3.r.mul(.5).add(r2.b.mul(.5))), t2 = smoothstep(.56, .70, r2.a.mul(.6).add(r3.g.mul(.4))); let tc = mix(a.c.mul(1.3), b.c, k); tc = mix(vec3(dot(tc, vec3(.3, .59, .11))), tc, .66).mul(vec3(.74, .70, .64)); const reg = ruido(vec2(p.x.div(2.3), p.y.div(17))); tc = tc.mul(mix(.55, 1.12, smoothstep(.30, .62, reg.b.mul(.6).add(reg.a.mul(.4))))); /* regueros de la lluvia ladera abajo */ tc = mix(tc, gr.c.mul(vec3(.62, .55, .45)), t1.mul(.8)); tc = mix(tc, rr.c.mul(.95), t2.mul(.9)); tc = mix(tc, mt_.tono.mul(.8), mt_.hoja.mul(.7)); tierra.colorNode = tc.mul(mix(.78, 1.14, r2.r)); tierra.roughnessNode = float(.94); const nt = mix(mix(b.n, gr.n, t1), rr.n, t2).mul(1.3); tierra.normalNode = normalMap(vec3(nt.mul(.5).add(.5), 1)); // tierra con gravilla, roca que asoma y broza
  const firme = matNodo({ roughness: .9 }), q = uv(), fw = fwidth(q.x), f = tesela('asfalto_viejo', q.div(2)), linea = franja(q.x.abs(), 3.35, .12, fw).add(franja(q.x, 0, .10, fw).mul(q.y.div(12).fract().step(.375))).clamp(0, 1); firme.colorNode = mix(f.c, vec3(.72), linea.mul(.85)); firme.roughnessNode = f.r;
  for (const s of S) {
    const G = new THREE.Group(), e = road.at(s, 0), P = road.prof(s); G.applyMatrix4(road.Mt(s, 0)); const xe = 31, h0 = 6.75, w = 4.7, pend = .065, inv = new THREE.Matrix4().copy(G.matrix).invert(), v = new THREE.Vector3();
    const suelo = (x, z) => { v.set(x, 0, z).applyMatrix4(G.matrix); return road.surface(v.x, v.z).y - e.y; }, alt = x => { const d = Math.abs(x), t = 46; return h0 - (d < t ? d * d * pend / (2 * t) : pend * t / 2 + (d - t) * pend); };
    G.add(pasoSuperior({ xe, alt, suelo, pilas: [-(P.edge + P.sh + 2.6), 0, P.edge + P.sh + 2.6], w }));
    const pf = [], uf = [], jf = []; let fin = [xe, xe]; const T = [], U = [], J = [];
    [-1, 1].forEach((l, i) => { let x = xe + .9; const st = []; for (; x < 190; x += 4) { const y = alt(l * x), gs = suelo(l * x, 0); st.push([x, Math.max(y, gs - .4)]); road.casas.push([...(() => { v.set(l * x, 0, 0).applyMatrix4(G.matrix); return [v.x, v.z, 7 + Math.max(0, y - gs) * 1.6]; })()]); if (y < gs - .1) break; } fin[i] = x;
      st.forEach(([x, y], j) => { const pie = z => { let h = Math.max(.2, y - suelo(l * x, z * w)), zz = z * (w + .5 + h * 1.6); h = Math.max(.2, y - suelo(l * x, zz)) + .5; return [z * (w + .5 + h * 1.6), y - h]; }, A = pie(-1), B = pie(1), o = T.length / 3; T.push(l * x, A[1], A[0], l * x, y - .03, -w - .5, l * x, y - .03, w + .5, l * x, B[1], B[0]); U.push(x, A[0], x, -w - .5, x, w + .5, x, B[0]); for (const [zt, q] of [[-w - .5, A], [w + .5, B]]) for (let k = 0; k < 4; k++) { const c = Math.sin(x * 12.9 + zt * 78.2 + k * 37.7 + l * 5 + s) * 43758.5, f = c - Math.floor(c), f2 = f * 97 % 1, t = .12 + .85 * f; v.set(l * x + f2 * 4 - 2, y + (q[1] - y) * t + .35 * Math.min(1, t * 3), zt + (q[0] - zt) * t).applyMatrix4(G.matrix); (road.matas ||= []).push([v.x, v.y, v.z, f2]); } if (j) for (let k = 0; k < 3; k++) { const a = o - 4 + k, c = o + k; l > 0 ? J.push(a, a + 1, c, a + 1, c + 1, c) : J.push(a, c, a + 1, a + 1, c, c + 1); } });
      { // derrame delantero bajo el tablero, con su talud 3:2
        const [x, y0] = st[0], y = y0 - 1.55, hb = 9, xb = x - hb * 1.5, o = T.length / 3, W = w + .5; T.push(l * x, y0 - .03, -W, l * x, y0 - .03, W, l * (x - .6), y, -W, l * (x - .6), y, W, l * (xb - .6), y - hb, -W - hb * .35, l * (xb - .6), y - hb, W + hb * .35, l * x, y0 - 10.5, -W - 10 * 1.6, l * x, y0 - 10.5, W + 10 * 1.6); U.push(x, -W, x, W, x + 2, -W, x + 2, W, x + 18, -W - 3, x + 18, W + 3, x + 12, -W - 16, x + 12, W + 16); const t = [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4], [0, 2, 6], [2, 4, 6], [1, 7, 3], [3, 7, 5]]; for (const [a, b, c] of t) l > 0 ? J.push(o + a, o + c, o + b) : J.push(o + a, o + b, o + c); }
    });
    const mt = new THREE.Mesh(geo(T, J, { uv: [U, 2] }), tierra); tierra.side = THREE.DoubleSide; mt.receiveShadow = mt.castShadow = true; G.add(mt);
    for (let x = -fin[0], j = 0; ; x = Math.min(x + 4, fin[1]), j++) { const y = alt(x) + .025, z = w - .33; pf.push(x, y, -z, x, y, z); uf.push(-z, x, z, x); if (j) { const o = j * 2; jf.push(o - 2, o - 1, o, o - 1, o + 1, o); } if (x >= fin[1]) break; } const mf = new THREE.Mesh(geo(pf, jf, { uv: [uf, 2] }), firme); mf.receiveShadow = true; G.add(mf); g.add(G);
  }
  return S.length;
}
// Hito kilométrico de autovía (S-572): europea en verde, vía y punto kilométrico
export function hitoKm(vias, km) { const c = document.createElement('canvas'); c.width = 256; c.height = 384; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 384); vias.forEach((v, i) => { x.fillStyle = cajetin(v)[0]; x.fillRect(8, 8 + i * 98, 240, 92); }); const y = 8 + vias.length * 98; x.fillStyle = cajetin(vias.at(-1))[0]; x.fillRect(8, y, 240, 376 - y); x.textAlign = 'center'; vias.forEach((v, i) => { x.fillStyle = cajetin(v)[1]; x.font = `700 74px ${LETRA}`; x.fillText(v, 128, 80 + i * 98); }); x.fillStyle = cajetin(vias.at(-1))[1]; x.font = `700 48px ${LETRA}`; x.fillText('km', 128, y + 50); x.font = `700 96px ${LETRA}`; x.fillText(km, 128, y + 138); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
