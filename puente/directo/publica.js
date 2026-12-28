// Este worker solo controla la carpeta del teléfono. No interviene en las
// peticiones del juego. Android sale de la caché o, si no cupo, de la red.
'use strict';
importScripts('./catalogo.js', './tactil.js');
const paquete = 'unkernel@0.3.0-261211-8c60aa6/dist/';
const lista = new Map([
  ['web.mjs', [518984, 'ccdec27a04d1ad6439ed2aafce2cef2943b85384b41242b6c2c3cb739185fc90']],
  ['_chunks/core.mjs', [1108248, '89964df580cfd84757be69612c7d9d0d8b7f78fd8bafb1aaad91722821071c92']],
  ['_chunks/client.mjs', [179350, 'c9cc231ed46a169b6a5dadf040dd5e19ecde25152bb0b09ad1ead1425c44075b']],
  ['_chunks/vk-shader.mjs', [43, '10fa58e384c1786282a938145f8f36b36bc9b2e70d73c48134b0c0c018afb4e7']],
  ['_chunks/vk-host.mjs', [410, '31144191d1f426a40633952cde4cca66d71a5c77cc34a6741b12bc51e058561e']],
  ['virgl.mjs', [112812, 'ab244c6bbd34b22a36a3042b01acb92412d109ef7f6ca61c41abc1b2d8276115']],
  ['virgl.wasm', [490165, '8d0fa5ff9ac7c9360f82fd3d88b530e2d9510076d0d6fef0a7ff2cb344d35979']],
  ['unkernel.wasm', CATALOGO.nucleo],
]);

async function archivo(ruta, seguridad, comprobar) {
  const clave = ruta.slice('assets/'.length);
  const datos = lista.get(clave);
  if (!datos) return new Response(null, {status:404});
  const [largo, hash] = datos;
  const cache = await caches.open('android-base-' + CATALOGO.sha.slice(0,8));
  const llave = new URL('./sistema/cache/' + hash, self.location.href).href;
  const r = await cache.match(llave);
  let b = await r?.arrayBuffer();
  if (!b || !await comprobar(b, hash, largo)) {
    b = null;
    if (clave === 'unkernel.wasm') {
      if (r) await cache.delete(llave);
      for (const ms of [0,1000,3000,8000]) {
        try {
          if (ms) await new Promise(ok => setTimeout(ok,ms));
          const gz = await self.baseAndroid.bajar('nucleo.gz');
          const candidato = await new Response(gz.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
          if (await comprobar(candidato, hash, largo)) { b = candidato; break; }
        } catch {}
      }
      if (!b) return new Response('Falta el núcleo de Android', {status:409});
    } else
    // Solo módulos publicados por el proyecto. Nunca se envían archivos
    // del usuario, parámetros de la partida, coordenadas ni credenciales.
    for (const raiz of ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/']) {
      try {
        const resp = await fetch(raiz + paquete + clave, {
          credentials:'omit', referrerPolicy:'no-referrer', redirect:'error',
          signal:AbortSignal.timeout(24000),
        });
        if (!resp.ok) continue;
        const candidato = await resp.arrayBuffer();
        if (await comprobar(candidato, hash, largo)) { b = candidato; break; }
      } catch {}
    }
    if (!b) return new Response('Falta el componente ' + clave, {status:502});
    await cache.put(llave, new Response(b)).catch(() => {});
  }
  const cuerpo = self.conTactil(clave, b);
  return new Response(cuerpo, {headers:{
    ...seguridad, 'Content-Type':clave.endsWith('.mjs') ? 'text/javascript' : 'application/wasm',
    'Cache-Control':'no-store', 'Content-Length':String(cuerpo.byteLength),
  }});
}
// Android sin modificar, de la rama android-base de este repositorio. Sin la caché HTTP, que repite los 503.
async function bajar(nombre) {
  const r = await fetch('https://raw.githubusercontent.com/miguelcoxcaballero/Inhouse-Game-Engine/android-base/' + nombre, {
    cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:AbortSignal.timeout(120000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.blob();
}
self.baseAndroid = { indice: CATALOGO, archivo, bajar };
importScripts('./aislar.js');
