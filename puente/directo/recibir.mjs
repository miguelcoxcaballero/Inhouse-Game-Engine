// Solo se importan los ficheros base públicos cuyos SHA-256 constan en
// el catálogo. El paquete del usuario se envía al instalador por otra vía.
import { espacio } from './almacen.mjs';
const raiz = new URL('./',import.meta.url);
const llave = h => new URL('./sistema/cache/' + h, raiz).href;
const abrir = i => caches.open('android-base-' + i.sha.slice(0,8));
const marca = i => new URL('./sistema/importado/' + i.sha,raiz).href;
const numero = n => String(n).padStart(3,'0');
const llaveGrupo = n => new URL('./sistema/grupo/' + numero(n), raiz).href;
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
    imagen: (lista.has(marca(i)) && i.bloques.every(h => h === null || lista.has(llave(h)))) ||
      (!!i.grupos && i.grupos.every((t,n) => lista.has(llaveGrupo(n)))),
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

const abrirGzip = b => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  .catch(() => { throw new Error(DANO); });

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
    return await new Response(r.body.pipeThrough(cuenta)).arrayBuffer();
  } catch (e) { llega(-sumado); throw e; }
  finally { clearTimeout(reloj); }
}

// El trabajador solo recibe un límite de espacio redondeado en MiB.
// Si ya se cerró o no tiene los grupos originales, el móvil sigue igual.
export async function aprovecharEspacio(i, liberado) {
  const mib = Math.min(96, 4*Math.floor(liberado/(4*1024*1024)));
  if (!Number.isInteger(mib) || mib < 4) return 0;
  const sw = navigator.serviceWorker?.controller;
  if (sw?.scriptURL !== new URL('./publica.js', import.meta.url).href) return 0;
  const canal = new MessageChannel();
  try {
    return await new Promise(fin => {
      const t = setTimeout(()=>fin(0),4500);
      canal.port1.onmessage = e => { clearTimeout(t); fin(e.data); };
      try {
        sw.postMessage({ k:'android.reusar', sha:i.sha, mib }, [canal.port2]);
      } catch { clearTimeout(t); fin(0); }
    });
  } finally { canal.port1.close(); }
}

// Hay hasta cuatro descargas en curso cuando se agota el espacio del sitio.
// Solo se ofrecen grupos de Android base ya verificados que no cupieron.
async function ofrecerGrupos(i, grupos) {
  if (!grupos.length) return;
  const sw = navigator.serviceWorker?.controller;
  if (sw?.scriptURL !== new URL('./publica.js', import.meta.url).href) return;
  const canal = new MessageChannel();
  try {
    await new Promise(fin => {
      const t = setTimeout(fin, 900);
      const terminar = () => { clearTimeout(t); fin(); };
      canal.port1.onmessage = canal.port1.onmessageerror = terminar;
      try {
        sw.postMessage({ k:'android.grupos', sha:i.sha, grupos }, [canal.port2]);
      } catch { terminar(); }
    });
  } finally { canal.port1.close(); }
}

// GitHub contesta 503 a ratos en un trozo suelto: ese se aparta, siguen los demás y se vuelve a él más tarde.
// Solo se rinde si en `limite` ms no ha entrado ningún trozo.
// Guarda los trozos comprimidos (840 MB) y solo los que quepan; el hueco del teléfono se aparta antes (almacen.mjs).
// Los que falten los baja el worker cuando Android los lee, así que la falta de espacio nunca impide arrancar.
// Devuelve si ha quedado guardado entero.
export async function bajarAndroid(i, progreso, {pausas = [2000,5000,15000,30000], limite = 150000, reserva = 0} = {}) {
  const cache = await abrir(i).catch(() => null);
  if (!cache) return false;
  const hay = new Set((await cache.keys()).map(x => x.url));
  // Bloques sueltos sin comprimir de versiones anteriores: ocupaban 2 GB.
  for (const k of [marca(i), ...i.bloques.filter(Boolean).map(llave)]) if (hay.delete(k)) await cache.delete(k);
  const g = grupos(i), tam = i.grupos;
  let libre = await espacio() - reserva;
  const plan = [], pendientes = [];
  if (!hay.has(llave(i.nucleo[1])) && libre > i.nucleo[0]) {
    libre -= i.nucleo[0];
    plan.push({nombre:'nucleo.gz', cuenta:() => {}, fallos:0, desde:0});
  }
  const faltan = g.map((l,n) => n).filter(n => !hay.has(llaveGrupo(n)));
  const caben = faltan.filter(n => tam[n] <= libre && (libre -= tam[n],true));
  const total = caben.reduce((a,n) => a + tam[n],0);
  let hecho = 0, error, lleno = false, ultimo = Date.now();
  const llega = b => { hecho += b; progreso(Math.min(hecho,total),total); };
  for (const n of caben) plan.push({nombre:numero(n) + '.gz', grupo:n, cuenta:llega, fallos:0, desde:0});
  const cola = plan;
  let quedan = cola.length;
  if (total) progreso(0,total);
  async function guardar(p, b) {
    const claro = await abrirGzip(b);
    if (p.grupo == null) {
      if (!await verificarBytes(claro,i.nucleo[1])) throw new Error(DANO);
      return cache.put(llave(i.nucleo[1]),new Response(claro));
    }
    const l = g[p.grupo];
    if (claro.byteLength !== l.length*i.paso) throw new Error(DANO);
    for (const [k,h] of l.entries()) {
      if (!await verificarBytes(claro.slice(k*i.paso,(k+1)*i.paso),h)) throw new Error(DANO);
    }
    try {
      await cache.put(llaveGrupo(p.grupo),new Response(b));
    } catch (e) {
      if (e?.name === 'QuotaExceededError' && pendientes.length < 4 &&
          b.byteLength === i.grupos[p.grupo]) pendientes.push([p.grupo, new Blob([b])]);
      throw e;
    }
  }
  async function hilo() {
    while (quedan && !error && !lleno) {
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
      try { await guardar(p,b); ultimo = Date.now(); quedan--; }
      catch (e) { if (e.message === DANO) error ??= e; else lleno = true; }
    }
  }
  await Promise.all([hilo(),hilo(),hilo(),hilo()]);
  if (error) throw error;
  await ofrecerGrupos(i, pendientes).catch(() => {});
  return !lleno && caben.length === faltan.length;
}

// Android base se puede volver a bajar; los datos del teléfono no. Si no hay sitio para él, se va borrando lo primero.
// `intentar` aparta el hueco y devuelve algo si lo consigue.
export async function hacerSitio(i, intentar) {
  let hueco = await intentar();
  const cache = !hueco && await abrir(i).catch(() => null);
  if (!cache) return hueco;
  const sobran = (await cache.keys()).filter(r => /\/sistema\/(?:grupo|cache|importado)\//.test(r.url) && r.url !== llave(i.nucleo[1]));
  while (!hueco && sobran.length) {
    for (const r of sobran.splice(-16)) await cache.delete(r);
    hueco = await intentar();
  }
  return hueco;
}
