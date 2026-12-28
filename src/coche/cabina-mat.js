// Materiales del habitáculo: plástico con grano, terciopelo y tela de cuadros, moqueta y rotulación de la consola. Todas las texturas se generan aquí.
import * as THREE from 'three';
import { texture, uv, attribute, normalMap, vec2, vec3, float, mix, smoothstep, abs, max, dot, normalView, positionViewDirection, pow, step, positionGeometry } from 'three/tsl';
import { rng } from '../util.js';
// ruido periódico: blanco desenfocado con vuelta
const campo = (n, s, pasos) => { const r = rng(s); let a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r() - .5; for (const k of pasos) for (const dx of [1, 0]) { const b = new Float32Array(n * n), w = 2 * k + 1; for (let u = 0; u < n; u++) { let s = 0; const at = i => { const q = (i + n * 4) % n; return dx ? u * n + q : q * n + u; }; for (let i = -k; i <= k; i++) s += a[at(i)]; for (let i = 0; i < n; i++) { b[at(i)] = s / w; s += a[at(i + k + 1)] - a[at(i - k)]; } } a = b; } let m = 0; for (const v of a) m += v * v; m = Math.sqrt(m / a.length) || 1; for (let i = 0; i < a.length; i++) a[i] /= m; return a; };
// normal en rg, altura en b
const relieve = (n, h, f, rep = 8) => { const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * f, b = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * f, l = 1 / Math.hypot(a, b, 1); d[i * 4] = 127.5 - a * l * 127; d[i * 4 + 1] = 127.5 - b * l * 127; d[i * 4 + 2] = Math.max(0, Math.min(255, 128 + h[i] * 48)); d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = rep; t.needsUpdate = true; return t; };
const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function cuadros() { // dibujo de la tapicería: parches irregulares gris verdoso, 0,48 m de lado
  const N = 768, r = rng(41), t = lienzo(N, N, g => {
    g.fillStyle = '#77776f'; g.fillRect(0, 0, N, N); const P = 7, c = N / P, T = ['#625f5b', '#6b6863', '#64625b', '#716d67', '#5f5d5a', '#6a675f', '#6e6a65'], J = [...Array(P * P)].map(() => [(r() - .5) * .34, (r() - .5) * .34]), Q = (i, j) => { const a = J[((j + P) % P) * P + (i + P) % P]; return [(i + a[0]) * c, (j + a[1]) * c]; };
    for (let j = -1; j <= P; j++) for (let i = -1; i <= P; i++) { const s = ((j + P) % P) * 13 + ((i + P) % P) * 5, A = [Q(i, j), Q(i + 1, j), Q(i + 1, j + 1), Q(i, j + 1)]; g.beginPath(); A.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = T[s % 7]; g.fill(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(50,48,46,.55)'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(150,146,138,.22)'; g.beginPath(); g.moveTo(A[0][0] + 8, A[0][1] + 7); g.lineTo(A[1][0] - 8, A[1][1] + 7); g.stroke(); }
    const d = g.getImageData(0, 0, N, N), q = d.data, f = campo(N, 5, [2, 2]), m = campo(N, 6, [22, 22]); for (let i = 0; i < N * N; i++) { const k = 1 + f[i] * .055 + m[i] * .07 + ((i % N) % 3 === 0 ? -.05 : .02); q[i * 4] *= k; q[i * 4 + 1] *= k; q[i * 4 + 2] *= k; } g.putImageData(d, 0, 0);
  }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// --- rotulación: consola entera (metros U, V), cápsula de la pantalla y botoneras. ATL: zonas en píxeles [x, y, px/m, u0, v0 (arriba)]
const N = 2048; export const ATL = { con: [0, 0, 4600, -.16, .165], pod: [1500, 0, 3600, -.075, .040], ele: [1500, 320, 3600, -.05, .05], lis: [1500, 720, 3600, 0, .05], alt: [1500, 950, 2600, -.075, .075] };
export const uvAtl = (k, u, v) => { const [x, y, e, u0, v0] = ATL[k]; return [(x + (u - u0) * e) / N, 1 - (y + (v0 - v) * e) / N]; };
export const ANT = '#414346', NEG = '#232426', GRI = '#78747a', GRO = '#827e84';
function rotulos() {
  return lienzo(N, N, g => {
    g.fillStyle = ANT; g.fillRect(0, 0, N, N); const en = (k, f) => { const [x, y, e, u0, v0] = ATL[k]; g.save(); g.translate(x - u0 * e, y + v0 * e); g.scale(e, -e); g.lineCap = 'round'; g.lineJoin = 'round'; f(); g.restore(); };
    const rr = (cx, cy, w, h, r, c) => { g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, r); g.fillStyle = c; g.fill(); }, bor = (cx, cy, w, h, r, c, l) => { g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, r); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }, tx = (t, x, y, h, c = '#d8dadb', f = 'bold') => { g.save(); g.translate(x, y); g.scale(h / 100, -h / 100); g.font = `${f} 100px Arial,"Liberation Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); }, ar = (x, y, r, a, b, c, l) => { g.beginPath(); g.arc(x, y, r, a * Math.PI / 180, b * Math.PI / 180); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }, li = (P, c, l) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }, ci = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
    const B = '#dfe1e2', fl = (x, y, a, r = .0034) => { const c = Math.cos(a), s = Math.sin(a); li([[x - c * r, y - s * r], [x + c * r, y + s * r]], B, .0009); li([[x + c * r * .2 - s * r * .6, y + s * r * .2 + c * r * .6], [x + c * r, y + s * r], [x + c * r * .2 + s * r * .6, y + s * r * .2 - c * r * .6]], B, .0009); };
    en('con', () => {
      // radio de serie: carátula ovalada, dos mandos y teclas
      rr(-.040, .0085, .196, .063, .024, '#424549'); bor(-.040, .0085, .196, .063, .024, '#131416', .0008);
      rr(-.040, .0275, .072, .0125, .0015, '#0a0b0c'); li([[-.070, .0268], [-.012, .0268]], '#26282b', .0012); tx('AUTO REVERSE', -.054, .0297, .0028, '#9da1a5'); tx('RDS EON', -.026, .0297, .0028, '#9da1a5');
      ci(-.127, .0315, .0019, '#c8412f'); for (const [x, t] of [[-.066, '1'], [-.047, '2'], [-.028, '3'], [-.009, '4']]) tx(t, x, .0175, .0036); for (const [x, t] of [[-.0565, '5'], [-.0375, '6'], [-.0185, 'AS']]) tx(t, x, -.0105, .0034); tx('TUNER  EXP', -.038, -.0165, .0034, '#aeb2b5'); ci(-.128, -.012, .0011, '#050505'); ci(.052, -.014, .0011, '#050505');
      // climatización: óvalo negro con tres ruletas
      const e = (cx, w, h, c) => { g.beginPath(); g.roundRect(cx - w / 2, -.061 - h / 2, w, h, h / 2); g.fillStyle = c; g.fill(); }; e(-.031, .186, .0575, '#151618'); e(-.031, .1825, .054, '#070708');
      ar(-.088, -.0615, .0225, 95, 212, '#5b9fd0', .0024); ar(-.088, -.0615, .0225, -48, 95, '#e2694d', .0024); ar(-.088, -.0615, .0196, -48, 95, '#c4523a', .0008); ci(-.1085, -.078, .0014, B); ci(-.0705, -.081, .0016, '#e2694d');
      ar(-.031, -.0605, .0225, 36, 128, B, .0022); ar(-.031, -.0605, .0225, 144, 206, B, .0022); ar(-.031, -.0605, .0225, -40, 18, B, .0022); fl(-.0525, -.0425, .6); fl(-.0095, -.0465, -.7); fl(-.0515, -.0805, .7); bor(-.013, -.0835, .0062, .0036, .0015, B, .0007);
      tx('A.C', .004, -.0385, .0052); for (let i = 0; i < 5; i++) ar(.034, -.063, .0195, 78 - i * 45, 78 - i * 45 + 34, B, .0024 - i * .0004); tx('0', .0335, -.0385, .0058); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; li([[.046 - Math.cos(a) * .003, -.0405 - Math.sin(a) * .003], [.046 + Math.cos(a) * .003, -.0405 + Math.sin(a) * .003]], B, .0009); } li([[.019, -.0425], [.026, -.0425], [.026, -.0395], [.021, -.0395]], B, .0009);
      // cenicero y uniones entre módulos
      const J = '#08090a'; li([[-.2, .0415], [.2, .0415]], J, .0016); li([[.0665, .0415], [.0665, -.0265]], J, .0016); li([[-.2, -.0265], [.2, -.0265]], J, .0014); bor(-.010, -.1225, .152, .054, .022, J, .0012);
    });
    en('pod', () => { rr(-.012, 0, .098, .031, .004, '#050606'); bor(-.012, 0, .098, .031, .004, '#0c0d0e', .001); tx('12:45', -.036, 0, .0155, '#ff9a3c'); tx('21°C', .016, -.003, .0095, '#ff9a3c'); rr(-.012, -.0245, .036, .0022, .001, '#0a0b0c'); });
    en('ele', () => { for (const y of [.024, -.024]) { rr(0, y, .030, .036, .004, '#141517'); g.strokeStyle = B; g.lineWidth = .0010; g.strokeRect(-.0052, y - .0035, .0104, .0075); li([[-.003, y - .0095], [0, y - .0125], [.003, y - .0095]], B, .001); } });
    en('alt', () => { rr(0, 0, .15, .15, 0, '#2a2c2f'); for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const x = (i + (j & 1) * .5) * .0050, y = j * .0044; if (Math.hypot(x, y) < .061) ci(x, y, .0016, '#050506'); } });
    en('lis', () => { rr(.03, .025, .058, .046, .012, '#34363a'); rr(.03, .0195, .058, .001, 0, '#08090a'); g.beginPath(); g.moveTo(.030, .0405); g.lineTo(.0225, .0285); g.lineTo(.0375, .0285); g.closePath(); g.strokeStyle = '#d23a2a'; g.lineWidth = .009; g.stroke(); g.fillStyle = '#d23a2a'; g.fill(); g.strokeStyle = '#f2e9e6'; g.lineWidth = .0013; g.stroke();
      bor(.026, .0095, .0052, .0045, .0008, B, .0011); ar(.026, .0115, .0019, 0, 180, B, .0009); ci(.040, .0095, .0012, '#b23224');
      rr(.10, .025, .036, .046, .014, '#34363a'); rr(.10, .0195, .036, .001, 0, '#08090a'); bor(.10, .033, .013, .0072, .0015, B, .0009); for (const k of [-.003, 0, .003]) li([[.10 + k, .0308], [.1006 + k, .033], [.10 + k, .0352]], B, .0007); });
  });
}
let C = null; const texturas = () => C ||= (() => {
  const n = 512, a = campo(n, 1, [2, 1]), b = campo(n, 2, [5, 4]), pl = new Float32Array(n * n); for (let i = 0; i < pl.length; i++) pl[i] = Math.max(-.9, Math.min(.8, a[i] * .8 + b[i] * .5)); // grano de cuero fino
  const f = campo(256, 3, [1]), k = campo(256, 4, [14, 14]), te = f.map((v, i) => v * .7 + k[i] * .6), q = campo(256, 7, [1]), w = campo(256, 8, [4, 3]), mo = q.map((v, i) => v * .8 + w[i] * .7);
  return { pl: relieve(n, pl, 1.1), te: relieve(256, te, .6), mo: relieve(256, mo, 1.5), cu: cuadros(), ro: rotulos() };
})();
export function materiales(yo, luz) {
  const t = texturas(), aux = attribute('_aux', 'vec2'), L0 = texture(luz, uv(1)).r, ao = L0.mul(L0).mul(1.35).add(.012).min(1), col = attribute('color', 'vec4').rgb, d = abs(aux.x), junta = smoothstep(.0007, .0019, d), cor = max(dot(normalView, positionViewDirection), 0), nz = q => { const z = q.xy.mul(2).sub(1); return vec3(q.xy, float(1).sub(dot(z, z)).max(0).sqrt().mul(.5).add(.5)); };
  const mk = f => { const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }); f(m); m.aoNode = ao; return m; };
  const plas = mk(m => { const g = texture(t.pl, uv().mul(19)), g2 = g.b.sub(.5); m.colorNode = col.mul(g2.mul(.22).add(1)).mul(junta.mul(.88).add(.12)); m.normalNode = normalMap(nz(g), vec2(.30)); m.roughnessNode = aux.y.sub(g2.mul(.16)); });
  // terciopelo: se aclara de refilón y tiene vetas de pelo peinado; aux.x > 0 dentro del dibujo
  const tela = mk(m => { const g = texture(t.te, uv().mul(9)), G = texture(t.te, uv().mul(1.35)).b.sub(.5), c = texture(t.cu, uv().div(.48)).rgb, s = smoothstep(-.0008, .0008, aux.x).mul(aux.y), cos = smoothstep(.0005, .0035, d); m.colorNode = mix(col, c, s).mul(G.mul(.27).add(1)).mul(g.b.sub(.5).mul(.30).add(1)).mul(cos.mul(.55).add(.45)).mul(pow(float(1).sub(cor), 2.5).mul(.85).add(.92)); m.normalNode = normalMap(nz(g), vec2(.26)); m.roughnessNode = float(.96); });
  const moq = mk(m => { const g = texture(t.mo, uv().mul(11)), G = texture(t.mo, uv().mul(1.7)).b.sub(.5); m.colorNode = col.mul(g.b.sub(.5).mul(aux.y.mul(1.3)).add(1)).mul(G.mul(aux.y.mul(.5)).add(1)).mul(junta.mul(.7).add(.3)); m.normalNode = normalMap(nz(g), vec2(aux.y.mul(.8))); m.roughnessNode = float(1); });
  const rot = mk(m => { const c = texture(t.ro, uv()).rgb, g = texture(t.pl, positionGeometry.xy.mul(14)), k = max(c.r, max(c.g, c.b)), v = smoothstep(.2, .4, k); m.colorNode = c.mul(g.b.sub(.5).mul(.2).add(1)); m.normalNode = normalMap(nz(g), vec2(.3)); m.roughnessNode = mix(float(.62), .4, step(k, .006)); const ama = step(.6, c.r).mul(step(c.b, .12)).mul(step(.2, c.g)); m.emissiveNode = c.mul(v).mul(yo.u.luz).mul(.35).add(vec3(1, .30, .03).mul(ama).mul(.55)); });
  return { plas, tela, moq, rot };
}
