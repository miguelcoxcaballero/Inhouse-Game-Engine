// Texturas compartidas y ayudas de sombreado (TSL).
import * as THREE from 'three';
import { texture, vec2, vec3, vec4, float, mix, clamp, cameraViewMatrix, normalWorldGeometry, positionWorld, fwidth, min, max, abs, specularColor, specularColorBlended, specularF90, interleavedGradientNoise, screenCoordinate } from 'three/tsl';
import { makeNoise } from '../util.js';

// Capas de 1K que se quedan como estaban: máscaras de desgaste, copas y matas vistas desde arriba, cortezas.
const NOMBRES = ['monte', 'corteza', 'corteza_palmera', 'persiana', 'corteza_platano', 'desgaste', 'copas', 'matas'];
// Escaneados de 2K en recursos/tex2 (ver tex-obrero.js). El orden es el de carga: primero lo que se pisa. medias: color medio lineal y rugosidad, que es lo que se ve hasta que llega la capa.
export const FINAS = /*medias*/{ asfalto: [0.24, 0.226, 0.213, 0.524], asfalto_viejo: [0.114, 0.113, 0.1, 0.528], asfalto_grieta: [0.153, 0.153, 0.135, 0.67], acera: [0.188, 0.181, 0.163, 0.827], calcas: [0.05, 0.05, 0.05, 0], hormigon: [0.108, 0.083, 0.061, 0.822], tierra: [0.315, 0.186, 0.087, 0.812], seca: [0.082, 0.049, 0.009, 0.808], hierba: [0.158, 0.12, 0.049, 0.685], ladrillo: [0.277, 0.138, 0.085, 0.923], mamposteria: [0.421, 0.304, 0.185, 0.789], panot: [0.176, 0.17, 0.153, 0.817], terrazo: [0.285, 0.268, 0.24, 0.631], baldosa: [0.205, 0.138, 0.085, 0.77], zahorra: [0.418, 0.338, 0.239, 0.967], grava: [0.423, 0.404, 0.347, 0.473], encofrado: [0.33, 0.315, 0.285, 0.857], hormigon_sucio: [0.3, 0.29, 0.265, 0.863], adoquin: [0.17, 0.165, 0.155, 0.897], sillar: [0.371, 0.281, 0.174, 0.506], teja: [0.31, 0.087, 0.027, 0.915], revoco: [0.261, 0.189, 0.075, 0.919], estuco: [0.684, 0.651, 0.627, 0.881], ladrillo_claro: [0.402, 0.277, 0.174, 0.932], desconchado: [0.324, 0.215, 0.105, 0.856], tierra_roja: [0.275, 0.153, 0.073, 0.788], roca: [0.232, 0.146, 0.084, 0.818] }/*fin*/;
export const T = {};
// Todos los materiales van en matrices de texturas: WebGPU solo admite 16 texturas por etapa.
export async function cargarTexturas(avance = () => { }, soloCielo = false, aniso = 8, { render = null, lado = 2048, espera = 5 } = {}) {
  const base = new URL('../../recursos/tex/', import.meta.url).href, L = new THREE.TextureLoader().setPath(base), N = 1024, capas = NOMBRES.length; let n = 0; const total = capas + 3 + (soloCielo ? 0 : espera), ok = v => { avance(Math.min(1, ++n / total)); return v; };
  const finas = soloCielo ? null : cargarFinas(render, lado, aniso, ok, espera);
  const col = new Uint8Array(N * N * 4 * capas), nr = new Uint8Array(N * N * 4 * capas); T.capa = Object.fromEntries(NOMBRES.map((k, i) => [k, i]));
  const px = async f => { const b = await createImageBitmap(await (await fetch(base + f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' }); const c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, N, N); b.close(); return g.getImageData(0, 0, N, N).data; };
  const uno = async (k, i) => { const [c, m, r] = await Promise.all([px(k + '_c.webp'), px(k + '_n.webp'), px(k + '_r.webp')]), o = i * N * N * 4; col.set(c, o); for (let j = 0; j < N * N * 4; j += 4) { nr[o + j] = m[j]; nr[o + j + 1] = m[j + 1]; nr[o + j + 2] = r[j + 1]; nr[o + j + 3] = r[j]; if (k === 'copas' || k === 'matas') col[o + j + 3] = r[j + 2]; /* dónde hay planta */ } ok(); };
  const cola = soloCielo ? [] : NOMBRES.map((k, i) => [k, i]), obrero = async () => { while (cola.length) await uno(...cola.shift()); }; const mat = (d, srgb) => { const t = new THREE.DataArrayTexture(d, N, N, capas); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  await Promise.all([finas, obrero(), obrero(), obrero(), obrero(), L.loadAsync('follaje.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; T.follaje = ok(t); }), L.loadAsync('follaje_n.webp').then(t => { t.anisotropy = 4; T.follajeN = ok(t); }), L.loadAsync('cielo.jpg').then(t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; T.cielo = ok(t); })]);
  T.color = mat(col, true); T.normal = mat(nr, false); T.ruido = texRuido();
}
// Matrices de 2K comprimidas (BC) o, si la gráfica no las admite, de 1K sin comprimir. Arrancan con el color medio de cada capa y se van llenando; la promesa acaba con las 'espera' primeras y T.listas con todas.
function cargarFinas(render, lado, aniso, ok, espera) {
  const b = render?.backend, g = b?.gl, bc = b ? g ? ['WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb', 'EXT_texture_compression_rgtc'].every(e => g.getExtension(e)) : render.hasFeature('texture-compression-bc') : false, N = bc ? lado : Math.min(lado, 1024), K = Object.keys(FINAS), D = K.length, s8 = v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); T.fina = Object.fromEntries(K.map((k, i) => [k, i])); T.bc = bc;
  const crea = (n, form, by, srgb, medio) => { // by: octetos por bloque de 4 x 4 (o por téxel sin comprimir)
    const mip = []; for (let m = n; m >= 1; m >>= 1) { const c = bc ? Math.max(1, m >> 2) ** 2 : m * m, d = new Uint8Array(c * by * D), w = new Uint32Array(d.buffer), p = c * by / 4; for (let i = 0; i < D; i++) { const v = medio(FINAS[K[i]]), q = v.length; for (let j = 0, o = i * p; j < p; j++) w[o + j] = v[j % q]; } mip.push({ data: d, width: m, height: m }); if (!bc) break; }
    const t = bc ? new THREE.CompressedArrayTexture(mip, n, n, D, form, THREE.UnsignedByteType) : new THREE.DataArrayTexture(mip[0].data, n, n, D); if (!bc) { t.format = THREE.RGBAFormat; t.generateMipmaps = true; } t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; t.onUpdate = () => { t.lista = true; }; t.needsUpdate = true; return t; };
  const c565 = m => { const [r, g, b] = m.map(s8); return (r * 31 / 255 + .5 | 0) << 11 | (g * 63 / 255 + .5 | 0) << 5 | (b * 31 / 255 + .5 | 0); }, rep = (a, z) => a | a << 8 | z << 16 | z << 24;
  if (bc) { T.fc = crea(N, THREE.RGBA_S3TC_DXT5_Format, 16, true, m => { const a = Math.round(m[3] * 255), c = c565(m); return [a | a << 8, 0, (c | c << 16) >>> 0, 0]; }); T.fn = crea(N, THREE.RED_GREEN_RGTC2_Format, 16, false, () => [128 | 128 << 8, 0]); T.fh = crea(N >> 1, THREE.RED_RGTC1_Format, 8, false, () => [128 | 128 << 8, 0]); }
  else { T.fc = crea(N, 0, 4, true, m => [(s8(m[0]) | s8(m[1]) << 8 | s8(m[2]) << 16 | Math.round(m[3] * 255) << 24) >>> 0]); T.fn = crea(N, 0, 4, false, () => [0xff808080]); }
  if (bc) for (const t of [T.fc, T.fn, T.fh]) { render.initTexture(t); for (const m of t.mipmaps) m.data = new Uint8Array(0); } // ya están en la gráfica: la copia de la memoria principal (150 MB cada una) se suelta
  const mete = (t, i, d) => { if (!bc) { const p = d.length; t.image.data.set(d, i * p); if (t.lista) t.addLayerUpdate(i); t.needsUpdate = true; return; }
    const by = t === T.fh ? 8 : 16, e = b.get(t); if (g) b.state.bindTexture(g.TEXTURE_2D_ARRAY, e.textureGPU); let o = 0; t.mipmaps.forEach(({ width: m }, l) => { const w = Math.max(1, m >> 2), n = w * w * by, q = d.subarray(o, o + n); o += n; if (g) g.compressedTexSubImage3D(g.TEXTURE_2D_ARRAY, l, 0, 0, i, m, m, 1, e.glInternalFormat, q); else b.device.queue.writeTexture({ texture: e.texture, mipLevel: l, origin: { x: 0, y: 0, z: i } }, q, { bytesPerRow: w * by, rowsPerImage: w }, { width: w * 4, height: w * 4, depthOrArrayLayers: 1 }); }); if (g) b.state.unbindTexture(); };
  const base = new URL('../../recursos/tex2/', import.meta.url).href, cola = [...K]; let hechas = 0, subir = Promise.resolve();
  return new Promise(res => { T.listas = new Promise(todas => { const nw = Math.min(D, Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)));
    const fin = () => { hechas++; if (hechas <= espera) ok(); if (hechas === espera) res(); if (hechas === D) todas(); };
    for (let i = 0; i < nw; i++) { const w = new Worker(new URL('./tex-obrero.js', import.meta.url), { type: 'module' }), sig = () => { const k = cola.shift(); if (k) w.postMessage({ k, N, base, bc }); else w.terminate(); }; w.onmessage = ({ data: d }) => { sig(); if (d.error) { console.warn('Textura', d.k, d.error); fin(); return; } subir = subir.then(() => { const j = T.fina[d.k]; mete(T.fc, j, d.c); mete(T.fn, j, d.n); if (d.h) mete(T.fh, j, d.h); fin(); return hechas < espera ? 0 : new Promise(r => setTimeout(r, 40)); }); /* de una en una para que ninguna imagen cargue con dos subidas */ }; w.onerror = e => { console.warn('Texturas:', e.message); fin(); sig(); }; sig(); } }); });
}
function texRuido() { // RGBA: cuatro fbm distintos que casan en los bordes
  const N = 256, d = new Uint8Array(N * N * 4), f = [3, 5, 9, 21];
  for (let k = 0; k < 4; k++) {
    const n = makeNoise(90 + k), v = new Float32Array(N * N); let a = 1e9, b = -1e9; const h = (x, y) => n.fbm(x * f[k] + 31, y * f[k] + 7, 5);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, u = x * x * (3 - 2 * x), w = y * y * (3 - 2 * y); const q = (h(x, y) * (1 - u) + h(x - 1, y) * u) * (1 - w) + (h(x, y - 1) * (1 - u) + h(x - 1, y - 1) * u) * w; v[j * N + i] = q; a = Math.min(a, q); b = Math.max(b, q); }
    for (let i = 0; i < N * N; i++) d[i * 4 + k] = 255 * (v[i] - a) / (b - a);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const ruido = p => texture(T.ruido, p);
// una capa: color, normal tangente (xy), rugosidad/oclusión y, en las de 1K, máscara (a). gx, gy: derivadas explícitas (dentro de una rama)
export const capa = (k, p, nk = 1, gx = null, gy = null) => { const i = T.fina?.[k], lee = (t, i) => { const q = texture(t, p).depth(i); return gx ? q.grad(gx, gy) : q; };
  if (i !== undefined) { const c = lee(T.fc, i), m = lee(T.fn, i).xy.mul(2).sub(1); return { c: c.rgb, a: float(1), n: m.mul(nk), r: c.a, o: float(1).sub(m.dot(m).mul(.6)).max(.4) }; }
  const j = T.capa[k] ?? 0, c = lee(T.color, j), q = lee(T.normal, j); return { c: c.rgb, a: c.a, n: q.xy.mul(2).sub(1).mul(nk), r: q.z, o: q.w }; };
export const altura = (k, p, gx = null, gy = null) => { const q = texture(T.bc ? T.fh : T.fn, p).depth(T.fina[k]), r = gx ? q.grad(gx, gy) : q; return T.bc ? r.x : r.z; };
export const mezcla = (a, b, t) => ({ c: mix(a.c, b.c, t), n: mix(a.n, b.n, t), r: mix(a.r, b.r, t), o: mix(a.o, b.o, t) });
// normal de detalle con base tangente explícita en mundo -> normal en vista
export const normalDetalle = (nxy, Tv, Bv, base = normalWorldGeometry) => { const n = base.add(Tv.mul(nxy.x)).add(Bv.mul(nxy.y)).normalize(); return cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); };
// cobertura de una franja de ancho w centrada en c, con suavizado según el píxel
export const franja = (x, c, w, fw) => clamp(float(w).mul(.5).add(fw.mul(.5)).sub(abs(x.sub(c))).div(fw), 0, min(1, float(w).div(fw)));
export const matNodo = (o = {}) => new THREE.MeshStandardNodeMaterial(o);
// hojas, hierba y suelos: brillan mucho menos de lo que supone el material estándar (si no, el cielo los blanquea a contraluz y de lejos)
// La pasada de sombra de three no mira opacityNode: sin esto cada hoja da la sombra de su cartulina entera. De cerca recorta la hoja; de lejos, donde
// un punto del mapa de sombra abarca muchas, deja pasar la luz en proporción a los huecos.
export const calado = a => a.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(.7).add(.15));
export const mate = (m, f = .016) => { m.setupSpecular = () => { specularColor.assign(vec3(f)); specularColorBlended.assign(vec3(f)); specularF90.assign(f * 12); }; return m; };
export function geo(pos, idx, extra = {}, nor) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1])); if (idx) g.setIndex(idx); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; }
