// Memoria del modelo de openpilot por tiempo, no por fotograma. El modelo guarda 128 pasos a 20 Hz, pero solo lee uno de cada cuatro («state_feat_q[0::4]» y las imágenes de t y t − 0,2 s, en el grafo del .onnx):
// lo que cuenta son 32 recuerdos separados 0,2 s. Con las fechas de cada uno se rellenan igual a 20, 10 o 5 Hz.
export const PASO = .2, N = 32, F = 512;
export class Memoria {
  constructor(tam) { this.tam = tam; this.vacia(); }
  vacia() { this.img = []; this.rec = []; this.libres = []; }
  cerca(L, t) { let m = null; for (const q of L) if (!m || Math.abs(q.t - t) < Math.abs(m.t - t)) m = q; return m; }
  nueva() { return this.libres.pop() || new Uint8Array(this.tam); }
  // ¿toca pasar una imagen de este instante? A «hz» pasadas por segundo
  pon(t, px) { if (this.img.length && (t < this.img[this.img.length - 1].t || t - this.img[this.img.length - 1].t > 1)) this.vacia(); /* otro sitio, o un corte: los recuerdos ya no valen */ const a = this.cerca(this.img, t - PASO); this.img.push({ t, px }); while (this.img.length > 2 && this.img[1].t <= t - PASO + .026) this.libres.push(this.img.shift().px); return a && Math.abs(a.t - (t - PASO)) < .06 ? a : null; }
  recuerdos(t, q) { q.fill(0); let n = 0; for (let k = 1; k <= N; k++) { const r = this.cerca(this.rec, t - k * PASO); if (!r || Math.abs(r.t - (t - k * PASO)) > .11) continue; q.set(r.f, (N - k) * 4 * F); n++; } return n; }
  recuerda(t, f) { this.rec.push({ t, f: Float32Array.from(f) }); while (this.rec[0].t < t - PASO * N - .15) this.rec.shift(); }
}
// Imagen dibujada (cielo, asfalto y dos líneas) para comprobar al arrancar que el motor calcula bien: lo que tiene que salir está en modelo.js
export function patron(tam, planos) {
  const o = new Uint8Array(tam).fill(128); for (const [k, f, cy] of [[0, 910, 47.6], [1, 455, 151.8]]) for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const b = (y + .5 - cy) / f, X = 1.22 / b, Y = (x + .5 - 256) / f * X, l = b > .008 ? Math.abs(Math.abs(Y) - 1.75) < .1 ? 200 : 80 : 170; o[k * planos + ((y & 1) + 2 * (x & 1)) * 32768 + (y >> 1) * 256 + (x >> 1)] = l; } return o;
}
