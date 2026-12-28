// Edificios que faltan en OpenStreetMap. El LiDAR dice dónde hay algo construido; si OSM no tiene edificio en una parte apreciable (en el centro de Lugo, el 59 %), se piden los de
// Overture Maps, que une OSM con los del Instituto Geográfico Nacional y los de Microsoft, y se añaden solo los que no pisan a los de OSM. Lector mínimo de PMTiles, sin dependencias.
import { leerMVT } from './tesela.js';
const BASE = 'https://tiles.overturemaps.org/', CATALOGO = 'https://stac.overturemaps.org/catalog.json', N = 512;
const abre = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
function directorio(b) { let p = 0, id = 0; const v = () => { let r = 0, m = 1, c; do { c = b[p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }, n = v(), E = []; for (let i = 0; i < n; i++) E.push({ id: id += v() }); for (const e of E) e.n = v(); for (const e of E) e.l = v(); E.forEach((e, i) => { const o = v(); e.o = !o && i ? E[i - 1].o + E[i - 1].l : o - 1; }); return E; }
function numero(z, x, y) { let a = (4 ** z - 1) / 3; const n = 2 ** z; for (let s = n / 2; s >= 1; s /= 2) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; a += s * s * (3 * rx ^ ry); if (!ry) { if (rx) { x = n - 1 - x; y = n - 1 - y; } [x, y] = [y, x]; } } return a; } // orden de Hilbert
export class Overture {
  constructor(pide) { this.D = new Map(); this.pide = pide; } // pide(url, opciones): fetch con plazo
  async rango(a, l) { const r = await this.pide(this.u, { headers: { Range: `bytes=${a}-${a + l - 1}` } }); if (r.status !== 206) throw Error('Overture: ' + r.status); return new Uint8Array(await r.arrayBuffer()); }
  async abrir() { const v = (await (await this.pide(CATALOGO)).json()).latest; if (!/^[\d.-]+$/.test(v)) throw Error('Overture: sin versión'); this.u = BASE + v + '/buildings.pmtiles'; const b = await this.rango(0, 16384), d = new DataView(b.buffer), u = o => Number(d.getBigUint64(o, true)); this.ld = u(40); this.td = u(56); this.R = directorio(await abre(b.subarray(u(8), u(8) + u(16)))); }
  async tesela(z, x, y) { await (this.listo ||= this.abrir().catch(e => { this.listo = null; throw e; })); const t = numero(z, x, y); let E = this.R; for (let k = 0; k < 4; k++) { let e = null; for (const q of E) if (q.id <= t) e = q; else break; if (!e) return null; if (e.n) return t < e.id + e.n ? abre(await this.rango(this.td + e.o, e.l)) : null; let h = this.D.get(e.o); if (!h) this.D.set(e.o, h = this.rango(this.ld + e.o, e.l).then(abre).then(directorio)); E = await h; } return null; }
}
const cruces = (geo, y) => { const v = (y + .5) / N, X = []; for (const g of geo) for (let i = 0; i < g.length; i += 2) { const j = (i + 2) % g.length; if (g[i + 1] > v !== g[j + 1] > v) X.push(g[i] + (g[j] - g[i]) * (v - g[i + 1]) / (g[j + 1] - g[i + 1])); } return X.sort((a, b) => a - b); };
function pixeles(geo, fn) { let y0 = 1e9, y1 = -1e9; for (const g of geo) for (let i = 1; i < g.length; i += 2) { y0 = Math.min(y0, g[i]); y1 = Math.max(y1, g[i]); } for (let y = Math.max(0, Math.floor(y0 * N)); y <= Math.min(N - 1, Math.floor(y1 * N)); y++) { const X = cruces(geo, y); for (let k = 0; k + 1 < X.length; k += 2) for (let x = Math.max(0, Math.round(X[k] * N)); x < Math.min(N, Math.round(X[k + 1] * N)); x++) fn(y * N + x); } }
// un elemento de la tesela junta muchos edificios: se separan por su contorno exterior, cada uno con sus patios
const piezas = geo => { const P = []; for (const g of geo) { let a = 0; for (let i = 0; i < g.length; i += 2) { const j = (i + 2) % g.length; a += g[i] * g[j + 1] - g[j] * g[i + 1]; } if (a > 0 || !P.length) P.push([g]); else P.at(-1).push(g); } return P; };
export function faltan(F, rojo) { // fracción de lo construido según el LiDAR que no tiene edificio en OSM, y la máscara de lo que sí
  const M = new Uint8Array(N * N); for (const f of F) for (const P of piezas(f.geo)) pixeles(P, i => { M[i] = 1; }); let r = 0, s = 0; for (let i = N; i < N * N - N; i++) if (rojo[i]) { r++; if (!M[i] && !M[i - 1] && !M[i + 1] && !M[i - N] && !M[i + N]) s++; } return { parte: r > 250 ? s / r : 0, r, M };
}
export function nuevos(pbf, rojo, M) { // edificios de Overture sobre rojo del LiDAR y fuera de los de OSM, con el mismo aspecto que los de la tesela
  const S = []; for (const f of leerMVT(pbf, ['building']).building || []) { if (f.prop.is_underground) continue; const P = piezas(f.geo);
    for (const geo of P) { let n = 0, o = 0, r = 0; pixeles(geo, i => { n++; if (M[i]) o++; if (rojo[i]) r++; }); if (n < 3 || o > n * .25 || r < n * .35) continue; const h = +f.prop.height || 0, k = +f.prop.num_floors || 0; S.push({ tipo: 3, prop: { render_height: h > 2.5 ? h : k ? Math.ceil(k * 3.66) : 5 }, geo }); } } return S;
}
