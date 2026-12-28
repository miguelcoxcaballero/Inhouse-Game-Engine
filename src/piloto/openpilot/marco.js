// De la cámara delantera del simulador a las dos imágenes que espera el modelo de openpilot, en YUV 4:2:0 de 6 planos.
// Traducido de comma.ai openpilot (MIT, ver LICENSE en esta carpeta), commit 8acf04083f:
//   openpilot/common/transformations/model.py (medmodel f=910, sbigmodel f=455, horizonte en la fila 47,6), openpilot/tools/sim/lib/camerad.py (RGB a YUV)
//   y tinygrad examples/openpilot/compile_warp.py (orden de los planos, frames_to_tensor).
export const W = 512, H = 256, PLANOS = 6 * (W / 2) * (H / 2);
const MARCOS = [{ f: 910, cx: 256, cy: 47.6 }, { f: 455, cx: 256, cy: .5 * (256 + 47.6) }]; // estrecha y ancha
// La homografía entre dos cámaras en el mismo punto es K_cam · R · K_modelo⁻¹; con la cámara recta (R = I) cada píxel del modelo es un rayo fijo. No depende de la altura.
function mapa(m, c) {
  const n = W * H, I = new Int32Array(n), X = new Uint8Array(n), Y = new Uint8Array(n), F = c.fino; let fuera = 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const a = (x + .5 - m.cx) / m.f, b = (y + .5 - m.cy) / m.f; let u, v, w, h, o = 0; if (F) { const k = c.f * F.k; u = F.w / 2 + k * a - .5; v = F.h / 2 + k * b - .5; w = F.w; h = F.h; o = c.h; } // el centro sin reducir, que está debajo de la imagen entera
    if (!F || u < 0 || v < 0 || u > w - 1 || v > h - 1) { u = c.w / 2 + c.f * a - .5; v = c.h / 2 + c.f * b - .5; w = c.w; h = c.h; o = 0; } if (u < 0 || v < 0 || u > w - 1 || v > h - 1) fuera++;
    u = Math.min(w - 1.001, Math.max(0, u)); v = Math.min(h - 1.001, Math.max(0, v)); I[i] = ((v | 0) + o) * c.w + (u | 0); X[i] = (u % 1) * 64; Y[i] = (v % 1) * 64;
  } return { I, X, Y, fuera };
}
export class Marco {
  constructor(c, fino = !!c.fino) { this.c = c; this.M = MARCOS.map(m => mapa(m, fino ? c : { ...c, fino: null })); this.R = new Int16Array(W * 2 * 3); }
  // px RGBA de la cámara -> out[2][6·128·256]
  preparar(px, out) {
    const p = W / 2 * (H / 2), w4 = this.c.w * 4, R = this.R;
    this.M.forEach(({ I, X, Y }, k) => {
      const b = k * PLANOS; for (let y = 0; y < H; y += 2) {
        for (let r = 0, i = y * W, q = 0; r < 2; r++) for (let x = 0; x < W; x++, i++) { const j = I[i] * 4, f = X[i], g = Y[i], a0 = (64 - f) * (64 - g), a1 = f * (64 - g), a2 = (64 - f) * g, a3 = f * g; for (let c = 0; c < 3; c++) R[q++] = (px[j + c] * a0 + px[j + 4 + c] * a1 + px[j + w4 + c] * a2 + px[j + w4 + 4 + c] * a3 + 2048) >> 12; }
        const L = q => ((R[q + 2] * 13 + R[q + 1] * 65 + R[q] * 33 + 64) >> 7) + 16, n = W * 3; for (let x = 0, o = b + y / 2 * (W / 2); x < W; x += 2, o++) { const q = x * 3; out[o] = L(q); out[o + p] = L(q + n); out[o + 2 * p] = L(q + 3); out[o + 3 * p] = L(q + n + 3); const r = (R[q] + R[q + 3] + R[q + n] + R[q + n + 3] + 2) >> 2, g = (R[q + 1] + R[q + 4] + R[q + n + 1] + R[q + n + 4] + 2) >> 2, z = (R[q + 2] + R[q + 5] + R[q + n + 2] + R[q + n + 5] + 2) >> 2; out[o + 4 * p] = (z * 56 - g * 37 - r * 19 + 0x8080) >> 8; out[o + 5 * p] = (r * 56 - g * 47 - z * 9 + 0x8080) >> 8; }
      }
    }); return out;
  }
}
