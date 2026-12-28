// Utilidades: azar con semilla, ruido, interpolación.
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f(); f.int = (a, b) => Math.floor(f.range(a, b + 1)); f.pick = l => l[Math.floor(f() * l.length)];
  f.gauss = () => Math.sqrt(-2 * Math.log(f() + 1e-9)) * Math.cos(TAU * f());
  return f;
}
export function makeNoise(seed) {
  const r = rng(seed), P = new Uint16Array(512), G = new Float32Array(256);
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255]; for (let i = 0; i < 256; i++) G[i] = r() * 2 - 1;
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
    fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const X = xi & 255, Y = yi & 255, a = P[X] + Y, b = P[X + 1 & 255] + Y;
    return lerp(lerp(G[P[a & 511]], G[P[b & 511]], fx), lerp(G[P[a + 1 & 511]], G[P[b + 1 & 511]], fx), fy);
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += n2(x, y) * a; t += a; a *= .5; const q = x * 1.62 + y * 1.18 + 7.3; y = y * 1.62 - x * 1.18 + 3.1; x = q; } return s / t; };
  const ridge = (x, y, o = 5) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(n2(x, y)) * 1.6; s += v * v * a; t += a; a *= .48; const q = x * 1.62 + y * 1.18 + 5.3; y = y * 1.62 - x * 1.18 + 1.7; x = q; } return s / t; };
  return { n2, fbm, ridge };
}
export function curve(keys) { // interpolación cúbica monótona
  const n = keys.length, m = [];
  for (let i = 0; i < n; i++) {
    const d0 = i ? (keys[i][1] - keys[i - 1][1]) / (keys[i][0] - keys[i - 1][0]) : null, d1 = i < n - 1 ? (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]) : null;
    m.push(d0 === null ? d1 : d1 === null ? d0 : d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1));
  }
  return x => {
    if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
