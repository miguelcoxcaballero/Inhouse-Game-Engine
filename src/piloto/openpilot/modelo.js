// Hilo del modelo de conducción de openpilot (comma.ai, MIT, ver LICENSE en esta carpeta): driving_supercombo.onnx sin modificar, del commit 8acf04083f. Solo recibe imágenes de la cámara delantera.
// Con WebGPU (fp16) va a 10 Hz; sin ella, en WASM con un hilo, a 5 Hz: ver memoria.js. Si no llega ni a eso, se apaga solo y el piloto sigue como siempre.
import { Marco, PLANOS } from './marco.js';
import { leer, TRAMOS } from './salidas.js';
import { Memoria, patron } from './memoria.js';
// Uno de cada 43 números que salen, en WASM, con la imagen dibujada de memoria.js: si WebGPU no da lo mismo (un controlador que calcula mal en fp16), no se usa
const REF = [-4.758, 1.043, -1.572, 1.128, 1.395, 1.22, 3.303, -2.232, -2.307, -1.158, -1.707, -2.922, -.099, 1.19, 4.539, 1.082, -.358, -.75, -.49, -8.031, -4.098, -5.367, 0, .001, .002, .004, .061, .029, -.161, 79.938, .001, 0, 0, -4.27, -3.527, -2.078, -3.617, -6.336, -6.094, -6.063, -3.156, -2.031, -3.293, -1.255, 1.882, 108.063, .044, .683, -6.766];
const bien = o => { const e = REF.map((r, i) => Math.abs(o[i * 43] - r) / (1 + .05 * Math.abs(r))).sort((a, b) => a - b); return e[24] < .05 && e[43] < .4; };
const LIB = new URL('../../../lib/ort/', import.meta.url).href; let LENTO = 185, ort = null, ses = null, motor = '', M = null, mem = null, base = null, q = null, iq = null, med = [], prueba = false;
async function conGPU(datos, prueba) { // «prueba» acepta también un adaptador por programa, para comprobar que da lo mismo
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); if (!a || !prueba && (!a.features.has('shader-f16') || a.info?.isFallbackAdapter || a.isFallbackAdapter)) return null;
  const o = await import('../../../lib/ort/ort.webgpu.min.mjs'); o.env.logLevel = 'error'; o.env.wasm.wasmPaths = LIB; o.env.wasm.numThreads = 1; const s = await o.InferenceSession.create(datos, { executionProviders: ['webgpu'], logSeverityLevel: 3 }); return [o, s];
}
async function conWASM(datos) { const o = await import('../../../lib/ort/ort.wasm.min.mjs'); o.env.logLevel = 'error'; o.env.wasm.wasmPaths = LIB; o.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; return [o, await o.InferenceSession.create(datos, { executionProviders: ['wasm'], logSeverityLevel: 3 })]; }
const T = (k, d, s) => new ort.Tensor(k, d, s);
async function pasa(im, ant, rec) {
  iq.fill(0); for (const k of [0, 1]) iq.set(ant.subarray(k * PLANOS, (k + 1) * PLANOS), (k * 5 + 1) * PLANOS); // al entrar la imagen nueva, la de hace 0,2 s queda la primera de la cola de cinco
  const s = await ses.run({ new_img: T('uint8', im, [2, 6, 128, 256]), state_img_q: T('uint8', iq, [2, 5, 6, 128, 256]), state_feat_q: T('float32', rec, [128, 1, 512]), ...base }, ['outputs']); return s.outputs.data;
}
async function ini(m) {
  const r = await fetch(m.url); if (!r.ok) throw new Error(`${r.status} al pedir el modelo`); const datos = new Uint8Array(await r.arrayBuffer()); let x = null; prueba = !!m.sinc; if (m.modo !== 'wasm') try { x = await conGPU(datos, m.modo === 'gpu'); } catch (e) { x = null; motor = 'sin WebGPU: ' + String(e.message || e).slice(0, 160); }
  mem = new Memoria(2 * PLANOS); q = new Float32Array(128 * 512); iq = new Uint8Array(10 * PLANOS); const v = patron(2 * PLANOS, PLANOS), pon = async y => { [ort, ses] = y; base = { desire: T('float32', new Float32Array(8), [8]), state_desire_q: T('float32', new Float32Array(132 * 8), [132, 1, 8]), traffic_convention: T('float32', Float32Array.of(1, 0), [1, 2]) /* se circula por la derecha */, action_t: T('float32', Float32Array.of(.275, .875), [1, 2]) }; /* retardos neutros: 0,2 s de dirección y 0,8 s de motor, más 0,075 del propio modelo */ return bien(await pasa(v, v, q)); };
  let aviso = motor; if (x) { let ok = false; try { ok = await pon(x); } catch (e) { aviso = 'WebGPU: ' + String(e.message || e).slice(0, 160); } if (ok) motor = 'webgpu'; else { aviso ||= 'WebGPU no calcula bien aquí'; x[1].release?.().catch?.(() => {}); x = null; } }
  if (!x) { if (m.modo === 'gpu') throw new Error(aviso || 'no hay WebGPU con shader-f16'); motor = 'wasm'; if (!await pon(await conWASM(datos))) throw new Error('el modelo no da lo que debe'); }
  M = new Marco(m.cam); return { motor, aviso, periodo: motor === 'webgpu' ? .1 : .2 };
}
// Llegan todas las imágenes, cada 0,1 s, aunque el modelo esté ocupado: hace falta tener la de hace 0,2 s. Solo se piensa sobre la última
let ult = null, tP = -9, per = .2, piensa = false;
async function pensar() {
  if (piensa) return; piensa = true; try { while (ult) {
    if (!prueba) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); /* antes, que entren las que esperan */ const u = ult; ult = null; if (u.t < tP) tP = u.t - per; if (u.t - tP < per - .02) break; const a = mem.cerca(mem.img, u.t - .2); if (!a || Math.abs(a.t - u.t + .2) > .06) break; tP = u.t;
    const t0 = performance.now(), n = mem.recuerdos(u.t, q), o = await pasa(u.px, a.px, q); mem.recuerda(u.t, o.subarray(...TRAMOS.hidden_state)); const ms = performance.now() - t0; med.push(ms); if (med.length > 15) med.shift(); postMessage({ k: 'op', t: u.t, n, d: leer(o), ms, motor });
    if (!prueba && med.length === 15 && [...med].sort((x, y) => x - y)[7] > LENTO) { postMessage({ k: 'error', e: `este equipo tarda ${ms.toFixed(0)} ms por imagen` }); close(); return; }
  } } finally { piensa = false; }
}
onmessage = async ({ data: m }) => {
  try {
    if (m.k === 'ini') { const r = await ini(m); per = r.periodo; if (m.lento) LENTO = m.lento; postMessage({ k: 'listo', ...r }); return; }
    const im = M.preparar(m.px, mem.nueva()); mem.pon(m.t, im); ult = { t: m.t, px: im }; const p = pensar(); if (prueba) await p; postMessage({ k: 'libre', t: m.t, px: m.px }, [m.px.buffer]);
  } catch (e) { postMessage({ k: 'error', e: String(e.stack || e).slice(0, 400) }); }
};
