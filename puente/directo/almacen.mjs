// El disco persistente lo gestiona la capa de escritura de unkernel. La
// ficha indica qué se verificó tras sincronizar Android. No contiene el APK.
export const DISCO = 'simulador-waze-30fe613b';
export const BASE = 'kwdisk:' + DISCO;
const CLAVE = DISCO + '-instalacion';

export function leerFicha() {
  try {
    const f = JSON.parse(localStorage.getItem(CLAVE));
    if (f && /^\d{1,15}$/.test(f.version)) return f;
  } catch {}
  return null;
}

export function guardarFicha(version, motor) {
  const ficha = { version, motor, fecha: Date.now() };
  localStorage.setItem(CLAVE, JSON.stringify(ficha));
  return ficha;
}

export async function conDisco(accion) {
  if (!navigator.locks || !indexedDB.databases) {
    throw new Error('Actualiza Chrome o Edge para guardar Android y evitar abrirlo en dos pestañas.');
  }
  return navigator.locks.request(DISCO, { ifAvailable: true }, llave => {
    if (!llave) throw new Error('Ya hay otra pestaña usando Android. Ciérrala antes de continuar.');
    return accion();
  });
}

export async function existeDisco() {
  const bases = await indexedDB.databases();
  return bases.some(b => b.name === BASE);
}

// El teléfono con Waze recién instalado ocupa 183 MiB; se deja margen para sus mapas y rutas.
export const RESERVA = 640 * 1024 ** 2;
export const espacio = async () => {
  const {quota, usage} = await navigator.storage.estimate().catch(() => ({}));
  return (quota || 0) - (usage || 0);
};

// ¿Se puede guardar el teléfono? Si no (ventana de incógnito, disco lleno), Android trabaja en memoria.
// Quedarse sin sitio a medias estropearía el disco de Android, por eso se prueba antes a escribir.
export async function puedeGuardar(prueba = 384 * 1024 ** 2) {
  const nombre = DISCO + '-prueba';
  try {
    localStorage.setItem(nombre, '1');
    localStorage.removeItem(nombre);
    if (await espacio() < RESERVA) return false;
    const c = await caches.open(nombre), parte = new Blob([new Uint8Array(32 * 1024 ** 2)]);
    for (let n = 0; n * parte.size < prueba; n++) await c.put(new URL('./prueba/' + n, import.meta.url).href, new Response(parte));
    await navigator.storage.persist?.().catch(() => false);
    return true;
  } catch { return false; }
  finally { try { await caches.delete(nombre); } catch {} }
}

export async function prepararAlmacen() {
  const prueba = DISCO + '-prueba';
  localStorage.setItem(prueba, '1');
  localStorage.removeItem(prueba);
  await indexedDB.databases();
  const { quota, usage } = await navigator.storage.estimate();
  if (quota - usage < 384 * 1024 ** 2) throw new Error('Libera espacio para guardar el móvil en este sitio.');
  // El navegador decide si puede proteger el disco de la expulsión automática.
  await navigator.storage.persist?.().catch(() => false);
}

export function borrarDisco() {
  return conDisco(async () => {
    await new Promise((ok, error) => {
      const peticion = indexedDB.deleteDatabase(BASE);
      peticion.onsuccess = ok;
      peticion.onerror = () => error(peticion.error);
      peticion.onblocked = () => error(new Error('Cierra las otras pestañas del teléfono antes de borrarlo.'));
    });
    localStorage.removeItem(CLAVE);
  });
}
