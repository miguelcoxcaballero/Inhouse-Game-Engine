import { leerPaquete } from '../navegador/paquete.mjs';
import { leerFicha, guardarFicha, existeDisco, vigilarDisco, RESERVA, DISCO, apartar, conDisco, borrarDisco } from './almacen.mjs';
import { empezarDiario, apuntar, cerrarDiario, ultimaCaida } from './diario.mjs';
import { direccion, leerRele, guardarRele, probarRele } from './rele.mjs';
import { disponibilidad, bajarAndroid, hacerSitio, prepararSDK } from './recibir.mjs';

const $ = id => document.getElementById(id);
const ver = (id, si = true) => { $(id).hidden = !si; };
const poner = (id, t) => { $(id).textContent = t || ''; };
const explicar = (id,t) => { poner(id,t); ver(id,!!t); };
const decimal = v => v.toLocaleString('es-ES',{maximumFractionDigits:1});
const padre = (k, msg, ports) => parent.postMessage({ k, ...msg }, location.origin, ports || []);
const estado = (texto,color = 'medio') => padre('android.estado',{ texto,color });
const enviar = (k, m, ports) => worker?.postMessage({ k, ...m }, ports || []);
const error = t => explicar('error',t);
const aviso = t => explicar('aviso',t);
let datos = {}, ficha = null, apk, ocupado = false, actualizar = false;
let worker, soltar, audio, guardable = true, instalada = false;
let perdido = false;
let cerrando = false, existe = false, guardar = true;
let rele = null, internet = null, compatible = false;
const SIN_GUARDAR = 'Este navegador no deja guardar (ventana de incógnito o disco lleno). Waze funciona igual, pero la próxima vez tendrás que elegir el APK otra vez.';

function refrescar() {
  const conservar = !!ficha && !actualizar && !apk;
  ver('cambiar',!!ficha && !ocupado);
  ver('guardada',conservar);
  ver('descripcion',!conservar);
  ver('borrar',existe && !ocupado);
  poner('guardada',ficha?.version ? 'Waze guardado · Versión ' + ficha.version : 'Hay un teléfono guardado en este navegador.');
  poner('cambiar',conservar ? 'Poner otro APK' : 'Cancelar');
  poner('arrancar',ocupado ? 'Cargando…' : conservar ? 'Abrir Waze' : 'Cargar Waze');
  if (!ocupado) {
    poner('lectura', '');
    const listo = conservar && ficha.version;
    estado(listo ? 'Guardado' : 'En el navegador', listo ? 'bien' : 'medio');
  }
  $('archivos').disabled = $('motor').disabled = $('ancho').disabled = $('arrancar').disabled = ocupado;
}

function verRele() {
  rele = leerRele();
  ver('limite',!rele);
  ver('conectado',!!rele);
}

async function preparar() {
  verRele();
  if (parent === window) throw new Error('Abre el móvil con la tecla M en el simulador.');
  if (!navigator.serviceWorker?.controller || !crossOriginIsolated ||
      !globalThis.SharedArrayBuffer || !WebAssembly.Suspending ||
      !navigator.locks || !indexedDB.databases || !$('tel').transferControlToOffscreen) {
    throw new Error('Para ejecutar Android usa Chrome o Edge de escritorio actualizado, en una ventana normal.');
  }
  datos = await disponibilidad(CATALOGO);
  existe = !sessionStorage.getItem('sinGuardarWaze') && await existeDisco();
  ficha = existe && (leerFicha() || { version:null });
  const tam = localStorage.getItem('anchoWaze');
  if (['360','432','540'].includes(tam)) $('ancho').value = tam;
  if (localStorage.getItem('motorWaze') === 'cpu') $('motor').value = 'cpu';
  const { held } = await navigator.locks.query();
  const caida = ultimaCaida(held.some(l => l.name === DISCO));
  if (caida) {
    compatible = caida.gpu;
    if (compatible) $('motor').value = 'cpu';
    explicar('caida','La última vez Android se cerró de golpe en «' + caida.fase + '».' + (compatible ? ' Ahora se abre en modo compatible, que va más lento. Lo cambias en Opciones de Android.' : ''));
  }
  refrescar();
  padre('android.listo');
}

// Todo el proceso con una sola pulsación. Comprueba el APK, baja Android si
// falta, y arranca. Si se corta, la siguiente vez sigue por donde iba.
async function cargar(files = []) {
  if (ocupado || worker) return;
  const programa = files.find(f => /\.(?:apk|apkm|xapk)$/i.test(f.name));
  if (files.length && !programa) return error('Ese archivo no es de Waze. Elige un APK, APKM o XAPK.');
  if (!programa && !apk && (!ficha || actualizar)) return $('archivos').click();
  ocupado = true;
  error();
  refrescar();
  try {
    if (programa) {
      apk = null;
      poner('lectura','Comprobando el APK…');
      await leerPaquete(programa, Math.round(600*Number($('ancho').value)/1440));
      apk = programa;
      actualizar = true;
    }
    await conDisco(prepararSitio);
  } catch (e) {
    datos = await disponibilidad(CATALOGO).catch(() => ({}));
    ocupado = false;
    refrescar();
    estado('Sin cargar','mal');
    return error(e.message);
  } finally { ver('barra',false); }
  ver('previo',false); ver('durante');
  estado('Iniciando');
  try {
    await conDisco(ejecutar);
    if (cerrando) location.reload();
  } catch (e) {
    if (!worker) datos = await disponibilidad(CATALOGO).catch(() => datos);
    fallo(e.message);
  }
}

// Primero el hueco del teléfono y después Android base en lo que sobre.
async function prepararSitio() {
  poner('lectura','Preparando el sitio…');
  guardar = !sessionStorage.getItem('sinGuardarWaze');
  const hueco = guardar && await hacerSitio(CATALOGO,() => apartar(existe ? RESERVA/4 : RESERVA));
  if (!existe) guardar = !!hueco;
  try {
    if (!datos.imagen || !datos.nucleo) {
      estado('Bajando Android');
      poner('lectura','Bajando Android…');
      $('barra').value = 0;
      ver('barra');
      await bajarAndroid(CATALOGO, (hecho, total) => {
        $('barra').value = 100*hecho/total;
        poner('lectura','Bajando Android · ' + Math.floor(100*hecho/total) + ' % de ' + Math.round(total/1e6) + ' MB');
      });
      datos = await disponibilidad(CATALOGO);
    }
  } finally { await (hueco && hueco()); }
}

function fallo(t) {
  // Conservar el aviso de guardado fallido incluso si se pulsó Apagar.
  cerrando = false;
  estado('Error de Android','mal');
  if (worker) {
    cerrarDiario();
    ver('durante'); ver('previo',false); ver('velo'); ver('volver'); ver('ver',false);
    poner('fase','Android se ha detenido');
    poner('avance', t);
    $('apagar').disabled = true;
    soltar?.();
  } else {
    ocupado = false;
    ver('durante',false); ver('inferior',false); ver('previo');
    error(t); refrescar();
  }
}

function manejar({data:m}) {
  switch(m.k) {
    case 'fase':
      poner('fase',m.texto + (m.porcentaje != null ? ' · ' + m.porcentaje + ' %' : ''));
      estado(m.texto);
      apuntar(m.texto);
      break;
    case 'medida':
      apuntar();
      poner('avance',Math.floor(m.segundos/60) + ' min ' + m.segundos%60 + ' s · Puedes seguir conduciendo');
      poner('medidas', (m.coche ? Math.round(m.coche.vel*3.6) + ' km/h' : 'Sin coche') +
        '  ·  ' + (m.gps && m.escritos ? 'Envío GPS ' + decimal(m.frecuencia) + ' Hz' : 'GPS en espera') +
        '  ·  ' + decimal(m.fps) + ' FPS');
      break;
    case 'pantalla': ver('ver'); break;
    case 'instalado':
      instalada = true;
      $('abrir').disabled = false;
      apk = null;
      if (guardable && m.guardado) {
        try { ficha = guardarFicha(m.version,$('motor').value); }
        catch { aviso('No se pudo guardar la versión. Comprueba el espacio de este sitio.'); }
      }
      break;
    case 'actividad':
      if (cerrando) break;
      apuntar(m.abierta ? 'Waze en marcha' : 'Android en marcha');
      if (m.abierta) { ver('velo', false); estado(internet ? 'Waze en marcha' : 'Waze sin red', internet ? 'bien' : 'medio'); }
      else estado(internet ? 'Android en marcha' : 'Android sin red');
      break;
    case 'audio': if (audio && !audio.muted) audio.onChunk(m.trozo); break;
    case 'aviso': aviso(m.texto); break;
    case 'disco':
      guardable = false;
      sessionStorage.setItem('sinGuardarWaze','1');
      aviso('El navegador se ha quedado sin sitio. Si Waze falla, recarga la página: arrancará sin guardar.');
      break;
    case 'falta':
      fallo('Waze no estaba en el teléfono. Pulsa «Poner otro APK» y elígelo.');
      break;
    case 'fallo': fallo(m.texto); break;
    case 'apagado':
      if (!m.guardado) return fallo('No se pudo confirmar el guardado de Android.');
      soltar?.(); break;
  }
}

async function ejecutar() {
  guardable = guardar;
  if (!guardar) aviso(SIN_GUARDAR);
  await prepararSDK();
  internet = rele && await probarRele(rele) ? rele : null;
  if (rele && !internet) aviso('Tu conexión de Cloudflare no responde. Waze arranca sin internet.');
  const gpu = $('motor').value === 'gpu';
  if (!compatible) localStorage.setItem('motorWaze',$('motor').value);
  empezarDiario($('motor').value);
  localStorage.setItem('anchoWaze',$('ancho').value);
  const lienzo = $('tel').transferControlToOffscreen();
  worker = new Worker(new URL('./terminal.mjs',import.meta.url), {type:'module',name:'Android del simulador'});
  const fin = new Promise(ok => { soltar = ok; });
  worker.onerror = () => fallo('No se pudo ejecutar Android. Comprueba la memoria libre y la versión de Chrome o Edge.');
  worker.onmessage = manejar;
  const ch = new MessageChannel();
  enviar('coche',{},[ch.port1]);
  padre('android.coche',{},[ch.port2]);
  enviar('inicio',{
    canvas:lienzo, gpu, ancho:Number($('ancho').value), archivo:apk,
    disco:new URL('./image/android-bl-30fe613b.ext4',import.meta.url).href, integrado:true, internet, guardar, memoria:compatible ? 2048 : 3072,
  },[lienzo]);
  ver('inferior');
  const latido = setInterval(() => navigator.serviceWorker.controller?.postMessage('latido'),15000);
  const dejar = guardar ? vigilarDisco(() => {
    if (!worker || cerrando) return;
    perdido = true;
    fallo('El disco del ordenador se ha llenado y el navegador ha borrado el teléfono guardado. Deja unos 5 GB libres y recarga el simulador. Android se bajará otra vez y tendrás que elegir el APK.');
    poner('volver','Recargar el simulador');
  }) : () => {};
  await fin;
  cerrarDiario();
  dejar();
  clearInterval(latido);
  worker.terminate();
  worker = null;
  padre('android.fin');
}

$('archivos').onchange = e => { const files = Array.from(e.target.files); e.target.value = ''; if (files.length) cargar(files); };
for (const k of ['dragenter','dragover','drop','dragleave']) {
  document.addEventListener(k, e => {
    e.preventDefault();
    document.body.classList.toggle('sobre',k === 'dragenter' || k === 'dragover');
    if (k === 'drop' && e.dataTransfer.files.length) cargar(Array.from(e.dataTransfer.files));
  });
}
$('cambiar').onclick = () => {
  actualizar = !actualizar;
  apk = null;
  error(); refrescar();
};
$('arrancar').onclick = () => cargar();
$('motor').onchange = () => { compatible = false; };
$('limite').onsubmit = async e => {
  e.preventDefault();
  const url = direccion($('rele').value);
  if (!url) return explicar('resultado','Esa dirección no vale. Tiene que acabar en .workers.dev.');
  $('conectar').disabled = true;
  explicar('resultado','Comprobando…');
  const bien = await probarRele(url);
  $('conectar').disabled = false;
  if (!bien) return explicar('resultado','No responde. Si la acabas de crear, espera un minuto y prueba otra vez.');
  try { guardarRele(url); } catch { return explicar('resultado','Este navegador no deja guardar la dirección.'); }
  explicar('resultado');
  verRele();
};
$('quitar').onclick = () => { guardarRele(null); verRele(); };
$('ver').onclick = () => ver('velo',false);
$('apagar').onclick = () => {
  if (cerrando || !worker) return;
  cerrando = true;
  $('apagar').disabled = true;
  estado('Guardando');
  poner('fase','Guardando Android');
  ver('velo');ver('ver',false);
  enviar('apagar');
  setTimeout(() => { if (worker) fallo('Android tarda demasiado en apagarse.'); },70000);
};
$('borrar').onclick = () => $('confirmar').showModal();
$('no').onclick = () => $('confirmar').close();
$('si').onclick = async () => {
  try {
    await borrarDisco();
    await caches.delete('android-base-' + CATALOGO.sha.slice(0,8));
    location.reload();
  } catch (e) { $('confirmar').close(); error(e.message); }
};
// Sin nada guardado tampoco queda el servicio que aísla la página: entonces hay que recargar el simulador entero.
$('reintentar').onclick = $('volver').onclick = () => (perdido ? parent.location : location).reload();
$('abrir').onclick = () => { if (instalada) { aviso(); enviar('abrir'); } };
$('inicio').onclick = () => enviar('tecla',{v:'inicio'});
$('atras').onclick = () => enviar('tecla',{v:'atras'});
$('sonido').onclick = async () => {
  try {
    if (!audio) {
      const sdk = await import('./assets/web.mjs');
      audio = sdk.createAudioOut({muted:true,holdSeconds:1});
    }
    audio.muted = !audio.muted;
    if (!audio.muted) await audio.resume();
    enviar('sonido',{activo:!audio.muted});
    $('sonido').setAttribute('aria-pressed',String(!audio.muted));
  } catch { aviso('No se pudo activar el sonido.'); }
};
$('escribir').onsubmit = e => {
  e.preventDefault();
  const v = $('texto').value;
  if (v) enviar('texto',{v});
  $('texto').value = '';
  $('texto').blur();
  padre('android.foco');
};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return;
  if (e.key === 'Escape' || e.code === 'KeyM') padre('android.foco',{ocultar:e.code === 'KeyM'});
});
const movil = $('tel'), dedos = new Set();
for (const [evento,fase] of Object.entries({
  pointerdown:'baja',pointermove:'mueve',pointerup:'sube',pointercancel:'sube',lostpointercapture:'sube',
})) {
  movil.addEventListener(evento, e => {
    if (fase === 'baja') {
      if (e.button !== 0) return;
      movil.setPointerCapture(e.pointerId);
      dedos.add(e.pointerId); $('texto').blur();
    } else if (!dedos.has(e.pointerId)) return;
    const r = movil.getBoundingClientRect();
    if (r.width && r.height) enviar('toque',{fase,id:e.pointerId,x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height});
    if (fase === 'sube') { dedos.delete(e.pointerId); padre('android.foco'); }
  });
}
movil.oncontextmenu = e => e.preventDefault();
addEventListener('blur', () => { dedos.clear(); enviar('soltar'); });
addEventListener('pagehide', () => {
  if (worker) { cerrarDiario(); enviar('apagar'); worker.terminate(); soltar?.(); }
  audio?.close().catch(() => {});
});
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
preparar().catch(e => {
  error(e.message);
  poner('lectura','');
  ver('reintentar');
  ver('arrancar',false); ver('ajustes',false);
  estado('Android no disponible','mal');
});
