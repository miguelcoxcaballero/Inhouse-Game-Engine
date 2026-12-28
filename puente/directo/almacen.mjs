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
