// Hilo de la cámara 360: recibe las dos imágenes, el GPS con ruido y dónde hay vehículos en ellas (no sirven para calcular el movimiento); nada más. Los coches se ven tal cual los captan las cámaras, sin nada dibujado encima.
import { Mosaico } from './mosaico.js';
let M = null, L = null, g = null, img = null, coche = null; const W = 480, H = 720, K = .032, XM = 11.6, K2 = 1 / K;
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
function pinta({ t, inter }) {
  const t0 = performance.now(), vis = M.pinta(img.data, W, H, XM, K, t); expone(img.data, vis, t); g.putImageData(img, 0, 0);
  guias(t); propio(inter); postMessage({ k: 'pintada', vis, ms: performance.now() - t0, v: M.v });
}
// Guías de aparcar: por dónde pasan los bordes del coche en los próximos 3 m, con marcas a medio metro, uno y dos. Se curvan solo con el giro que dicen las imágenes (parado no se sabe cómo está el volante: rectas y más tenues).
// Van solo por suelo visto y sin vehículos: al llegar a un coche o a algo no visto se acaban.
let cur = 0, fue = 0, tC = null; function guias(t) {
  const v = Math.abs(M.v), dt = tC === null ? 0 : Math.min(.3, Math.max(0, t - tC)); tC = t; if (v > .15) { cur += (Math.max(-.27, Math.min(.27, M.k)) - cur) * (1 - Math.exp(-dt * 6)); } else cur *= Math.exp(-dt * 4); fue += ((v > 4.2 || !M.n.del ? 0 : v > .1 ? 1 : .6) - fue) * (1 - Math.exp(-dt * 5)); if (fue < .03) return;
  g.save(); g.lineCap = 'round'; for (const s of v > .1 ? [Math.sign(M.v)] : [1, -1]) {
    const X0 = s * 2.2, A = .85, eje = -1.56, L = [[], []]; let x = 0, y = 0, h = 0, fin = 0; for (let d = 0; d <= 3.001; d += .05) { const c = Math.cos(h), n = Math.sin(h), P = [-A, A].map(Y => [eje + x + (X0 - eje) * c - Y * n, y + (X0 - eje) * n + Y * c]); if (d > .12 && !libre(P)) break; P.forEach((q, i) => L[i].push(q)); fin = d; x += s * .05 * c; y += s * .05 * n; h += s * .05 * cur; }
    if (fin < .2) continue; const col = d => d < .5 ? '#ff5a4d' : d < 1 ? '#ffc53d' : '#5fe08a'; for (const l of L) for (const [a, b] of [[0, 10], [10, 20], [20, 60]]) { if (l.length < a + 2) continue; g.beginPath(); for (let i = a; i <= Math.min(b, l.length - 1); i++) g[i === a ? 'moveTo' : 'lineTo'](px(l[i][1]), py(l[i][0])); g.strokeStyle = col(a * .05 + .01); g.globalAlpha = fue * .9; g.lineWidth = 3; g.stroke(); }
    for (const d of [.5, 1, 2]) { const i = Math.round(d / .05); if (L[0].length <= i) break; g.strokeStyle = col(d - .01); g.globalAlpha = fue * .75; g.lineWidth = 2; g.beginPath(); for (const [e, f] of [[0, 1], [1, 0]]) { const a = L[e][i], b = L[f][i]; g.moveTo(px(a[1]), py(a[0])); g.lineTo(px(a[1] + (b[1] - a[1]) * .16), py(a[0] + (b[0] - a[0]) * .16)); } g.stroke(); }
  } g.restore();
}
const libre = P => { for (let i = 0; i <= 8; i++) if (M.suelo(P[0][0] + (P[1][0] - P[0][0]) * i / 8, P[0][1] + (P[1][1] - P[0][1]) * i / 8) !== 1) return false; return true; };
function propio(inter) { // el coche tapa lo que tiene debajo: 4,40 × 1,70 m
  const l = 4.4 * K2, a = 1.7 * K2, x = px(0), y = py(0); g.save(); g.translate(x, y); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 16; if (coche) { const h = l * 1.0, w = h * coche.width / coche.height; g.drawImage(coche, -w / 2, -h / 2, w, h); } else { g.fillStyle = '#5b1220'; g.beginPath(); g.roundRect(-a / 2, -l / 2, a, l, [a * .36, a * .36, a * .26, a * .26]); g.fill(); g.shadowBlur = 0; g.fillStyle = '#16191d'; g.beginPath(); g.roundRect(-a * .4, -l * .23, a * .8, l * .16, 8); g.fill(); g.beginPath(); g.roundRect(-a * .38, l * .19, a * .76, l * .1, 7); g.fill(); g.fillStyle = '#6f1a2a'; g.beginPath(); g.roundRect(-a * .38, -l * .08, a * .76, l * .28, 8); g.fill(); }
  g.shadowBlur = 0; if (inter) { g.fillStyle = '#ffb02e'; const s = inter < 0 ? -1 : 1; for (const e of [-1, 1]) { g.beginPath(); g.arc(s * a * .47, e * l * .45, 6, 0, 7); g.fill(); } } g.restore();
}
