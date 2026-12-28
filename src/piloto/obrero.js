// Hilo propio del piloto: todo lo que sabe del exterior entra por estos mensajes. El detector va en un segundo hilo.
import { Piloto } from './piloto.js';
let P = null, D = null, listo = false, ocup = false, sinc = false, alt = 'tras', pend = {}, sigue = null, tDet = {}; const libres = [];
function detectar(cual, m) { ocup = true; const px = libres.pop() || new Uint8ClampedArray(m.px.length); px.set(m.px); D.postMessage({ k: 'px', cual, t: m.t, px, w: P.cams[cual].w, h: P.cams[cual].h }, [px.buffer]); }
function deDetector({ data: r }) { if (r.k === 'listo') { listo = true; postMessage({ k: 'detector', ok: true }); return; } if (r.k === 'error') { ocup = false; postMessage({ k: 'detector', ok: false, e: r.e }); sigue?.(); return; } libres.push(r.px); ocup = false; alt = r.cual; tDet[r.cual] = r.ms; P.vehiculos(r.cual, r.t, r.R); const f = sigue; sigue = null; f?.(); if (!sinc) turno(); }
function turno() { if (!listo || ocup) return; const c = alt === 'del' && pend.tras ? 'tras' : pend.del ? 'del' : pend.tras ? 'tras' : null; if (c) { const m = pend[c]; pend[c] = null; detectar(c, m); } }
onmessage = async ({ data: m }) => {
  if (m.k === 'ini') { P = new Piloto(m.cams); sinc = !!m.sinc; D = new Worker(new URL('./detector.js', import.meta.url), { type: 'module' }); D.onmessage = deDetector; D.onerror = e => postMessage({ k: 'detector', ok: false, e: String(e.message) }); D.postMessage({ k: 'ini', url: m.modelo }); }
  else if (m.k === 'gps') P.gps(m.d); else if (m.k === 'interm') P.intermitente(m.d); else if (m.k === 'fija') P.fijar(m.d); else if (m.k === 'activar') P.activar(m.si, m.motivo);
  else if (m.k === 'del' || m.k === 'tras') { const t0 = performance.now(); if (m.k === 'del') P.imagenDel(m); const ms = performance.now() - t0; if (sinc && listo) { await new Promise(r => { sigue = r; detectar(m.k, m); }); } else { pend[m.k] = { t: m.t, px: m.px.slice() }; turno(); } postMessage({ k: 'img', cual: m.k, t: m.t, ms, msDet: tDet[m.k], px: m.px }, [m.px.buffer]); }
  else if (m.k === 'tic') postMessage({ k: 'ord', n: m.n, ...P.tic(m.t, m.mandos) });
};
