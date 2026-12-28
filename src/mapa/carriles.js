// Lo que necesita el tráfico sobre la red real. Sin gráficos. Un «sitio» es { v, i, sentido, carril }: vía, tramo (entre las muestras i e i + 1), sentido (1 = el de la vía,
// -1 = el contrario) y carril contado desde la derecha de la marcha (1 = el derecho).
//   paralelos(v, i)                      -> todos los carriles del tramo: [{ sentido, carril, u, ancho }], de izquierda a derecha de la vía
//   en(v, i, t, sentido, carril)         -> { x, y, z, tx, tz, u, ancho } del eje del carril, con t en 0..1 dentro del tramo; (tx, tz) mira hacia la marcha
//   siguiente(v, i, sentido, carril)     -> el sitio que sigue si no se gira, o nulo si la vía acaba (o si lo de delante aún no está cargado)
//   salidas(v, i, sentido, carril)       -> todo lo que se puede tomar al final del tramo: [{ v, i, sentido, carril, giro, recto, cede }]; giro en radianes (+ = derecha)
import { clamp, lerp, wrapPi } from '../util.js';
import { cunaEn } from './cunas.js';
// El carril se cuenta desde la derecha y los que nacen o mueren en una vía lo hacen por fuera (la derecha de cada sentido): al ganar uno, el mío pasa a ser el siguiente; al perderlo, al revés
export const alCambiar = (ca, n0, n1, izq = 0) => clamp(izq ? ca : ca + n1 - n0, 1, n1); // izq: el que nace o muere es el de la izquierda (v.zur, medido en la foto) y la cuenta no se mueve
export const nudosDe = v => { const l = []; for (let i = 0; i < v.n; i++) if (v.nd[i]) l.push(i, v.nd[i].id); return Int32Array.from(l); };
export class Carriles {
  constructor(red) { this.red = red; this.N = new Map(); }
  mete(v) { const m = v.nudo = new Map(); for (let k = 0; k < v.nu.length; k += 2) { m.set(v.nu[k], v.nu[k + 1]); let l = this.N.get(v.nu[k + 1]); if (!l) this.N.set(v.nu[k + 1], l = []); l.push({ v, i: v.nu[k] }); } }
  zurdo(v, i, sentido) { return sentido > 0 && v.zur ? v.zur[i + 1] : sentido < 0 && v.zur ? v.zur[i] : 0; } // ¿el cambio al salir del tramo i es por la izquierda?
  cuantos(v, i, sentido) { const k = Math.min(i + 1, v.n - 1) * 2; return v.car[k + (sentido > 0 ? 0 : 1)]; }
  lado(v, i, t, sentido, carril) { const [xl, xr] = cunaEn(v, i, t, this.cuantos(v, i, 1), this.cuantos(v, i, -1)), il = lerp(v.il[i], v.il[i + 1], t) - xl, ir = lerp(v.ir[i], v.ir[i + 1], t) - xr, w = (il + ir) / Math.max(1, this.cuantos(v, i, 1) + this.cuantos(v, i, -1)); return [sentido > 0 ? ir - w * (carril - .5) : -il + w * (carril - .5), w]; }
  paralelos(v, i) { const r = []; for (let c = 1; c <= this.cuantos(v, i, -1); c++) r.push([-1, c]); for (let c = this.cuantos(v, i, 1); c > 0; c--) r.push([1, c]); return r.map(([sentido, carril]) => { const [u, ancho] = this.lado(v, i, .5, sentido, carril); return { sentido, carril, u, ancho }; }); }
  en(v, i, t, sentido, carril) { const [u, ancho] = this.lado(v, i, t, sentido, carril); let tx = lerp(v.tx[i], v.tx[i + 1], t), tz = lerp(v.tz[i], v.tz[i + 1], t); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; return { x: lerp(v.x[i], v.x[i + 1], t) - tz * u - this.red.ox, z: lerp(v.z[i], v.z[i + 1], t) + tx * u - this.red.oz, y: lerp(v.y[i], v.y[i + 1], t), tx: tx * sentido, tz: tz * sentido, u, ancho }; }
  siguiente(v, i, sentido, carril) { const j = i + sentido; if (j >= 0 && j < v.n - 1) { const n = this.cuantos(v, j, sentido); if (n) return { v, i: j, sentido, carril: alCambiar(carril, this.cuantos(v, i, sentido), n, this.zurdo(v, i, sentido)) }; } let b = null; for (const s of this.salidas(v, i, sentido, carril, true)) if (Math.abs(s.giro) < 1 && (!b || Math.abs(s.giro) < Math.abs(b.giro))) b = s; return b; }
  salidas(v, i, sentido, carril, todas = false) {
    const k = sentido > 0 ? i + 1 : i, id = v.nudo.get(k), R = [], j = i + sentido, n0 = this.cuantos(v, i, sentido), zu = this.zurdo(v, i, sentido), cae = n => zu ? carril > n : carril + n < n0 + 1; if (id === undefined) { const n = j >= 0 && j < v.n - 1 ? this.cuantos(v, j, sentido) : 0; return n ? [{ v, i: j, sentido, carril: alCambiar(carril, n0, n, zu), muere: cae(n), zu, giro: 0, recto: true, cede: false }] : R; }
    const q = clamp(k - sentido, 0, v.n - 1), rumbo = Math.atan2(v.z[k] - v.z[q], v.x[k] - v.x[q]); for (const a of this.N.get(id)) for (const s of [1, -1]) {
      const m = s > 0 ? a.i : a.i - 1; if (m < 0 || m >= a.v.n - 1 || a.v === v && m === i) continue; const n = this.cuantos(a.v, m, s); if (!n) continue; const e = a.i + s, giro = wrapPi(Math.atan2(a.v.z[e] - a.v.z[a.i], a.v.x[e] - a.v.x[a.i]) - rumbo), recto = a.v === v && s === sentido; if (!recto && Math.abs(giro) > 2.6) continue;
      const der = giro > 0; if (!todas && !recto && n0 > 1 && (der ? carril !== 1 : carril !== n0)) continue; // para desviarse hay que ir en el carril de ese lado
      R.push({ v: a.v, i: m, sentido: s, carril: recto ? alCambiar(carril, n0, n, zu) : n === n0 && Math.abs(giro) < .5 ? carril : der || n0 < n && giro > -.5 ? 1 : n, giro, recto, muere: recto && cae(n), zu, cede: !recto && a.v.pr > v.pr }); }
    return R; }
}
