// Hilo propio del piloto: todo lo que sabe del exterior entra por estos mensajes. El detector va en un segundo hilo.
import { Piloto } from './piloto.js';
import { recortar, juntar } from './fino.js';
let P = null, D = null, D2 = null, listo = 0, ocup = false, sinc = false, alt = 'tras', pend = {}, sigue = null, tDet = {}, par = null; const libres = [], libres2 = [];
// La delantera se mira dos veces y a la vez, cada una en su hilo: entera y solo el centro sin reducir, donde los coches lejanos se ven al doble de tamaño
function detectar(cual, m) {
  ocup = true; const c = P.cams[cual], n = c.w * c.h * 4, px = libres.pop() || new Uint8ClampedArray(n), F = c.fino; px.set(m.px.subarray(0, n)); par = { falta: F ? 2 : 1, ms: 0 }; D.postMessage({ k: 'px', cual, t: m.t, px, w: c.w, h: c.h }, [px.buffer]);
  if (F) { const p2 = recortar(m.px, c, libres2.pop()); D2.postMessage({ k: 'px', cual, t: m.t, px: p2, w: F.w, h: F.h, fino: true }, [p2.buffer]); }
}
function deDetector({ data: r }, segundo) {
  if (r.k === 'listo') { if (++listo === 2) { postMessage({ k: 'detector', ok: true }); red(); } return; } if (r.k === 'error') { red(); ocup = false; par = null; postMessage({ k: 'detector', ok: false, e: r.e }); sigue?.(); return; }
  (segundo ? libres2 : libres).push(r.px); if (!par) return; par[segundo ? 'cerca' : 'todo'] = r.R; par.ms = Math.max(par.ms, r.ms); if (--par.falta) return;
  const q = par; par = null; ocup = false; alt = r.cual; tDet[r.cual] = q.ms; P.vehiculos(r.cual, r.t, q.cerca ? juntar(q.todo, q.cerca, P.cams[r.cual]) : q.todo); const f = sigue; sigue = null; f?.(); if (!sinc) turno();
}
function turno() { if (listo < 2 || ocup) return; const c = alt === 'del' && pend.tras ? 'tras' : pend.del ? 'del' : pend.tras ? 'tras' : null; if (c) { const m = pend[c]; pend[c] = null; detectar(c, m); } }
// La red de líneas (opcional) solo se consulta cuando el detector de siempre no ve el carril, y su respuesta se usa en la imagen siguiente: nunca se la espera, salvo a paso fijo.
let urlRed = null; const red = () => { if (urlRed) { const u = urlRed; urlRed = null; iniRed(u); } }; // se carga después del detector de vehículos, para no retrasarlo
let R = null, rLista = false, rOcup = false, rPx = null, rSigue = null, rN = 0, rMs = 0;
function iniRed(url) { R = new Worker(new URL('./detector.js', import.meta.url), { type: 'module' }); const mal = e => { R = null; rOcup = false; rSigue?.(); postMessage({ k: 'red', ok: false, e }); }; R.onerror = e => mal(String(e.message)); R.onmessage = ({ data: r }) => { if (r.k === 'listo') { rLista = true; postMessage({ k: 'red', ok: true }); return; } if (r.k === 'error') { mal(r.e); return; } rPx = r.px; rOcup = false; rN++; rMs = r.ms; P.car.sugerir(r.l); const f = rSigue; rSigue = null; f?.(); }; R.postMessage({ k: 'ini', url, hilos: 1 }); }
function pedirRed(m) { if (!R || !rLista || rOcup || !P.car.pide) return false; rOcup = true; const n = P.cams.del.w * P.cams.del.h * 4, px = rPx || new Uint8ClampedArray(n); px.set(m.px.subarray(0, n)); rPx = null; R.postMessage({ k: 'carril', px, w: P.cams.del.w }, [px.buffer]); return true; }
// Modelo de conducción de openpilot (opcional, ?op=0 lo quita): segunda opinión en su propio hilo. Se carga el último y nunca se le espera, salvo a paso fijo.
let O = null, oLista = false, oOcup = false, oPx = null, oSigue = null, oT = -9, oPer = .2, oEst = {}, oIni = null;
function iniOp(m) { oIni = new Promise(fin => { O = new Worker(new URL('./openpilot/modelo.js', import.meta.url), { type: 'module' }); const mal = e => { O?.terminate(); O = null; oOcup = false; P.sinOp(); oSigue?.(); oSigue = null; fin(); postMessage({ k: 'openpilot', ok: false, e }); }; O.onerror = e => mal(String(e.message)); O.onmessage = ({ data: r }) => { if (r.k === 'listo') { oLista = true; oPer = r.periodo; fin(); postMessage({ k: 'openpilot', ok: true, motor: r.motor, aviso: r.aviso }); return; } if (r.k === 'error') { mal(r.e); return; } oPx = r.px; oOcup = false; if (r.d) { if (sinc) oCola.push(r); else entrega(r); } const f = oSigue; oSigue = null; f?.(); }; O.postMessage({ k: 'ini', url: m.op, modo: m.opModo, sinc, cam: m.cams.del }); }); }
function pedirOp(m) { while (oCola.length && oCola[0].t <= m.t - oPer) entrega(oCola.shift()); if (m.t < oT) oT = m.t - oPer; /* el reloj ha vuelto atrás */ if (!O || !oLista || oOcup || m.t - oT < oPer - .02) return false; oOcup = true; oT = m.t; const px = oPx || new Uint8ClampedArray(m.px.length); px.set(m.px); oPx = null; O.postMessage({ k: 'px', t: m.t, px }, [px.buffer]); return true; }
const oCola = [], entrega = r => { oEst = { ms: r.ms, motor: r.motor, t: r.t }; P.openpilot(r.t, r.n, r.d); }; // a paso fijo se entrega con el retraso que tendría en marcha
onmessage = async ({ data: m }) => {
  if (m.k === 'ini') { P = new Piloto(m.cams); sinc = !!m.sinc; [D, D2] = [0, 1].map(i => { const o = new Worker(new URL('./detector.js', import.meta.url), { type: 'module' }); o.onmessage = e => deDetector(e, i === 1); o.onerror = e => postMessage({ k: 'detector', ok: false, e: String(e.message) }); o.postMessage({ k: 'ini', url: m.modelo }); return o; }); urlRed = m.cams.del.w === 640 && m.cams.del.h === 360 ? m.red : null; if (m.op) { if (sinc) iniOp(m); else setTimeout(iniOp, 4000, m); } }
  else if (m.k === 'gps') P.gps(m.d); else if (m.k === 'interm') P.intermitente(m.d); else if (m.k === 'fija') P.fijar(m.d); else if (m.k === 'activar') P.activar(m.si, m.motivo);
  else if (m.k === 'del' || m.k === 'tras') { const t0 = performance.now(); if (m.k === 'del') { if (sinc && oIni) await oIni; if (pedirOp(m) && sinc) await new Promise(r => { oSigue = r; }); P.imagenDel(m); } const ms = performance.now() - t0; if (m.k === 'del' && pedirRed(m) && sinc) await new Promise(r => { rSigue = r; }); if (sinc && listo === 2) { await new Promise(r => { sigue = r; detectar(m.k, m); }); } else { pend[m.k] = { t: m.t, px: m.px.slice() }; turno(); } postMessage({ k: 'img', cual: m.k, t: m.t, ms, msDet: tDet[m.k], nRed: rN, msRed: rMs, op: oEst, px: m.px }, [m.px.buffer]); }
  else if (m.k === 'tic') postMessage({ k: 'ord', n: m.n, ...P.tic(m.t, m.mandos) });
};
