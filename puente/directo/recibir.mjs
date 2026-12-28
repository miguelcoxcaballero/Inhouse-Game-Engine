// Solo se importan los ficheros base públicos cuyos SHA-256 constan en
// el catálogo. El paquete del usuario se envía al instalador por otra vía.
const raiz = new URL('./',import.meta.url);
const llave = h => new URL('./sistema/cache/' + h, raiz).href;
const abrir = i => caches.open('android-base-' + i.sha.slice(0,8));
const marca = i => new URL('./sistema/importado/' + i.sha,raiz).href;
export const nombreImagen = 'android-bl-30fe613b.ext4';
export const nombreNucleo = 'unkernel-LNvgrJy9.wasm';

export async function verificarBytes(b, h) {
  const huella = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  return Array.from(huella,x => x.toString(16).padStart(2,'0')).join('') === h;
}

export async function disponibilidad(i) {
  const cache = await abrir(i);
  const lista = new Set((await cache.keys()).map(x => x.url));
  return {
    imagen: lista.has(marca(i)) && i.bloques.every(h => h === null || lista.has(llave(h))),
    nucleo: lista.has(llave(i.nucleo[1])),
  };
}

export async function recibirNucleo(f, i) {
  const [largo, hash] = i.nucleo;
  if (!f || f.size !== largo) throw new Error('Elige el núcleo de Android de 16 MB.');
  const b = await f.arrayBuffer();
  if (!await verificarBytes(b, hash)) throw new Error('El núcleo no coincide con la versión compatible.');
  await (await abrir(i)).put(llave(hash), new Response(b));
}

export async function recibirImagen(f, i, progreso, signal) {
  if (!f || f.size !== i.largo) throw new Error('Elige la imagen completa de Android de 4 GiB.');
  const cache = await abrir(i);
  const existentes = new Set((await cache.keys()).map(x => x.url));
  const nuevos = new Set(i.bloques.filter(h => h && !existentes.has(llave(h))));
  const {usage, quota} = await navigator.storage.estimate();
  if (quota - usage < nuevos.size * i.paso + 384 * 1024 ** 2) {
    throw new Error('No hay espacio en este navegador. Libera unos 3 GB y vuelve a intentarlo.');
  }
  // No se lee ni se almacena el relleno de ceros. El worker genera esos
  // bloques a partir del catálogo de la imagen base. Memoria acotada.
  let hechos = 0, siguiente = 0, error;
  const total = i.bloques.filter(Boolean).length;
  async function hilo() {
    try {
      while (siguiente < i.bloques.length && !error) {
        signal?.throwIfAborted();
        const n = siguiente++, h = i.bloques[n];
        if (!h) continue;
        const clave = llave(h);
        let b = existentes.has(clave) && await (await cache.match(clave))?.arrayBuffer();
        if (!b || b.byteLength !== i.paso || !await verificarBytes(b,h)) {
          b = await f.slice(n*i.paso,(n+1)*i.paso).arrayBuffer();
          if (b.byteLength !== i.paso || !await verificarBytes(b,h)) {
            throw new Error('La imagen de Android es incorrecta o quedó incompleta. Revisa la descarga.');
          }
          await cache.put(clave, new Response(b));
          existentes.add(clave);
        }
        progreso(++hechos / total);
      }
    } catch (e) { error = e; }
  }
  await Promise.all([hilo(),hilo(),hilo()]);
  if (error) throw error;
  await cache.put(marca(i), new Response('1'));
}

export async function prepararSDK() {
  for (const n of ['web.mjs','_chunks/core.mjs','_chunks/client.mjs','virgl.mjs','virgl.wasm','unkernel.wasm']) {
    const r = await fetch(new URL('./assets/' + n,raiz), {cache:'no-store'});
    if (r.status === 409) throw new Error('El núcleo de Android no está disponible. Vuelve a elegirlo.');
    if (!r.ok) throw new Error('No se pudo cargar ' + n + '. Revisa la conexión y vuelve a intentarlo.');
    await r.arrayBuffer();
  }
}

export async function recibirCompacto(f, i, progreso, signal) {
  // Contenedor ZIP local. Nunca se extrae al sistema de archivos. Solo se
  // leen núcleo y bloques de tamaño fijo, verificados por el catálogo del sitio.
  const {directorio, contenido} = await import('../navegador/paquete.mjs');
  const tabla = await directorio(f,2100);
  const conNombre = new Map(tabla.map(v => [v.nombre,v]));
  const parte = (nombre,tam) => {
    const fila = conNombre.get(nombre);
    if (!fila || tabla.length !== conNombre.size || fila.tam !== tam) {
      throw new Error('El archivo de Android no está completo.');
    }
    return {size:tam, arrayBuffer: async () => (await contenido(f,fila,false)).buffer};
  };
  await recibirNucleo(parte('nucleo.wasm',i.nucleo[0]),i);
  await recibirImagen({
    size:i.largo,
    slice:inicio => parte('base/' + inicio/i.paso, i.paso),
  }, i, progreso, signal);
}
