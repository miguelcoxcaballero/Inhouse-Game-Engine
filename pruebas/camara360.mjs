// Cámara 360 sobre una grabación (bucle-mapa.cjs … graba=archivo ambas=1): deriva de la postura estimada frente a la real, coste y hoja PPM.
// node pruebas/camara360.mjs archivo [salida.ppm] [segundo de la foto]
const { Mosaico } = await import(new URL(process.env.MOS || '../src/camara360/mosaico.js', import.meta.url)); import fs from 'fs';
const [, , f, sal, tf = 1e9] = process.argv, G = JSON.parse(fs.readFileSync(f + '.json')), F = fs.openSync(f, 'r'), cam = (w, h, a, pos) => ({ w, h, f: h / 2 / Math.tan(a * Math.PI / 360), pos }), m = new Mosaico({ del: cam(640, 360, 42, [0, 1.262, .5]), tras: cam(640, 360, 66, [0, .6, -2.235]) });
let pos = 0, p0 = null, ms = 0, n = 0, peor = 0, foto = null; const D = []; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
for (const g of G) {
  if (g.k === 'gps') m.gps(g.d); if (g.k === 'del') g.n ??= 640 * 360 * 4; if ((g.k === 'del' || g.k === 'tras') && g.n) { const px = new Uint8ClampedArray(g.n); fs.readSync(F, px, 0, g.n, pos); pos += g.n; const t0 = performance.now(); m.imagen(g.k, g.t, px); ms += performance.now() - t0; n++;
    if (g.p) { if (!p0 && m.n.del > 5) p0 = { p: g.p, x: m.x, y: m.y, h: m.h, t: g.t, L: 0, u: g.p }; if (p0) { const dx = g.p[0] - p0.p[0], dz = g.p[1] - p0.p[1], c = Math.cos(p0.p[2]), s = Math.sin(p0.p[2]), X = dx * c + dz * s, Y = -dx * s + dz * c, ex = m.x - p0.x, ey = m.y - p0.y, c2 = Math.cos(p0.h), s2 = Math.sin(p0.h), X2 = ex * c2 + ey * s2, Y2 = -ex * s2 + ey * c2; p0.L += Math.hypot(g.p[0] - p0.u[0], g.p[1] - p0.u[1]); p0.u = g.p; D.push([g.t, p0.L, X2 - X, Y2 - Y, wrap(m.h - p0.h - g.p[2] + p0.p[2]) * 57.3, m.v - g.v, m.casa.n, m.casa.mal]); } } }
  if (g.t >= +tf && !foto) foto = g.t; if (foto && g.k === 'tic') break;
}
const W = 480, H = 720, o = new Uint8ClampedArray(W * H * 4), t1 = performance.now(), vis = m.pinta(o, W, H, 11.6, .032); const mp = performance.now() - t1;
for (let i = 0; i < D.length; i += Math.max(1, Math.floor(D.length / 12))) console.log(D[i].map((x, k) => k ? x.toFixed(2) : x.toFixed(1)).join('\t')); const u = D.at(-1); if (u) console.log(`deriva tras ${u[1].toFixed(0)} m: ${u[2].toFixed(2)} m a lo largo, ${u[3].toFixed(2)} m de lado, ${u[4].toFixed(2)}°`); console.log(`${n} imágenes, ${(ms / n).toFixed(1)} ms cada una; dibujar ${mp.toFixed(1)} ms; ${(vis * 100).toFixed(0)} % del cuadro con datos`);
if (sal) { const b = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) { b[i * 3] = o[i * 4]; b[i * 3 + 1] = o[i * 4 + 1]; b[i * 3 + 2] = o[i * 4 + 2]; } fs.writeFileSync(sal, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), b])); }
