// Lector de teselas vectoriales (MVT, esquema OpenMapTiles) y proyección local en metros. Sin dependencias: sirve en worker, en la página y en node.
// Plano del mundo: x = este, z = sur, en metros desde el punto de salida. Escala de Mercator corregida con la latitud de salida.
export const Z = 14, NT = 2 ** Z, CIRC = 40075016.686;
export class Proy {
  constructor(lat, lon) { this.lat = lat; this.lon = lon; this.k = CIRC * Math.cos(lat * Math.PI / 180); [this.mx, this.mz] = Proy.merc(lat, lon); this.lado = this.k / NT; } // lado = metros por tesela
  static merc(lat, lon) { return [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2]; }
  aXZ(lat, lon) { const [a, b] = Proy.merc(lat, lon); return [(a - this.mx) * this.k, (b - this.mz) * this.k]; }
  aLL(x, z) { const a = x / this.k + this.mx, b = z / this.k + this.mz; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * b))) * 180 / Math.PI, a * 360 - 180]; }
  tesela(x, z) { return [Math.floor((x / this.k + this.mx) * NT), Math.floor((z / this.k + this.mz) * NT)]; }
  esquina(tx, ty) { return [(tx / NT - this.mx) * this.k, (ty / NT - this.mz) * this.k]; }
}
class Pbf {
  constructor(b, p = 0, f = b.length) { this.b = b; this.p = p; this.f = f; this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  v() { let r = 0, m = 1, c; do { c = this.b[this.p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }
  sub() { const n = this.v(), s = new Pbf(this.b, this.p, this.p + n); this.p += n; return s; }
  txt() { const n = this.v(), s = new TextDecoder().decode(this.b.subarray(this.p, this.p + n)); this.p += n; return s; }
  salta(t) { if (t === 0) this.v(); else if (t === 1) this.p += 8; else if (t === 2) { const n = this.v(); this.p += n; } else this.p += 4; }
}
const val = q => { let r = null; while (q.p < q.f) { const k = q.v(), t = k & 7; switch (k >> 3) { case 1: r = q.txt(); break; case 2: r = q.dv.getFloat32(q.p, true); q.p += 4; break; case 3: r = q.dv.getFloat64(q.p, true); q.p += 8; break; case 4: case 5: r = q.v(); if (r > 2 ** 52) r -= 2 ** 64; break; case 6: { const n = q.v(); r = n % 2 ? -(n + 1) / 2 : n / 2; break; } case 7: r = !!q.v(); break; default: q.salta(t); } } return r; };
export function leerMVT(buf, quiero) { // -> { capa: [{ tipo, prop, geo: [[x,y,...],...] }], ... } en unidades 0..1 de tesela
  const b = new Pbf(buf), sal = {};
  while (b.p < b.f) {
    const k = b.v(); if (k >> 3 !== 3) { b.salta(k & 7); continue; }
    const c = b.sub(), F = [], K = [], V = []; let nom = '', ext = 4096;
    while (c.p < c.f) { const q = c.v(), n = q >> 3; if (n === 1) { nom = c.txt(); if (!quiero.includes(nom)) break; } else if (n === 2) F.push(c.sub()); else if (n === 3) K.push(c.txt()); else if (n === 4) V.push(val(c.sub())); else if (n === 5) ext = c.v(); else c.salta(q & 7); }
    if (!quiero.includes(nom)) continue; const L = sal[nom] = [];
    for (const f of F) {
      const o = { tipo: 0, prop: {}, geo: [] }; while (f.p < f.f) {
        const q = f.v(), n = q >> 3; if (n === 2) { const s = f.sub(); while (s.p < s.f) { const a = s.v(), d = s.v(); o.prop[K[a]] = V[d]; } } else if (n === 3) o.tipo = f.v();
        else if (n === 4) { const s = f.sub(); let x = 0, y = 0, A = null; while (s.p < s.f) { const w = s.v(), cmd = w & 7, nr = w >> 3; if (cmd === 7) continue; for (let i = 0; i < nr; i++) { const a = s.v(), d = s.v(); x += a & 1 ? -(a + 1) / 2 : a / 2; y += d & 1 ? -(d + 1) / 2 : d / 2; if (cmd === 1) o.geo.push(A = []); A.push(x / ext, y / ext); } } }
        else f.salta(q & 7);
      } L.push(o);
    }
  }
  return sal;
}
