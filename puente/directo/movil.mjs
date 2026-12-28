import { leerPaquete } from '../navegador/paquete.mjs';
import { leerFicha, guardarFicha, existeDisco, prepararAlmacen, conDisco, borrarDisco } from './almacen.mjs';
import { disponibilidad, recibirNucleo, recibirImagen, recibirCompacto, prepararSDK } from './recibir.mjs';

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
let cerrando = false, existe = false;

function refrescar() {
  const conservar = !!ficha && !actualizar && !apk;
  const faltaBase = !datos.imagen || !datos.nucleo;
  ver('base',faltaBase);
  ver('imagen',!datos.imagen);
  ver('kernel',!datos.nucleo);
  ver('seleccion',!conservar || faltaBase);
  ver('cambiar',!!ficha && !ocupado);
  ver('guardada',conservar);
  ver('borrar',existe && !ocupado);
  poner('guardada',ficha?.version ? 'Waze guardado · Versión ' + ficha.version : 'Hay un teléfono guardado en este navegador.');
  poner('cambiar',conservar ? 'Actualizar Waze' : 'Cancelar actualización');
  // Una pestaña cerrada durante el arranque puede haber creado el
  // disco sin terminar de instalar la app. Se puede inspeccionar sin
  // sobrescribirlo ni pedir el paquete de nuevo por adelantado.
  poner('arrancar',conservar ? (ficha.version ? 'Continuar' : 'Comprobar el teléfono') : 'Abrir Waze');
  poner('etiqueta',!faltaBase ? (apk ? 'Cambiar Waze' : 'Elegir Waze') : 'Elegir archivos');
  poner('formatos',apk ? apk.name : faltaBase ? 'Android y Waze · APK, APKM o XAPK' : 'APK, APKM o XAPK completo · ARM64');
  const faltan = [!datos.imagen && 'Android 16', !datos.nucleo && 'núcleo', !conservar && !apk && 'Waze'].filter(Boolean);
  poner('faltan',faltan.length ? 'Pendiente · ' + faltan.join(' · ') : '');
  if (!ocupado) {
    poner('lectura',!faltan.length && !conservar ? 'Archivos verificados' : faltaBase ? '' : 'Android listo en este navegador');
    const listo = conservar && ficha.version && !faltaBase;
    estado(listo ? 'Guardado' : 'En el navegador', listo ? 'bien' : 'medio');
  }
  $('archivos').disabled = $('motor').disabled = $('ancho').disabled = ocupado;
  $('arrancar').disabled = ocupado || !!faltan.length;
}

async function preparar() {
  if (parent === window) throw new Error('Abre el móvil con la tecla M en el simulador.');
  if (!navigator.serviceWorker?.controller || !crossOriginIsolated ||
      !globalThis.SharedArrayBuffer || !WebAssembly.Suspending ||
      !navigator.locks || !indexedDB.databases || !$('tel').transferControlToOffscreen) {
    throw new Error('Para ejecutar Android usa Chrome o Edge de escritorio actualizado, en una ventana normal.');
  }
  datos = await disponibilidad(CATALOGO);
  existe = await existeDisco();
  ficha = existe && (leerFicha() || { version:null });
  const tam = localStorage.getItem('anchoWaze');
  if (['360','432','540'].includes(tam)) $('ancho').value = tam;
  if (localStorage.getItem('motorWaze') === 'cpu') $('motor').value = 'cpu';
  refrescar();
  padre('android.listo');
}

async function elegir(files) {
  if (!files.length || ocupado || worker) return;
  ocupado = true;
  error();
  refrescar();
  const buscar = re => files.find(f => re.test(f.name));
  const imagen = buscar(/\.ext4$/i), nucleo = buscar(/\.wasm$/i), conjunto = buscar(/\.android$/i);
  const programa = buscar(/\.(?:apk|apkm|xapk)$/i);
  try {
    if (!imagen && !nucleo && !programa && !conjunto) throw new Error('Elige Android o un APK, APKM o XAPK completo de Waze.');
    if (files.filter(f => /\.(?:apk|apkm|xapk)$/i.test(f.name)).length > 1) throw new Error('Selecciona un solo paquete de Waze.');
    const progreso = f => {
      const pc = Math.round(f*100);
      if ($('barra').value !== pc) {
        $('barra').value = pc;
        poner('lectura', 'Guardando Android · ' + pc + ' %');
      }
    };
    if (conjunto || imagen || nucleo) {
      estado('Guardando Android');
      poner('lectura', 'Verificando Android…');
      await prepararAlmacen();
      $('barra').value = 0;
      ver('barra',!!(imagen || conjunto));
      if (conjunto) await recibirCompacto(conjunto,CATALOGO,progreso);
      else {
        if (nucleo) await recibirNucleo(nucleo,CATALOGO);
        if (imagen) await recibirImagen(imagen,CATALOGO,progreso);
      }
    }
    if (programa) {
      apk = null;
      poner('lectura','Comprobando Waze…');
      await leerPaquete(programa, Math.round(600*Number($('ancho').value)/1440));
      apk = programa;
      actualizar = true;
    }
  } catch (e) {
    error(e.name === 'QuotaExceededError' ? 'El navegador se quedó sin espacio para guardar Android.' : e.message);
  } finally {
    datos = await disponibilidad(CATALOGO).catch(() => ({}));
    ver('barra',false);
    ocupado = false;
    refrescar();
    if (!$('arrancar').disabled) $('arrancar').scrollIntoView({ block:'nearest' });
  }
}

function fallo(t) {
  // Conservar el aviso de guardado fallido incluso si se pulsó Apagar.
  cerrando = false;
  estado('Error de Android','mal');
  if (worker) {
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
      break;
    case 'medida':
      poner('avance',Math.floor(m.segundos/60) + ' min ' + m.segundos%60 + ' s · Puedes seguir conduciendo');
      poner('medidas', (m.coche ? Math.round(m.coche.vel*3.6) + ' km/h' : 'Sin coche') +
        '  ·  ' + (m.gps && m.escritos ? 'GPS ' + decimal(m.frecuencia) + ' Hz' : 'GPS en espera') +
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
      if (m.abierta) { ver('velo', false); estado('Waze sin red'); }
      else estado('Android sin red');
      break;
    case 'audio': if (audio && !audio.muted) audio.onChunk(m.trozo); break;
    case 'aviso': aviso(m.texto); break;
    case 'disco': guardable = false; aviso('No se pudo confirmar el guardado. Comprueba el espacio libre.'); break;
    case 'falta':
      fallo('Waze no estaba en el teléfono. Selecciona tu APK, APKM o XAPK con «Actualizar Waze».');
      break;
    case 'fallo': fallo(m.texto); break;
    case 'apagado':
      if (!m.guardado) return fallo('No se pudo confirmar el guardado de Android.');
      soltar?.(); break;
  }
}

async function ejecutar() {
  await prepararAlmacen();
  await prepararSDK();
  const gpu = $('motor').value === 'gpu';
  localStorage.setItem('motorWaze',$('motor').value);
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
    disco:new URL('./image/android-bl-30fe613b.ext4',import.meta.url).href, integrado:true,
  },[lienzo]);
  ver('inferior');
  await fin;
  worker.terminate();
  worker = null;
  padre('android.fin');
}

$('archivos').onchange = e => { const files = Array.from(e.target.files); e.target.value = ''; elegir(files); };
for (const k of ['dragenter','dragover','drop','dragleave']) {
  document.addEventListener(k, e => {
    e.preventDefault();
    document.body.classList.toggle('sobre',k === 'dragenter' || k === 'dragover');
    if (k === 'drop') elegir(Array.from(e.dataTransfer.files));
  });
}
$('cambiar').onclick = () => {
  actualizar = !actualizar;
  apk = null;
  error(); refrescar();
};
$('arrancar').onclick = async () => {
  if (ocupado || $('arrancar').disabled) return;
  ocupado = true;
  error();
  ver('previo',false); ver('durante');
  estado('Iniciando');
  try {
    await conDisco(ejecutar);
    if (cerrando) location.reload();
  } catch (e) {
    // Si se descartó una pieza deteriorada al preparar el arranque,
    // mostrar ya el selector adecuado para reponerla.
    if (!worker) datos = await disponibilidad(CATALOGO).catch(() => datos);
    fallo(e.message);
  }
};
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
$('reintentar').onclick = $('volver').onclick = () => location.reload();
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
  if (worker) { enviar('apagar'); worker.terminate(); soltar?.(); }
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
