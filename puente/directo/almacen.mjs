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

// Si la unidad del ordenador se llena, Chrome borra de golpe todo lo guardado por el sitio aunque Android esté en
// marcha. Avisa una vez cuando desaparece un disco que ya se había visto. Devuelve cómo dejar de vigilar.
export function vigilarDisco(perdido, cada = 5000) {
  let visto = false;
  const reloj = setInterval(async () => {
    const hay = await existeDisco().catch(() => null);
    if (hay) visto = true;
    else if (hay === false && visto) { visto = false; clearInterval(reloj); perdido(); }
  }, cada);
  return () => clearInterval(reloj);
}

// El teléfono con Waze recién instalado ocupa 183 MiB; se deja margen para sus mapas y rutas.
export const RESERVA = 512 * 1024 ** 2;
export const espacio = async () => {
  const {quota, usage} = await navigator.storage.estimate().catch(() => ({}));
  return (quota || 0) - (usage || 0);
};

// Aparta sitio de verdad para el teléfono mientras se guarda Android base. El navegador anuncia 10 GB aunque deje
// mucho menos, y quedarse sin sitio a medias estropearía el disco de Android: solo vale haber escrito.
// Devuelve la función que suelta el hueco, o null si no cabe (ventana de incógnito, disco lleno).
const HUECO = DISCO + '-prueba';
async function soltarHueco() {
  // Las claves antes que la caché: si no, Chrome sigue contando lo borrado durante un rato.
  try {
    const c = await caches.open(HUECO);
    for (const k of await c.keys()) await c.delete(k);
    await caches.delete(HUECO);
  } catch {}
}
export async function apartar(bytes, parte = 32 * 1024 ** 2) {
  await soltarHueco();
  try {
    localStorage.setItem(HUECO, '1');
    localStorage.removeItem(HUECO);
    if (await espacio() < bytes) return null;
    const c = await caches.open(HUECO), b = new Blob([new Uint8Array(parte)]);
    for (let n = 0; n * parte < bytes; n++) await c.put(new URL('./prueba/' + n, import.meta.url).href, new Response(b));
    await navigator.storage.persist?.().catch(() => false);
    return soltarHueco;
  } catch { await soltarHueco(); return null; }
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
