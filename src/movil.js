// Pantalla derecha: enseña el móvil del emulador que sirve el puente (carpeta puente/) y le manda posición, toques, teclas y texto. Aquí no se dibuja ningún mapa: o hay imagen real o se dice qué falta.
const $ = i => document.getElementById(i), r = (v, d) => { const k = 10 ** d; return Math.round(v * k) / k; }, ESPERA = [1, 2, 4, 8, 15, 30];
export class Movil {
  constructor(donde, { puerto = 8765 } = {}) { // donde(): { lat, lon, alt, vel, rumbo } en este instante
    this.donde = donde; this.url = `ws://127.0.0.1:${puerto}`; this.ws = null; this.on = false; this.lista = false; this.fallos = 0; this.est = null; this.err = null; this.pend = null; this.deco = false; this.bm = null; this.dedos = new Map(); this.n = { rec: 0, dib: 0, desc: 0, mal: 0, gps: 0 };
    const c = this.c = $('mpan'), marco = $('movil'), g = this.g = c.getContext('bitmaprenderer'); if (!g) this.err = 'El navegador no puede mostrar la imagen';
    // Los toques nunca llegan a la cámara ni al coche. El soltar de las teclas sí pasa, para que ninguna se quede pisada.
    for (const t of ['mousemove', 'mousedown', 'click', 'wheel']) marco.addEventListener(t, e => e.stopPropagation(), { passive: true }); marco.addEventListener('contextmenu', e => e.preventDefault());
    const punto = (e, fase) => { const b = c.getBoundingClientRect(), k = v => r(Math.min(1, Math.max(0, v)), 4); this.manda({ k: 'toque', fase, x: k((e.clientX - b.left) / b.width), y: k((e.clientY - b.top) / b.height), id: this.dedos.get(e.pointerId).id }); }; // el lienzo tiene la forma exacta de la imagen: no hay bandas que descontar
    c.addEventListener('pointerdown', e => { e.preventDefault(); $('mtxt').blur(); if (e.button || this.dedos.has(e.pointerId)) return; let id = 0; while ([...this.dedos.values()].some(d => d.id === id)) id++; this.dedos.set(e.pointerId, { id, e }); c.setPointerCapture(e.pointerId); punto(e, 'baja'); });
    c.addEventListener('pointermove', e => { const d = this.dedos.get(e.pointerId); if (d) { d.e = e; punto(e, 'mueve'); } }); this.sube = e => { if (this.dedos.has(e.pointerId)) { punto(e, 'sube'); this.dedos.delete(e.pointerId); } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, this.sube);
    for (const [b, v] of [['matras', 'atras'], ['minicio', 'inicio']]) { $(b).addEventListener('pointerdown', e => e.preventDefault()); /* sin foco: Espacio sigue siendo el freno de mano */ $(b).addEventListener('click', () => this.manda({ k: 'tecla', v })); }
    const x = $('mtxt'); x.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape' || e.key === 'Tab') x.blur(); if (e.key === 'Enter' && !e.isComposing) { const v = x.value.trim(); if (v && !this.manda({ k: 'texto', v })) return; x.value = ''; x.blur(); } });
    $('mrei').addEventListener('pointerdown', e => e.preventDefault()); $('mrei').addEventListener('click', () => { this.fallos = 0; this.conecta(); }); setInterval(() => this.tic(), 100); this.ver();
  }
  mostrar(si) { if (si === this.on) return; this.on = si; if (si) { this.fallos = 0; document.exitPointerLock?.(); this.conecta(); } else { for (const d of [...this.dedos.values()]) this.sube(d.e); $('mtxt').blur(); clearTimeout(this.rel); this.corta(); this.ver(); } }
  corta() { const w = this.ws; this.ws = null; this.lista = false; this.est = this.pend = null; this.dedos.clear(); this.bm?.close(); this.bm = null; this.hay = false; if (w) { w.onopen = w.onclose = w.onmessage = null; w.close(); } }
  conecta() {
    clearTimeout(this.rel); this.corta(); this.prox = 0; let w; try { w = this.ws = new WebSocket(this.url); } catch { return this.cae(); } w.binaryType = 'blob';
    w.onopen = () => { this.lista = true; this.manda({ k: 'hola', version: 1 }); this.tic(); this.ver(); }; w.onclose = () => this.cae(); w.onmessage = ({ data: d }) => { this.fallos = 0; if (typeof d !== 'string') return this.imagen(d); let m; try { m = JSON.parse(d); } catch { return; } if (m?.k === 'estado') { this.est = m; if (m.ancho > 0 && m.alto > 0 && !this.hay) this.forma(m.ancho, m.alto); this.ver(); } }; this.ver();
  }
  cae() { this.corta(); if (!this.on) return; const s = ESPERA[Math.min(this.fallos++, ESPERA.length - 1)]; this.prox = performance.now() + s * 1000; this.rel = setTimeout(() => this.conecta(), s * 1000); this.ver(); } // el navegador apunta un error por intento fallido y no se puede evitar: por eso la espera crece hasta 30 s
  manda(m) { if (!this.lista || this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  tic() { if (this.prox) this.cuenta(); if (!this.lista || this.ws.bufferedAmount > 65536) return; const g = this.donde(); if (g && this.manda({ k: 'gps', lat: r(g.lat, 7), lon: r(g.lon, 7), alt: r(g.alt, 1), vel: r(g.vel, 2), rumbo: r(g.rumbo, 1) % 360, t: Math.round(performance.now()) })) this.n.gps++; }
  imagen(d) { this.n.rec++; if (this.pend) this.n.desc++; this.pend = d; if (!this.deco) this.decodifica(); } // mientras se decodifica una, solo se guarda la última
  async decodifica() {
    this.deco = true; while (this.pend) { const d = this.pend, w = this.ws; this.pend = null; try { const b = await createImageBitmap(d); if (w !== this.ws || !w) { b.close(); continue; } if (this.bm) { this.bm.close(); this.n.desc++; } this.bm = b; this.raf ||= requestAnimationFrame(() => { this.raf = 0; this.pinta(); }); } catch { this.n.mal++; } } this.deco = false;
  }
  pinta() { const b = this.bm; if (!b) return; this.bm = null; this.forma(b.width, b.height); this.g?.transferFromImageBitmap(b); b.close(); this.n.dib++; if (!this.hay) { this.hay = true; this.ver(); } }
  forma(a, h) { const f = a + '/' + h; if (f !== this.f) { this.f = f; $('movil').style.setProperty('--ar', a / h); } }
  texto(i, t) { const e = $(i); if (e.textContent !== t) e.textContent = t; }
  cuenta() { const s = Math.ceil((this.prox - performance.now()) / 1000); this.texto('mcue', s > 0 ? `Nuevo intento en ${s} s` : 'Buscando el puente'); }
  ver() { // un solo sitio decide qué se enseña
    const e = this.est, l = this.lista, vivo = l && this.hay && e?.emulador !== false; let c = 'mal', t = 'Sin puente', T = 'Sin conexión con el puente', d = 'Abre una terminal en la carpeta puente de este ordenador y ejecuta:', o = 'arrancar --waze "C:\\ruta\\al\\archivo.apkm"';
    if (l) { o = ''; if (e?.emulador === false) { t = T = 'Emulador apagado'; d = 'El puente está conectado, pero el emulador de Android no responde.'; } else if (e && !e.waze) { c = 'medio'; t = T = 'Waze no está abierto'; d = 'El emulador funciona. Abre Waze en él.'; } else { c = vivo ? 'bien' : 'medio'; t = vivo ? 'Conectado' : 'Esperando'; T = 'Esperando la imagen'; d = 'El puente está conectado y aún no ha mandado la pantalla.'; } } else if (this.on && !this.prox && !this.fallos) { c = 'medio'; t = 'Conectando'; }
    const err = this.err || l && e?.error; $('movil').dataset.e = c; this.texto('mest', t); this.texto('mtit', T); this.texto('mdet', d); this.texto('mord', o); this.texto('merr', err ? String(err) : ''); this.texto('mfra', vivo && err ? String(err) : ''); $('mred').hidden = $('mrei').hidden = $('mcue').hidden = l; this.cuenta(); $('mvac').hidden = vivo; this.c.style.visibility = vivo ? '' : 'hidden'; for (const i of ['matras', 'minicio', 'mtxt']) $(i).disabled = !l;
  }
}
