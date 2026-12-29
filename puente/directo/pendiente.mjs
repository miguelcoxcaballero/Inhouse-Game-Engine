// Copia local de la primera instalación. La interfaz la usa bajo conDisco,
// una vez validado el paquete y reservado el espacio para el móvil.
// Estas claves solo se usan en Cache Storage. Nunca se solicitan por red.
import { DISCO } from './almacen.mjs';

const NOMBRE = DISCO + '-pendiente';
const TIEMPO = 7 * 86400000;
const MIB = 1024 ** 2;
const BLOQUE = 4 * MIB;
const CABECERA = 'x-copia-local';
const PREFIJO = new URL('./.instalacion/', import.meta.url).href;
const identificador = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);

function metadatos(res, id, ahora) {
  let m;
  try { m = JSON.parse(res?.headers.get(CABECERA)); } catch {}
  if (!m || !identificador(id) || m.id !== id ||
      !Number.isSafeInteger(m.fecha) || ahora < m.fecha || ahora - m.fecha >= TIEMPO ||
      !Number.isSafeInteger(m.bytes) || m.bytes <= 0 || m.bytes > 512*MIB ||
      !Array.isArray(m.huellas) || m.huellas.length !== Math.ceil(m.bytes/BLOQUE) ||
      !m.huellas.every(h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h))) return null;
  return m;
}

async function huellas(blob) {
  const resultado = [];
  for (let i=0; i<blob.size; i+=BLOQUE) {
    const b = await blob.slice(i, i+BLOQUE).arrayBuffer();
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
    resultado.push(Array.from(h, v => v.toString(16).padStart(2,'0')).join(''));
  }
  return resultado;
}

// En la portada basta el identificador, sin cargar el APK en memoria.
// Tras un corte entre dos escrituras, prima la última copia completada.
export async function leerPendiente(ahora = Date.now(), limpiar = true) {
  if (!await caches.has(NOMBRE)) return null;
  const c = await caches.open(NOMBRE);
  let resultado = null;
  for (const k of (await c.keys()).reverse()) {
    if (!k.url.startsWith(PREFIJO)) continue;
    const id = k.url.slice(PREFIJO.length);
    if (!resultado && metadatos(await c.match(k), id, ahora)) resultado = id;
    else if (limpiar) await c.delete(k);
  }
  return resultado;
}

export async function guardarPendiente(archivo, reserva, ahora = Date.now()) {
  if (!reserva || !(archivo instanceof Blob) || !archivo.size || archivo.size > 512*MIB) return null;
  const { usage, quota } = await navigator.storage.estimate();
  // El espacio del móvil ya está reservado. Dejar un margen para el sistema.
  if (!(quota - usage >= archivo.size + 96*MIB)) return null;
  const c = await caches.open(NOMBRE), anteriores = await c.keys();
  const blob = archivo.slice();
  const m = {id:crypto.randomUUID(), fecha:ahora, bytes:blob.size, huellas:await huellas(blob)};
  try {
    // Una sola escritura incluye los datos y sus huellas. No guardar la ruta
    // ni el nombre original. No aceptar una estimación como prueba de espacio.
    await c.put(PREFIJO + m.id, new Response(blob, {headers:{
      [CABECERA]:JSON.stringify(m), 'Content-Type':'application/octet-stream',
      'Cache-Control':'no-store', 'Content-Disposition':'attachment',
    }}));
  } catch (e) {
    if (['QuotaExceededError', 'AbortError', 'UnknownError'].includes(e.name)) return null;
    throw e;
  }
  for (const k of anteriores) if (k.url.startsWith(PREFIJO)) await c.delete(k);
  return m.id;
}

// Una confirmación tardía nunca elimina un archivo elegido después.
export async function quitarPendiente(id) {
  if (!identificador(id) || !await caches.has(NOMBRE)) return false;
  return (await caches.open(NOMBRE)).delete(PREFIJO + id);
}

export async function recuperarPendiente(id, ahora = Date.now()) {
  if (!identificador(id) || !await caches.has(NOMBRE)) return null;
  const c = await caches.open(NOMBRE);
  const r = await c.match(PREFIJO + id);
  const m = metadatos(r, id, ahora);
  if (m) {
    const blob = await r.blob().catch(() => null);
    if (blob?.size === m.bytes) {
      const sumas = await huellas(blob).catch(() => []);
      if (m.huellas.every((h,i) => h === sumas[i])) return blob;
    }
  }
  await c.delete(PREFIJO + id);
  return null;
}

// También puede existir el disco sin una instalación confirmada. La acción
// en ese caso comprueba si Android llegó a instalar Waze antes de cerrarse.
export function entradaWaze(version, pendiente, existe) {
  if (version) return {boton:'Abrir Waze', detalle:'Waze guardado · Versión ' + version};
  if (pendiente) return {boton:'Continuar instalación', detalle:'El paquete sigue en este navegador. Falta terminar la instalación.'};
  if (existe) return {boton:'Comprobar teléfono', detalle:'Se guardó Android. Falta comprobar si Waze se instaló.'};
  return {boton:'Cargar Waze', detalle:''};
}

// El teléfono confirmado siempre tiene prioridad. Las actualizaciones de una
// instalación existente siguen requiriendo elegir su nuevo paquete a propósito.
export class PrimeraInstalacion {
  id = null;
  reanudar = false;

  async consultar(version) {
    this.reanudar = false;
    this.id = await navigator.locks.request(DISCO,{ifAvailable:true},async llave => {
      // Una pestaña cerrada durante la descarga deja el espacio de prueba
      // ocupado. No tocarlo mientras la pestaña que lo reservó siga activa.
      if (llave) {
        const reserva = DISCO + '-prueba';
        if (await caches.has(reserva)) {
          const c = await caches.open(reserva);
          for (const k of await c.keys()) await c.delete(k);
          await caches.delete(reserva);
        }
      }
      const id = await leerPendiente(Date.now(), !!llave);
      if (!version) return id;
      if (llave) await quitarPendiente(id);
      return null;
    }).catch(() => null);
    return !!this.id;
  }

  async preparar(archivo, version, reserva) {
    this.reanudar = false;
    if (version) {
      await this.terminar();
      return archivo;
    }
    if (archivo) {
      const anterior = this.id;
      const nueva = await guardarPendiente(archivo, reserva).catch(() => null);
      if (anterior && !nueva) await this.terminar();
      this.id = nueva;
      return archivo;
    }
    if (!this.id) return null;
    const blob = await recuperarPendiente(this.id).catch(() => null);
    if (!blob) {
      this.id = null;
      throw new Error('La copia de la instalación ya no está disponible. Elige el paquete otra vez.');
    }
    this.reanudar = true;
    return blob;
  }

  async terminar() {
    const id = this.id;
    this.id = null;
    this.reanudar = false;
    return id ? quitarPendiente(id).catch(() => false) : false;
  }
}
