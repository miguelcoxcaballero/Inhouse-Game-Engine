// Carga de las piezas modeladas en Blender y grano de plástico y cuero sin coordenadas de textura.
import * as THREE from 'three';
import { texture, vec3, vec4, abs, pow } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function cargar(url) { // [[nombre del hueso, geometría], ...]
  const b = url.protocol === 'file:' ? (await import('node:fs')).readFileSync(url).buffer.slice(0) : await (await fetch(url)).arrayBuffer(), g = await new GLTFLoader().parseAsync(b, ''), L = []; g.scene.traverse(o => { if (o.isMesh) L.push([o.name, o.geometry]); }); return L;
}
// grano tipo cuero: celdas irregulares con surcos; RG = pendiente, A = altura. Se repite sin costuras.
let tex; const N = 256;
function textura() {
  if (tex) return tex; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, P = Array.from({ length: 420 }, () => [r() * N, r() * N, .7 + r() * .5]), H = new Float32Array(N * N), K = 16, C = Array.from({ length: K * K }, () => []); P.forEach(p => C[(p[1] / N * K | 0) * K + (p[0] / N * K | 0)].push(p));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 1e9, b = 1e9; const cx = x / N * K | 0, cy = y / N * K | 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const p of C[(cy + j + K) % K * K + (cx + i + K) % K]) { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const d = Math.hypot(dx, dy) * p[2]; if (d < a) { b = a; a = d; } else if (d < b) b = d; } H[y * N + x] = 1 - Math.exp(-(b - a) * .42); }
  const D = new Uint8Array(N * N * 4), h = (x, y) => H[((y + N) % N) * N + (x + N) % N], q = v => Math.max(0, Math.min(255, Math.round(v * 127 + 128))); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) D.set([q((h(x + 1, y) - h(x - 1, y)) * 1.1), q((h(x, y + 1) - h(x, y - 1)) * 1.1), 0, h(x, y) * 255], (y * N + x) * 4);
  tex = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8; tex.needsUpdate = true; return tex;
}
// p en metros, n normal en reposo, k repeticiones por metro -> xyz: pendiente en el espacio del objeto, w: altura
export function grano(p, n, k) { const t = textura(), w = pow(abs(n), vec3(4)), s = w.div(w.x.add(w.y).add(w.z)), a = texture(t, p.zy.mul(k)), b = texture(t, p.xz.mul(k)), c = texture(t, p.xy.mul(k)), d = v => v.rg.mul(255 / 127).sub(128 / 127); const A = d(a).mul(s.x), B = d(b).mul(s.y), C = d(c).mul(s.z); return vec4(B.x.add(C.x), A.y.add(C.y), A.x.add(B.y), a.a.mul(s.x).add(b.a.mul(s.y)).add(c.a.mul(s.z))); }
