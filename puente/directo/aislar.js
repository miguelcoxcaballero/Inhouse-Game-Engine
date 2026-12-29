// Solo Android base. No se guarda aquí el APK, ningún dato del conductor,
// página del juego, vídeo ni respuesta de autenticación.
'use strict';
const raizWeb = new URL('./', self.location.href);
const disco = new URL('image/android-bl-30fe613b.ext4', raizWeb).pathname;
const publico = self.baseAndroid;
const raiz = '30fe613ba91c4621942dfc2faf7cf4d0b60efe16914aab913e1b4456abdd8383';
const nombre = 'android-base-' + raiz.slice(0, 8);
const cola = new Map(), memoria = new Map(), grupos = new Map(), bajados = new Map();
let datos, almacen;
const aislamiento = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  ...(publico ? { 'Document-Isolation-Policy': 'isolate-and-require-corp' } : {}),
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function indice() {
  let i = publico?.indice;
  if (!i) {
    const r = await fetch('/sistema/indice.json', { cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error('No se puede leer el índice.');
    i = await r.json();
  }
  if (i.sha !== raiz || i.largo !== 4294967296 || i.paso !== 2097152 ||
      i.bloques.length !== 2048 || i.bloques.some(h => h !== null && !/^[a-f0-9]{64}$/.test(h))) {
    throw new Error('La base de Android ha cambiado.');
  }
  return i;
}

// ¿Hay bloques sueltos sin comprimir de una versión anterior completa?
let sueltos;
async function suelto(i) {
  return sueltos ??= (async () => {
    const cache = await (almacen ??= caches.open(nombre).catch(() => null));
    return !!await cache?.match(new URL('sistema/importado/' + i.sha, raizWeb).href).catch(() => null);
  })();
}

async function esBloque(b, h, tam) {
  if (b.byteLength !== tam) return false;
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  return Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('') === h;
}

async function leer(n, i, avisar) {
  const h = i.bloques[n];
  if (!h) return null;
  const cache = await (almacen ??= caches.open(nombre).catch(() => null));
  const llave = new URL('sistema/cache/' + h, raizWeb).href;
  const local = await cache?.match(llave).catch(() => null);
  if (local) {
    const b = await local.arrayBuffer().catch(() => null);
    if (b && await esBloque(b, h, i.paso)) {
      avisar(false, b.byteLength);
      return new Uint8Array(b);
    }
    await cache.delete(llave).catch(() => {});
  }
  if (publico) return deGrupo(n, i, avisar);
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await fetch('/sistema/' + n, { cache: 'no-store', redirect: 'error',
        signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('Error al descargar un bloque de Android.');
      const b = await r.arrayBuffer();
      if (!await esBloque(b, h, i.paso)) throw new Error('Bloque de Android incompleto.');
      if (cache) await cache.put(llave, new Response(b)).catch(() => {});
      avisar(true, b.byteLength);
      return new Uint8Array(b);
    } catch (e) {
      if (intento === 2) throw e;
      await new Promise(ok => setTimeout(ok, 300 * 3 ** intento));
    }
  }
}

// Ocho bloques comprimidos juntos: de la caché o, si no cabían en ella, de la red en el momento.
// Android espera a su disco, así que se insiste varios minutos antes de darle un error de lectura.
async function leerGrupo(g, i, avisar) {
  const lista = i.bloques.filter(Boolean).slice(g * 8, g * 8 + 8), nn = String(g).padStart(3, '0');
  const vale = async b => {
    if (b.byteLength !== lista.length * i.paso) throw new Error('Trozo de Android incompleto.');
    const integridad = await Promise.all(lista.map((h, k) =>
      esBloque(new Uint8Array(b, k * i.paso, i.paso), h, i.paso)));
    if (!integridad.every(Boolean)) throw new Error('Trozo de Android dañado.');
    return b;
  };
  const cache = await (almacen ??= caches.open(nombre).catch(() => null));
  const llave = new URL('sistema/grupo/' + nn, raizWeb).href;
  const local = await cache?.match(llave).catch(() => null);
  const abrir = async gz => vale(await new Response(gz.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if (local) {
    try {
      const b = await abrir(await local.blob());
      avisar(false, b.byteLength);
      return b;
    } catch { await cache.delete(llave).catch(() => {}); }
  }
  // Lo que no cupo se baja una sola vez por sesión: se queda comprimido en memoria (840 MB como mucho, si no cabe nada).
  if (sinSitio.has(g)) {
    const gz = sinSitio.get(g);
    sinSitio.delete(g);
    if (!bajados.has(g)) {
      try {
        const b = await abrir(gz);
        bajados.set(g, gz);
        avisar(false, b.byteLength);
        return b;
      } catch { /* Se recupera el original por la vía habitual. */ }
    }
  }
  if (bajados.has(g)) {
    try {
      const b = await abrir(bajados.get(g));
      avisar(false, b.byteLength);
      return b;
    } catch { bajados.delete(g); }
  }
  const fin = Date.now() + 230000;
  for (let ms = 500; ; ms = Math.min(ms * 2, 15000)) {
    try {
      const gz = await publico.bajar(nn + '.gz'), b = await abrir(gz);
      bajados.set(g, gz);
      avisar(true, b.byteLength);
      return b;
    } catch (e) {
      if (Date.now() + ms > fin) throw e;
      await new Promise(ok => setTimeout(ok, ms));
    }
  }
}

// Solo se amplía la lista de grupos ya comprobados si el navegador indica
// al menos 16 GiB de RAM. Cada grupo descomprimido ocupa como mucho 16 MiB.
// Sin esa indicación se conserva el límite de 96 MiB de las visitas anteriores.
const limiteGrupos = self.navigator?.deviceMemory >= 16 ? 16 : 6;

// Una lectura pendiente puede caer de la lista de grupos recientes.
// Se comparte hasta resolverla y se libera tanto si funciona como si falla.
const abriendoGrupos = new Map();
async function deGrupo(n, i, avisar) {
  const orden = i.orden ??= (k => i.bloques.map(h => h ? k++ : -1))(0), g = orden[n] >> 3;
  let b = grupos.get(g);
  if (b) grupos.delete(g);
  else {
    b = abriendoGrupos.get(g);
    if (!b) {
      b = leerGrupo(g, i, avisar).finally(() => abriendoGrupos.delete(g));
      abriendoGrupos.set(g, b);
    }
  }
  grupos.set(g, b);
  if (grupos.size > limiteGrupos) grupos.delete(grupos.keys().next().value);
  try { return new Uint8Array(await b, (orden[n] & 7) * i.paso, i.paso); }
  catch (e) { if (grupos.get(g) === b) grupos.delete(g); throw e; }
}

async function bloque(n, i, avisar) {
  if (publico?.bajar && !await suelto(i)) return i.bloques[n] ? deGrupo(n, i, avisar) : null;
  if (memoria.has(n)) {
    const dato = memoria.get(n);
    memoria.delete(n);
    memoria.set(n, dato);
    return dato;
  }
  if (!cola.has(n)) cola.set(n, leer(n, i, avisar).then(b => {
    memoria.set(n, b);
    if (memoria.size > 24) memoria.delete(memoria.keys().next().value);
    return b;
  }).finally(() => cola.delete(n)));
  return cola.get(n);
}

// La imagen pública viene en ruso y con la hora de Bucarest. Se cambian al leer el disco, con textos del mismo
// largo, después de comprobar su huella: así vale también para un Android ya descargado o ya instalado.
const AJUSTES = [[504101101, 'ru-RU', 'es-ES'], [1945808986, 'ru-RU', 'es-ES'],
  [1945809013, 'Europe/Bucharest', 'Europe/Madrid\n\n\n']];
self.enEspanol = (salida, a) => {
  for (const [pos, antes, ahora] of AJUSTES) {
    // Un texto partido entre dos lecturas se cambia igual, byte a byte.
    const desde = Math.max(0, a - pos), hasta = Math.min(antes.length, a + salida.length - pos);
    let igual = desde < hasta;
    for (let k = desde; k < hasta; k++) igual &&= salida[pos + k - a] === antes.charCodeAt(k);
    if (igual) for (let k = desde; k < hasta; k++) salida[pos + k - a] = ahora.charCodeAt(k);
  }
  return salida;
};

async function rango(evento) {
  const r = evento.request;
  try {
    const i = await (datos ??= indice().catch(e => { datos = null; throw e; }));
    const tag = '"' + raiz + '"';
    const headers = new Headers({ ...aislamiento, 'Accept-Ranges': 'bytes', ETag: tag,
      'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (r.method === 'HEAD') {
      headers.set('Content-Length', i.largo);
      return new Response(null, { headers });
    }
    const rango = /^bytes=(\d{1,12})-(\d{0,12})$/.exec(r.headers.get('Range') || '');
    const a = Number(rango?.[1]), b = Math.min(Number(rango?.[2] || i.largo - 1), i.largo - 1);
    if (!rango || a > b || b - a >= 16 * 1024 ** 2) {
      headers.set('Content-Range', 'bytes */' + i.largo);
      return new Response(null, { status: 416, headers });
    }
    if (r.headers.has('If-Match') && r.headers.get('If-Match') !== tag) {
      return new Response(null, { status: 412, headers });
    }
    let descargado = 0, cache = 0;
    const aviso = (remoto, tam) => { if (remoto) descargado += tam; else cache += tam; };
    const salida = new Uint8Array(b - a + 1);
    const tareas = [];
    for (let n = Math.floor(a / i.paso); n <= Math.floor(b / i.paso); n++) {
      const inicio = n * i.paso;
      tareas.push(bloque(n, i, aviso).then(t => {
        if (t) salida.set(t.subarray(Math.max(0, a - inicio), b + 1 - inicio), Math.max(0, inicio - a));
      }));
    }
    await Promise.all(tareas);
    self.enEspanol(salida, a);
    if (descargado || cache) {
      for (const ventana of await self.clients.matchAll({ type: 'window' })) {
        if (new URL(ventana.url).pathname === raizWeb.pathname + (publico ? 'movil.html' : '')) ventana.postMessage({ k: 'lectura', descargado, cache });
      }
    }
    headers.set('Content-Range', 'bytes ' + a + '-' + b + '/' + i.largo);
    headers.set('Content-Length', salida.length);
    return new Response(salida, { status: 206, headers });
  } catch {
    return new Response('Error de lectura de Android.', { status: 502, headers: aislamiento });
  }
}

async function aislado(r) {
  // Siempre revalidado: una mezcla de módulos viejos y nuevos no arrancaría.
  const res = await (publico ? fetch(r.url, { cache: 'no-cache' }) : fetch(r));
  if (!res.ok || res.redirected || res.type !== 'basic') return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(aislamiento)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

// El teléfono en marcha llama cada poco: sin eso el navegador apaga este worker y se pierde lo que tiene en memoria.
// Reserva en memoria, limitada a la última tanda de la página del teléfono.
// Los datos se comprueban otra vez al leerlos, igual que los de la red.
const sinSitio = new Map();
// Tras una instalación confirmada, reutilizar solo espacio que acaba de
// liberarse. No se piden datos de red ni se escribe en el disco del usuario.
const atendidos = new Set();
async function aprovecharGrupos(tope) {
  if (!bajados.size || !await caches.has(nombre)) return 0;
  const c = await caches.open(nombre);
  let usados = 0;
  // Dar prioridad a los grupos ausentes del principio del disco.
  const entradas = Array.from(bajados).sort(([a],[b]) => a-b);
  for (const [g,gz] of entradas) {
    if (usados >= tope) break;
    if (publico.indice.grupos[g] !== gz.size || !gz.size ||
        gz.size > 17*1024*1024 || usados+gz.size+4096 > tope) continue;
    const llave = new URL('sistema/grupo/'+String(g).padStart(3,'0'),raizWeb).href;
    if (await c.match(llave)) continue;
    try { await c.put(llave,new Response(gz)); }
    catch { break; }
    usados += gz.size + 4096;
  }
  return usados;
}

self.addEventListener('message', e => {
  const d = e.data;
  if (!publico?.indice || d?.k !== 'android.reusar' || d.sha !== raiz ||
      e.origin !== raizWeb.origin || e.source?.type !== 'window' || e.ports?.length !== 1 ||
      !e.source.url || !Number.isInteger(d.mib) || d.mib < 4 || d.mib > 96 || d.mib%4) return;
  const u = new URL(e.source.url);
  if (u.origin !== raizWeb.origin || u.pathname !== raizWeb.pathname+'movil.html') return;
  // La ventana que instaló Waze solo puede solicitar una reposición.
  const id = e.source.id;
  if (!id || atendidos.has(id)) { e.ports[0].postMessage(0); return; }
  atendidos.add(id);
  if (atendidos.size > 32) atendidos.delete(atendidos.values().next().value);
  e.waitUntil(aprovecharGrupos(d.mib*1024*1024).catch(()=>0)
    .then(n=>e.ports[0].postMessage(n)));
});

self.addEventListener('message', e => {
  const d = e.data;
  if (!publico?.indice || d?.k !== 'android.grupos' || d.sha !== raiz ||
      e.origin !== raizWeb.origin || e.source?.type !== 'window' ||
      !e.source.url || e.ports?.length !== 1) return;
  const u = new URL(e.source.url);
  if (u.origin !== raizWeb.origin || u.pathname !== raizWeb.pathname+'movil.html' ||
      !Array.isArray(d.grupos) || !d.grupos.length || d.grupos.length > 4) return;
  const nuevos = new Map();
  for (const par of d.grupos) {
    if (!Array.isArray(par) || par.length !== 2) return;
    const [n, gz] = par;
    if (!Number.isSafeInteger(n) || n < 0 || nuevos.has(n) || !(gz instanceof Blob) ||
        gz.size !== publico.indice.grupos?.[n] || !gz.size || gz.size > 17*1024*1024) return;
    nuevos.set(n,gz);
  }
  sinSitio.clear();
  for (const [n, gz] of nuevos) if (!bajados.has(n)) sinSitio.set(n,gz);
  e.ports[0].postMessage(sinSitio.size);
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (u.origin !== self.location.origin || !['HEAD', 'GET'].includes(r.method)) return;
  if (publico && !u.pathname.startsWith(raizWeb.pathname)) return;
  if (u.pathname === disco) e.respondWith(rango(e));
  else if (publico && u.pathname.startsWith(raizWeb.pathname + 'assets/')) {
    e.respondWith(publico.archivo(u.pathname.slice(raizWeb.pathname.length), aislamiento, esBloque));
  }
  else if (['document', 'iframe', 'worker', ...(publico ? ['script'] : [])].includes(r.destination)) e.respondWith(aislado(r));
});
