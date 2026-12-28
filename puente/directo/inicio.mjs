import { leerPaquete } from './navegador/paquete.mjs';
import { compararGPS } from './navegador/entrada.mjs';
import { leerFicha, guardarFicha, prepararAlmacen, existeDisco, conDisco, borrarDisco } from './almacen.mjs';

const $ = nombre => document.getElementById(nombre);
const ocultar = (id, si = true) => { $(id).hidden = si; };
const texto = (id, valor) => { if ($(id).textContent !== valor) $(id).textContent = valor; };
const pausa = ms => new Promise(ok => setTimeout(ok, ms));
const mostrar = (id, valor) => { texto(id, valor || ''); ocultar(id, !valor); };
const aviso = s => mostrar('aviso', s);
const error = s => mostrar('alerta', s);
const n = v => v.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const duracion = s => s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + s % 60 + ' s';
const movil = $('tel');
let conf, archivo, worker, ficha, audio, soltar, juego, ultima, anterior, muestra;
let compacto = false, encendido = false, ocupado = false, disponible = false, actualizar = false;
let seleccion = 0, deRed = 0, local = 0, ruta = false, guardable = true, gpu;
let motor, direccion, cerrando = false;

function enviar(k, mensaje = {}, puertos = []) {
  worker?.postMessage({ k, ...mensaje }, puertos);
}
function fase(mensaje, p) {
  texto('fase', mensaje);
  texto('indicacion', mensaje);
  if (Number.isFinite(p)) $('barra').value = p;
  else $('barra').removeAttribute('value');
}
function detener(mensaje) {
  ocupado = false;
  error(mensaje || 'Android ha dejado de responder.');
  ocultar('recargar', false);
  ocultar('durante');
  ocultar('encender');
  if (worker) ocultar('apagar', false);
}
function refrescar() {
  const conservar = !actualizar && !!ficha && !archivo;
  ocultar('guardado', !conservar);
  ocultar('elegir', conservar);
  ocultar('cancelar', !actualizar || !ficha || encendido);
  texto('accion', encendido ? 'Instalar Waze' : conservar ? 'Continuar' : 'Iniciar Waze');
  $('encender').disabled = !disponible || ocupado || (!archivo && !conservar);
  if (conservar) {
    texto('version', ficha.version ? 'Versión ' + ficha.version + ' · En este navegador' : 'Comprobar el teléfono guardado');
    texto('subtitulo', 'Móvil guardado');
    texto('resumen', 'Tu móvil está guardado en este navegador. Continúa para abrir Waze y conducir.');
  }
}
function grafica() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const nombre = String(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|lavapipe|warp|basic render/i.test(nombre);
  } catch { return false; }
}

async function preparar() {
  if (!isSecureContext || !navigator.serviceWorker || !navigator.storage) {
    throw new Error('Abre esta dirección en una pestaña independiente de Chrome o Edge con HTTPS.');
  }
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.source !== navigator.serviceWorker.controller || e.data?.k !== 'lectura') return;
    deRed += e.data.descargado;
    local += e.data.cache;
  });
  const control = await navigator.serviceWorker.register('/aislar.js', { scope: '/', updateViaCache: 'none' });
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await Promise.race([pausa(5000), new Promise(ok => navigator.serviceWorker.addEventListener(
      'controllerchange', ok, { once: true }))]);
  }
  if (!crossOriginIsolated || !navigator.serviceWorker.controller) {
    if (!sessionStorage.getItem('aislar') && control.active) {
      sessionStorage.setItem('aislar', '1');
      location.reload();
      return;
    }
    throw new Error('No se pudo aislar Android. Ábrelo en una pestaña propia con Chrome o Edge actualizado.');
  }
  sessionStorage.removeItem('aislar');
  if (typeof WebAssembly.Suspending !== 'function' || typeof SharedArrayBuffer !== 'function' ||
      !movil.transferControlToOffscreen || !navigator.locks || !indexedDB.databases) {
    throw new Error('Usa Chrome o Edge de escritorio actualizado con almacenamiento normal.');
  }
  const existe = await existeDisco();
  ficha = existe && (leerFicha() || { version: null });
  ocultar('borrar', !existe);
  const tam = Number(localStorage.getItem('anchoWaze'));
  if ([360, 432, 540].includes(tam)) $('tam').value = String(tam);
  const opcion = localStorage.getItem('motorWaze');
  if (['gpu', 'cpu', 'auto'].includes(opcion)) $('motor').value = opcion;
  gpu = grafica();
  refrescar();
  for (let vuelta = 0; vuelta < 90; vuelta++) {
    const r = await fetch('/config.json', { headers: { 'X-Android': '1' }, cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error('No responde el servidor del simulador.');
    conf = await r.json();
    if (conf.error) throw new Error('El servidor no pudo comprobar la imagen de Android.');
    if (conf.listo) break;
    aviso('El servidor está verificando Android. El botón se activará en cuanto termine.');
    await pausa(1500);
  }
  if (!conf?.listo) throw new Error('La imagen de Android todavía no está disponible. Recarga en un momento.');
  if (conf.internet && conf.internet !== (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/red/') {
    throw new Error('El servicio de red debe estar en este mismo sitio.');
  }
  aviso(conf.internet ? null : 'Esta prueba de Android está sin conexión. Waze necesita internet para cargar el mapa.');
  ocultar('conducir', !conf.juego);
  ocultar('elegirJuego', !conf.juego);
  disponible = true;
  refrescar();
}

async function seleccionar(file) {
  if (!file || ocupado) return;
  const turno = ++seleccion;
  archivo = null;
  error();
  texto('archivoNombre', file.name);
  texto('detalleArchivo', 'Comprobando el paquete…');
  refrescar();
  try {
    const partes = await leerPaquete(file, Math.round(600 * Number($('tam').value) / 1440));
    if (turno !== seleccion) return;
    archivo = file;
    texto('detalleArchivo', partes.length + ' APK · ARM64 · ' + n(file.size / 1048576) + ' MiB');
    texto('subtitulo', 'Paquete listo');
    refrescar();
  } catch (e) {
    if (turno !== seleccion) return;
    texto('detalleArchivo', 'Elige otro archivo');
    error(e.message);
  }
}
function lecturas(m) {
  const tiempo = duracion(m.segundos);
  texto('tiempo', tiempo);
  texto('subtitulo', tiempo + ' · ' + motor);
  texto('lectura', n(deRed / 1048576) + ' MiB descargados · ' + n(local / 1048576) + ' MiB reutilizados');
  texto('fps', n(m.fps) + ' FPS');
  texto('tasa', n(m.frecuencia) + ' Hz');
  const vel = m.coche ? n(m.coche.vel * 3.6) + ' km/h' : '—';
  texto('vel', vel);
  texto('dato', vel + ' · ' + n(m.fps) + ' FPS');
  texto('fuente', motor + ' · ' + (m.gps ? 'GPS conectado' : 'Esperando al GPS') +
    '. La frecuencia indica envíos al receptor. Waze recibe posiciones según los intervalos de Android.');
  if (m.coche) ultima = m.coche;
}
function diagnostico(m) {
  $('comprobar').disabled = false;
  if (m.error) return texto('diagnostico', m.error);
  const d = compararGPS(m.resultado, anterior, muestra, performance.now());
  anterior = d.contador;
  const s = [];
  if (m.resultado.gps) {
    s.push('Android marca ' + n(m.resultado.gps[2] * 3.6) + ' km/h.');
    if (d.metros != null) s.push('Distancia al coche al pedir la lectura, ' + n(d.metros) + ' m.');
  }
  if (d.incremento != null) s.push('Waze recibió ' + d.incremento + ' posiciones en ' + n(d.segundos) + ' s.');
  else if (d.contador) s.push('Waze ha recibido ' + d.contador.entregas + ' posiciones. Compruébalo otra vez para comparar.');
  else s.push('No consta ninguna entrega a Waze. Comprueba el permiso de ubicación y abre la app.');
  texto('diagnostico', s.join(' '));
}

function salir() {
  enviar('coche');
  juego?.remove();
  juego = null;
  document.body.classList.remove('conduciendo');
  ocultar('carretera');
  ocultar('regresar');
  ocultar('terminal', false);
  document.querySelector('.cabecera').hidden = true;
}
function conducir() {
  if (juego || !encendido) return;
  const opciones = {
    circuito: 'circuito', valencia: 'mapa=es&lat=39.4699&lon=-0.3763',
    madrid: 'mapa=es&lat=40.4340&lon=-3.7030', elegir: '',
  };
  enviar('prueba', { activa: false });
  document.body.classList.add('conduciendo');
  document.querySelector('.cabecera').hidden = false;
  juego = document.createElement('iframe');
  juego.allow = 'cross-origin-isolated';
  juego.title = 'Simulador de conducción';
  const base = opciones[$('zona').value] || '';
  const params = new URLSearchParams(location.search);
  const prueba = params.has('paso') ? '&paso&panel&v=36&calidad=baja&sombras=0&gl&msaa=0&dpr=.6' : '';
  juego.src = '/juego/?movil=1&' + base + prueba;
  juego.addEventListener('load', () => juego?.focus());
  ocultar('carretera', false);
  $('carretera').append(juego);
  juego.focus();
}
addEventListener('message', e => {
  if (e.origin !== location.origin || !juego || e.source !== juego.contentWindow) return;
  if (e.data?.k === 'telefono.coche' && e.ports.length === 1) enviar('coche', {}, [e.ports[0]]);
  if (e.data?.k === 'telefono.ver') {
    ocultar('terminal', !e.data.ver);
    ocultar('regresar', !!e.data.ver);
  }
});
$('salir').onclick = $('regresar').onclick = salir;
$('conducir').onclick = conducir;
$('probar').onclick = () => enviar('prueba', { activa: !ruta });
$('comprobar').onclick = () => {
  muestra = ultima;
  $('comprobar').disabled = true;
  texto('diagnostico', 'Consultando el receptor de Android…');
  enviar('comprobar');
};
$('ayuda').onclick = () => $('guia').showModal();
$('borrar').onclick = () => {
  $('confirmar').returnValue = '';
  $('confirmar').showModal();
};
$('confirmar').onclose = async () => {
  if ($('confirmar').returnValue !== 'borrar') return;
  try { await borrarDisco(); location.reload(); } catch (e) { error(e.message); }
};
$('cambiar').onclick = () => {
  actualizar = true;
  texto('archivoNombre', 'Elige la nueva versión de Waze');
  refrescar();
};
$('cancelar').onclick = () => {
  seleccion++;
  archivo = null;
  $('paquete').value = '';
  actualizar = false;
  error();
  refrescar();
};
$('paquete').onchange = e => seleccionar(e.target.files[0]);
$('elegir').ondragover = e => { e.preventDefault(); $('elegir').classList.add('activo'); };
$('elegir').ondragleave = () => $('elegir').classList.remove('activo');
$('elegir').ondrop = e => {
  e.preventDefault();
  $('elegir').classList.remove('activo');
  seleccionar(e.dataTransfer.files[0]);
};
$('recargar').onclick = () => location.reload();
$('ver').onclick = () => {
  $('reposo').hidden = !$('reposo').hidden;
  texto('ver', $('reposo').hidden ? 'Ocultar arranque' : 'Ver Android');
};

function manejar({ data: m }) {
  switch (m.k) {
    case 'fase': fase(m.texto, m.porcentaje); break;
    case 'pantalla': ocultar('ver', false); break;
    case 'medida': lecturas(m); break;
    case 'falta':
      encendido = true;
      ocupado = false;
      actualizar = true;
      ocultar('durante');
      ocultar('ajustes');
      ocultar('antes', false);
      texto('resumen', 'Android ha arrancado, pero no encuentra Waze en este perfil. Elige el paquete para instalarlo.');
      refrescar();
      break;
    case 'instalado':
      encendido = true;
      archivo = null;
      $('paquete').value = '';
      if (m.guardado && guardable) {
        try {
          ficha = guardarFicha(m.version, motor);
          texto('resumen', (m.nueva ? 'Instalación guardada.' : 'Has recuperado tu instalación.') +
            ' Prepara tu ruta en Waze y elige dónde empezar a conducir.');
        } catch { aviso('El navegador no ha podido confirmar el guardado. Revisa el espacio libre.'); }
      }
      ocultar('reposo');
      ocultar('teclas', false);
      ocultar('escribir', false);
      texto('paciencia', 'Configura Waze en la pantalla del móvil. El inicio de sesión y los permisos los decides tú.');
      ocultar('ver');
      document.body.classList.add('activo');
      break;
    case 'actividad':
      if (m.abierta) {
        ocupado = false;
        ocultar('durante');
        ocultar('listo', false);
        if (!compacto && innerWidth <= 800) $('terminal').scrollIntoView({ block: 'center' });
        compacto = true;
      }
      break;
    case 'disco':
      guardable = false;
      aviso('Android ha tenido un problema al guardar. Comprueba el espacio de este sitio antes de cerrar.');
      break;
    case 'audio': if (audio && !audio.muted) audio.onChunk(m.trozo); break;
    case 'comprobacion': diagnostico(m); break;
    case 'aviso': aviso(m.texto); break;
    case 'fallo': if (juego) salir(); detener(m.texto); break;
    case 'ruta':
      ruta = !!m.activa;
      texto('probar', ruta ? 'Detener prueba' : 'Probar GPS');
      break;
    case 'apagado':
      soltar?.();
      if (m.guardado) location.reload();
      else detener('El móvil se detuvo sin confirmar el guardado. Revisa el espacio libre del navegador.');
      break;
  }
}
async function sesion() {
  await prepararAlmacen();
  const opcion = $('motor').value;
  const acelerado = opcion === 'auto' ? gpu : opcion === 'gpu';
  motor = acelerado ? 'WebGL 2' : 'Procesador';
  localStorage.setItem('motorWaze', opcion);
  localStorage.setItem('anchoWaze', $('tam').value);
  const lienzo = movil.transferControlToOffscreen();
  worker = new Worker('/terminal.mjs', { type: 'module', name: 'Android' });
  worker.onerror = () => detener('No se pudo ejecutar Android. Comprueba que tienes memoria libre y el navegador está actualizado.');
  worker.onmessage = manejar;
  const fin = new Promise(ok => { soltar = ok; });
  enviar('inicio', {
    canvas: lienzo, gpu: acelerado, ancho: Number($('tam').value),
    archivo, disco: conf.disco, internet: conf.internet,
  }, [lienzo]);
  ocultar('apagar', false);
  await fin;
  worker.terminate();
  worker = null;
}
$('encender').onclick = async () => {
  if (ocupado || !disponible || (!archivo && !ficha)) return;
  ocupado = true;
  error();
  ocultar('antes');
  ocultar('durante', false);
  fase(encendido ? 'Instalando Waze' : 'Preparando el teléfono');
  if (encendido) return enviar('instalar', { archivo });
  try { await conDisco(sesion); } catch (e) {
    if (worker) return detener(e.message);
    ocupado = false;
    ocultar('durante');
    ocultar('antes', false);
    error(e.message);
    refrescar();
  }
};
$('apagar').onclick = () => {
  if (cerrando) return;
  cerrando = true;
  $('apagar').disabled = true;
  $('apagar').querySelector('span').textContent = 'Guardando y apagando…';
  enviar('apagar');
  setTimeout(() => { if (worker) detener('Android está tardando en apagarse. Puedes recargar la página.'); }, 65000);
};
$('abrir').onclick = () => enviar('abrir');
$('inicio').onclick = () => enviar('tecla', { v: 'inicio' });
$('atras').onclick = () => enviar('tecla', { v: 'atras' });
$('sonido').onclick = async () => {
  try {
    if (!audio) {
      const sdk = await import('/assets/web-B3CKuBQ_.js');
      audio = sdk.createAudioOut({ muted: true, holdSeconds: 1 });
    }
    audio.muted = !audio.muted;
    if (!audio.muted) await audio.resume();
    enviar('sonido', { activo: !audio.muted });
    $('sonido').setAttribute('aria-pressed', String(!audio.muted));
  } catch { aviso('El navegador no ha podido activar el sonido.'); }
};
$('escribir').onsubmit = e => {
  e.preventDefault();
  const v = $('texto').value;
  if (v) enviar('texto', { v });
  $('texto').value = '';
  $('texto').blur();
  juego?.focus();
};
$('texto').onkeydown = e => { if (e.key === 'Escape') { e.target.blur(); juego?.focus(); } };
for (const [evento, tipo] of Object.entries({
  pointerdown: 'baja', pointermove: 'mueve', pointerup: 'sube', pointercancel: 'sube', lostpointercapture: 'sube',
})) {
  movil.addEventListener(evento, e => {
    if (tipo === 'baja') {
      if (e.button !== 0) return;
      movil.setPointerCapture(e.pointerId);
      $('texto').blur();
    } else if (tipo === 'mueve' && !movil.hasPointerCapture(e.pointerId)) return;
    const r = movil.getBoundingClientRect();
    enviar('toque', { fase: tipo, id: e.pointerId, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
    if (tipo === 'sube' && juego) juego.focus();
  });
}
movil.oncontextmenu = e => e.preventDefault();
addEventListener('blur', () => enviar('soltar'));
addEventListener('pagehide', () => {
  if (worker) { enviar('apagar'); worker.terminate(); soltar?.(); }
  audio?.close().catch(() => {});
});
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
preparar().catch(e => detener(e.message));
