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

// El disco virtual de Android pide páginas de 256 KiB. Las conserva en su
// propia memoria después de recibirlas. Al soltar un grupo de 16 MiB, guardar
// solo las páginas aún pendientes permite cubrir más grupos con la misma RAM.
// No se guarda ningún historial de uso del teléfono en el disco del navegador.
function reservaPaginas(prevision, limite, tam) {
  const vistas = new Uint8Array(prevision.length * 64);
  const restos = new Map();
  let cantidad = 0;
  function soltar(g) {
    const grupo = restos.get(g);
    if (!grupo) return;
    cantidad -= grupo.size;
    restos.delete(g);
  }
  function marcar(g, inicio, fin) {
    // Un nuevo arranque puede reutilizar el trabajador de la visita anterior.
    // Volver a pedir el comienzo del disco reinicia las marcas, sin descartar datos.
    if (g === 0 && inicio === 0 && vistas[0]) vistas.fill(0);
    // Solo se da por entregada una página si el intervalo la cubre entera.
    for (let p = Math.ceil(inicio / tam); p < Math.floor(fin / tam); p++) vistas[g * 64 + p] = 1;
  }
  function retirar(g, datos) {
    const mascara = prevision[g];
    if (!mascara || datos.byteLength !== tam * 64) return;
    soltar(g);
    const grupo = new Map();
    const bytes = new Uint8Array(datos);
    for (let p = 0; p < 64; p++) {
      if (vistas[g * 64 + p] || !(parseInt(mascara[p >> 2], 16) & (1 << (p & 3)))) continue;
      // slice, no subarray. La copia pequeña deja libre el grupo original.
      try { grupo.set(p, bytes.slice(p * tam, (p + 1) * tam)); }
      catch (e) {
        // Si el navegador no puede reservar la copia, queda la lectura normal.
        if (e.name === 'RangeError') return;
        throw e;
      }
    }
    if (!grupo.size || grupo.size > limite) return;
    while (cantidad + grupo.size > limite) soltar(restos.keys().next().value);
    restos.set(g, grupo);
    cantidad += grupo.size;
  }
  function consultar(g, inicio, fin) {
    marcar(g, inicio, fin);
    const grupo = restos.get(g);
    if (!grupo) return null;
    const a = Math.floor(inicio / tam), b = Math.ceil(fin / tam);
    for (let p = a; p < b; p++) if (!grupo.has(p)) return null;
    const salida = b === a + 1
      ? grupo.get(a).subarray(inicio - a * tam, fin - a * tam)
      : new Uint8Array(fin - inicio);
    for (let p = a; p < b; p++) {
      const x = p * tam;
      if (b !== a + 1) {
        const parte = grupo.get(p).subarray(Math.max(0, inicio - x), fin - x);
        salida.set(parte, Math.max(0, x - inicio));
      }
      if (inicio <= x && fin >= x + tam) {
        grupo.delete(p);
        cantidad--;
      }
    }
    restos.delete(g);
    if (grupo.size) restos.set(g, grupo);
    return salida;
  }
  return { consultar, retirar, soltar, get cantidad() { return cantidad; } };
}

// Cada dígito marca cuatro páginas del sistema de solo lectura 30fe613b,
// con el bit de menor peso primero. La tabla resume dos arranques limpios
// sin cuenta. Solo sugiere qué conservar en memoria. Si falta cualquier
// página, se vuelve al grupo completo y a la verificación de sus ocho bloques.
const primeraLectura = [
  '10fffffdffffff00', '0100000000000000', '008fffff1608ffff', 'ffffffcfffffffff',
  'ffffef10000cfff1', '000000000000cfef', 'fff0ffffffffffff', 'fff7eff0800fffff',
  '30000400000fffff', 'ffffff0060cffff1', '6ffff6ef50cfbfff', 'ffff18f3ceffffff',
  'ffffefffffffffff', 'ffffff00efffffff', 'ffff3ef00000efff', 'ffffffffffffffef',
  '7000ff0002000cff', '000000000ffff1ff', 'ffc7ffffff300408', 'fffffffff7ffffff',
  'bfbfffffff0effff', 'fffff30cffffffff', 'ff000008ffcfffff', 'f1dff5010efffb32',
  'ccfbffffffffffff', 'fbffffffffffffff', 'ffff1efff708ffff', '0009f9fffff70ef1',
  '4ffefff8010cf762', 'fff0000000000000', '0000000000000cff', 'ffffffffffff1000',
  '0000000000000000', '6fdfffffffefdfef', 'ffffffffffffffff', 'fffffff7ef00cfff',
  '00000000ff030100', 'c00000fffff7ffff', 'fffffffffffdf7ff', 'ffffffffffffffff',
  'ffffffffffffffff', 'ffffffffffffffff', 'fffffffffbffffff', 'ffffffffffffffff',
  'fffffffffff1ef70', '2effffffffffffff', 'fffffff1e78f9300', '000f300000000000',
  '0fff7ffffffffff3', '000eff78ffffffff', '18ff18fffdffbebf', 'ff7effefffffffff',
  'ffffffefffffffff', 'ffffff040cffffff', 'ffffffffff700eff', 'fffffffff7ffffff',
  '1000000000000000', '0000000000000000', '0000000a0ffff100', '010effffff0000cf',
  'ff000000cf100400', '08fff3effebfffff', 'ff0ffff100cfffff', 'ff30800000002000',
  '0000000000000000', '0000000000000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '0000000040000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '0000000000000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '0000000000000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '0000000000000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '0000006e00000000', '000000003000008f', 'ffffffff70000008',
  '0000008f00010000', '0ef9d0fff7afffff', 'ffffffffffffffff', 'ffffffff0effffff',
  'ffffffffffffffff', 'fffffe970208108f', 'ffffffff02cf1ff3', 'effff78fbff10000',
  '0000000000000000', '008dff1000000000', '0000000000000000', '0000000000000000',
  '0000000000000000', '000000000000000f', 'f3f12c409f0ff300', '0e0cff070028fff1',
  '00000fffffffffff', 'ffffffffffffffff', 'fff700a631000000', '0000810000000000',
  '0f00000000000000', '4bffffffffffffff', 'ff300000000008ff', 'ffffffffffffffff',
  'ffffff08f30cffff', 'ff72cfcfff4effff', '7c5ffffffffffff1', 'ff80efffffffff03',
  '560cfff100000000', '0000000000000000', '0000000000000000', '0000000000000000',
  '0000000008ffffff', 'fffffef3e1100000'
];
const enteros = 2;
const paginas = reservaPaginas(primeraLectura, 64 * (limiteGrupos - enteros), 256 * 1024);
const abriendoGrupos = new Map();
async function deGrupo(n, i, avisar, desde = 0, hasta = i.paso) {
  const orden = i.orden ??= (k => i.bloques.map(h => h ? k++ : -1))(0), g = orden[n] >> 3;
  const inicio = (orden[n] & 7) * i.paso;
  const reserva = i.sha === raiz && i.paso === 2097152 ? paginas : null;
  const parte = reserva?.consultar(g, inicio + desde, inicio + hasta);
  if (parte) return parte;
  let b = grupos.get(g);
  if (b) {
    grupos.delete(g);
    grupos.set(g, b);
  } else {
    let pendiente = abriendoGrupos.get(g);
    if (!pendiente) {
      pendiente = leerGrupo(g, i, avisar).then(datos => {
        reserva?.soltar(g);
        grupos.set(g, datos);
        if (grupos.size > (reserva ? enteros : limiteGrupos)) {
          const viejo = grupos.keys().next().value, completo = grupos.get(viejo);
          grupos.delete(viejo);
          reserva?.retirar(viejo, completo);
        }
        return datos;
      }).finally(() => abriendoGrupos.delete(g));
      abriendoGrupos.set(g, pendiente);
    }
    b = await pendiente;
  }
  return new Uint8Array(b, inicio + desde, hasta - desde);
}

async function intervalo(n, i, avisar, desde, hasta) {
  if (publico?.bajar && !await suelto(i)) return i.bloques[n] ? deGrupo(n, i, avisar, desde, hasta) : null;
  const dato = await bloque(n, i, avisar);
  return dato?.subarray(desde, hasta);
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
      const desde = Math.max(0, a - inicio), hasta = Math.min(i.paso, b + 1 - inicio);
      tareas.push(intervalo(n, i, aviso, desde, hasta).then(t => {
        if (t) salida.set(t, Math.max(0, inicio - a));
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
