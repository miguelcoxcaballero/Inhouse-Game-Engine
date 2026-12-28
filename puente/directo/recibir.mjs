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

// Android 16 sin modificar, troceado en una rama de este mismo repositorio.
// Cada archivo lleva ocho bloques seguidos del catálogo, comprimidos con gzip.
const origen = 'https://raw.githubusercontent.com/miguelcoxcaballero/Inhouse-Game-Engine/android-base/';
export const grupos = i => {
  const l = i.bloques.filter(Boolean);
  return Array.from({length:Math.ceil(l.length/8)}, (_,n) => l.slice(n*8,n*8+8));
};
const espera = ms => new Promise(ok => setTimeout(ok,ms));

const CORTE = 'Se ha cortado la descarga de Android. Pulsa otra vez y sigue por donde iba.';
const DANO = 'La descarga de Android llegó dañada. Pulsa otra vez.';

// un intento, sin la caché del navegador (guardaba el 503 cinco minutos y lo repetía); si falla, descuenta lo que había sumado
async function pedir(nombre, llega) {
  let sumado = 0, reloj;
  const corte = new AbortController();
  const vivo = () => { clearTimeout(reloj); reloj = setTimeout(() => corte.abort(),30000); };
  try {
    vivo();
    const r = await fetch(origen + nombre, {cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:corte.signal});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const cuenta = new TransformStream({transform(b,c) { vivo(); sumado += b.byteLength; llega(b.byteLength); c.enqueue(b); }});
    return await new Response(r.body.pipeThrough(cuenta).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } catch (e) { llega(-sumado); throw e; }
  finally { clearTimeout(reloj); }
}

// GitHub contesta 503 a ratos en un trozo suelto: ese se aparta, siguen los demás y se vuelve a él más tarde.
// Solo se rinde si en `limite` ms no ha entrado ningún trozo.
export async function bajarAndroid(i, progreso, {pausas = [2000,5000,15000,30000], limite = 150000} = {}) {
  const cache = await abrir(i);
  const hay = new Set((await cache.keys()).map(x => x.url));
  const g = grupos(i), tam = i.grupos;
  const faltan = g.map((l,n) => n).filter(n => g[n].some(h => !hay.has(llave(h))));
  const {usage, quota} = await navigator.storage.estimate();
  if (quota - usage < faltan.length * 8 * i.paso + 384 * 1024 ** 2) {
    throw new Error('No hay espacio en este navegador. Libera unos 3 GB y pulsa otra vez.');
  }
  const total = tam.reduce((a,b) => a + b,0);
  let hecho = total - faltan.reduce((a,n) => a + tam[n],0), error, ultimo = Date.now();
  const llega = b => { hecho += b; progreso(Math.min(hecho,total),total); };
  progreso(hecho,total);
  const cola = faltan.map(n => ({nombre:String(n).padStart(3,'0') + '.gz', hashes:g[n], cuenta:llega, fallos:0, desde:0}));
  if (!hay.has(llave(i.nucleo[1]))) cola.unshift({nombre:'nucleo.gz', hashes:null, cuenta:() => {}, fallos:0, desde:0});
  let quedan = cola.length;
  async function guardar(p, b) {
    if (!p.hashes) {
      if (!await verificarBytes(b,i.nucleo[1])) throw new Error(DANO);
      return cache.put(llave(i.nucleo[1]),new Response(b));
    }
    for (const [k,h] of p.hashes.entries()) {
      const trozo = b.slice(k*i.paso,(k+1)*i.paso);
      if (trozo.byteLength !== i.paso || !await verificarBytes(trozo,h)) throw new Error(DANO);
      await cache.put(llave(h),new Response(trozo));
    }
  }
  async function hilo() {
    while (quedan && !error) {
      const t = Date.now(), k = cola.findIndex(p => p.desde <= t);
      if (k < 0) {
        if (t - ultimo > limite) { error ??= new Error(CORTE); break; }
        await espera(Math.min(250,limite)); continue;
      }
      const p = cola.splice(k,1)[0];
      let b;
      try { b = await pedir(p.nombre,p.cuenta); }
      catch {
        if (navigator.onLine === false || Date.now() - ultimo > limite) { error ??= new Error(CORTE); break; }
        p.desde = Date.now() + pausas[Math.min(p.fallos++,pausas.length - 1)]; cola.push(p); continue;
      }
      try { await guardar(p,b); ultimo = Date.now(); quedan--; } catch (e) { error ??= e; }
    }
  }
  await Promise.all([hilo(),hilo(),hilo(),hilo()]);
  if (error) throw error;
  await cache.put(marca(i),new Response('1'));
}
