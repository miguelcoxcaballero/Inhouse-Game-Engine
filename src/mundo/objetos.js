// Objetos escaneados (Poly Haven, CC0) y de otros autores: rocas, matorral, hierba de cuneta, mobiliario. Todo se dibuja con dos mallas por pasada (sólidos y hojas):
// los vértices de todas las piezas viven en una textura y cada «grupo» de K triángulos es una instancia que lee los suyos. Por eso caben cien modelos distintos en dos llamadas.
// El nivel de detalle se elige una vez por desplazamiento del coche; recorte.js pide para cada cámara y cascada la lista de lo que se ve (pasada()).
//
// Añadir una familia: un GLB en recursos/objetos/ con nodos «pieza_L0», «pieza_L1», «pieza_L2» (metros, apoyada en y = 0, mirando a +z), un solo material con su textura, y una línea en FAMILIAS. Nada más.
// Mobiliario de calle: recursos/modelos/calle/catalogo.json manda. Basta con el GLB (nodos id_0, id_1, id_2 y el atlas común) y su entrada en «familias»; aquí no se toca nada. Si repite el nombre de una pieza de FAMILIAS, gana la del catálogo.
// Dónde va en la acera se dice en la tabla ACERA de siembra.js. El choque (ancho, alto, fondo) sale del catálogo.
// Luego se coloca con obj.siembra(clave, [{ p: 'pieza', x, y, z, e: escala, g: giro, t: tono, ch: radio de choque }]) y se retira con obj.quita(clave).
import * as THREE from 'three';
import { Fn, If, attribute, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, float, fwidth, int, ivec2, log2, max, mix, normalize, positionLocal, positionWorld, screenCoordinate, select, sin, smoothstep, sqrt, step, texture, textureLoad, time, varying, vec2, vec3, vec4, vertexIndex, abs } from 'three/tsl';
import { matNodo, mate, ruido, calado } from './base.js';
import { SOL, H } from './cielo.js';
import { escalaObjetos, nivelEstable, nivelCompleto } from './detalle.js';
import { derivadas } from './derivadas.js';
export const FAMILIAS = [ // archivo, y lo que haga falta cambiar: k = lejanía de los niveles, sombra = proyecta sombra lejos
  { f: 'hierba', k: .62 }, { f: 'matorral' }, { f: 'matorral2' }, { f: 'lejos' }, { f: 'rocas' }, { f: 'piedras' }, { f: 'lena' }, { f: 'pena1' }, { f: 'pena2' }, { f: 'pared1' }, { f: 'pared2' },
  { f: 'cajas' }, { f: 'tiestos' }, { f: 'cajones' }, { f: 'bidones' }, { f: 'terraza' }, { f: 'obra' }, { f: 'postes' }, { f: 'valla' }, { f: 'macetas' },
];
const K = 32, AN = 2048, MAX = 12288, NG = 24000, D0 = 13, D1 = 42, D2 = 175, TOPE = 620000; // triángulos por grupo; ancho de las texturas de datos; objetos cerca; grupos por pasada; niveles, en radios de la pieza
const RAIZ = new URL('../../recursos/objetos/', import.meta.url).href, vacia = (w, h, n, t = Float32Array, f = THREE.RGBAFormat, y = THREE.FloatType) => { const o = new THREE.DataTexture(new t(w * h * n), w, h, f, y); o.minFilter = o.magFilter = THREE.NearestFilter; o.generateMipmaps = false; o.needsUpdate = true; return o; };
const CALLE = new URL('../../recursos/modelos/calle/', import.meta.url).href;
const lee = f => async Cargador => { const r = await fetch(CALLE + f.archivo); if (!r.ok) throw new Error(f.archivo + ' ' + r.status); const b = await r.arrayBuffer(), n = new DataView(b).getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))); for (const k of ['images', 'textures', 'samplers', 'extensionsUsed', 'extensionsRequired']) delete j[k]; j.materials = (j.materials || []).map(() => ({ name: 'calle' })); for (const q of j.nodes) q.name = (q.name || '').replace(/_(\d)$/, '_L$1'); let t = JSON.stringify(j); t = new TextEncoder().encode(t); const m = t.length + 3 & ~3, R = new Uint8Array(b, 20 + n), o = new Uint8Array(20 + m + R.length).fill(32), v = new DataView(o.buffer); o.set(new Uint8Array(b, 0, 20)); o.set(t, 20); o.set(R, 20 + m); v.setUint32(8, o.length, true); v.setUint32(12, m, true); return new Cargador().parseAsync(o.buffer, ''); };
const partes = (g, f) => { const L = []; g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; let n = o; while (!/_L\d$/.test(n.name) && n.parent && n.parent !== g.scene) n = n.parent; L.push({ q: { k: .9 }, o, p: f.id, l: +(/_L(\d)$/.exec(n.name)?.[1] || 0), c: 0, hoja: false, f }); }); return L; };
async function catalogo(Cargador) { // un solo material: los tres mapas se bajan una vez y a cada GLB se le quitan los suyos antes de leerlo
  const baja = async f => { const r = await fetch(CALLE + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; }, c = await (await baja('catalogo.json')).json(), img = async f => createImageBitmap(await (await baja(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), T = Promise.all([img(c.mapas.color), img(c.mapas.normal), img(c.mapas.rugosidad)]);
  const F = (await Promise.all(c.familias.filter(f => !f.andar).map(async f => { try { return { f, g: await lee(f)(Cargador) }; } catch (e) { console.warn('objetos: falta ' + f.archivo, e.message); } }))).filter(Boolean); return { F, T: await T, gente: c.familias.filter(f => f.andar) };
}
export class Objetos {
  constructor(escena, cal, familias = FAMILIAS) {
    this.cal = cal; this.kl = cal.lod || 1; this.kd = 1; this.fam = familias; this.piezas = {}; this.zonas = new Map(); this.pasadas = new Map(); this.grupo = new THREE.Group(); this.grupo.name = 'objetos'; if (escena) this.montar(escena); this.ult = [1e9, 1e9]; this.sucio = true; this.ox = this.oz = 0; this.n = 0; this.gente = 0; this.and = []; this.pie = {}; this.listo = false; this.O = vacia(AN / 2, MAX * 3 / (AN / 2), 4);
    this.eX = new Float32Array(MAX * 4); this.gr = [[], []]; // esfera de cada objeto en el mundo y, por material, [objeto, primer grupo, grupos, nivel]
  }
  // El catálogo y las mallas pueden prepararse mientras se carga el mapa.
  // El grupo se inserta en la escena en el mismo orden que el resto del mundo.
  montar(escena) {
    this.escena = escena;
    escena.add(this.grupo);
    return this;
  }
  async carga() { // descarga, junta la geometría en texturas y las imágenes en capas
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), kP = catalogo(GLTFLoader).catch(e => { console.warn('objetos: sin mobiliario de calle', e.message); return { F: [] }; }), L = await Promise.all(this.fam.map(async q => { try { return { q, g: await new GLTFLoader().loadAsync(RAIZ + q.f + '.glb') }; } catch (e) { console.warn('objetos: falta ' + q.f, e.message); } })).then(L => L.filter(Boolean)); // una familia que falte no estropea las demás
    let nc = 0, nv = 0, ni = 0; const P = []; for (const { q, g } of L) { const C = new Map(); g.scene.updateMatrixWorld(true); g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; if (!C.has(m)) { C.set(m, nc); nc += m.emissiveMap ? 2 : 1; } let n = o; while (!/_L\d$/.test(n.name) && n.parent && n.parent !== g.scene) n = n.parent; const [, p, l] = /^(.*?)(?:_L(\d))?$/.exec(n.name); P.push({ q, o, p, l: +(l || 0), c: C.get(m), hoja: m.alphaTest > 0 || m.transparent }); }); q.C = C; }
    const kC = await kP, cu = new Map(), dela = new Set(kC.F.map(({ f }) => f.id)); for (let i = P.length; i--;) if (dela.has(P[i].p)) P.splice(i, 1);
    for (const { f, g } of kC.F) for (const q of partes(g, f)) { const u = q.o.geometry.attributes.uv; for (let i = 0; i < u.count; i++) { const k = (u.getX(i) > .5) + (u.getY(i) > .5) * 2; if (!cu.has(k)) cu.set(k, nc++); } q.cu = cu; P.push(q); } // el atlas de 2048 se parte en cuartos: una capa por cuarto usado
    try { P.push(...derivadas(P)); } catch (e) { console.warn('objetos: sin piezas montadas', e.message); }
    // imágenes: color y opacidad a 1024; normal y rugosidad a 512
    const N = 1024, H = 512, col = new Uint8Array(N * N * 4 * nc), nor = new Uint8Array(H * H * 4 * nc), lz = new OffscreenCanvas(N, N), cx = lz.getContext('2d', { willReadFrequently: true }), px = (t, n) => { cx.clearRect(0, 0, n, n); cx.drawImage(t.image, 0, 0, n, n); return cx.getImageData(0, 0, n, n).data; };
    for (const { q } of L) for (const [m, c] of q.C) { for (const [k, t] of [[0, m.map], [1, m.emissiveMap]]) { if (!t) { if (!k) col.fill(170, c * N * N * 4, (c + 1) * N * N * 4); continue; } col.set(px(t, N), (c + k) * N * N * 4); } if (m.aoMap) { const a = px(m.aoMap, N); for (let i = 0, o = c * N * N * 4 + 3; i < N * N; i++) { col[o + i * 4] = a[i * 4]; if (m.emissiveMap) col[o + (N * N + i) * 4] = a[i * 4]; } } const b = m.normalMap ? px(m.normalMap, H) : null, r = !m.name.match(/roca|hoja|cosa/) && m.roughnessMap ? px(m.roughnessMap, H) : null; for (let k = 0; k < (m.emissiveMap ? 2 : 1); k++) for (let i = 0, o = (c + k) * H * H * 4; i < H * H; i++, o += 4) { nor[o] = b ? b[i * 4] : 128; nor[o + 1] = b ? b[i * 4 + 1] : 128; nor[o + 2] = r ? r[i * 4 + 1] : m.name.match(/roca|hoja|cosa/) ? b[i * 4 + 2] : (m.roughness ?? .8) * 255; nor[o + 3] = 255; } await new Promise(r => setTimeout(r, 0)); }
    for (const [k, c] of cu) { const cuarto = (t, n) => { const w = t.width / 2; cx.clearRect(0, 0, n, n); cx.drawImage(t, (k & 1) * w, (k >> 1) * w, w, w, 0, 0, n, n); return cx.getImageData(0, 0, n, n).data; }; col.set(cuarto(kC.T[0], N), c * N * N * 4); const a = cuarto(kC.T[1], H).slice(), b = cuarto(kC.T[2], H); for (let i = 0, o = c * H * H * 4; i < H * H * 4; i += 4) { nor[o + i] = a[i]; nor[o + i + 1] = a[i + 1]; nor[o + i + 2] = b[i + 1]; nor[o + i + 3] = 255; } await new Promise(r => setTimeout(r, 0)); }
    const capas = (d, n, srgb) => { const t = new THREE.DataArrayTexture(d, n, n, nc); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = this.cal.aniso || 4; t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; /* ya está en la gráfica: la copia de JavaScript (140 MB) sobra */ t.needsUpdate = true; return t; }; this.col = capas(col, N, true); this.nor = capas(nor, H, false); this.capas = nc;
    // geometría: dos téxeles por vértice y una lista de índices rellenada hasta múltiplos de K triángulos
    for (const q of P) { const g = q.o.geometry, n = g.attributes.position.count, m = (g.index ? g.index.count : n) / 3; q.v0 = nv; nv += n; q.i0 = ni; q.gr = Math.ceil(m / K); ni += q.gr * K * 3; }
    const an = this.gente && cu.size === 4 ? kC.gente || [] : []; for (const f of an) { f.v0 = nv; f.i0 = ni; nv += f.vertices.reduce((a, b) => a + b, 0); for (const m of f.triangulos) ni += Math.ceil(m / K) * K * 3; } // hueco para la gente, que se baja al llegar a una ciudad: ni texturas ni material nuevos
    const V = vacia(AN, Math.ceil(nv * 2 / AN) || 1, 4), I = vacia(AN, Math.ceil(ni / AN) || 1, 1, Uint32Array, THREE.RedIntegerFormat, THREE.UnsignedIntType);
    this.V = V; this.I = I; this.tri = ni / 3; for (const q of P) this.mete(q);
    for (const p of Object.values(this.piezas)) { p.k = p.n[0] === undefined ? 1 : p.k; for (let l = 0; l < 3; l++) p.n[l] ||= p.n[l - 1] || p.n[l + 1]; if (p.alto > 2.2 && p.ancho < 2.6 && !p.hoja) p.k *= .5; /* báculos y postes: altos pero finos */ } if (an.length) { let h = 0; for (const f of an) { f.andar.fila = h; h += f.andar.alto; } this.Ta = vacia(1024, h, 4, Uint8Array, THREE.RGBAFormat, THREE.UnsignedByteType); this.Pe = vacia(64, 3, 4); this.fg = an; this.cu = cu; } this.materiales(); this.listo = true; this.sucio = true; return this;
  }
  // Peatones: la marcha de cada familia (24 posturas y una de reposo: desplazamiento y normal de cada vértice) va apilada en una textura de bytes, y dónde está cada persona en otra de gente × 3 que se sube en cada fotograma
  async trae() { // baja a la gente (unos 13 MB), una familia detrás de otra, y la mete en el hueco reservado
    if (!this.fg || this.trayendo) return; this.trayendo = true; const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), D = this.Ta.image.data, ya = [];
    for (const f of this.fg) try { const a = f.andar, [g, bin] = await Promise.all([lee(f)(GLTFLoader), fetch(CALLE + a.archivo).then(async r => { if (!r.ok) throw new Error(a.archivo + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); })]), L = partes(g, f); let nv = f.v0, ni = f.i0; for (const q of L) { const G = q.o.geometry, n = G.attributes.position.count, m = G.index.count / 3; q.cu = this.cu; q.v0 = nv; nv += n; q.i0 = ni; q.gr = Math.ceil(m / K); ni += q.gr * K * 3; if (n !== f.vertices[q.l] || m !== f.triangulos[q.l]) throw new Error('no cuadra con el catálogo'); }
      const b = L.map(q => q.o.geometry.attributes._andar ? q.v0 - q.o.geometry.attributes._andar.getX(0) : NaN); if (bin.length !== a.bytes || a.bytes !== a.ancho * a.alto * 4 || a.ancho !== 1024 || a.quieto !== a.fotogramas || L.length !== 3 || b.some(x => x !== b[0]) || nv - f.v0 !== a.vertices) throw new Error('marcha incompatible');
      a.v0 = b[0]; for (const q of L) { this.mete(q); await new Promise(r => setTimeout(r, 0)); } D.set(bin, a.fila * 4096); const p = this.piezas[f.id]; p.k = .9; ya.push([p, a]); } catch (e) { delete this.piezas[f.id]; console.warn('objetos: sin ' + f.id, e.message); }
    if (!ya.length) return; this.V.needsUpdate = this.I.needsUpdate = this.Ta.needsUpdate = true; for (const [p, a] of ya) { p.anda = a; p.ch = 0; } this.hayGente = true; this.sucio = true;
  }
  mete(q) { // una malla a las texturas, en el sitio que ya tiene asignado
    const v = this.V.image.data, ix = this.I.image.data, a = new THREE.Vector3(), b = new THREE.Vector3(), nm = new THREE.Matrix3(), g = q.o.geometry, A = g.attributes, n = A.position.count, M = q.o.matrixWorld; nm.getNormalMatrix(M); let r = 0, y0 = 1e9, y1 = -1e9; const est = !A.color || q.cu, modo = q.hoja ? 1 : /roca/.test(q.o.material.name) ? 0 : .5; for (let i = 0; i < n; i++) { a.fromBufferAttribute(A.position, i).applyMatrix4(M); b.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); const o = (q.v0 + i) * 8, w = x => Math.round((x * .5 + .5) * 255); v[o] = a.x; v[o + 1] = a.y; v[o + 2] = a.z; v[o + 3] = w(b.x) * 65536 + w(b.y) * 256 + w(b.z); const ao = est ? 1 : A.color.getX(i), s = est ? 0 : A.color.getY(i); v[o + 4] = A.uv ? A.uv.getX(i) : 0; v[o + 5] = A.uv ? A.uv.getY(i) : 0; v[o + 6] = Math.round(ao * 255) * 65536 + Math.round(s * 255) * 256 + q.c; v[o + 7] = modo; if (q.cu) { const U = v[o + 4], W = v[o + 5], a = +(U > .5), b = +(W > .5), t = k => Math.round(Math.sqrt(Math.min(1, Math.max(0, A.color ? A.color.getComponent(i, k) : 1))) * 255); v[o + 4] = U * 2 - a; v[o + 5] = W * 2 - b; v[o + 6] = 255 * 65536 + (A._andar ? Math.round(A._andar.getY(i) * 255) * 256 : 0) /* ropa que admite tono */ + q.cu.get(a + b * 2); v[o + 7] = -1 - (t(0) * 65536 + t(1) * 256 + t(2)); /* color del vértice, en raíz para no perder los oscuros */ } r = Math.max(r, Math.hypot(a.x, a.z)); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); }
      const m = g.index ? g.index.count : n; for (let i = 0; i < q.gr * K * 3; i++) ix[q.i0 + i] = q.v0 + (i < m ? g.index ? g.index.getX(i) : i : 0); const p = this.piezas[q.p] ||= { n: [], hoja: q.hoja, k: q.q.k || 1, r: 0, cy: 0, alto: 0, ancho: 0 }; if (q.f?.choque) p.ch = (q.f.choque[0] + q.f.choque[2]) / 4; p.n[q.l] ||= []; p.n[q.l].push([q.i0 / 3 / K, q.gr]); if (q.l === 0 || !p.r) { p.r = Math.hypot(r, (y1 - y0) / 2); p.cy = (y0 + y1) / 2; p.alto = y1; p.ancho = r; } g.dispose();
  }
  camina(p) { // en cada fotograma: sitio, giro y postura de cada persona, y su nivel de detalle
    if (!this.Pe || !this.nand) return; const D = this.Pe.image.data, E = this.eX, G = this.gr[0], kl = this.kl * this.kd, W = 64 * 4; for (let i = 0; i < this.nand; i++) { const o = this.and[i], P = this.piezas[o.p], a = i * 4; if (!o.vivo || !P?.anda) { E[a + 3] = -1; continue; } const x = o.x - this.ox, z = o.z - this.oz, R = P.r * o.e, d = Math.hypot(x - p.x, o.y - p.y, z - p.z) / (R * P.k * kl), n = P.anda; E[a] = x; E[a + 1] = o.y + P.cy * o.e; E[a + 2] = z; E[a + 3] = R; G[i * 3 + 1] = P; G[i * 3 + 2] = d < D0 ? 0 : d < D1 ? 1 : 2;
      D[a] = x; D[a + 1] = o.y; D[a + 2] = z; D[a + 3] = o.f; D[W + a] = Math.sin(o.g); D[W + a + 1] = Math.cos(o.g); D[W + a + 2] = o.anda && !(o.va < .06) ? o.e : -o.e; D[W + a + 3] = n.rango; D[2 * W + a] = n.fila * 1024; D[2 * W + a + 1] = n.vertices; D[2 * W + a + 2] = n.v0; D[2 * W + a + 3] = n.fotogramas; } this.Pe.needsUpdate = true;
  }
  materiales() {
    const { V, I, O, col, nor, Ta, Pe } = this, lee = (t, i, w) => textureLoad(t, ivec2(i.mod(int(w)), i.div(int(w)))), aO = attribute('aO', 'vec2'), vi = int(aO.y).mul(int(K * 3)).add(int(vertexIndex)), id = int(lee(I, vi, AN).x).toVar(), Aq = lee(V, id.mul(int(2)), AN).toVar(), B = lee(V, id.mul(int(2)).add(int(1)), AN).toVar(), oi = int(aO.x).mul(int(3)), o0 = lee(O, oi, AN / 2).toVar(), q = lee(O, oi.add(int(1)), AN / 2).toVar(), o2 = lee(O, oi.add(int(2)), AN / 2).toVar(), persona = o2.w.lessThan(-.5);
    const A = !Ta ? Aq : Fn(() => { const r = Aq.toVar(); If(persona, () => { // o2.w = -(ranura + 1): el vértice sale ya en su sitio del mundo, con la normal en el mismo formato que V
      const s = int(o2.w.negate().sub(.5)), p0 = textureLoad(Pe, ivec2(s, int(0))).toVar(), p1 = textureLoad(Pe, ivec2(s, int(1))).toVar(), p2 = textureLoad(Pe, ivec2(s, int(2))).toVar(), ix = id.sub(int(p2.z)), va = p1.z.greaterThan(0), f = p0.w.mul(p2.w).toVar(), F0 = select(va, f.floor(), p2.w), F1 = select(va, f.floor().add(1).mod(p2.w), p2.w), t = f.fract(), tx = i => textureLoad(Ta, ivec2(i.mod(int(1024)), i.div(int(1024))));
      const cuadro = m => { const b = int(m).mul(int(p2.y)).add(ix).mul(int(2)).add(int(p2.x)).toVar(), a = tx(b).toVar(), c = tx(b.add(int(1))).toVar(), o = vec2(a.w, c.w).mul(2).sub(1).toVar(), z = float(1).sub(abs(o.x)).sub(abs(o.y)).toVar(), n = z.negate().max(0); return [a.xyz.mul(256).add(c.xyz).div(257).mul(2).sub(1).mul(p1.w), vec3(o.x.add(select(o.x.greaterThanEqual(0), n.negate(), n)), o.y.add(select(o.y.greaterThanEqual(0), n.negate(), n)), z).normalize()]; };
      const [a, u] = cuadro(F0), [b, w] = cuadro(F1), P = Aq.xyz.add(mix(a, b, t)).mul(abs(p1.z)).toVar(), N = mix(u, w, t).normalize().toVar(), rot = v => vec3(v.x.mul(p1.y).add(v.z.mul(p1.x)), v.y, v.z.mul(p1.y).sub(v.x.mul(p1.x))), M = rot(N).mul(.5).add(.5).mul(255).add(.5).floor().toVar(); r.assign(vec4(rot(P).add(p0.xyz), M.x.mul(65536).add(M.y.mul(256)).add(M.z))); }); return r; })().toVar();
    const gira = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2)), bytes = x => vec3(x.div(65536).floor(), x.div(256).floor().mod(256), x.mod(256)); const nl = bytes(A.w).div(127.5).sub(1), e = bytes(B.z), pw = gira(q, A.xyz.mul(o0.w)).add(o0.xyz);
    // La capa del atlas es entera. Con algunos controladores WebGL, sumar .5
    // y convertir a entero elegía una capa vecina en píxeles de la misma cara.
    const vN = varying(gira(q, nl)), vUV = varying(B.xy), pint = step(B.w, -.5), tv = bytes(max(B.w.negate().sub(1), 0)).div(255), vE = varying(vec4(e.x.div(255), e.y.div(255), e.z.add(o2.w.max(0)), mix(B.w, float(.5), pint))), vT = varying(mix(vec3(1), o2.rgb, select(persona, e.y.div(255), float(1))).mul(mix(vec3(1), tv.mul(tv), pint))), vQ = varying(q), vY = varying(A.y.mul(o0.w)), capa = int(vE.z.round()), S = vec3(SOL.x, SOL.y, SOL.z), N0 = vN.normalize(), luz = V => V, cv = n => cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();
    const c = texture(col, vUV).depth(capa), n = texture(nor, vUV).depth(capa), r = ruido(positionWorld.xz.div(7.3)), r2 = ruido(positionWorld.xz.div(41));
    { // sólidos: rocas con la normal del escaneo en espacio de objeto; cosas con normal tangente sacada de las derivadas
      const m = this.mS = matNodo(); m.positionNode = pw; const oc = n.xy.mul(2).sub(1), oz = float(1).sub(abs(oc.x)).sub(abs(oc.y)), t = oz.negate().max(0), on = vec3(oc.x.add(select(oc.x.greaterThanEqual(0), t.negate(), t)), oc.y.add(select(oc.y.greaterThanEqual(0), t.negate(), t)), oz).normalize(), Nr = gira(vQ, on);
      const p1 = dFdx(positionWorld), p2 = dFdy(positionWorld), u1 = dFdx(vUV), u2 = dFdy(vUV), a1 = cross(p2, N0), a2 = cross(N0, p1), T = a1.mul(u1.x).add(a2.mul(u2.x)), Bt = a1.mul(u1.y).add(a2.mul(u2.y)), es = max(dot(T, T), dot(Bt, Bt)).max(1e-12).inverseSqrt(), x = n.xy.mul(2).sub(1), Nc = N0.add(T.mul(es).mul(x.x)).sub(Bt.mul(es).mul(x.y)).normalize(), roca = step(vE.w, .25), Nw = mix(Nc, Nr, roca).normalize();
      const pie = smoothstep(.28, 0, vY.add(r.r.mul(.16))).mul(roca), li = r2.g.mul(.35).add(r.b.mul(.65)), mus = smoothstep(.62, .80, li).mul(smoothstep(.2, .8, Nw.y)).mul(roca).mul(.35); let k = c.rgb.mul(vT).mul(vE.x.mul(.6).add(.4)); k = mix(k, k.mul(vec3(.62, .53, .42)), pie.mul(.6)); k = mix(k, vec3(.20, .17, .06), mus); m.colorNode = k; m.roughnessNode = n.z.mul(.8).add(.2); m.normalNode = cv(Nw); m.aoNode = vE.x;
    }
    { // hojas: se recortan por la opacidad, dejan pasar la luz y se mueven con el viento
      const m = this.mH = mate(matNodo({ side: THREE.DoubleSide, alphaTest: .42 }), .02); m.alphaToCoverage = this.cal.msaa > 0; const f = o0.x.mul(.7).add(o0.z.mul(.9)).add(A.x.mul(3)); m.positionNode = pw.add(vec3(sin(time.mul(1.7).add(f)), 0, sin(time.mul(1.3).add(f.mul(.8)))).mul(e.y.div(255)).mul(o0.w).mul(.035));
      const d = fwidth(vUV.mul(1024)), l = log2(max(max(d.x, d.y), 1)); m.opacityNode = c.a.mul(l.mul(.30).add(1)); m.maskShadowNode = calado(c.a); const V = positionWorld.sub(cameraPosition).normalize(), N = N0.add(vec3(n.x.sub(.5), n.y.sub(.5).mul(.6), n.x.sub(n.y).mul(.6)).mul(.9)).normalize(), k0 = c.rgb.mul(vT), cl = dot(k0, vec3(.21, .72, .07)).max(.004), k = k0.mul(float(.085).div(cl).clamp(1, 3)) /* ninguna hoja refleja menos del 8 %: varios escaneos vienen casi negros */.mul(vE.x.mul(.65).add(.35)).mul(r.r.mul(.35).add(.82));
      m.colorNode = k; m.roughnessNode = float(.72); const tr = dot(N, S).negate().max(0).mul(.30).add(dot(V, S).max(0).pow(5).mul(.28)); m.emissiveNode = k.mul(vec3(1.2, 1.2, .5)).mul(tr).mul(vE.x).mul(.7).add(k.mul(vec3(.55, .58, .58)).mul(vE.x.mul(.6).add(.4)).mul(H.solV[1] / 14.5)); /* luz que rebota entre las hojas: sin ella el matorral a contraluz sale negro */ m.normalNode = cv(N);
    }
  }
  siembra(k, L) { // objetos fijos de una zona, en metros del mapa. Quien pide una pieza que no existe se queda sin ella, sin romper nada
    let x = 0, z = 0; for (const o of L) { x += o.x; z += o.z; if (o.ch === undefined && this.piezas[o.p]?.ch) o.ch = this.piezas[o.p].ch * (o.e || 1); } const n = L.length || 1; x /= n; z /= n; let r = 0; for (const o of L) r = Math.max(r, Math.hypot(o.x - x, o.z - z)); this.zonas.set(k, { x, z, r, L }); this.sucio = true; return this;
  }
  quita(k) { if (this.zonas.delete(k)) this.sucio = true; }
  cerca(x, z, d) { const O = []; for (const q of this.zonas.values()) if (Math.hypot(q.x - x, q.z - z) < q.r + d) for (const o of q.L) { const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz > d * d) continue; const P = this.piezas[o.p]; if (P && P.alto > .3 && !/^(cable|aire|valla|baculo)/.test(o.p)) O.push({ x: o.x, z: o.z, m: (Math.min(1.3, P.ch || P.ancho * .7) * (o.e || 1) + .28) ** 2 }); } return O; } // lo que estorba al andar
  actualizar(p, ox = 0, oz = 0) { // una vez por fotograma; solo trabaja al moverse 2,5 m o cambiar la siembra
    if (!this.listo) return;
    const X = p.x + ox, Z = p.z + oz;
    const avance = Math.hypot(X - this.ult[0], Z - this.ult[1]);
    if (!this.sucio && this.ox === ox && this.oz === oz && avance < 2.5) return;
    this.sucio = false;
    if (avance >= 2.5) {
      let total = 0;
      for (const q of this.pasadas.values()) for (const o of q) total += o.geometry.instanceCount * K;
      this.kd = escalaObjetos(this.kd, total, TOPE, avance);
      this.ult = [X, Z];
    }
    this.ox = ox;
    this.oz = oz;
    const C = []; for (const z of this.zonas.values()) { const d = Math.hypot(z.x - X, z.z - Z) - z.r; if (d < 420) C.push([d, z]); } C.sort((a, b) => a[0] - b[0]); const D = this.O.image.data, E = this.eX, G = this.gr; G[0].length = G[1].length = 0; let n = 0; const kl = this.kl * this.kd, U = this.duros = [];
    if (this.Pe) for (this.nand = Math.min(64, this.and.length); n < this.nand; n++) { const o = this.and[n], a = n * 12; D.fill(0, a, a + 12); D[a + 3] = D[a + 7] = 1; D[a + 8] = o.t[0]; D[a + 9] = o.t[1]; D[a + 10] = o.t[2]; D[a + 11] = -1 - n; E[n * 4 + 3] = -1; G[0].push(n, null, 2); } // la gente ocupa siempre los primeros puestos
    for (const [, z] of C) for (const o of z.L) { const P = this.piezas[o.p]; if (!P) continue; const e = o.e || 1, dx = o.x - X, dz = o.z - Z; if (o.ch && dx * dx + dz * dz < 200) U.push(o);
      const R = P.r * e;
      const d = Math.sqrt(dx * dx + dz * dz + (o.y - p.y) ** 2) / (R * P.k * kl);
      // Mantener los umbrales iniciales cuando nos acercamos. Al alejarnos,
      // dar margen para no intercambiar las dos mallas en cada sacudida.
      const l = nivelEstable(d, D0, D1, o.nivelMalla, D2, true);
      if (l === 3) {
        if (o.nivelMalla !== undefined) o.nivelMalla = 3;
        continue;
      }
      if (n >= MAX) break;
      o.nivelMalla = l;
      const a = n * 12, g = o.g || 0, ix = (o.ix || 0) / 2, iz = (o.iz || 0) / 2; D[a] = o.x - ox; D[a + 1] = o.y; D[a + 2] = o.z - oz; D[a + 3] = e; const s = Math.sin(g / 2), c = Math.cos(g / 2), W = 1 / Math.hypot(1, ix, iz); /* giro sobre sí y luego inclinación hacia (ix, iz) */ D[a + 4] = W * (iz * c + ix * s); D[a + 5] = W * s; D[a + 6] = W * (iz * s - ix * c); D[a + 7] = W * c; const t = o.t; if (typeof t === 'object') { D[a + 8] = t[0]; D[a + 9] = t[1]; D[a + 10] = t[2]; } else D[a + 8] = D[a + 9] = D[a + 10] = t || 1; D[a + 11] = o.seca ? 1 : 0; E[n * 4] = o.x - ox; E[n * 4 + 1] = o.y + P.cy * e; E[n * 4 + 2] = o.z - oz; E[n * 4 + 3] = R; G[P.hoja ? 1 : 0].push(n, P, l); n++; }
    this.n = n; if (n) this.O.needsUpdate = true;
  }
  choca(c, ox = 0, oz = 0) { // rocas, postes y muebles pesados: cada uno es un cilindro contra tres círculos del coche
    const X = c.x + ox, Z = c.z + oz, co = Math.cos(c.yaw), s = Math.sin(c.yaw); for (const o of this.duros || []) { const dx = X - o.x, dz = Z - o.z; if (dx * dx + dz * dz > 20 || Math.abs(o.y - c.y) > 2.5) continue; for (const a of [1.32, 0, -1.32]) { const x = dx + co * a, z = dz + s * a, d = Math.hypot(x, z), R = .85 + o.ch; if (d < R && d > 1e-4) { c.x += x / d * (R - d); c.z += z / d * (R - d); c.impulso(x / d, z / d, .1, .2); return; } } }
  }
  malla(k) { // las dos mallas de una cámara, con su propia lista
    let q = this.pasadas.get(k); if (q) return q; q = [this.mS, this.mH].map((m, i) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(K * 9).fill(1), 3)); const a = new THREE.InstancedBufferAttribute(new Float32Array(NG * 2 / (i ? 1 : 2)), 2); g.setAttribute('aO', a); g.instanceCount = 0; const o = new THREE.Mesh(g, m); o.name = 'objetos'; o.frustumCulled = false; o.visible = false; o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; this.grupo.add(o); return o; }); this.pasadas.set(k, q); return q;
  }
  // tipo: 0 vista principal, 1 previa (solo sólidos cercanos), 2 espejos y cámaras, 3.. cascadas de sombra. pon(objeto, clave, valor) lo deshace recorte.js al acabar
  pasada(cam, ve, tipo, pon) {
    if (!this.listo) return; const E = this.eX, M = this.malla(cam); for (const q of this.pasadas.values()) if (q !== M) for (const o of q) pon(o, 'visible', false); for (let i = 0; i < 2; i++) { if (i && (tipo === 1 || tipo >= 5)) continue; const o = M[i], at = o.geometry.attributes.aO, A = at.array, G = this.gr[i], tope = A.length / 2; let n = 0;
      for (let j = 0; j < G.length; j += 3) { const k = G[j], P = G[j + 1]; let l = G[j + 2]; const R = E[k * 4 + 3]; if (R < 0 || tipo >= 3 && P.anda && Math.hypot(E[k * 4] + this.ox - this.ult[0], E[k * 4 + 2] + this.oz - this.ult[1]) > 40 /* sin sombra a partir de 40 m */ || tipo === 1 && l || tipo >= 4 && R < .4 || tipo >= 5 && R < 1 || tipo === 3 && l === 2) continue; if (!ve(E[k * 4], E[k * 4 + 1], E[k * 4 + 2], R)) continue; if (tipo >= 2) l = Math.min(2, l + 1); if (tipo >= 4) l = 2; else if (tipo === 3 && i === 0) l = Math.max(l, 1);
        l = nivelCompleto(P.n, l, tope - n);
        if (l === 3) continue;
        for (const [g, m] of P.n[l]) for (let q = 0; q < m; q++) {
          A[n * 2] = k; A[n * 2 + 1] = g + q; n++;
        }
        if (n === tope) break;
      }
      o.geometry.instanceCount = n; if (n) { at.clearUpdateRanges(); at.addUpdateRange(0, n * 2); at.needsUpdate = true; pon(o, 'visible', true); } }
  }
}
