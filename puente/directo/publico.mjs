// Entrada de src/movil.js. El juego permanece en su URL y sin aislamiento.
// Solo el documento del teléfono obtiene memoria compartida y los workers.
// Si un corte impidió importar el plano, el navegador también recuerda
// el error de esa dependencia. El segundo intento le da una URL propia.
const intento = new URL(import.meta.url).searchParams.get('v');
const { Plano } = await import('./plano.mjs' + (/^\d{1,8}$/.test(intento) ? '?v=' + intento : ''));
const carpeta = new URL('./',import.meta.url);
const recurso = n => new URL(n,carpeta);
export const enWeb = true;
// El GPS del simulador solo necesita el lienzo y su worker. Si el navegador
// no puede iniciar Android, sigue estando disponible en el mismo móvil.
export function disponible() {
  return !!(globalThis.Worker && globalThis.ResizeObserver && globalThis.OffscreenCanvas &&
    globalThis.HTMLCanvasElement?.prototype.transferControlToOffscreen);
}
export function puedeAndroid() {
  return !!(disponible() && globalThis.isSecureContext && navigator.serviceWorker &&
    navigator.storage && navigator.locks && globalThis.indexedDB?.databases &&
    globalThis.WebAssembly?.Suspending && globalThis.DecompressionStream && globalThis.MessageChannel);
}

async function activar() {
  const registro = await navigator.serviceWorker.register(recurso('publica.js'),{
    scope:carpeta.href, updateViaCache:'none',
  });
  if (registro.scope !== carpeta.href) throw new Error('No se pudo aislar el móvil.');
  // Espera la actualización igual que en GitHub Pages. El trabajador
  // anterior puede desconocer el formato de los nuevos datos guardados.
  if (registro.active) await Promise.race([registro.update().catch(() => {}),new Promise(ok => setTimeout(ok,8000))]);
  if (!registro.installing && !registro.waiting && registro.active?.state === 'activated') return;
  await new Promise((ok,error) => {
    const sw = registro.installing || registro.waiting || registro.active;
    if (!sw) return error(new Error('No se pudo activar el móvil.'));
    const espera = setTimeout(() => error(new Error('La preparación del móvil tarda demasiado.')),25000);
    function sigue() {
      if (!['activated','redundant'].includes(sw.state)) return;
      clearTimeout(espera);
      sw.removeEventListener('statechange',sigue);
      if (sw.state === 'activated') ok();
      else error(new Error('No se pudo activar el móvil en el navegador.'));
    }
    sw.addEventListener('statechange',sigue);
    sigue();
  });
}

export class Publico {
  constructor({sitio,donde,aviso}) {
    this.donde = donde;
    this.aviso = aviso;
    this.activo = false;
    this.estado = ['Preparando','medio'];
    this.reloj = null;
    this.puerto = null;
    this.gpsEnviados = 0;
    const raiz = sitio.attachShadow({mode:'open'});
    raiz.innerHTML = `
      <div class="modos" role="group" aria-label="Pantalla del móvil">
        <button id="waze" type="button">Waze</button>
        <button id="gps" type="button">GPS del coche</button>
      </div>
      <div id="opcionesGPS">
      <label id="preferencia" hidden title="Al conducir a mano, actualiza el GPS entre imágenes. El contador mide dibujos del mapa o envíos al móvil. No indica los FPS de Waze.">
        <input id="ritmo" type="checkbox" aria-describedby="efecto">
        <span><b id="turno">Priorizar el GPS</b><small id="efecto">El juego puede ir más lento.</small></span>
      </label>
      <button id="juntos" hidden type="button" title="Ver Waze y el GPS del coche a la vez. El dibujo 3D queda en pausa.">Waze + GPS</button>
      </div>
      <section id="android" aria-label="Waze en Android">
        <div id="conectado" role="status" hidden></div>
        <p id="aviso" role="status">Preparando el móvil…</p>
        <button id="retry" hidden>Reintentar</button>
      </section>
      <section id="mapa" aria-label="GPS del simulador" hidden>
        <canvas aria-label="Trazado de las vías presentes en el juego"></canvas>
        <div id="falloPlano" hidden role="status">
          <span>No se ha podido dibujar el mapa.</span>
          <button type="button" id="reponerPlano">Reintentar</button>
        </div>
        <i id="cursorRuta" hidden aria-hidden="true"></i>
        <div class="datos">
          <div class="estado"><span class="punto"></span><span id="nombreGps">GPS<span> del simulador</span></span><span id="local">Ruta local</span>
            <button type="button" id="trazar" aria-pressed="false" title="Elige un destino en las vías cargadas del simulador">Destino</button>
          </div>
          <strong id="zona"></strong>
          <div id="coords"></div>
          <div id="instruccion"><strong id="maniobra" role="status"></strong><span id="trayecto"></span></div>
        </div>
        <button type="button" id="orientar" title="Cambiar orientación" aria-label="Cambiar orientación al norte"><span>N</span><i></i></button>
        <div class="zoom"><button type="button" id="mas" aria-label="Acercar">+</button><button type="button" id="menos" aria-label="Alejar">−</button></div>
        <div class="pie">
          <div class="velocidad"><strong id="vel">0</strong><small>km/h</small></div>
          <div class="info"><span id="curso"></span><span id="elevacion"></span></div>
        </div>
        <small id="credito">Circuito del simulador</small>
      </section>`;
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = recurso('publico.css').href;
    raiz.prepend(css);
    const $ = id => raiz.getElementById(id);
    this.$ = $;
    this.plano = new Plano(raiz,donde);
    $('ritmo').addEventListener('click',e => { if (e.detail) e.currentTarget.blur(); });
    $('ritmo').addEventListener('keydown',e => {
      if (e.code === 'Space') e.stopPropagation();
    });
    $('gps').onclick = () => this.modo(true);
    // Preparar las indicaciones al ver el plano, incluso si se pierde la
    // conexión antes del primer toque. Waze no depende de este módulo.
    let intentos = 0, carga;
    this.prepararGuia = () => {
      if (!carga) {
        const consulta = intentos ? '?v=' + intentos : '';
        carga = import('./guia-local.mjs' + consulta).then(({ GuiaLocal }) => {
          this.plano.guia = new GuiaLocal(this.plano);
          return this.plano.guia;
        }).catch(() => {
          intentos++;
          carga = null;
          return null;
        });
      }
      return carga;
    };
    $('trazar').onclick = async e => {
      const boton = $('trazar');
      if (boton.disabled) return;
      boton.disabled = true;
      const guia = await this.prepararGuia();
      boton.disabled = false;
      if (!guia) { boton.textContent = 'Reintentar'; return; }
      if (!guia.activa) boton.textContent = 'Destino';
      if (this.gps && this.activo) guia.alternar(!e.detail);
    };
    $('waze').onclick = () => this.modo(false);
    $('retry').onclick = () => this.cargar();
    for (const b of raiz.querySelectorAll('button')) {
      b.addEventListener('pointerdown', e => e.preventDefault());
      b.addEventListener('keydown',e => e.stopPropagation());
    }
    addEventListener('message',e => {
      if (!this.marco || e.origin !== location.origin || e.source !== this.marco.contentWindow || !e.data) return;
      const m = e.data;
      if (this.inicio && (m.k === 'android.listo' ||
          (m.k === 'android.estado' && typeof m.texto === 'string') ||
          (m.k === 'android.coche' && e.ports.length === 1))) {
        clearTimeout(this.inicio.plazo);
        this.inicio = null;
        this.cargando = false;
        this.$('aviso').hidden = this.$('retry').hidden = true;
        this.marco.hidden = false;
      }
      if (m.k === 'android.coche' && e.ports.length === 1) {
        this.cerrarPuerto();
        this.puerto = e.ports[0];
        this.puerto.onmessage = () => { this.pendiente = false; };
        // A 20 ms hay margen para que el receptor tarde en contestar y
        // para las esperas del simulador. Se limita a una muestra en vuelo.
        this.reloj = setInterval(() => this.tick(),20);
        this.tick();
      } else if (m.k === 'android.estado' && typeof m.texto === 'string') {
        this.estado = [m.texto, m.color];
        this.informar();
      } else if (m.k === 'android.fin') this.cerrarPuerto();
      else if (m.k === 'android.recargar' && !this.puerto && !this.inicio) {
        // El teléfono ya ha cerrado. Si falla la recarga, se puede
        // recuperar el panel sin perder el coche ni el disco.
        this.marco.hidden = true;
        this.marco.onerror = this.esperar().fallo;
      } else if (m.k === 'android.foco') {
        window.focus();
        // El móvil devuelve «ocultar» a false cuando se pulsa Escape.
        // Los toques devuelven el foco sin enviar ese campo.
        if (m.ocultar===false && this.plano.conAndroid) this.cerrarVista?.();
        if (m.ocultar) window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyM',key:'m'}));
      }
    });
    this.modo(new URLSearchParams(location.search).get('movil') === 'gps');
    addEventListener('pagehide',() => {
      this.cerrarPuerto();
      this.plano.mostrar(false);
    });
    addEventListener('pageshow',e => { if (e.persisted) this.plano.mostrar(this.activo && this.gps); });
  }
  async cargar() {
    // Un iframe puede disparar load aunque haya fallado el HTML o falte el
    // módulo que activa los botones. Esperar una señal del propio móvil.
    // Nunca se sustituye un Android que haya contestado.
    if (this.puerto || (this.marco && !this.inicio) ||
        (this.inicio && this.$('retry').hidden)) return;
    if (this.inicio) clearTimeout(this.inicio.plazo);
    this.inicio = null;
    this.marco?.remove();
    this.marco = null;
    this.cargando = false;
    this.$('retry').hidden = true;
    const texto = this.$('aviso');
    texto.hidden = false;
    if (!puedeAndroid()) {
      this.estado = ['Solo GPS','medio'];
      this.informar();
      texto.textContent = 'Para abrir Waze, usa Chrome o Edge de escritorio actualizado con los datos del sitio activados. Puedes usar el GPS del coche aquí mismo.';
      return;
    }
    const intento = this.esperar();
    try {
      await activar();
      if (this.inicio !== intento) return;
      const f = this.marco = document.createElement('iframe');
      f.hidden = true;
      f.allow = 'cross-origin-isolated';
      f.title = 'Waze en Android';
      f.src = recurso('movil.html').href;
      f.referrerPolicy = 'no-referrer';
      f.onerror = intento.fallo;
      this.$('android').appendChild(f);
    } catch (e) {
      if (this.inicio !== intento) return;
      clearTimeout(intento.plazo);
      this.inicio = null;
      this.marco?.remove();
      this.marco = null;
      this.cargando = false;
      this.estado = ['No disponible','mal'];
      this.informar();
      texto.textContent = 'No se pudo preparar Android. Usa Chrome o Edge actualizado con los datos del sitio activados.';
      this.$('retry').hidden = false;
    }
  }
  esperar() {
    this.$('retry').hidden = true;
    const texto = this.$('aviso');
    texto.hidden = false;
    texto.textContent = 'Preparando el móvil…';
    this.cargando = true;
    this.estado = ['Preparando','medio'];
    this.informar();
    const intento = this.inicio = {};
    const reintentar = () => {
      if (this.inicio !== intento) return;
      this.estado = ['Sin respuesta','medio'];
      this.informar();
      texto.textContent = 'El móvil tarda en responder. Puedes esperar o volver a intentarlo sin salir del juego.';
      this.$('retry').hidden = false;
    };
    intento.fallo = reintentar;
    intento.plazo = setTimeout(reintentar,25000);
    return intento;
  }
  informar() {
    if (!this.activo) return;
    if (this.gps) this.aviso('GPS del juego','bien');
    else this.aviso(...this.estado);
  }
  modo(gps) {
    this.gps = gps;
    const $ = this.$;
    $('gps').setAttribute('aria-pressed',String(gps));
    $('waze').setAttribute('aria-pressed',String(!gps));
    $('android').hidden = gps && !this.plano.conAndroid;
    $('mapa').hidden = !gps;
    this.plano.mostrar(this.activo && gps);
    if (this.activo && gps && !this.plano.guia) this.prepararGuia();
    if (!gps && this.activo && !this.marco && !this.cargando) this.cargar();
    this.informar();
  }
  mostrar(si) {
    this.activo = !!si;
    this.modo(this.gps);
    if (!si) { this.ultima = null; this.pulso = null; this.puerto?.postMessage(null); }
    else this.tick();
  }
  tick() {
    if (!this.puerto || !this.activo || this.pendiente) return;
    const g = this.donde();
    if (!g) return;
    const {lat,lon,alt,rumbo} = g;
    const t = performance.timeOrigin+performance.now(), a = this.ultima;
    // El reloj de la física se puede detener mientras el temporizador del
    // móvil sigue activo. Una repetición de ese punto no es un avance.
    const paso = globalThis.sim?.t;
    if (paso !== this.paso || this.pulso == null) {
      this.paso = paso;
      this.pulso = t;
    }
    const enPausa = Number.isFinite(paso) && t-this.pulso>1000;
    const vel = enPausa ? 0 : g.vel;
    if (a && a.enPausa===enPausa && a.vel===vel && a.lat===lat &&
        a.lon===lon && a.alt===alt && a.rumbo===rumbo && t-a.t<500) return;
    this.pendiente = true;
    this.ultima = {lat,lon,alt,vel,rumbo,t,enPausa};
    this.puerto.postMessage(this.ultima);
    this.gpsEnviados++;
  }
  cerrarPuerto() {
    clearInterval(this.reloj);
    this.puerto?.postMessage(null);
    this.puerto?.close();
    this.puerto = null;
    this.pulso = null;
    this.ultima = null;
    this.pendiente = false;
  }
}
