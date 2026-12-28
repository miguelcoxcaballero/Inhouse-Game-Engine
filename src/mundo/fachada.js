// Fachadas dibujadas en el sombreador: huecos con fondo, jambas, carpintería, persianas, visillos, habitación, balcones, toldos, bajos y desgaste sobre un solo cuadrilátero por muro.
// Las reparte edificios-es.js con ficha(): todo lo que cambia de un edificio a otro va en dos números por vértice, exactos en coma flotante de 32 bits.
import * as THREE from '../../lib/three.webgpu.js';
import { attribute, varying, uv, float, vec2, vec3, vec4, mix, cameraPosition, cameraViewMatrix, positionWorld, normalWorldGeometry, dot, min, max, abs, sign, texture, step, smoothstep, floor, fract, sin, cos, mod, clamp, select, fwidth, exp, cross, length, dFdx, dFdy, instanceIndex } from '../../lib/three.tsl.js';

export const MURO = Object.freeze({ revoco: 0, ladrillo: 1, silleria: 2, mampuesto: 3, cal: 4, hormigon: 5, teja: 6, chapa: 7, azulejo: 8, revocoViejo: 9, rasilla: 10, granito: 11 });
export const METROS = [2.6, 1.5, 2.1, 2.3, 2, 3, 2.1, 2, 1.5, 3.4, 2.24, 2.6]; // lado de cada capa en metros
export const TIPO = Object.freeze({ madrid: 0, barcelona: 1, valencia: 2, norte: 3, andalucia: 4, castilla: 5, costa: 6, urbanizacion: 7, industrial: 8, ciega: 9, terrazas: 10, bandas: 11, bloque: 12, nuevo: 13 }); // 10-13: de los años sesenta para acá, comunes a todas las regiones
const lim = (a, b, x) => Math.min(b, Math.max(a, x)), cuanto = (x, a, p) => lim(0, 31, Math.round((x - a) / p));
// Proporciones del hueco (fracciones de crujía y de planta). La geometría cercana usa las mismas para que balcones y toldos caigan en su sitio.
// Tipos 10-13: [ancho, ancho con balcón, alto, alto con balcón, arranque, arranque con balcón]
const MODERNA = [[.45, .72, .47, .77, .31, .05], [.95, .95, .45, .45, .35, .35], [.37, .42, .45, .76, .33, .06], [.50, .74, .60, .80, .22, .05]];
export const hueco = (tipo, semilla, bal) => { if (tipo > 9) { const m = MODERNA[tipo - 10], b = bal ? 1 : 0; return { ancho: Math.min(.96, m[b] * (tipo === 11 ? 1 : .88 + .04 * (semilla % 7))), alto: m[2 + b], y: m[4 + b] }; } const c = tipo === 6, k = tipo === 5, a = tipo === 4, s = .88 + .04 * (semilla % 7); return { ancho: Math.min(.8, (c ? .74 : k ? .36 : a ? .37 : bal ? .45 : .43) * (c ? 1 : s)), alto: bal ? .76 : k ? .48 : .54, y: bal ? .06 : .25 }; };
export const conBalcon = (modo, i) => modo === 3 || modo === 1 && i % 2 === 0 || modo === 2 && i % 2 === 1 || modo === 4 && i % 3 === 1;
// uv: x en crujías; y en plantas, con el cero en el techo de la baja
export function ficha({ muro, tipo, semilla, modo, paso, h, bajo, pisos, cerca }) { return [muro + 16 * tipo + 256 * (semilla & 1023) + 262144 * modo, (cerca ? -1 : 1) * (1 + cuanto(paso, 2, .2) + 32 * cuanto(h, 2.2, .1) + 1024 * cuanto(bajo, 2, .2) + 32768 * lim(0, 31, pisos))]; }

// Azar corto que da lo mismo en el obrero (doble precisión) y en la gráfica (simple): decide portales, tiendas y toldos
const parte = x => x - Math.floor(x); export const azarN = (a, b, c = 0) => parte(52.9829189 * parte(.06711056 * a + .00583715 * b + .0437 * c));
const azarG = (a, b, c = 0) => fract(fract(float(a).mul(.06711056).add(float(b).mul(.00583715)).add(float(c).mul(.0437))).mul(52.9829189));
const N = 512, CAPAS = METROS.length;
let juego; export function muros() { // las texturas se crean vacías y se llenan al llegar los archivos: quien no quiera esperar no espera
  if (juego) return juego; const mat = srgb => { const t = new THREE.DataArrayTexture(new Uint8Array(N * N * 4 * CAPAS).fill(srgb ? 186 : 128), N, N, CAPAS); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const px = async (f, t) => { const b = await createImageBitmap(await (await fetch(new URL('../../recursos/tex/edificios/' + f, import.meta.url))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true }), d = t.image.data; for (let i = 0; i < CAPAS; i++) { g.setTransform(1, 0, 0, -1, 0, N); g.drawImage(b, 0, i * N, N, N, 0, 0, N, N); d.set(g.getImageData(0, 0, N, N).data, i * N * N * 4); } b.close(); t.needsUpdate = true; };
  juego = { c: mat(true), n: mat(false) }; juego.listo = Promise.all([px('muros_c.webp', juego.c), px('muros_n.webp', juego.n)]); return juego;
}
const azar = (a, b, c) => fract(sin(a.mul(12.9898).add(b.mul(78.233)).add(c.mul(37.719))).mul(43758.5453));
const porTabla = (i, L) => L.reduceRight((s, v, k) => s === null ? float(v) : select(i.lessThan(k + .5), float(v), s), null);
const colores = (r, L) => L.reduceRight((s, c, k) => { const v = vec3(...new THREE.Color(c).toArray()); return s === null ? v : select(r.lessThan((k + 1) / L.length), v, s); }, null);
// Estanterías de tienda: baldas cada 40 cm con cajas y botes de tonos apagados
const estantes = (q, s, f) => { const y = q.y.div(.42), k = floor(y), u = q.x.div(azar(k, s, float(4)).mul(.09).add(.09)).add(azar(k, s, float(6)).mul(9)), h = azar(floor(u), k, s), alto = step(fract(y), h.mul(.45).add(.42)), junta = smoothstep(.02, .14, fract(u)), col = mix(colores(fract(h.mul(7.7).add(s)), [0x8a3b30, 0xb9a982, 0x3f5a6e, 0xc9c4b6, 0x51694c, 0xa9713c, 0x5a4a44, 0x9d9a92]), vec3(.30, .28, .25), .35); return mix(vec3(.10, .09, .08), mix(vec3(.06), col.mul(.42), alto.mul(junta)), smoothstep(.16, .04, f)).mul(mix(1, .5, step(.93, fract(y)))); };
const vista = n => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();

// Muros y tejados lejanos, y también los cercanos: la geometría próxima solo añade lo que sobresale.
export function materialFachada(M, ruido, sol, noche) {
  const m = new THREE.MeshStandardNodeMaterial(), R = attribute('rasgo', 'vec2'), rx = R.x, ry = abs(R.y).sub(1), lisa = step(abs(R.y), .5), q = (d, n) => mod(floor(ry.div(d)), n);
  const vA = varying(vec4(mod(rx, 16), mod(floor(rx.div(16)), 16), mod(floor(rx.div(256)), 1024), floor(rx.div(262144)))), vB = varying(mix(vec4(q(1, 32).mul(.2).add(2), q(32, 32).mul(.1).add(2.2), q(1024, 32).mul(.2).add(2), q(32768, 32)), vec4(1, 1, 0, 0), lisa)), vC = varying(vec2(step(R.y, -.5), lisa));
  const capaM = vA.x.round(), tipo = vA.y.round(), S = vA.z.round(), modo = vA.w.round(), W = vB.x, H = vB.y, G = vB.z, pisos = vB.w.round(), cerca = step(.5, vC.x), llana = step(.5, vC.y), es = k => step(abs(tipo.sub(k)), .5);
  // números del edificio
  const e1 = azar(S, float(1.3), float(0)), e2 = azar(S, float(2.7), float(0)), e3 = azar(S, float(5.1), float(0)), e4 = azar(S, float(9.4), float(0));
  const U = uv().x, V = uv().y, Um = U.mul(W), Vm = V.mul(H), fx = fwidth(Um).max(.0004), fy = fwidth(Vm).max(.0004), fino = max(fx, fy);
  const baja = step(V, 0), alta = float(1).sub(baja), i = floor(U), j = floor(V).clamp(0, pisos.sub(2).max(0)), X = fract(U).sub(.5).mul(W), Y = mix(V.sub(j).mul(H), Vm.add(G), baja), Yt = pisos.sub(1).mul(H).sub(Vm);
  const n0 = normalWorldGeometry, muroV = step(abs(n0.y), .5), Tg = mix(vec3(1, 0, 0), vec3(n0.z, 0, n0.x.negate()), step(abs(n0.y), .98)).normalize(), Bt = cross(n0, Tg).mul(-1), Bv = Bt.mul(sign(Bt.y.add(.0001)));
  const ojo = cameraPosition.sub(positionWorld).normalize(), fr = max(dot(ojo, n0), .05), s0 = vec2(dot(ojo, Tg), ojo.y).negate().div(fr).clamp(-9, 9), sep = v => select(abs(v).lessThan(.004), float(.004), v), s = vec2(sep(s0.x), sep(s0.y)); /* nunca cero: se divide por ella */
  const L = vec3(sol.x, sol.y, sol.z), ln = dot(L, n0), alSol = smoothstep(0, .06, ln), ls = vec2(dot(L, Tg), L.y).div(max(ln, .08)).clamp(-6, 6);
  const lados = (x, a, f) => smoothstep(f.negate(), f, float(a).sub(abs(x))), entre = (y, a, b, f) => smoothstep(f.negate(), f, y.sub(a)).mul(smoothstep(f.negate(), f, float(b).sub(y))), caja = (p, a, y0, y1) => lados(p.x, a, fx.mul(.6)).mul(entre(p.y, y0, y1, fy.mul(.6)));

  // — hueco de la planta —
  const cla = es(1).add(es(2)), blanco = es(4), pueblo = es(5), playa = es(6), nave = es(8), ciega = es(9), chale = es(7), te = es(10), ba = es(11), bl = es(12), nu = es(13), mo = step(9.5, tipo), gal = es(3).mul(step(e4, .55));
  const par = mod(i, 2), modoBal = ii => { const p = mod(ii, 2); return select(modo.greaterThan(3.5), step(abs(mod(ii, 3).sub(1)), .5), select(modo.greaterThan(2.5), float(1), select(modo.greaterThan(1.5), p, select(modo.greaterThan(.5), float(1).sub(p), float(0))))); };
  const bal = modoBal(i).mul(alta), r1 = azar(i, j, S), r2 = azar(i.add(17), j, S), r3 = azar(i, j.add(31), S), r4 = azar(i.add(5), j.add(9), S);
  const mod10 = k => mix(porTabla(tipo.sub(10), MODERNA.map(m => m[k])), porTabla(tipo.sub(10), MODERNA.map(m => m[k + 1])), bal);
  const af = select(mo.greaterThan(.5), mod10(0).mul(mix(mod(S, 7).mul(.04).add(.88), 1, ba)), select(tipo.equal(6), float(.74), select(tipo.equal(5), float(.36), select(tipo.equal(4), float(.37), mix(.43, .45, bal))).mul(mod(S, 7).mul(.04).add(.88))));
  // bajos: tienda, persiana de tienda, portal o ventana con reja
  const b1 = azar(i.add(3), S, float(7)), tiendas = step(azarG(S, 3), .72).mul(float(1).sub(max(max(blanco, pueblo), max(chale, ciega)))).mul(float(1).sub(nave)), portal = step(abs(mod(i, 5).sub(floor(azarG(S, 11).mul(4.9)))), .5).mul(float(1).sub(nave)), tienda = tiendas.mul(float(1).sub(portal)), cerrada = tienda.mul(step(b1, .26)), muelle = nave.mul(step(b1, .6));
  const semi = mix(W.mul(af).mul(.5), mix(mix(W.mul(.22), min(W.mul(.31), .95), portal), W.mul(.44), max(tienda, nave.mul(.86))), baja);
  const y0 = mix(mix(mix(H.mul(mix(.25, .23, pueblo)), H.mul(.06), bal), H.mul(mod10(4)), mo), mix(mix(G.mul(.27), 0, portal), mix(.16, .02, cerrada), tienda).mul(float(1).sub(muelle)), baja), alto = mix(H.mul(mix(mix(mix(.54, .48, pueblo), .76, bal), mod10(2), mo)), mix(mix(G.mul(.47), min(G.mul(.78), 2.7), portal), mix(G.mul(.68), G.mul(.6), nave), max(tienda, nave)), baja), y1 = y0.add(alto);
  const hay = float(1).sub(ciega.mul(step(.06, azar(i, j, S.add(3))))).mul(float(1).sub(llana)).mul(muroV).mul(float(1).sub(nave.mul(max(alta, cerca))));
  const D = mix(mix(mix(mix(.2, .34, pueblo), .26, playa), .13, mo), mix(.24, .3, portal), baja), a0 = vec2(X, Y), P = a0.add(s.mul(D));
  const boca = caja(a0, semi, y0, y1).mul(hay), fondo = caja(P, semi, y0, y1).mul(boca), jamba = boca.sub(fondo).max(0);
  // canto del hueco: por qué lado sale el rayo y a qué hondura
  const tx = semi.mul(sign(s.x)).sub(X).div(s.x), ty = select(s.y.greaterThan(0), y1, y0).sub(Y).div(s.y), deLado = step(tx, ty), hondo = min(tx, ty).div(D).clamp(0, 1);
  const nJ = mix(vec3(0, 1, 0).mul(sign(s.y).negate()), Tg.mul(sign(s.x).negate()), deLado);
  const sombraH = float(1).sub(caja(P.add(ls.mul(D)), semi, y0.sub(.02), y1)).mul(alSol).mul(fondo);

  // — carpintería, persiana, cristal —
  const marcoC = mix(colores(e3, [0xefeee9, 0x5b3d29, 0xe7e5de, 0x3b3f41, 0xd9d6cc, 0x6d4a30, 0x2f4a3f, 0xf4f3ef]), colores(e3, [0xf1f1ec, 0xb9bcbc, 0xeeeeea, 0x6a4630, 0x8f9293, 0xf3f3ef, 0x3a3e40]), mo), hojas = select(semi.greaterThan(1.05), select(ba.greaterThan(.5), float(4), float(3)), float(2)), anchoH = semi.mul(2).div(hojas), xh = fract(P.x.add(semi).div(anchoH)).sub(.5).mul(anchoH), hoja = floor(P.x.add(semi).div(anchoH));
  const g = mix(.045, .03, gal), barra = (x, w, f) => clamp(float(w).mul(.5).add(f.mul(.5)).sub(abs(x)).div(f), 0, min(1, float(w).div(f)));
  const horiz = mix(mix(barra(P.y.sub(y0.add(alto.mul(.74))), .05, fy).mul(step(.45, e2)), max(barra(P.y.sub(y0.add(alto.mul(.34))), .04, fy), barra(P.y.sub(y0.add(alto.mul(.67))), .04, fy)), max(pueblo, gal)), 0, tienda);
  const vidrioV = lados(xh, anchoH.mul(.5).sub(g), fx.mul(.5)).mul(entre(P.y, y0.add(g.mul(1.3)), y1.sub(g), fy.mul(.5))).mul(float(1).sub(horiz));
  const conPers = float(1).sub(max(max(gal, tienda), max(portal.mul(baja), pueblo.mul(.75)))).mul(float(1).sub(nave.mul(baja))), nivel = select(r1.lessThan(.3), float(.1), select(r1.lessThan(.8), r2.mul(r2).mul(.85).add(.1), float(1))).mul(step(.02, conPers.mul(step(e4, .93).add(.01))));
  const persBaja = max(nivel, max(cerrada, muelle).mul(baja)), pers = step(y1.sub(alto.mul(persBaja)), P.y).mul(step(.05, persBaja)), paso = mix(.055, .09, max(cerrada, muelle).mul(baja)), li = fract(P.y.div(paso)), lama = smoothstep(paso.mul(.7), paso.mul(.3), fy), persT = mix(1, li.sub(.5).mul(.3).add(.93).mul(smoothstep(0, .16, li).mul(.6).add(.4)), lama);
  const persC = mix(mix(colores(e3.mul(7.3).fract(), [0xd9cdb9, 0xeeece4, 0xc9b697, 0x8c6b4c, 0xe5dfd0, 0xbfae95]), colores(e3.mul(7.3).fract(), [0x3f5a45, 0x7a5638, 0xd8cfbf, 0x4a5f57, 0xc8b79c, 0x8b6a4a]), cla), colores(b1.mul(9.1).fract(), [0xa9aaa6, 0x7d8284, 0xc3c2bb, 0x5f6b72, 0x8f8a80]), baja).mul(r3.mul(.16).add(.88)).mul(persT);
  // visillo y habitación: el rayo sigue detrás del cristal
  const Pv = a0.add(s.mul(D.add(.16))), pliegue = sin(Pv.x.mul(46).add(r3.mul(20))).mul(.11).mul(smoothstep(.06, .02, fx)).add(.86), visillo = select(r3.lessThan(.32), float(0), select(r3.lessThan(.62), step(semi.mul(r4.mul(.7).add(.15)), abs(Pv.x)), float(.82))).mul(float(1).sub(tienda.mul(.92)));
  const hd = float(3.2), alt2 = mix(H, G, baja), px = W.mul(.5).mul(sign(s.x)).sub(X).div(s.x), py = select(s.y.greaterThan(0), alt2, float(0)).sub(Y).div(s.y), tr = min(hd, min(px, py)), Pr = a0.add(s.mul(tr));
  const enFondo = step(hd.sub(.001), tr), techo = step(py, min(px, hd)).mul(step(0, s.y)), muebles = enFondo.mul(step(Pr.y, fract(Pr.x.mul(.8).add(r2.mul(7))).mul(.7).add(.5).add(step(.7, fract(Pr.x.mul(.37).add(r1))).mul(.9))));
  const cuarto = mix(vec3(.62, .57, .49), vec3(.5, .55, .56), r2).mul(mix(mix(.55, .8, enFondo), 1.05, techo)).mul(mix(1, .34, muebles)).mul(exp(tr.mul(-.42))).mul(mix(.55, .75, tienda));
  const genero = tienda.mul(baja).mul(step(Pr.y, 1.75)).mul(enFondo), dentro = mix(cuarto, estantes(Pr, b1, fino), genero);
  const trasV = mix(dentro, vec3(.80, .78, .73).mul(pliegue).mul(.62), visillo), luzCasa = step(azar(i.add(41), j, S), .38).mul(alta).add(tienda.mul(baja).mul(step(.4, b1)));
  const puerta = portal.mul(baja).mul(step(e3, .5)), panel = mix(1, .55, max(barra(fract(P.y.div(.72)).sub(.5).mul(.72).abs().sub(.29), .035, fy), barra(abs(xh).sub(anchoH.mul(.5).sub(.13)), .035, fx)));
  const cristal = vidrioV.mul(float(1).sub(pers)).mul(float(1).sub(puerta)).mul(fondo);
  let cH = mix(mix(marcoC, vec3(.045, .046, .05), tienda.mul(baja).mul(.8)), trasV, vidrioV); cH = mix(cH, vec3(...new THREE.Color(0x6b4429).toArray()).mul(panel), puerta); cH = mix(cH, persC, pers);
  cH = cH.mul(mix(1, .42, sombraH.mul(float(1).sub(cristal.mul(.5))))).mul(smoothstep(0, .22, y1.sub(P.y)).mul(.35).add(.65));

  // — muro —
  const capaBajo = mix(porTabla(tipo, [11, 11, 11, 11, 4, 3, 11, 1, 5, 0, 11, 11, 11, 11]), porTabla(mod(S, 4), [11, 11, 5, 9]), max(max(max(es(0), cla), max(es(3), playa)), mo)), conZocalo = float(1).sub(max(max(chale, ciega), nave)).mul(float(1).sub(llana)), capa = mix(capaM, capaBajo, baja.mul(conZocalo)).round(), esc = porTabla(capa, METROS);
  const uvM = vec2(Um, Vm).div(esc).add(vec2(e1, e2).mul(7).mul(float(1).sub(llana))), tc = texture(M.c, uvM).depth(capa).rgb.mul(2), tn = texture(M.n, uvM).depth(capa), tinte = attribute('tinte', 'vec3'), molC = colores(e2, [0xe9e2d2, 0xd8d0c0, 0xf0ebdf, 0xcfc6b4, 0xbdb5a6]), piedraC = mix(mix(colores(e4, [0xb9ae9b, 0xa9a49a, 0xc7baa1, 0x9d978c]), vec3(.86), blanco), vec3(.55, .47, .38), pueblo), base = mix(tinte, piedraC.mul(smoothstep(0, 2.5, Y).mul(.25).add(.7)), baja.mul(conZocalo));
  let c = base.mul(tc), nt = tn.xy.mul(2).sub(1), rug = tn.z;
  // jambas y dinteles con su canto, alféizar, impostas y cornisa: relieve por la normal y sombra arrojada según el sol
  const moldea = float(1).sub(max(max(ciega, nave), llana)).mul(muroV), banda = (y, a, b) => entre(y, a, b, fy.mul(.6)), caida = v => ls.y.max(.25).mul(v).min(1.6);
  const enM = max(cla, max(es(0).mul(step(e3, .55)), playa.mul(0))).mul(alta).mul(moldea), marcoM = caja(a0, semi.add(.15), y0.sub(.02), y1.add(.17)).mul(enM).mul(float(1).sub(boca)), alf = caja(a0, semi.add(.11), y0.sub(.075), y0).mul(moldea).mul(float(1).sub(portal.mul(baja))).mul(float(1).sub(tienda.mul(baja))).mul(float(1).sub(bal));
  const imp = banda(Y, 0, .11).mul(alta).mul(max(cla, step(e4, .3))).mul(moldea), linea = banda(Vm, -.12, .06).mul(moldea).mul(float(1).sub(max(chale, max(blanco, pueblo)))), corn = banda(Yt, -.2, .26).mul(moldea).mul(float(1).sub(cerca)), resalte = max(max(marcoM, alf), max(imp, max(linea, corn))).mul(float(1).sub(boca));
  c = mix(c, mix(molC, tinte, max(blanco, chale).mul(.6)).mul(.9).mul(tc.x.mul(.3).add(.7)), resalte);
  const canto = barra(Y.sub(y0).add(.004), .018, fy).mul(alf).add(barra(Vm.sub(.05), .02, fy).mul(linea)).add(barra(abs(X).sub(semi.add(.14)), .02, fx).mul(marcoM).mul(.6)); c = c.mul(canto.mul(.25).add(1));
  const bajoDe = (d, v) => smoothstep(caida(v), caida(v).mul(.55), d).mul(step(0, d)), sombraM = max(max(lados(X, semi.add(.11), fx.add(.02)).mul(bajoDe(y0.sub(.075).sub(Y), .11)).mul(moldea).mul(alta).mul(float(1).sub(bal)), bajoDe(Vm.negate().sub(.12), .14).mul(linea.oneMinus()).mul(moldea).mul(step(Vm, -.12)).mul(float(1).sub(max(chale, max(blanco, pueblo))))), bajoDe(Yt.sub(.26), .3).mul(moldea).mul(float(1).sub(cerca)));
  // agua y tiempo: lagrimones bajo los extremos del alféizar, humedad del zócalo, repintes y desconchones
  const nz = texture(ruido, vec2(Um.div(2.2).add(e1.mul(9)), Vm.div(26))), nm = texture(ruido, vec2(Um.div(17).add(e2.mul(5)), Vm.div(13).add(e3)));
  const bajoAlf = y0.sub(.07).sub(Y), lagrima = smoothstep(.34, .72, nz.z).mul(exp(bajoAlf.max(0).mul(-1.5))).mul(step(0, bajoAlf)).mul(lados(X, semi.add(.12), fx.add(.03))).mul(smoothstep(semi.mul(.35), semi, abs(X)).mul(.7).add(.3)).mul(moldea).mul(alta).mul(.42), chorro = smoothstep(.46, .8, nz.x.mul(.65).add(nm.z.mul(.35))).mul(exp(Yt.max(0).mul(-.35))).mul(.4).mul(moldea.add(ciega.mul(.9)).min(1));
  const suelo = mix(float(9), Vm.add(G), baja).add(llana.mul(9)), humedad = smoothstep(.9, .1, suelo.sub(nm.y.mul(1.1))).mul(.34), salpica = smoothstep(.35, .02, suelo).mul(.3), repinte = step(.8, azar(i.add(77), floor(Vm.add(G).div(2.3)), S)).mul(caja(vec2(X.sub(W.mul(.1)), suelo), W.mul(.3), .02, 1.35 )).mul(baja).mul(float(1).sub(tienda)).mul(.35);
  const revoco = step(capaM, .5).add(step(abs(capaM.sub(9)), .5)).min(1).mul(float(1).sub(baja.mul(conZocalo))).mul(float(1).sub(llana)), pelado = smoothstep(.72, .76, nm.x.mul(.6).add(nz.w.mul(.18)).add(nm.w.mul(.22))).mul(revoco).mul(step(.62, e4));
  c = mix(c, vec3(.44, .29, .20).mul(tc), pelado); c = c.mul(nm.z.mul(.26).add(.87)).mul(mix(vec3(1), vec3(.62, .55, .47), lagrima.add(chorro).min(.8))).mul(mix(vec3(1), vec3(.55, .50, .44), max(humedad, salpica))); c = mix(c, c.mul(1.25).add(.03), repinte);
  c = c.mul(mix(1, .45, sombraM.mul(mix(.45, 1, alSol)).mul(float(1).sub(boca))));
  // bajante, cable y grapas
  const xb = Um.sub(mix(W, W.mul(2), step(.5, e3))), tuboR = float(.055), tubo = lados(xb, tuboR, fx.mul(.5)).mul(moldea.add(ciega).min(1)).mul(step(e1, .6)).mul(step(suelo.negate(), 0)), xt = xb.div(tuboR).clamp(-1, 1), cab = barra(Vm.add(.42).add(cos(U.mul(6.2832)).mul(.05)), .022, fy).add(barra(Vm.add(.50).add(cos(U.mul(6.2832).add(.6)).mul(.04)), .016, fy)).min(1).mul(moldea).mul(step(.3, e2)).mul(float(1).sub(boca)).mul(.8);
  c = mix(c, vec3(.05), cab); c = mix(c, mix(vec3(.42, .43, .43), tinte.mul(.7), step(.5, e4)).mul(barra(fract(Vm.div(2.4)).sub(.5).mul(2.4), .05, fy).mul(-.4).add(1)), tubo.mul(float(1).sub(boca)));
  // rótulo de la tienda
  const yr = Y.sub(y1).sub(.1), rot = tienda.mul(baja).mul(lados(X, W.mul(.45), fx)).mul(banda(yr, 0, .52)), rotC = colores(azar(i, S, float(3)), [0x1f4a6b, 0x7c2626, 0x23482f, 0xe9e4d6, 0x2b2d30, 0xb5651f, 0x5b3a5e, 0xd8d4c8]), letra = step(.42, azar(floor(X.div(.17)), floor(yr.mul(9)), i.add(S))).mul(lados(X, W.mul(.30), fx)).mul(banda(yr, .15, .37)).mul(step(.18, fract(X.div(.17)))).mul(smoothstep(.09, .03, fx)).add(lados(X, W.mul(.30), fx).mul(banda(yr, .15, .37)).mul(.42).mul(smoothstep(.03, .09, fx)));
  c = mix(c, mix(rotC, mix(vec3(.88, .85, .78), vec3(.08), step(.6, rotC.g)), letra), rot);
  c = mix(c, base.mul(.92).mul(mix(1, .55, hondo)).mul(mix(1, mix(.75, .5, alSol), step(0, s.y).mul(float(1).sub(deLado)))), jamba); c = mix(c, cH, fondo);
  let n = n0.add(Tg.mul(nt.x)).add(Bv.mul(nt.y)); n = mix(n, n0.add(vec3(0, 1, 0).mul(barra(Y.sub(y0).add(.01), .03, fy).mul(alf).mul(.8))), resalte); n = mix(n, n0.add(Tg.mul(xt.mul(.9))), tubo.mul(float(1).sub(boca))); n = mix(n, nJ.add(n0.mul(.15)), jamba);
  const ladeo = Tg.mul(azar(i.add(hoja.mul(7)), j, S.add(1)).sub(.5).mul(.05)).add(vec3(0, 1, 0).mul(azar(i, j.add(hoja.mul(3)), S.add(2)).sub(.5).mul(.035))), nC = n0.add(ladeo), nP = n0.add(vec3(0, 1, 0).mul(li.sub(.5).mul(.5).mul(lama))); n = mix(n, mix(n0, nP, pers), fondo.mul(float(1).sub(cristal))); n = mix(n, nC, cristal);
  rug = mix(mix(rug, .75, resalte), .55, fondo); rug = mix(rug, .4, tubo.mul(.7));

  // — lo que sobresale, solo de lejos: se busca el rayo en el plano delantero —
  const lejos = float(1).sub(cerca).mul(moldea), vuelo = mix(mix(mix(.72, 1.35, playa), .4, blanco), 1.05, max(te, nu)), Uf = U.sub(s.x.mul(vuelo).div(W)), Vf = V.sub(s.y.mul(vuelo).div(H)), iF = floor(Uf), jF = floor(Vf), Xf = fract(Uf).sub(.5).mul(W), Yf = Vf.sub(jF).mul(H), valeF = modoBal(iF).mul(step(0, Vf)).mul(step(Vf, pisos.sub(1))).mul(lejos), semiB = W.mul(mix(mix(.395, .5, max(playa, nu)), mix(.47, .5, step(2.5, modo).mul(step(modo, 3.5))), te)), qB = azarG(S, 21);
  const losa = lados(Xf, semiB, fx.mul(.6)).mul(banda(Yf, 0, .15)).mul(valeF), rejas = lados(Xf, semiB, fx.mul(.6)).mul(max(max(barra(Yf.sub(1.08), .055, fy), barra(Yf.sub(.24), .04, fy)), barra(fract(Xf.div(.125)).sub(.5).mul(.125), .022, fx).mul(banda(Yf, .15, 1.08)))).mul(valeF), peto = lados(Xf, semiB, fx.mul(.6)).mul(banda(Yf, .15, 1.1)).mul(valeF).mul(max(max(playa, nu), max(step(.72, e4).mul(es(0)), te.mul(step(qB, .8)))));
  // terraza cerrada: carpintería de aluminio entre el antepecho y la losa de arriba
  const cierra = te.mul(step(azarG(iF.add(91), jF, S), .26)).mul(step(qB, .8)).mul(valeF).mul(step(Vf, pisos.sub(1))), acris = lados(Xf, semiB.sub(.05), fx.mul(.6)).mul(banda(Yf, 1.1, H.sub(.16))).mul(cierra), nHoja = max(3, floor(W.mul(.94).div(.95).add(.5))), xHo = fract(Xf.add(semiB).div(semiB.mul(2)).mul(nHoja)).sub(.5).mul(semiB.mul(2).div(nHoja)), aCri = acris.mul(lados(xHo, semiB.div(nHoja).sub(.045), fx.mul(.5))).mul(banda(Yf, 1.16, H.sub(.22))), aluC = colores(azarG(S, 25), [0xe9e9e4, 0x8d9091, 0x6b4a34]), estor = step(mix(1.3, 2.4, azarG(iF.add(13), jF, S)), Yf);
  const debajo = step(jF, j.sub(.5)).mul(alta).mul(bal).mul(lados(X, semiB, fx)).mul(step(0, s.y)).mul(lejos).mul(step(Y, H.sub(.05))).mul(step(Y, s.y.mul(vuelo))), sombraB = modoBal(i).mul(moldea).mul(lados(X, semiB.sub(0), fx.add(.05))).mul(alta).mul(step(j, pisos.sub(2.5))).mul(smoothstep(caida(vuelo).min(H.mul(.8)), caida(vuelo).min(H.mul(.8)).mul(.8), H.sub(Y))).mul(lejos);
  c = c.mul(mix(1, mix(.75, .5, alSol), sombraB)); const herr = mix(vec3(.03, .03, .032), vec3(.8), playa.mul(step(.4, e2)));
  c = mix(c, mix(molC.mul(.42), molC.mul(.62), te), debajo); c = mix(c, mix(mix(mix(tinte, molC, .5), vec3(.55, .68, .72).mul(.6), max(playa.mul(step(.5, e1)), nu)), mix(tinte.mul(tc), molC, step(.5, qB)), te), peto); c = mix(c, mix(aluC, mix(vec3(.10, .12, .135), vec3(.72, .70, .64), estor.mul(.85)), aCri), acris); c = mix(c, herr, rejas.mul(float(1).sub(peto))); c = mix(c, molC.mul(.92), losa);
  const vT = float(.62), uT = U.sub(s.x.mul(vT).div(W)), wT = V.sub(s.y.mul(vT).div(H)), iT = floor(uT), jT = floor(wT), xT = fract(uT).sub(.5).mul(W), yT = wT.sub(jT).mul(H), sonT = step(azarG(iT.add(23), jT, S), max(es(0), playa).mul(.34).add(chale.mul(.1)).add(te.mul(.16)).add(.03)).mul(step(0, wT)).mul(step(wT, pisos.sub(1))).mul(lejos).mul(float(1).sub(gal)), lonaC = mix(colores(azarG(S, 5), [0x2c5a3a, 0x3f6b46, 0x2f5f3d, 0xb7793a, 0x7a3b30, 0xcdbb93]), colores(azarG(S, 5), [0x2f6a8f, 0xd9c69a, 0x3a7f86, 0xe4e0d4]), playa), lona = lados(xT, W.mul(af).mul(.5).add(.16), fx.mul(.6)).mul(banda(yT, H.mul(.46), H.mul(.82))).mul(sonT);
  c = mix(c, lonaC.mul(mix(1, .78, step(.5, fract(xT.div(.24))).mul(step(.5, e2)).mul(smoothstep(.2, .06, fx)))).mul(smoothstep(H.mul(.46), H.mul(.5), yT).mul(.25).add(.75)), lona);
  const vA2 = float(.3), uA = U.sub(s.x.mul(vA2).div(W)), wA = V.sub(s.y.mul(vA2).div(H)), xA = fract(uA).sub(.5).mul(W).sub(W.mul(.5).sub(.42)), yA = fract(wA).mul(H).sub(H.mul(.42)), sonA = step(azarG(floor(uA).add(61), floor(wA), S), .13).mul(step(0, wA)).mul(step(1.25, W.mul(float(1).sub(af)).mul(.5).add(.35))).mul(lejos).mul(float(1).sub(max(gal, playa))), aire = lados(xA, float(.38), fx.mul(.6)).mul(lados(yA, float(.27), fy.mul(.6))).mul(sonA), rueda = length(vec2(xA.add(.08), yA));
  c = mix(c, mix(vec3(.72, .71, .67), vec3(.12), smoothstep(.22, .19, rueda).mul(.75)), aire);
  const tapado = max(max(max(losa, acris), rejas), max(max(peto, lona), max(aire, debajo))).min(1), vivo = cristal.mul(float(1).sub(tapado));
  n = mix(n, n0, max(max(losa, peto), max(lona, aire))); n = mix(n, vec3(0, -1, 0).add(n0.mul(.2)), debajo);

  // a mucha distancia todo se funde en su media: nada parpadea
  m.colorNode = c.max(.004); m.normalNode = vista(n); const cr = vivo.mul(smoothstep(.5, .12, fino));
  m.roughnessNode = mix(mix(rug, .8, tapado), mix(.07, .3, smoothstep(.02, .2, fino)), vivo).clamp(.05, 1); m.metalnessNode = cr.mul(.1);
  m.emissiveNode = trasV.mul(vec3(1.9, 1.25, .66)).mul(luzCasa).mul(vivo).mul(noche); return m;
}

// Piezas sueltas de cerca (cornisas, zócalos, tejados, rótulos): el atlas dibujado de siempre, con los muros de verdad donde los hay.
export function detalleObra(M, tabla) { // tabla: capa del atlas -> [capa de muro, factor de uv]
  const R = attribute('rasgo', 'vec2').x, k = Object.entries(tabla).reduce((s, [c, [m, f]]) => select(abs(R.sub(+c)).lessThan(.5), vec2(m, f), s), vec2(-1, 1)), v = varying(k), si = step(-.5, v.x), capa = v.x.round().max(0), p = uv().mul(v.y), n0 = normalWorldGeometry, Tg = mix(vec3(1, 0, 0), vec3(n0.z, 0, n0.x.negate()), step(abs(n0.y), .98)).normalize(), B0 = cross(n0, Tg).mul(-1), Bv = B0.mul(sign(B0.y.add(.0001)));
  const q = texture(M.n, p).depth(capa), t = q.xy.mul(2).sub(1).mul(si); return { si, c: texture(M.c, p).depth(capa).rgb.mul(1.7), r: q.z, n: vista(n0.add(Tg.mul(t.x)).add(Bv.mul(t.y))) };
}

// Cristal con cortina y habitación para vanos sueltos: los del circuito (instancias de 1 x 1, con el hueco ya modelado) y los escaparates y galerías cercanos del mapa,
// que traen en `rasgo` sus medidas (negativas si es una tienda) y, en la segunda cifra, la luz de noche o un número al azar en negativo.
export function materialVidrio(tienda, noche) {
  const suelto = tienda !== undefined, R = attribute('rasgo', 'vec2'), rv = suelto ? null : varying(vec4(mod(abs(R.x), 1024).div(20), floor(abs(R.x).div(1024)).div(20), step(R.x, 0), R.y)), i = float(instanceIndex), ti = suelto ? float(tienda ? 1 : 0) : step(.5, rv.z), a = suelto ? azar(i, float(3), float(1)) : fract(rv.w.mul(7.31).add(20)), b = suelto ? azar(i, float(8), float(2)) : fract(rv.w.mul(23.7).add(40));
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .06 }), e = cameraPosition.sub(positionWorld).normalize(), n0 = cross(dFdx(positionWorld), dFdy(positionWorld)).normalize(), n = n0.mul(sign(dot(n0, e))), Tg = vec3(n.z, 0, n.x.negate()), s = vec2(dot(e, Tg), e.y).negate().div(max(dot(e, n), .06)).clamp(-6, 6), fx = fwidth(uv().x).max(.0005);
  const mide = suelto ? (tienda ? vec2(3, 2.75) : vec2(1.4, 1.9)) : rv.xy, sala = mide.add(vec2(1.6, .8)), p = uv().sub(.5).mul(mide), pv = p.add(s.mul(.12)), cc = vec2(p.x, p.y.add(mix(.1, -.3, ti))), t = min(float(3), min(sala.x.mul(.5).sub(cc.x.mul(sign(s.x))).div(abs(s.x).max(.004)), sala.y.mul(.5).sub(cc.y.mul(sign(s.y))).div(abs(s.y).max(.004)))), q = cc.add(s.mul(t)), alFondo = step(2.999, t), alto = step(sala.y.mul(.49), q.y), bajo = step(q.y, sala.y.mul(-.49));
  const mueble = alFondo.mul(step(q.y, fract(q.x.mul(.8).add(b.mul(7))).mul(.8).sub(.8).add(step(.7, fract(q.x.mul(.37).add(a))).mul(.8)))), cuarto = mix(vec3(.62, .57, .49), vec3(.50, .55, .57), b).mul(mix(mix(.6, 1.05, alto), .35, bajo)).mul(mix(1, .35, mueble)).mul(exp(t.mul(-.42))).mul(.5);
  const tela = select(a.lessThan(.32), float(0), select(a.lessThan(.62), step(b.mul(.45).add(.12).mul(mide.x), abs(pv.x)), float(.85))), pliegue = sin(pv.x.mul(46).add(b.mul(20))).mul(.11).mul(smoothstep(.05, .015, fx.mul(mide.x))).add(.86);
  const tras = mix(mix(cuarto, vec3(.80, .78, .73).mul(pliegue).mul(.55), tela), mix(cuarto.mul(1.25), estantes(q.add(vec2(0, sala.y.mul(.5))), a, fx.mul(mide.x)), alFondo.mul(step(q.y, .45))), ti);
  m.colorNode = tras; if (!suelto) m.emissiveNode = tras.mul(vec3(1.9, 1.25, .66)).mul(max(rv.w, 0)).mul(1.4).mul(noche); m.normalNode = vista(n.add(Tg.mul(a.sub(.5).mul(.06))).add(vec3(0, b.sub(.5).mul(.04), 0))); m.metalnessNode = float(.08); return m;
}
