// Única puerta entre el simulador y el piloto: manda imágenes, GPS y mandos a otro hilo y recibe órdenes.
import { CAMARAS } from './sensores.js';
export class Puente {
  constructor(sens, sinc = false) { this.s = sens; this.o = new Worker(new URL('./piloto/obrero.js', import.meta.url), { type: 'module' }); this.o.onerror = e => { (window.sim?.errores || []).push('piloto: ' + (e.message || e)); }; this.est = null; this.ev = []; this.img = {}; this.ocup = { del: false, tras: false }; this.ult = { del: -9, tras: -9 }; this.esp = {}; this.n = 0; this.ms = {}; this.o.onmessage = ({ data: m }) => this.recibe(m); const lim = c => ({ w: c.w, h: c.h, f: c.f, pos: c.pos }); this.det = null; this.manda({ k: 'ini', sinc, modelo: new URL('../recursos/modelos/vehiculos.onnx', import.meta.url).href, red: new URLSearchParams(location.search).get('red') === '1' ? new URL('../recursos/modelos/carril-real.onnx', import.meta.url).href : null, cams: { del: lim(CAMARAS.del), tras: lim(CAMARAS.tras) } }); }
  manda(m, tr) { this.o.postMessage(m, tr); }
  recibe(m) { if (m.k === 'detector') { this.det = m; if (!m.ok) (window.sim?.errores || []).push('detector: ' + m.e); return; } if (m.k === 'red') { this.red = m; if (!m.ok) (window.sim?.errores || []).push('red de carril: ' + m.e); return; } if (m.k === 'ord') { this.est = m; this.ev.push(...m.avisos); } else { this.img[m.cual] = m; this.ms[m.cual] = m.ms; this.ocup[m.cual] = false; } const c = m.k === 'ord' ? 'ord' : m.cual; this.esp[c]?.(); delete this.esp[c]; }
  espera(c) { return new Promise(r => { this.esp[c] = r; }); }
  activar(si, motivo) { this.manda({ k: 'activar', si, motivo }); }
  intermitente(d) { this.manda({ k: 'interm', d }); }
  tic(t, coche, mandos) { const g = this.s.gps.paso(t, coche); if (g) this.manda({ k: 'gps', d: g }); this.manda({ k: 'tic', t, n: ++this.n, mandos }); }
  async imagen(cual, M, t, hechas) { this.ocup[cual] = true; this.ult[cual] = t; const { px } = await this.s.imagen(cual, M, t, hechas); if (cual === 'del') this.manda({ k: 'del', t, px }, [px.buffer]); else this.manda({ k: 'tras', t, px }, [px.buffer]); }
  camaras(M, t, k = 1) { for (const [c, T] of [['del', .05], ['tras', .1]]) if (!this.ocup[c] && t - this.ult[c] >= T * k - .004) { this.imagen(c, M, t, true).catch(e => { this.ocup[c] = false; window.sim?.errores.push(String(e)); }); return; } } // una por fotograma; k alarga el ritmo cuando nadie conduce con ellas
  async pasoPrueba(t, coche, mandos, M, tiempos) { // determinista: espera cada respuesta
    for (const c of ['del', 'tras']) if (tiempos[c] && t - this.ult[c] >= tiempos[c] - .001) { const e = this.espera(c), t0 = performance.now(); await this.imagen(c, M, t, c === 'tras' || !!((this.nS = (this.nS ?? -1) + (c === 'del')) % 3)); const t1 = performance.now(); await e; const p = (window.sim.perf ||= {}); p[c] = Math.round(t1 - t0); p[c + 'P'] = Math.round(performance.now() - t1); } const e = this.espera('ord'); this.tic(t, coche, mandos); await e; }
}
