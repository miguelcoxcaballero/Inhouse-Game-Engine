// Lectura de la salida del modelo de conducción de openpilot. Traducido de comma.ai openpilot (MIT, ver LICENSE en esta carpeta), commit 8acf04083f:
// openpilot/selfdrive/modeld/constants.py, parse_model_outputs.py y fill_model_msg.py. Los tramos salen de los metadatos «output_slices» del propio .onnx.
// Ejes del modelo y del piloto: X adelante, Y a la derecha, metros desde la cámara.
export const TRAMOS = { lane_lines: [0, 528], lane_lines_prob: [528, 536], road_edges: [536, 800], meta: [800, 855], pose: [887, 899], road_transform: [905, 917], plan: [917, 1907], lead: [1907, 2051], lead_prob: [2051, 2054], desire_state: [2054, 2062], action: [2062, 2066], hidden_state: [2066, 2578] };
export const X_IDXS = Array.from({ length: 33 }, (_, i) => 192 * (i / 32) ** 2), T_IDXS = Array.from({ length: 33 }, (_, i) => 10 * (i / 32) ** 2);
const sig = x => 1 / (1 + Math.exp(Math.min(-x, 11))), ex = x => Math.exp(Math.min(x, 11));
export function leer(o) {
  const de = k => TRAMOS[k][0], L = [], B = [], G = []; let a = de('lane_lines'); for (let l = 0; l < 4; l++) L.push({ y: Array.from({ length: 33 }, (_, i) => o[a + (l * 33 + i) * 2]), z: Array.from({ length: 33 }, (_, i) => o[a + (l * 33 + i) * 2 + 1]), s: ex(o[a + 264 + l * 66]), p: sig(o[de('lane_lines_prob') + 2 * l + 1]) }); // de izquierda a derecha
  a = de('road_edges'); for (let l = 0; l < 2; l++) B.push({ y: Array.from({ length: 33 }, (_, i) => o[a + (l * 33 + i) * 2]), s: ex(o[a + 132 + l * 66]) });
  a = de('lead'); for (let l = 0; l < 3; l++) { const q = a + l * 24, s = q + 72; G.push({ p: sig(o[de('lead_prob') + l]), x: o[q], y: o[q + 1], v: o[q + 2], a: o[q + 3], sx: ex(o[s]), sy: ex(o[s + 1]), sv: ex(o[s + 2]) }); } // dentro de 0, 2 y 4 s
  a = de('plan'); const P = { x: [], y: [], v: [], yaw: [], r: [] }; for (let i = 0; i < 33; i++) { const q = a + i * 15; P.x.push(o[q]); P.y.push(o[q + 1]); P.v.push(o[q + 3]); P.yaw.push(o[q + 11]); P.r.push(o[q + 14]); } P.sy = Array.from({ length: 33 }, (_, i) => ex(o[a + 495 + i * 15 + 1]));
  a = de('pose'); const D = de('desire_state'), m = Math.max(...o.subarray(D, D + 8)), e = Array.from(o.subarray(D, D + 8), x => Math.exp(x - m)), S = e.reduce((x, y) => x + y, 0);
  return { lineas: L, bordes: B, lider: G, plan: P, v: o[a], vs: ex(o[a + 6]), r: o[a + 5], altura: o[de('road_transform') + 2], deseo: e.map(x => x / S), accion: [o[de('action')], o[de('action') + 1]] };
}
