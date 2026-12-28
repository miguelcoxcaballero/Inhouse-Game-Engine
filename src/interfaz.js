// Pantalla lateral: solo dibuja lo que el piloto devuelve (percepción) y el velocímetro del coche.
import { Vista3D } from './vista3d.js';
const $ = i => document.getElementById(i);
export class Interfaz {
  constructor(cams) {
    this.cams = cams; this.v3 = $('v3'); this.v = new Vista3D(this.v3); this.tAy = 0; this.guia = true; this.ci = {}; for (const k of ['del', 'tras']) { const c = $('cam' + k); c.width = cams[k].w; c.height = cams[k].h; this.ci[k] = c.getContext('2d'); } this.tImg = {}; this.cmp = false; this.err = null;
  }
  get sv() { return this.v.sv; } set sv(x) { this.v.sv = x; }
  texto(id, t) { const e = $(id); if (e.textContent !== t) e.textContent = t; }
  camaras(e, img) {
    for (const k of ['del', 'tras']) { const m = img[k]; if (!m || this.tImg[k] === m.t || !m.px?.length) continue; this.tImg[k] = m.t; const c = this.cams[k], g = this.ci[k]; g.putImageData(new ImageData(m.px, c.w, c.h), 0, 0); const L = e?.L;
      if (k === 'del' && L) for (const [n, s] of [['izq2', -1.5], ['izq', -.5], ['der', .5], ['der2', 1.5]]) { const t = L[n]?.clase; if (!t || t === 'nada') continue; g.beginPath(); let a = false; for (let X = 3.4; X < Math.min(60, L.alcance || 60); X *= 1.08) { const y = L.y0 + s * L.w + X * (L.psi + X * (L.c / 2 + X * L.c1 / 6)), u = c.w / 2 + c.f * y / X, v = c.h / 2 + c.f * (c.pos[1] / X - (L.g || 0) * X / 2 - (L.cab || 0)); a ? g.lineTo(u, v) : g.moveTo(u, v); a = true; } g.strokeStyle = Math.abs(s) < 1 ? '#45a0ff' : '#45a0ff88'; g.lineWidth = Math.abs(s) < 1 ? 4 : 2.5; g.setLineDash(t === 'discontinua' ? [16, 12] : []); g.stroke(); g.setLineDash([]); }
      g.lineWidth = 2.5; g.font = '600 15px sans-serif'; for (const d of e?.cajas?.[k] || []) { if (d.p < .25) continue; const q = (e.V || []).find(v => v.cam === k && v.caja && Math.abs(v.caja.x0 - d.x0) + Math.abs(v.caja.x1 - d.x1) < 1.5); g.strokeStyle = '#ffc247'; g.strokeRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); const t = q ? Math.max(0, Math.abs(q.X) - q.lar / 2 - 2.2).toFixed(0) + ' m' : d.cl; if (d.x1 - d.x0 > 14) { const w = g.measureText(t).width + 8, y = Math.max(0, d.y0 - 19); g.fillStyle = '#ffc247'; g.fillRect(d.x0 - 1, y, w, 19); g.fillStyle = '#1a1608'; g.fillText(t, d.x0 + 3, y + 14.5); } }
      if (k === 'del') for (const s of e?.senal || []) { const [x, y, r] = s.c; g.strokeStyle = '#ff6a5e'; g.beginPath(); g.arc(x, y, r + 4, 0, 7); g.stroke(); g.fillStyle = '#ff6a5e'; g.fillText(s.v, x + r + 8, y + 5); }
    }
  }
  estado(S, e) {
    const k = v => Math.round(Math.abs(v) * 3.6); this.texto('vel', String(k(S.coche.vx))); this.texto('lim', e?.lim ? String(e.lim) : '–'); $('lim').classList.toggle('sin', !e?.lim); this.texto('fij', e?.activo && e.vfija ? String(k(e.vfija)) : '–'); this.v.freno = S.coche.freno > .02 || S.coche.mano > .5; this.v.inter = S.luces.on ? (S.luces.izq ? -1 : S.luces.der ? 1 : 0) : 0;
    let t = 'Conduces tú', d = e?.L?.ok ? 'Piloto listo: pulsa ↓ ↓' : 'Sin líneas de carril', m = 'manual'; if (e?.activo) { m = 'piloto'; t = 'Piloto'; d = e.lider && e.limita === 'coche' ? (e.v < .5 ? 'Parado tras un vehículo' : `Sigue al de delante a ${Math.round(e.lider.g)} m`) : e.limita === 'curva' ? 'Reduce por la curva' : 'En su carril'; if (S.orden?.acelera) d = 'Acelerando tú'; if (e.cambio) { d = e.cambio.fase === 'cambiando' ? 'Cambiando de carril' : e.motivo ? 'Espera: ' + e.motivo[0].toLowerCase() + e.motivo.slice(1) : 'Listo para cambiar'; m = 'cambio'; } if (e.ciego) { t = 'Toma el control'; d = 'No veo las líneas'; m = 'toma'; } }
    this.texto('est', t); this.texto('det', d); $('tablero').dataset.m = m; $('iz').classList.toggle('on', !!(S.luces.on && S.luces.izq)); $('de').classList.toggle('on', !!(S.luces.on && S.luces.der)); this.texto('marcha', S.coche.atras ? 'R' : 'D' + S.coche.marcha); const a = S.msj && S.msj.hasta > S.t ? S.msj.t : ''; this.texto('aviso', a); $('aviso').classList.toggle('on', !!a); $('aviso').classList.toggle('mal', /Toma/.test(a));
    if (S.auto) this.guia = false; $('guia').classList.toggle('on', this.guia); if (this.guia) this.texto('guiad', e?.L?.ok ? 'Pulsa dos veces la flecha abajo' : 'Primero entra en un carril con líneas'); $('ayuda').classList.toggle('fuera', this.tAy > 40);
  }
  verAyuda() { this.tAy = this.tAy > 40 ? 0 : 99; }
  paso(S, dt) { const e = S.pue.est; this.tAy += dt; this.estado(S, e); if (!this.v3.clientWidth) return; // sin pantalla solo quedan los avisos
    const v = this.cmp ? S.verdad() : null; this.v.dibujar(e, dt, v?.V); this.texto('ley', this.v.estimados ? 'Estimado: ángulo muerto' : ''); if (!this.v.g) this.texto('busca', 'Vista 3D no disponible'); else this.texto('busca', e && !e.L ? 'Buscando el carril' : ''); this.camaras(e, S.pue.img); $('cmp').hidden = !v; if (v) this.texto('cmp', v.texto); }
}
