import { arrancar, compatible } from './android.mjs';
import { leerPaquete } from './paquete.mjs';
import { enlacePrivado, leerSesion } from './enlace.mjs';

const $ = id => document.getElementById(id);
let sesion, enlace, maquina, partes, ultimo, momento = 0;
let version = '', seleccion = 0, arrancando = false, abierto = false;
let disponible = false, visible = false, pendiente = null;
const compartiendo = () => $('compartir').checked;

function aviso(texto = '') {
  $('aviso').hidden = !texto;
  $('aviso').textContent = texto;
}
function indicador(id, bien, texto) {
  $(id).classList.toggle('bien', bien);
  $(id).textContent = texto;
}
function actualizar() {
  $('encender').disabled = !(disponible && partes && compatible()) || arrancando;
  if (!enlace) return;
  if (!compartiendo()) enlace.estado(false, false, 'Pantalla privada. Activa Compartir en la pestaña de Android.');
  else enlace.estado(!!maquina, abierto, pendiente);
}
function fallo(mensaje) {
  $('reintento').hidden = false;
  $('encender').disabled = true;
  $('carga').hidden = true;
  aviso(mensaje);
  pendiente = 'Revisa la pestaña de Android.';
  abierto = false;
  actualizar();
}
function fase(texto, porcentaje) {
  if (!version) {
    $('carga').hidden = false;
    $('fase').textContent = texto;
    $('barraProgreso').value = porcentaje;
    $('porcentaje').textContent = Math.floor(porcentaje) + ' %';
    $('mensajeMovil').textContent = texto;
  }
  if (pendiente !== texto) {
    pendiente = texto;
    actualizar();
  }
}
function estado(waze, mensaje) {
  const cambia = abierto !== waze || mensaje !== pendiente;
  abierto = waze;
  pendiente = mensaje;
  if (cambia) {
    $('titulo').textContent = waze ? 'Waze abierto' : 'Android activo';
    $('explicacion').textContent = waze
      ? 'Completa el inicio en el móvil. Después, prueba la ruta o abre el simulador.'
      : 'Puedes volver a abrir Waze y seguir usando los controles del teléfono.';
    aviso(mensaje);
    actualizar();
  }
}
function instalado(codigo) {
  version = codigo;
  $('version').textContent = codigo === '1030763' ? 'Waze 5.30.5.0 · 1030763' : 'com.waze · ' + codigo;
  $('carga').hidden = true;
  $('sesion').hidden = false;
  $('titulo').textContent = 'Abriendo Waze';
  $('explicacion').textContent = 'Espera a que aparezca la aplicación. La primera pantalla puede tardar varios minutos.';
  $('abrirWaze').disabled = false;
}
function gps(activo, n) {
  $('cuenta').textContent = n.toLocaleString('es-ES');
  $('gpsEstado').textContent = activo ? 'GPS conectado' : 'GPS desconectado';
}
function posicion(m) {
  ultimo = m;
  momento = performance.now();
  maquina?.gps.posicion(m);
  $('velocidad').textContent = Math.round(m.vel * 3.6);
  $('rumbo').textContent = (Math.round(m.rumbo) % 360) + '°';
  $('coordenadas').textContent = m.lat.toFixed(5) + ' / ' + m.lon.toFixed(5);
}
function entrada(m) {
  if (!compartiendo()) return;
  if (m.k === 'gps') posicion(m);
  else if (maquina && version) maquina.teclado.entrada(m);
}
function parada() {
  maquina?.teclado.soltar('sim:');
  if (ultimo && ultimo.vel !== 0) posicion({ ...ultimo, vel: 0 });
}
function pintado() {
  if (visible) return;
  visible = true;
  $('reposo').hidden = true;
}
async function seleccionar(archivo) {
  if (!archivo || arrancando) return;
  const turno = ++seleccion;
  aviso();
  partes = null;
  actualizar();
  $('archivoNombre').textContent = archivo.name;
  $('detalleArchivo').textContent = 'Comprobando el paquete…';
  try {
    const resultado = await leerPaquete(archivo);
    if (turno !== seleccion) return;
    partes = resultado;
    $('detalleArchivo').textContent = '4 APK · ARM64 · Español · ' + (archivo.size / 1048576).toFixed(1) + ' MiB';
  } catch (e) {
    if (turno !== seleccion) return;
    $('detalleArchivo').textContent = 'Selecciona otro archivo';
    aviso(e.message);
  }
  actualizar();
}

async function iniciar() {
  if (arrancando || !partes || !disponible) return;
  arrancando = true;
  $('inicioApp').hidden = true;
  $('titulo').textContent = 'Iniciando Android';
  $('explicacion').textContent = 'El emulador se ejecuta en esta pestaña. La aplicación se instala sin conceder permisos.';
  fase('Preparando Android', 2);
  try {
    maquina = await arrancar(sesion, $('pantalla'), enlace,
      { fase, gps, aviso, estado, instalado, pintado, fallo });
    $('teclas').hidden = false;
    // Si aún no hay simulador, el único punto inicial es el inicio de la ruta
    // de prueba. Nunca se pide ni se consulta la ubicación real del navegador.
    maquina.gps.posicion(ultimo ?? { lat: 39.464655, lon: -.370201, alt: 15, vel: 0, rumbo: 332 });
    actualizar();
    await maquina.instalar(partes);
    partes = null;
    $('paquete').value = '';
  } catch (e) {
    fallo(e instanceof RangeError ? 'Falta memoria para Android. Cierra otras pestañas y vuelve a intentarlo.' :
      'No se pudo completar el inicio. ' + e.message);
  }
}

$('ayudaBtn').onclick = () => $('guia').showModal();
$('cerrarBtn').onclick = () => $('guia').close();
$('encender').onclick = iniciar;
$('reintento').onclick = () => location.reload();
$('paquete').onchange = e => seleccionar(e.target.files[0]);
for (const nombre of ['dragenter', 'dragover', 'dragleave', 'drop']) {
  $('elegir').addEventListener(nombre, e => {
    e.preventDefault();
    $('elegir').classList.toggle('encima', ['dragenter', 'dragover'].includes(e.type));
    if (e.type === 'drop') seleccionar(e.dataTransfer.files[0]);
  });
}
$('compartir').onchange = () => {
  if (!compartiendo()) parada();
  actualizar();
};
$('comprobar').onclick = async () => {
  const salida = $('lectura');
  $('comprobar').disabled = true;
  salida.hidden = false;
  salida.textContent = 'Consultando el GPS de Android…';
  try {
    const { gps, entregas } = await maquina.comprobarGPS();
    const hora = new Date().toLocaleTimeString('es-ES');
    let texto = hora + ' · ';
    if (gps) {
      const [lat, lon, vel, rumbo] = gps;
      texto += lat.toFixed(5) + ' / ' + lon.toFixed(5) + ' · ' + Math.round(vel * 3.6)
        + ' km/h · ' + (Math.round(rumbo) % 360) + '°';
    } else texto += 'Android aún no muestra una posición GPS.';
    texto += entregas ? '\nEntregas acumuladas a Waze en un proveedor de Android · ' + entregas
      : '\nSin entregas confirmadas a Waze. Revisa la ubicación precisa y mantén la app abierta.';
    salida.textContent = texto;
  } catch {
    salida.textContent = 'Android no ha respondido a tiempo. Prueba otra vez cuando el móvil esté listo.';
  } finally { $('comprobar').disabled = false; }
};
$('abrirWaze').onclick = async () => {
  $('abrirWaze').disabled = true;
  try { await maquina.abrir(); }
  catch (e) { aviso(e.message); }
  finally { $('abrirWaze').disabled = false; }
};
$('audio').onclick = () => {
  const activo = $('audio').getAttribute('aria-pressed') !== 'true';
  maquina.sonido(activo);
  $('audio').setAttribute('aria-pressed', String(activo));
  $('audio').title = activo ? 'Silenciar' : 'Activar sonido';
  $('audio').querySelector('use').setAttribute('href', activo ? '#altavoz' : '#silencio');
};
for (const [id, v] of [['casa', 'inicio'], ['atras', 'atras']]) {
  $(id).onclick = () => maquina?.teclado.entrada({ k: 'tecla', v }, 'local:');
}
window.addEventListener('pagehide', () => maquina?.cerrar());
setInterval(() => {
  const activo = ultimo && performance.now() - momento < 1900 && compartiendo() && disponible;
  if (!activo && ultimo?.vel) parada();
  indicador('senal', activo && ultimo.vel > 0, !compartiendo() ? 'Privado' :
    activo ? (ultimo.vel > 0 ? 'En marcha' : 'Detenido') : 'En espera');
}, 500);

async function iniciarPuente() {
  if (!compatible()) return fallo('Necesitas Chrome o Edge de escritorio actualizado. Abre la URL de navegador.cmd.');
  sesion = await leerSesion();
  enlace = enlacePrivado(sesion, {
    conectado(activo, codigo, internet) {
      disponible = activo;
      if (activo) $('sinRed').hidden = internet;
      indicador('puente', activo, activo ? 'Puente local' : 'Sin conexión');
      if (!activo) parada();
      if (codigo === 1008) aviso('Ya hay una pestaña de Android abierta. Usa esa pestaña o ciérrala y vuelve a cargar.');
      actualizar();
    },
    video(activo) { if (!activo) parada(); },
    entrada
  });
  pendiente = 'Selecciona tu paquete de Waze en la pestaña de Android.';
}
iniciarPuente().catch(() => fallo('No se pudo conectar con el servicio local. Comprueba navegador.cmd.'));
