// Solo Android base. No se guarda aquí el APK, ningún dato del conductor,
// página del juego, vídeo ni respuesta de autenticación.
'use strict';
<<<<<<< HEAD
const disco = '/image/android-bl-30fe613b.ext4';
=======
const raizWeb = new URL('./', self.location.href);
const disco = new URL('image/android-bl-30fe613b.ext4', raizWeb).pathname;
const publico = self.baseAndroid;
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
const raiz = '30fe613ba91c4621942dfc2faf7cf4d0b60efe16914aab913e1b4456abdd8383';
const nombre = 'android-base-' + raiz.slice(0, 8);
const cola = new Map(), memoria = new Map();
let datos, almacen;
const aislamiento = {
  'Cross-Origin-Opener-Policy': 'same-origin',
<<<<<<< HEAD
=======
  ...(publico ? { 'Document-Isolation-Policy': 'isolate-and-require-corp' } : {}),
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function indice() {
<<<<<<< HEAD
  const r = await fetch('/sistema/indice.json', { cache: 'no-store', redirect: 'error' });
  if (!r.ok) throw new Error('No se puede leer el índice.');
  const i = await r.json();
=======
  let i = publico?.indice;
  if (!i) {
    const r = await fetch('/sistema/indice.json', { cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error('No se puede leer el índice.');
    i = await r.json();
  }
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  if (i.sha !== raiz || i.largo !== 4294967296 || i.paso !== 2097152 ||
      i.bloques.length !== 2048 || i.bloques.some(h => h !== null && !/^[a-f0-9]{64}$/.test(h))) {
    throw new Error('La base de Android ha cambiado.');
  }
  return i;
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
<<<<<<< HEAD
  const llave = '/sistema/cache/' + h;
=======
  const llave = new URL('sistema/cache/' + h, raizWeb).href;
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  const local = await cache?.match(llave).catch(() => null);
  if (local) {
    const b = await local.arrayBuffer().catch(() => null);
    if (b && await esBloque(b, h, i.paso)) {
      avisar(false, b.byteLength);
      return new Uint8Array(b);
    }
    await cache.delete(llave).catch(() => {});
  }
<<<<<<< HEAD
=======
  if (publico) throw new Error('Vuelve a elegir la imagen base de Android en este navegador.');
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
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

async function bloque(n, i, avisar) {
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
    if (descargado || cache) {
      for (const ventana of await self.clients.matchAll({ type: 'window' })) {
<<<<<<< HEAD
        if (new URL(ventana.url).pathname === '/') ventana.postMessage({ k: 'lectura', descargado, cache });
=======
        if (new URL(ventana.url).pathname === raizWeb.pathname + (publico ? 'movil.html' : '')) ventana.postMessage({ k: 'lectura', descargado, cache });
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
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
  const res = await fetch(r);
  if (!res.ok || res.redirected || res.type !== 'basic') return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(aislamiento)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (u.origin !== self.location.origin || !['HEAD', 'GET'].includes(r.method)) return;
<<<<<<< HEAD
  if (u.pathname === disco) e.respondWith(rango(e));
=======
  if (publico && !u.pathname.startsWith(raizWeb.pathname)) return;
  if (u.pathname === disco) e.respondWith(rango(e));
  else if (publico && u.pathname.startsWith(raizWeb.pathname + 'assets/')) {
    e.respondWith(publico.archivo(u.pathname.slice(raizWeb.pathname.length), aislamiento, esBloque));
  }
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  else if (['document', 'iframe', 'worker'].includes(r.destination)) e.respondWith(aislado(r));
});
