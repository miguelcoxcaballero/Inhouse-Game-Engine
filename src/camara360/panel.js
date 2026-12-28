// Tecla 3: cámara 360 en la pantalla. Se alimenta de lo mismo que recibe el piloto (dos imágenes y GPS con ruido), sin tocar el mundo ni el coche del simulador.
export class Camara360 {
  constructor(caja, cams) {
    this.caja = caja; this.on = false; this.ocup = { del: 0, tras: 0 }; this.lib = []; this.tP = -9; this.ms = {}; const c = caja.querySelector('canvas'); this.pie = caja.querySelector('p'); const l = c.transferControlToOffscreen(), f = k => ({ w: cams[k].w, h: cams[k].h, f: cams[k].f, pos: cams[k].pos });
    this.o = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }); this.o.onerror = e => { (window.sim?.errores || []).push('360: ' + (e.message || e)); }; this.o.onmessage = ({ data: m }) => { if (m.k === 'hecha') { this.ocup[m.cual] = 0; this.ms[m.cual] = m.ms; if (this.lib.length < 3) this.lib.push(m.px); } else { this.pint = 0; this.ms.pinta = m.ms; this.vis = m.vis; } };
    this.o.postMessage({ k: 'ini', cams: { del: f('del'), tras: f('tras') }, lienzo: l, coche: new URL('../../recursos/coche-arriba.webp', import.meta.url).href }, [l]); this.c = cams;
  }
  imagen(cual, t, px, est) { // solo la mitad de abajo: el suelo. Los vehículos reconocidos no se extienden, porque no son suelo
    if (this.ocup[cual]) return; this.ocup[cual] = 1; const { w, h } = this.c[cual], a = h / 2 * w * 4, n = a, b = this.lib.pop() || new Uint8ClampedArray(n); b.set(px.subarray(a, a + n)); const quita = (est?.cajas?.[cual] || []).filter(d => d.p >= .3).map(d => { const m = (d.x1 - d.x0) * .06 + 3; return [d.x0 - m, d.y0 - m, d.x1 + m, d.y1 + 4]; });
    this.o.postMessage({ k: 'img', cual, t, px: b, fila0: h / 2, quita }, [b.buffer]);
  }
  gps(d) { this.o.postMessage({ k: 'gps', d }); }
  limpia() { this.o.postMessage({ k: 'limpia' }); }
  ver(si = !this.on) { this.on = si; this.caja.hidden = !si; document.body.classList.toggle('c360', si); return si; }
  paso(t, est, inter) { if (!this.on || this.pint || t - this.tP < 1 / 31 && t >= this.tP) return; this.tP = t; this.pint = 1; this.o.postMessage({ k: 'pinta', t, inter, V: (est?.V || []).filter(q => q.X > -14 && q.X < 13 && Math.abs(q.Y) < 9).map(q => ({ X: q.X, Y: q.Y, lar: q.lar, an: q.an, est: q.est })) }); }
}
