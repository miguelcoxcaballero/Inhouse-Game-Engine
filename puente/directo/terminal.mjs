import { arrancar } from './motor.mjs';
import { lineaGPS } from '../navegador/entrada.mjs';
import { valencia } from './ruta.mjs';

const enviar = (k, datos) => self.postMessage({ k, ...datos });
const fase = (texto, porcentaje) => enviar('fase', { texto, porcentaje });
const aviso = texto => enviar('aviso', { texto });
const fallo = texto => enviar('fallo', { texto });
let movil, enlace, intervalo, ruta = null, puesto = null, ultimaEntrada = 0;
let preparando = null, terminando = false, guardado = true, sonido = false;
let iniciado = 0, imagenes = 0, gps = false, escritos = 0, posiciones = 0;
let inicioMuestra, antesImagenes = 0, antesGPS = 0, antesPosiciones = 0;
let retraso = 0, pausa = 0, relojImagen = 0, enPausa = false;

// La primera consulta de una recuperación no instala nada. Si falta
// Waze, el paquete ya comprobado sigue disponible para instalarlo.
let consulta;
const eventos = {
  fase, aviso, fallo,
  falta() {
    if (consulta) consulta.falta = true;
    else enviar('falta');
  },
  instalado: (version, nueva) => enviar('instalado', { version, nueva, guardado }),
  actividad: abierta => enviar('actividad', { abierta }),
  audio: trozo => { if (sonido) enviar('audio', { trozo }); },
  disco() {
    guardado = false;
    enviar('disco');
  },
  gps(activo, contador) { gps = activo; escritos = contador; },
  pintado() {
    const ahora = performance.now();
    if (relojImagen) pausa = Math.max(pausa, ahora - relojImagen);
    relojImagen = ahora;
    if (!imagenes++) enviar('pantalla');
  },
};

function posicion(g) {
  try { lineaGPS(g); } catch { return; }
  enPausa = g.enPausa === true;
  puesto = { lat: g.lat, lon: g.lon, alt: g.alt, vel: enPausa ? 0 : g.vel, rumbo: g.rumbo };
  ultimaEntrada = performance.now();
  posiciones++;
  movil?.gps.posicion(puesto);
}

function parar() {
  ruta = null;
  enPausa = !!puesto;
  if (puesto && puesto.vel !== 0) posicion({ ...puesto, vel: 0, enPausa: true });
}

function recibir(puerto) {
  enlace?.close();
  parar();
  enlace = puerto;
  if (!puerto) return;
  puerto.onmessage = ({ data: g }) => {
    puerto.postMessage(1);
    if (!g) return parar();
    if (Number.isFinite(g.t)) {
      retraso = Math.max(0, performance.timeOrigin + performance.now() - g.t);
      if (retraso > 1000) return parar();
    }
    posicion(g);
  };
}

function medir() {
  const ahora = performance.now();
  if (ruta !== null) {
    const g = valencia((ahora - ruta) / 1000);
    posicion(g);
    if (!g.vel) {
      ruta = null;
      enviar('ruta', { activa: false });
    }
  } else if (enlace && puesto && !enPausa && ahora - ultimaEntrada > 1100) parar();
  const ms = ahora - inicioMuestra;
  if (ms < 1000) return;
  enviar('medida', {
    segundos: Math.floor((ahora - iniciado) / 1000), imagenes, gps, escritos,
    fps: (imagenes - antesImagenes) * 1000 / ms, intervalo: pausa,
    tasa: (posiciones - antesPosiciones) * 1000 / ms,
    frecuencia: (escritos - antesGPS) * 1000 / ms, retraso,
    coche: puesto, enPausa,
  });
  antesImagenes = imagenes;
  antesGPS = escritos;
  antesPosiciones = posiciones;
  pausa = 0;
  inicioMuestra = ahora;
}

async function iniciar(m) {
  if (preparando || movil) return;
  const tarea = preparando = Promise.withResolvers();
  inicioMuestra = iniciado = performance.now();
  intervalo = setInterval(medir, 30);
  try {
    movil = await arrancar(m, eventos);
    if (terminando) return;
    if (puesto) movil.gps.posicion(puesto);
    if (m.archivo && m.reanudar === true) {
      const comprobacion = consulta = { falta:false };
      try { await movil.paquete(null); }
      finally { consulta = null; }
      if (!comprobacion.falta || terminando) return;
    }
    await movil.paquete(m.archivo);
  } catch (e) {
    if (!terminando) throw e;
  } finally {
    preparando = null;
    tarea.resolve();
  }
}

async function mensaje({ data: m, ports }) {
  if (terminando) return;
  switch (m.k) {
    case 'inicio': return iniciar(m);
    case 'coche': recibir(ports[0]); break;
    case 'instalar': {
      if (!movil || preparando || !m.archivo) return;
      const tarea = preparando = Promise.withResolvers();
      try { await movil.paquete(m.archivo); }
      finally { preparando = null; tarea.resolve(); }
      break;
    }
    case 'prueba':
      recibir(null);
      ruta = m.activa ? performance.now() : null;
      enviar('ruta', { activa: m.activa });
      break;
    case 'abrir': return movil?.abrir();
    case 'sonido': sonido = !!m.activo; break;
    case 'comprobar':
      if (movil) enviar('comprobacion', { resultado: await movil.comprobarGPS() });
      break;
    case 'toque':
      if (Number.isSafeInteger(m.id) && Number.isFinite(m.x) && Number.isFinite(m.y)
          && ['baja', 'mueve', 'sube'].includes(m.fase)) movil?.teclado.entrada(m);
      break;
    case 'tecla': movil?.teclado.entrada(m); break;
    case 'texto':
      if (typeof m.v === 'string' && m.v.length <= 180) movil?.teclado.entrada(m);
      break;
    case 'soltar': movil?.teclado.soltar('sim:'); break;
    case 'apagar': {
      terminando = true;
      clearInterval(intervalo);
      recibir(null);
      // El motor publicado entrega apagar() cuando Android está listo.
      // No parar a mitad de una escritura ni confirmar un cierre pendiente.
      if (preparando) {
        enviar('esperando');
        await preparando.promise;
      }
      if (!movil) return fallo('Android no pudo terminar de arrancar. Vuelve a preparar el teléfono.');
      enviar('apagando');
      await movil.apagar();
      enviar('apagado', { guardado });
      break;
    }
  }
}
self.onmessage = e => mensaje(e).catch(error => {
  if (e.data.k === 'comprobar') enviar('comprobacion', { error: error.message });
  else if (['inicio', 'instalar', 'apagar'].includes(e.data.k)) fallo(error.message);
  else aviso(error.message);
});
