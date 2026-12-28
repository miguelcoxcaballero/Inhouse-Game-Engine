// Texturas compartidas y ayudas de sombreado (TSL).
import * as THREE from 'three';
import { texture, vec2, vec3, vec4, float, mix, clamp, cameraViewMatrix, normalWorldGeometry, positionWorld, fwidth, min, max, abs, specularColor, specularColorBlended, specularF90 } from 'three/tsl';
import { makeNoise } from '../util.js';

const NOMBRES = ['asfalto', 'asfalto_viejo', 'hierba', 'tierra', 'monte', 'roca', 'seca', 'ladrillo', 'ladrillo_claro', 'estuco', 'revoco', 'teja', 'baldosa', 'corteza', 'corteza_palmera', 'hormigon', 'persiana', 'corteza_platano', 'acera', 'grava', 'desgaste', 'copas', 'matas'];
export const T = {};
// Todos los materiales van en dos matrices de texturas: WebGPU solo admite 16 texturas por etapa.
export async function cargarTexturas(avance = () => { }, soloCielo = false, aniso = 8) {
  const base = new URL('../../recursos/tex/', import.meta.url).href, L = new THREE.TextureLoader().setPath(base), N = 1024, capas = NOMBRES.length; let n = 0; const total = capas + 3, ok = v => { avance(++n / total); return v; };
  const col = new Uint8Array(N * N * 4 * capas), nr = new Uint8Array(N * N * 4 * capas); T.capa = Object.fromEntries(NOMBRES.map((k, i) => [k, i]));
  const px = async f => { const b = await createImageBitmap(await (await fetch(base + f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', imageOrientation: 'flipY' }); const c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, N, N); b.close(); return g.getImageData(0, 0, N, N).data; };
  const uno = async (k, i) => { const [c, m, r] = await Promise.all([px(k + '_c.webp'), px(k + '_n.webp'), px(k + '_r.webp')]), o = i * N * N * 4; col.set(c, o); for (let j = 0; j < N * N * 4; j += 4) { nr[o + j] = m[j]; nr[o + j + 1] = m[j + 1]; nr[o + j + 2] = r[j + 1]; nr[o + j + 3] = r[j]; if (k === 'copas' || k === 'matas') col[o + j + 3] = r[j + 2]; /* dónde hay planta */ } ok(); };
  const cola = soloCielo ? [] : NOMBRES.map((k, i) => [k, i]), obrero = async () => { while (cola.length) await uno(...cola.shift()); }; const mat = (d, srgb) => { const t = new THREE.DataArrayTexture(d, N, N, capas); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  await Promise.all([obrero(), obrero(), obrero(), obrero(), L.loadAsync('follaje.webp').then(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; T.follaje = ok(t); }), L.loadAsync('follaje_n.webp').then(t => { t.anisotropy = 4; T.follajeN = ok(t); }), L.loadAsync('cielo.jpg').then(t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; T.cielo = ok(t); })]);
  T.color = mat(col, true); T.normal = mat(nr, false); T.ruido = texRuido();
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
// una capa: color, normal tangente (xy) y rugosidad/oclusión
export const capa = (k, p, nk = 1) => { const i = T.capa[k], c = texture(T.color, p).depth(i).rgb, q = texture(T.normal, p).depth(i); return { c, n: q.xy.mul(2).sub(1).mul(nk), r: q.z, o: q.w }; };
export const mezcla = (a, b, t) => ({ c: mix(a.c, b.c, t), n: mix(a.n, b.n, t), r: mix(a.r, b.r, t), o: mix(a.o, b.o, t) });
// normal de detalle con base tangente explícita en mundo -> normal en vista
export const normalDetalle = (nxy, Tv, Bv, base = normalWorldGeometry) => { const n = base.add(Tv.mul(nxy.x)).add(Bv.mul(nxy.y)).normalize(); return cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize(); };
// cobertura de una franja de ancho w centrada en c, con suavizado según el píxel
export const franja = (x, c, w, fw) => clamp(float(w).mul(.5).add(fw.mul(.5)).sub(abs(x.sub(c))).div(fw), 0, min(1, float(w).div(fw)));
export const matNodo = (o = {}) => new THREE.MeshStandardNodeMaterial(o);
// hojas, hierba y suelos: brillan mucho menos de lo que supone el material estándar (si no, el cielo los blanquea a contraluz y de lejos)
export const mate = (m, f = .016) => { m.setupSpecular = () => { specularColor.assign(vec3(f)); specularColorBlended.assign(vec3(f)); specularF90.assign(f * 12); }; return m; };
export function geo(pos, idx, extra = {}, nor) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k][0], extra[k][1])); if (idx) g.setIndex(idx); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); return g; }
