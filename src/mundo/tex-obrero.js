// Prepara una capa de 2K fuera del hilo principal: baja los dos WebP, hace los niveles y los comprime a BC3 (color + rugosidad), BC5 (normal) y BC4 (altura). En la gráfica ocupa cuatro veces menos que sin comprimir y el repositorio solo guarda WebP.
const S5 = new Uint8Array(256), S6 = new Uint8Array(256); for (let i = 0; i < 256; i++) { S5[i] = (i * 31 / 255 + .5) | 0; S6[i] = (i * 63 / 255 + .5) | 0; }
const v = new Int32Array(16), R = new Int32Array(16), G = new Int32Array(16), B = new Int32Array(16), I = new Uint8Array(16);
function bc4(o, k) { // v -> 8 octetos: dos extremos y 16 índices de 3 bits
  let a = 255, b = 0; for (let i = 0; i < 16; i++) { const x = v[i]; if (x < a) a = x; if (x > b) b = x; } o[k] = b; o[k + 1] = a; if (a === b) { o[k + 2] = o[k + 3] = o[k + 4] = o[k + 5] = o[k + 6] = o[k + 7] = 0; return; }
  const e = 7 / (b - a); for (let h = 0; h < 2; h++) { let w = 0; for (let i = 7; i >= 0; i--) { const t = ((v[h * 8 + i] - a) * e + .5) | 0; w = w << 3 | (t === 7 ? 0 : t === 0 ? 1 : 8 - t); } o[k + 2 + h * 3] = w & 255; o[k + 3 + h * 3] = w >> 8 & 255; o[k + 4 + h * 3] = w >> 16 & 255; }
}
const PES = [3, 0, 2, 1]; let c0 = 0, c1 = 0;
function indices() { // extremos -> índices por proyección sobre su eje
  const r0 = (c0 >> 11) * 255 / 31, g0 = (c0 >> 5 & 63) * 255 / 63, b0 = (c0 & 31) * 255 / 31, r1 = (c1 >> 11) * 255 / 31, g1 = (c1 >> 5 & 63) * 255 / 63, b1 = (c1 & 31) * 255 / 31, dr = r0 - r1, dg = g0 - g1, db = b0 - b1, q = dr * dr + dg * dg + db * db; if (!q) { I.fill(0); return; } const e = 3 / q;
  for (let i = 0; i < 16; i++) { const t = ((R[i] - r1) * dr + (G[i] - g1) * dg + (B[i] - b1) * db) * e + .5; I[i] = t < 1 ? 1 : t < 2 ? 3 : t < 3 ? 2 : 0; }
}
const p565 = (r, g, b) => S5[r < 0 ? 0 : r > 255 ? 255 : r + .5 | 0] << 11 | S6[g < 0 ? 0 : g > 255 ? 255 : g + .5 | 0] << 5 | S5[b < 0 ? 0 : b > 255 ? 255 : b + .5 | 0];
function bc1(o, k) {
  let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0, mr = 0, mg = 0, mb = 0; for (let i = 0; i < 16; i++) { const r = R[i], g = G[i], b = B[i]; mr += r; mg += g; mb += b; if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; }
  mr /= 16; mg /= 16; mb /= 16; let rg = 0, bg = 0; for (let i = 0; i < 16; i++) { const g = G[i] - mg; rg += (R[i] - mr) * g; bg += (B[i] - mb) * g; } if (rg < 0) { const t = r0; r0 = r1; r1 = t; } if (bg < 0) { const t = b0; b0 = b1; b1 = t; }
  const s = 1 / 16; c0 = p565(r1 + (r0 - r1) * s, g1 + (g0 - g1) * s, b1 + (b0 - b1) * s); c1 = p565(r0 + (r1 - r0) * s, g0 + (g1 - g0) * s, b0 + (b1 - b0) * s); indices();
  { let aa = 0, ab = 0, bb = 0, xr = 0, xg = 0, xb = 0, yr = 0, yg = 0, yb = 0; for (let i = 0; i < 16; i++) { const a = PES[I[i]] / 3, b = 1 - a, r = R[i], g = G[i], z = B[i]; aa += a * a; ab += a * b; bb += b * b; xr += a * r; xg += a * g; xb += a * z; yr += b * r; yg += b * g; yb += b * z; } const d = aa * bb - ab * ab; if (d > .01) { c0 = p565((xr * bb - yr * ab) / d, (xg * bb - yg * ab) / d, (xb * bb - yb * ab) / d); c1 = p565((yr * aa - xr * ab) / d, (yg * aa - xg * ab) / d, (yb * aa - xb * ab) / d); indices(); } } // ajuste por mínimos cuadrados
  if (c0 < c1) { const t = c0; c0 = c1; c1 = t; for (let i = 0; i < 16; i++) I[i] ^= 1; } else if (c0 === c1) I.fill(0);
  o[k] = c0 & 255; o[k + 1] = c0 >> 8; o[k + 2] = c1 & 255; o[k + 3] = c1 >> 8; for (let j = 0; j < 4; j++) o[k + 4 + j] = I[j * 4] | I[j * 4 + 1] << 2 | I[j * 4 + 2] << 4 | I[j * 4 + 3] << 6;
}
// a: N x N con c canales. Junta los niveles de 'canales' y los comprime
const mitad = (a, N, c, luz) => { const M = N >> 1, o = new Uint8Array(M * M * c), w = N * c; for (let y = 0, k = 0; y < M; y++) for (let x = 0; x < M; x++) { const i = y * 2 * w + x * 2 * c; for (let q = 0; q < c; q++, k++) { const p = a[i + q], r = a[i + q + c], s = a[i + q + w], t = a[i + q + w + c]; o[k] = luz && q < 3 ? Math.sqrt((p * p + r * r + s * s + t * t) / 4) + .5 : (p + r + s + t + 2) >> 2; } } return o; };
export function comprime(a, N, c, modo) { // modo 3: BC3 de RGBA; 5: BC5 de RG; 4: BC4 de R
  const T = []; let tot = 0; for (let n = N; n >= 1; n >>= 1) { T.push(tot); const b = Math.max(1, n >> 2); tot += b * b * (modo === 4 ? 8 : 16); } const o = new Uint8Array(tot);
  for (let n = N, l = 0; n >= 1; n >>= 1, l++) { let k = T[l]; const m = n - 1, b = Math.max(1, n >> 2);
    for (let y = 0; y < b; y++) for (let x = 0; x < b; x++, k += modo === 4 ? 8 : 16) {
      if (modo === 3) { for (let i = 0; i < 16; i++) { const j = ((y * 4 + (i >> 2) & m) * n + (x * 4 + (i & 3) & m)) * 4; R[i] = a[j]; G[i] = a[j + 1]; B[i] = a[j + 2]; v[i] = a[j + 3]; } bc4(o, k); bc1(o, k + 8); }
      else for (let q = 0; q < (modo === 5 ? 2 : 1); q++) { for (let i = 0; i < 16; i++) v[i] = a[((y * 4 + (i >> 2) & m) * n + (x * 4 + (i & 3) & m)) * c + q]; bc4(o, k + q * 8); } }
    if (n > 1) a = mitad(a, n, c, modo === 3); } return o;
}
const px = async (u, w, h) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, w, h).data; };
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = async ({ data: { k, N, base, bc } }) => {
  try {
    const M = N >> 1, [c, d] = await Promise.all([px(base + k + '_c.webp', N, N), px(base + k + '_d.webp', N, N * 2.5)]), n = new Uint8Array(N * N * (bc ? 2 : 4)), h = new Uint8Array(M * M), z = N * N, q = bc ? 2 : 4;
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) h[y * M + x] = d[((2 * N + y) * N + M + x) * 4];
    for (let y = 0, i = 0; y < N; y++) { const f = (2 * N + (y >> 1)) * N; for (let x = 0; x < N; x++, i++) { c[i * 4 + 3] = d[(f + (x >> 1)) * 4]; n[i * q] = d[i * 4]; n[i * q + 1] = d[(z + i) * 4]; if (!bc) { n[i * q + 2] = h[(y >> 1) * M + (x >> 1)]; n[i * q + 3] = 255; } } }
    const r = bc ? { c: comprime(c, N, 4, 3), n: comprime(n, N, 2, 5), h: comprime(h, M, 1, 4) } : { c: new Uint8Array(c.buffer), n }; postMessage({ k, ...r }, [r.c.buffer, r.n.buffer, ...(r.h ? [r.h.buffer] : [])]);
  } catch (e) { postMessage({ k, error: String(e.message || e) }); }
};
