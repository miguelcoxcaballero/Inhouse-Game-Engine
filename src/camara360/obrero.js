// Hilo de la cámara 360: recibe las dos imágenes, el GPS con ruido y lo que el piloto ha reconocido en ellas; nada más.
import { Mosaico } from './mosaico.js';
let M = null, L = null, g = null, img = null, coche = null; const W = 480, H = 720, K = .025, XM = 9.4, K2 = 1 / K;
onmessage = ({ data: m }) => {
  if (m.k === 'ini') { M = new Mosaico(m.cams); L = m.lienzo; L.width = W; L.height = H; g = L.getContext('2d'); img = new ImageData(W, H); fetch(m.coche).then(r => r.ok ? r.blob() : null).then(b => b && createImageBitmap(b)).then(b => { coche = b; }).catch(() => { }); return; } if (!M) return;
  if (m.k === 'img') { const t0 = performance.now(); try { M.imagen(m.cual, m.t, m.px, m.fila0, m.quita); } finally { postMessage({ k: 'hecha', px: m.px, cual: m.cual, ms: performance.now() - t0 }, [m.px.buffer]); } }
  else if (m.k === 'gps') M.gps(m.d); else if (m.k === 'limpia') M.limpia(); else if (m.k === 'pinta') pinta(m);
};
// exposición automática, como la de una cámara: en sombra cerrada se aclara la vista; no inventa nada, solo cambia la curva
let gam = 1, tE = null; const CU = new Uint8ClampedArray(256); function expone(d, vis, t) {
  if (vis < .05) return; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 37) if (d[i + 3] === 255 && !(d[i + 1] === d[i] + 2 && d[i + 2] === d[i] + 5 && d[i] < 47)) { s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; } if (!n) return;
  const m = Math.max(4, s / n) / 255, q = Math.min(1.15, Math.max(.5, Math.log(.40) / Math.log(m))), k = tE === null ? 1 : 1 - Math.exp(-Math.min(.5, Math.max(0, t - tE)) * 1.5); tE = t; gam += (q - gam) * k; for (let i = 0; i < 256; i++) CU[i] = 255 * (i / 255) ** gam; for (let i = 0; i < d.length; i += 4) { d[i] = CU[d[i]]; d[i + 1] = CU[d[i + 1]]; d[i + 2] = CU[d[i + 2]]; }
}
const px = Y => W / 2 + Y * K2, py = X => (XM - X) * K2;
function pinta({ t, V, inter }) {
  const t0 = performance.now(), vis = M.pinta(img.data, W, H, XM, K, t); expone(img.data, vis, t); g.putImageData(img, 0, 0);
  // hasta dónde ve ahora mismo cada cámara; lo demás del cuadro es memoria
  g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([7, 7]); for (const c of Object.values(M.c)) { const s = c.atras ? -1 : 1, ta = c.w / 2 / c.f, dm = c.f * c.H / (c.h / 2); g.beginPath(); for (const l of [-1, 1]) { g.moveTo(px(l * dm * ta), py(c.X0 + s * dm)); g.lineTo(px(l * 14 * ta), py(c.X0 + s * 14)); } g.moveTo(px(-dm * ta), py(c.X0 + s * dm)); g.lineTo(px(dm * ta), py(c.X0 + s * dm)); g.stroke(); } g.setLineDash([]);
  for (const q of V) { const x = px(q.Y), y = py(q.X), w = q.an * K2, h = q.lar * K2; if (y < -h || y > H + h || x < -w || x > W + w) continue; g.fillStyle = q.est ? 'rgba(120,140,165,.30)' : 'rgba(205,215,228,.82)'; g.strokeStyle = q.est ? 'rgba(170,195,225,.95)' : 'rgba(255,255,255,.95)'; g.lineWidth = 2; if (q.est) g.setLineDash([8, 6]); g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, w * .22); g.fill(); g.stroke(); g.setLineDash([]); }
  propio(inter); postMessage({ k: 'pintada', vis, ms: performance.now() - t0, pierde: M.casa.n < 3 });
}
function propio(inter) { // el coche tapa lo que tiene debajo: 4,40 × 1,70 m
  const l = 4.4 * K2, a = 1.7 * K2, x = px(0), y = py(0); g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; if (coche) { const h = l * 1.0, w = h * coche.width / coche.height; g.drawImage(coche, -w / 2, -h / 2, w, h); } else { g.fillStyle = '#5b1220'; g.beginPath(); g.roundRect(-a / 2, -l / 2, a, l, [a * .36, a * .36, a * .26, a * .26]); g.fill(); g.shadowBlur = 0; g.fillStyle = '#16191d'; g.beginPath(); g.roundRect(-a * .4, -l * .23, a * .8, l * .16, 8); g.fill(); g.beginPath(); g.roundRect(-a * .38, l * .19, a * .76, l * .1, 7); g.fill(); g.fillStyle = '#6f1a2a'; g.beginPath(); g.roundRect(-a * .38, -l * .08, a * .76, l * .28, 8); g.fill(); }
  g.shadowBlur = 0; if (inter) { g.fillStyle = '#ffb02e'; const s = inter < 0 ? -1 : 1; for (const e of [-1, 1]) { g.beginPath(); g.arc(s * a * .47, e * l * .45, 6, 0, 7); g.fill(); } } g.restore();
}
