// El móvil se ejecuta en el navegador. Un enlace antiguo que indica
// un puerto permite elegir el programa local de forma explícita.
const $ = i => document.getElementById(i), r = (v, d) => { const k = 10 ** d; return Math.round(v * k) / k; }, ESPERA = [1, 2, 4, 8, 15, 30];
export class Movil {
  constructor(donde, { puerto } = {}) { // donde(): { lat, lon, alt, vel, rumbo } en este instante
    this.donde = donde; this.forzado = Number.isInteger(puerto) && puerto >= 1 && puerto <= 65535; puerto ||= 8765; this.url = `ws://127.0.0.1:${puerto}`; this.ws = null; this.on = false; this.lista = false; this.fallos = 0; const li = this.lic = document.createElement('a'); li.id = 'mlic'; li.href = 'https://codefather.dev'; li.target = '_blank'; li.rel = 'noopener'; li.textContent = 'Android on WebAssembly by codefather.dev'; li.hidden = true; $('mbar').before(li); /* lo pide la licencia de android-wasm */ this.est = null; this.err = null; this.pend = null; this.deco = false; this.bm = null; this.dedos = new Map(); this.n = { rec: 0, dib: 0, desc: 0, mal: 0, gps: 0 };
    const c = this.c = $('mpan'), marco = $('movil'), g = this.g = c.getContext('bitmaprenderer'); if (!g) this.err = 'El navegador no puede mostrar la imagen';
    // Los toques nunca llegan a la cámara ni al coche. El soltar de las teclas sí pasa, para que ninguna se quede pisada.
    for (const t of ['mousemove', 'mousedown', 'click', 'wheel']) marco.addEventListener(t, e => e.stopPropagation(), { passive: true }); marco.addEventListener('contextmenu', e => e.preventDefault());
    const punto = (e, fase) => { const b = c.getBoundingClientRect(), k = v => r(Math.min(1, Math.max(0, v)), 4); this.manda({ k: 'toque', fase, x: k((e.clientX - b.left) / b.width), y: k((e.clientY - b.top) / b.height), id: this.dedos.get(e.pointerId).id }); }; // el lienzo tiene la forma exacta de la imagen: no hay bandas que descontar
    c.addEventListener('pointerdown', e => { e.preventDefault(); $('mtxt').blur(); if (e.button || this.dedos.has(e.pointerId)) return; let id = 0; while ([...this.dedos.values()].some(d => d.id === id)) id++; this.dedos.set(e.pointerId, { id, e }); c.setPointerCapture(e.pointerId); punto(e, 'baja'); });
    c.addEventListener('pointermove', e => { const d = this.dedos.get(e.pointerId); if (d) { d.e = e; punto(e, 'mueve'); } }); this.sube = e => { if (this.dedos.has(e.pointerId)) { punto(e, 'sube'); this.dedos.delete(e.pointerId); } }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(t, this.sube);
    for (const [b, v] of [['matras', 'atras'], ['minicio', 'inicio']]) { $(b).addEventListener('pointerdown', e => e.preventDefault()); /* sin foco: Espacio sigue siendo el freno de mano */ $(b).addEventListener('click', () => this.manda({ k: 'tecla', v })); }
    const x = $('mtxt'); x.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Tab') e.preventDefault(); if (e.key === 'Escape' || e.key === 'Tab') x.blur(); if (e.key === 'Enter' && !e.isComposing) { const v = x.value.trim(); if (v && !this.manda({ k: 'texto', v })) return; x.value = ''; x.blur(); } });
    if (this.forzado && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      // Un marcador con ?puente no debe pedir acceso al equipo al abrirlo.
      this.elegir = true;
      const web = this.web = document.createElement('button');
      web.type = 'button';
      web.textContent = 'Usar Waze en esta web';
      web.style.cssText = 'background:#204edb;color:white;padding:11px 12px;border:0;border-radius:12px;font-weight:600;cursor:pointer';
      web.addEventListener('pointerdown', e => e.preventDefault());
      web.onclick = () => this.integrado();
      $('mdet').after(web);
    }
    $('mrei').addEventListener('pointerdown', e => e.preventDefault());
    $('mrei').addEventListener('click', () => {
      this.fallos = 0;
      this.elegir = false;
      if (this.forzado) this.conecta();
      else this.entra();
    });
    setInterval(() => this.tic(), 100);
    this.ver();
  }
  mostrar(si) { if (si === this.on) return; this.on = si; if (si) { this.fallos = 0; document.exitPointerLock?.(); this.entra(); } else { this.dir?.mostrar(false); for (const d of [...this.dedos.values()]) this.sube(d.e); $('mtxt').blur(); clearTimeout(this.rel); this.corta(); this.ver(); } }
  integrado() {
    if (!this.forzado) return;
    this.forzado = this.elegir = false;
    clearTimeout(this.rel);
    this.prox = this.fallos = 0;
    this.corta();
    this.web?.remove();
    this.web = null;
    $('mrei').textContent = 'Reintentar';
    try {
      const enlace = new URL(location.href);
      enlace.searchParams.delete('puente');
      enlace.searchParams.set('movil', '1');
      history.replaceState(history.state, '', enlace);
    } catch { /* La sesión actual también funciona sin cambiar el marcador. */ }
    if (this.on) this.entra();
  }
  async entra() {
    if (this.elegir) return this.ver();
    if (this.dir) return this.dir.mostrar(true); if (this.forzado) { if (this.on) this.conecta(); return; } /* el puente solo se usa con ?puente=8765 */ this.sinNav = this.sinCarga = false; this.ver(); try { const M = await import('../puente/directo/publico.mjs' + (this.vez ? '?v=' + this.vez : '')); if (await M.disponible()) { if (!this.dir) { const sitio = document.createElement('div'); sitio.id = 'mdir'; $('movil').append(sitio); $('movil').classList.add('directo'); this.dir = new M.Publico({ sitio, donde: this.donde, aviso: (t, c = 'medio') => { $('movil').dataset.e = c; this.texto('mest', t); } }); } this.dir.mostrar(this.on); return; } this.sinNav = true; } catch (e) { console.warn('móvil en la página:', e); this.sinCarga = true; this.vez = (this.vez || 0) + 1; } this.ver();
  }
  corta() { const w = this.ws; this.ws = null; this.lista = false; this.est = this.pend = null; this.dedos.clear(); this.bm?.close(); this.bm = null; this.hay = false; if (w) { w.onopen = w.onclose = w.onmessage = null; w.close(); } }
  conecta() {
    if (!this.forzado || !this.on || this.elegir) return;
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
    const e = this.est, l = this.lista, vivo = l && this.hay && e?.emulador !== false; let c = 'mal', t = 'Sin puente', T = 'Waze en tu ordenador', d = 'La app real, en este PC, sigue al coche.', pasos = true;
    if (l) { pasos = false; if (e?.emulador === false) { t = T = 'Android está apagado'; d = 'El puente funciona. Falta poner en marcha Android y elegir tu archivo de Waze.'; } else if (e && !e.waze) { c = 'medio'; t = T = 'Waze no está abierto'; d = 'Android funciona. Abre Waze en él.'; } else { c = vivo ? 'bien' : 'medio'; t = vivo ? 'Conectado' : 'Esperando'; T = 'Esperando la imagen'; d = 'El puente está conectado y aún no ha mandado la pantalla.'; } } else if (this.on && !this.prox && !this.fallos) { c = 'medio'; t = 'Conectando'; }
    if (!this.forzado && !this.sinNav && !this.ws && !this.prox && !this.dir) { pasos = false; c = 'medio'; t = T = 'Preparando el móvil'; d = ''; } if (this.sinCarga) { pasos = false; c = 'mal'; t = 'Sin cargar'; T = 'No se ha podido cargar el móvil'; d = 'Revisa la conexión y vuelve a intentarlo.'; } if (this.sinNav) { pasos = false; c = 'mal'; t = 'No disponible'; T = 'Ábrelo con Chrome o Edge'; d = 'Waze funciona dentro de esta página en Chrome o Edge de escritorio. Este navegador no puede.'; }
    if (this.web) {
      this.web.hidden = vivo;
      pasos = false;
      $('mrei').textContent = this.elegir ? 'Conectar al programa local' : 'Reintentar conexión local';
      if (!l) {
        T = 'Waze en el navegador';
        t = this.elegir ? 'Elige el modo' : this.prox ? 'Sin conexión local' : 'Conectando';
        d = this.elegir ? 'Este enlace indica un puerto local. Puedes abrir el móvil aquí sin instalar nada en el PC.'
          : 'Puedes usar el móvil del simulador sin esperar a la conexión local.';
      }
    }
    const err = this.err || l && e?.error; $('movil').dataset.e = c; this.texto('mest', t); this.texto('mtit', T); this.texto('mdet', d); $('mpasos').hidden = !pasos; $('mandr').hidden = !(l && !(e?.emulador && e?.waze)); this.texto('merr', err ? String(err) : ''); this.texto('mfra', vivo && err ? String(err) : ''); $('mcue').hidden = $('mred').hidden = l || !this.forzado || !!this.elegir; $('mrei').hidden = l || !this.forzado && !this.sinCarga; this.cuenta(); this.lic.hidden = !(l && e?.ancho === 1440 && e?.alto === 3120); $('mvac').hidden = vivo; this.c.style.visibility = vivo ? '' : 'hidden'; for (const i of ['matras', 'minicio', 'mtxt']) $(i).disabled = !l;
  }
}
