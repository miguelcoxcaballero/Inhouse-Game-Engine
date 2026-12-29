# Aprovechar lo que ya se ha descargado si se llena la cuota

El móvil integrado en el simulador comparte las descargas pendientes de Android. Se conserva el formato de Android de `4f10b09`, los teléfonos guardados, la reserva de espacio y las verificaciones de cada bloque. El [generador para reproducir los cambios](INTEGRACION.md) incluye esta variante con `--ahorrar-descargas`. Las mediciones de cuota de esta guía corresponden a perfiles locales de prueba.

## Lo que pasa al llegar al límite

El navegador permite consultar el espacio del sitio, pero la cifra obtenida no garantiza que acepte todas las escrituras. En 18 perfiles temporales de Chromium con una cuota real de 768 MiB, el navegador anunció 9.216 MiB libres. Estimar el espacio antes y después de apartar la reserva del teléfono dio el mismo problema. En las nueve pruebas de cada estrategia el almacenamiento rechazó un total de 30 grupos de Android ya descargados por estrategia. La mediana de los 18 casos fue 27,99 MiB descargados y sin guardar. Las dos estrategias se descartaron como forma de prever la última escritura.

La descarga ya trabaja con cuatro peticiones simultáneas. Al fallar el almacenamiento por falta de espacio, las últimas partes válidas de Android estaban en memoria. Antes se descartaban y el lector de disco volvía a pedir las que necesitaba.

## Qué se conserva

- Se conservan como máximo cuatro grupos comprimidos de la base que han pasado las comprobaciones y para los que la escritura ha fallado por cuota. La reserva para el teléfono se mantiene. El APK y el disco del usuario no pasan por este canal.
- La página los ofrece solo a su propio trabajador `publica.js`. Si este no existe, tiene otra dirección o no responde en 900 ms, el arranque puede continuar. El trabajador exige la ventana del móvil del mismo origen, la huella de esta imagen, índices distintos y los tamaños registrados en el catálogo, con un máximo de 17 MiB por grupo.
- Al usar por primera vez un grupo, el lector vuelve a descomprimirlo y a comprobar el tamaño y el SHA-256 de cada bloque de 2 MiB antes de responder. Si está dañado se recupera del servidor como si nunca se hubiese recibido. Si el navegador termina el trabajador antes de la lectura, se puede perder esa ventaja.
- Es un ahorro de transferencia durante la sesión. No amplía la cuota. Un teléfono que no cabe sigue siendo temporal y los grupos que no quedaron guardados pueden volver a pedirse en otra visita.

## Prueba de los límites en Chromium

Se sirvieron por HTTP local los archivos de la versión de referencia y los 122 grupos originales. Cada caso usó un perfil vacío, un proceso de navegador y el trabajador de la página. El móvil reservó 512 MiB cuando la cuota lo permitía. En dos casos se ocupó también un espacio de prueba de 96 MiB antes de la descarga para reproducir una instalación pendiente. La aplicación no intervino en estas ocho pruebas. Se pidió dos veces cada rango que había fallado al guardar, además de otros rangos de control. Se comprobaron el código HTTP 206, los límites del rango y la huella de los datos con la referencia local. Coincidieron las 78 lecturas.

| Cuota | Prueba | Grupos rechazados al guardar | Grupos pedidos otra vez | MiB repetidos |
|---|---|---:|---:|---:|
| 768 MiB | Referencia | 3 | 3 | 29,38 |
| 768 MiB | Cambio | 3 | 0 | 0 |
| 768 MiB | Referencia con 96 MiB ocupados | 3 | 3 | 20,06 |
| 768 MiB | Cambio con 96 MiB ocupados | 4 | 0 | 0 |
| 300 MiB | Referencia | 4 | 4 | 25,76 |
| 300 MiB | Cambio | 4 | 0 | 0 |
| 768 MiB | Una copia dañada en la memoria del ensayo | 3 | 1 | 8,62 |
| 768 MiB | Sin entrega al trabajador | 3 | 3 | 29,67 |

El orden en que terminan las cuatro escrituras puede variar entre pasadas. Cuando se entregó una copia dañada del mismo tamaño, solo se repitió la descarga de ese grupo. Cuando se simuló la falta de entrega se volvió al comportamiento de la versión de referencia.

## Dos lecturas del mismo grupo antes de terminar la descarga

En otro ensayo con espacio limitado se hicieron 125 solicitudes de archivos, de las que 119 correspondían a archivos distintos. El lector conserva los seis grupos más recientes. Cuando el primero de ellos tarda en llegar, las peticiones de otros seis grupos lo quitan de esa lista aunque su lectura siga en curso. Otro acceso al mismo grupo puede terminar pidiendo el mismo archivo otra vez.

El cambio mantiene también una referencia a cada lectura iniciada hasta que termine o falle. Cualquier petición del mismo grupo que llegue durante esa espera comparte el trabajo. El límite de seis grupos recientes se mantiene. Si una descarga falla y se agota su espera, se libera la referencia para un nuevo intento posterior.

Para reproducir el solapamiento, se retrasó 3,2 s la respuesta del primer grupo, se leyeron los siete siguientes y se pidió un segundo bloque del inicial. Se usaron nueve lecturas de 632.488 bytes. Las dos sesiones de control y las dos con el cambio se alternaron en orden A, B, B, A con perfiles limpios. Las 36 respuestas parciales coincidieron con el contenido de referencia.

| Prueba | Lecturas resueltas | Descargas | Descargas del grupo inicial | Transferencia |
|---|---:|---:|---:|---:|
| Original, cada una de dos sesiones | 9 | 9 | 2 | 54,51 MiB |
| Cambio, cada una de dos sesiones | 9 | 8 | 1 | 49,86 MiB |

La prueba comprueba un motivo concreto de repetición. Puede haber otros, por ejemplo una respuesta inválida, una interrupción de la red o un reinicio del trabajador.

## Primera prueba de instalación y reapertura

Prueba local del teléfono de la web pública con la base y el catálogo de `4f10b09`, Chromium 156, cuatro CPU virtuales, SwiftShader y el paquete de prueba de Waze 1030763. Cada cuota usó un perfil temporal distinto. Se cerró el proceso del navegador y se volvió a abrir con el mismo perfil tras pulsar **Apagar**. El tiempo empieza al elegir el archivo o pulsar **Abrir Waze** y termina al detectar el logotipo. Los archivos contados son los de Android, incluido su núcleo, desde la apertura hasta el apagado. No se cuenta el archivo local de Waze.

Sin límite añadido se instaló primero con el código de referencia. Se volvió a entrar después de aplicar tanto la actualización de [los diez archivos del móvil](INTEGRACION.md) como los cambios de `recibir.mjs` y `aislar.js` para compartir las descargas pendientes. Para 768 y 300 MiB se probaron los doce cambios desde el comienzo. En este primer ensayo aún no se recuperaba espacio para Android al retirar la copia del APK.

| Prueba | Botón de entrada | Discos al salir | Hasta el logo | Archivos distintos / pedidos | MiB recibidos |
|---|---|---:|---:|---:|---:|
| Versión de referencia, instalación | Cargar Waze | 1 | 394,14 s | 123 / 123 | 804,48 |
| Cambio sobre esa instalación, reapertura | Abrir Waze | 1 | 198,80 s | 0 / 0 | 0,00 |
| Límite de 768 MiB, instalación | Cargar Waze | 1 | 377,29 s | 119 / 119 | 771,49 |
| Límite de 768 MiB, nueva visita | Abrir Waze | 1 | 199,65 s | 78 / 78 | 508,93 |
| Límite de 300 MiB, instalación | Cargar Waze | 0 | 393,20 s | 120 / 120 | 784,85 |
| Límite de 300 MiB, nueva visita | Cargar Waze | 0 | Sin abrir | 0 / 0 | 0,00 |

En las reaperturas de un teléfono guardado, se comprobó que el selector de archivos estaba vacío, que no se volvió a abrir ni se pasó por la fase de instalación y que aparecía la versión 1030763. Hubo una única pestaña y una única base de datos de teléfono. En la nueva visita de 300 MiB se comprobó la ausencia del disco y se detuvo la prueba antes de volver a elegir el paquete. Estos tiempos describen una pasada por cuota con los archivos servidos en la misma máquina, sin la escena 3D del juego. No miden el rendimiento de GitHub Pages.

## Aprovechar el sitio libre tras la primera instalación

En el primer ensayo de 768 MiB la instalación deja 340,06 MiB ocupados. La copia de recuperación ocupa 91,48 MiB durante la descarga y se elimina cuando Android confirma que ha guardado la app. Sin otra intervención, el hueco queda libre pero Android ya ha terminado de leer la mayor parte del sistema. Esto aumentó la transferencia en la segunda visita.

La opción `--ahorrar-descargas` incluye una última medida. Cuando se confirma la eliminación de la copia que se estaba usando, y solo si el sistema no quedó completo, el móvil permite que su propio trabajador guarde grupos originales ya leídos. El límite se redondea hacia abajo a múltiplos de 4 MiB y nunca pasa de 96 MiB. Se descuentan además 4.096 bytes por grupo como margen para metadatos. En el ensayo el máximo fue 88 MiB.

- El mensaje interno contiene una orden, la huella pública del sistema y la cota redondeada. El paquete del usuario no viaja al trabajador de descarga.
- El trabajador solo puede reutilizar grupos originales previamente comprobados. Se limita a la caché de esa versión de Android. No descarga archivos, no reemplaza grupos ya guardados y se detiene si falla una escritura.
- La escritura es opcional, con un intento por ventana del móvil. La respuesta se espera fuera de la ruta de apertura. Si la página se cierra, el navegador termina el trabajador o se pierde la caché, las reglas de descarga habituales siguen en vigor. Las nuevas lecturas vuelven a verificar el contenido.
- Se conserva la reserva de espacio del teléfono y la opción de continuar una primera instalación interrumpida. Sin copia de recuperación, sin confirmación de su eliminación o en una sesión temporal no se solicita esta escritura.

En la comprobación aislada se leyeron 22 grupos con el navegador, se cerró el proceso y se volvieron a leer en el mismo perfil. El trabajador conservó 14 y solo se volvieron a pedir ocho. Las 44 respuestas HTTP 206 coincidieron con los datos originales. Una segunda solicitud de reposición desde la misma ventana conservó cero grupos adicionales.

La tabla muestra MiB de Android durante cada visita, incluida la observación tras el arranque. Las tres primeras filas usan el código de referencia con el almacenamiento original. La siguiente incluye la copia provisional y ambos mecanismos para compartir solicitudes. Las últimas incluyen además la reposición. Cada fila usa su propio perfil con 768 MiB.

| Caso | Instalación | Primera reapertura | Suma de ambas | Segunda reapertura |
|---|---:|---:|---:|---:|
| Web de referencia 1 | 814,23 | 420,65 | 1234,87 | Sin medir |
| Web de referencia 2 | 814,52 | 420,94 | 1235,46 | Sin medir |
| Web de referencia 3 | 814,23 | 420,65 | 1234,87 | Sin medir |
| Copia sin reposición | 771,49 | 508,93 | 1280,43 | Sin medir |
| Copia con reposición | 771,49 | 424,08 | 1195,57 | 302,80 |

Con la cuota de 768 MiB y el APKM de prueba, el navegador aprovechó 89.018.361 bytes, incluido el margen de metadatos. La ocupación al terminar la instalación pasó de 340,06 a 425,89 MiB. La primera reapertura requirió 424,08 MiB de Android, 84,85 MiB menos que con la copia provisional sin reposición y 3,43 MiB más que la mediana de la versión de referencia. Sumadas la instalación y la primera reapertura, se transfirieron 39,30 MiB menos que en la mediana de referencia. La segunda reapertura requirió 302,80 MiB. Solo se midió esa visita adicional con la última variante.

Las tres visitas de la última fila mantuvieron un único disco. Las dos reaperturas recuperaron Waze 1030763 sin volver a elegir el paquete ni llamar al instalador. Se hicieron 119, 67 y 49 solicitudes de Android respectivamente, todas distintas dentro de cada sesión. La duración al logotipo fue de 444,32, 228,41 y 224,35 segundos. El resultado demuestra el ahorro de transferencia en este ensayo. No permite atribuirle una reducción del tiempo de arranque.

Para aislar el ahorro se usó el motor experimental de la guía de integración. El juego conserva el motor original. El ensayo compara las descargas del sistema en el mismo navegador y con la misma cuota. No incluye el mapa ni las rutas por internet.

## Ensayo aparte con un disco más pequeño

**Esta variante no forma parte del cambio propuesto.** La página de referencia intenta reservar 512 MiB antes de una instalación. Con una cuota de 300 MiB ofrece un teléfono temporal. En una copia de laboratorio se probaron también reservas de 288 MiB ante una instalación limpia con un paquete de hasta 96 MiB y de 64 MiB al reabrir la versión instalada. Cuando se usó la reserva pequeña, se leyó Android a demanda y se omitió la copia provisional para reanudar una instalación interrumpida.

| Visita | Hasta el logo | Archivos distintos / pedidos | MiB recibidos | MiB de IndexedDB al final | MiB del sitio al final |
|---|---:|---:|---:|---:|---:|
| Instalación | 414,90 s | 119 / 119 | 771,49 | 179,70 | 198,00 |
| Reapertura 1 | 228,17 s | 93 / 93 | 598,40 | 182,54 | 200,84 |
| Reapertura 2 | 197,84 s | 93 / 93 | 598,40 | 184,14 | 202,45 |

La primera prueba, anterior a compartir las lecturas en curso, abrió Waze y terminó con seis peticiones repetidas. La tabla recoge el ensayo posterior completo con otro perfil y las lecturas compartidas. En las dos reaperturas se conservó la misma instalación y se repitió la descarga de parte del sistema. Se midió el uso del sitio y de IndexedDB con Chromium. IndexedDB incluye otros posibles datos del mismo origen.

Se llegó a la pantalla previa al permiso de ubicación, sin concederlo. No se descargaron mapas, no se aceptaron condiciones ni se probó una actualización de la app. Esos pasos pueden consumir más espacio. Con cuotas tan pequeñas no hay evidencia suficiente para reducir las reservas en la web pública.

## Revisar el código

Para integrar las cuatro modificaciones junto con el resto del móvil, seguir [las instrucciones de integración](INTEGRACION.md). El bloque siguiente se refiere al resultado de aplicar los diez cambios básicos a la revisión indicada. El programa analiza las cuatro rutas y sus líneas de contexto. Si no coinciden, se detiene antes de crear el archivo para revisar.

```diff
--- a/puente/directo/recibir.mjs
+++ b/puente/directo/recibir.mjs
@@ -131,4 +131,42 @@
 }

+// El trabajador solo recibe un límite de espacio redondeado en MiB.
+// Si ya se cerró o no tiene los grupos originales, el móvil sigue igual.
+export async function aprovecharEspacio(i, liberado) {
+  const mib = Math.min(96, 4*Math.floor(liberado/(4*1024*1024)));
+  if (!Number.isInteger(mib) || mib < 4) return 0;
+  const sw = navigator.serviceWorker?.controller;
+  if (sw?.scriptURL !== new URL('./publica.js', import.meta.url).href) return 0;
+  const canal = new MessageChannel();
+  try {
+    return await new Promise(fin => {
+      const t = setTimeout(()=>fin(0),4500);
+      canal.port1.onmessage = e => { clearTimeout(t); fin(e.data); };
+      try {
+        sw.postMessage({ k:'android.reusar', sha:i.sha, mib }, [canal.port2]);
+      } catch { clearTimeout(t); fin(0); }
+    });
+  } finally { canal.port1.close(); }
+}
+
+// Hay hasta cuatro descargas en curso cuando se agota el espacio del sitio.
+// Solo se ofrecen grupos de Android base ya verificados que no cupieron.
+async function ofrecerGrupos(i, grupos) {
+  if (!grupos.length) return;
+  const sw = navigator.serviceWorker?.controller;
+  if (sw?.scriptURL !== new URL('./publica.js', import.meta.url).href) return;
+  const canal = new MessageChannel();
+  try {
+    await new Promise(fin => {
+      const t = setTimeout(fin, 900);
+      const terminar = () => { clearTimeout(t); fin(); };
+      canal.port1.onmessage = canal.port1.onmessageerror = terminar;
+      try {
+        sw.postMessage({ k:'android.grupos', sha:i.sha, grupos }, [canal.port2]);
+      } catch { terminar(); }
+    });
+  } finally { canal.port1.close(); }
+}
+
 // GitHub contesta 503 a ratos en un trozo suelto: ese se aparta, siguen los demás y se vuelve a él más tarde.
 // Solo se rinde si en `limite` ms no ha entrado ningún trozo.
@@ -144,5 +182,5 @@
   const g = grupos(i), tam = i.grupos;
   let libre = await espacio() - reserva;
-  const plan = [];
+  const plan = [], pendientes = [];
   if (!hay.has(llave(i.nucleo[1])) && libre > i.nucleo[0]) {
     libre -= i.nucleo[0];
@@ -169,5 +207,11 @@
       if (!await verificarBytes(claro.slice(k*i.paso,(k+1)*i.paso),h)) throw new Error(DANO);
     }
-    await cache.put(llaveGrupo(p.grupo),new Response(b));
+    try {
+      await cache.put(llaveGrupo(p.grupo),new Response(b));
+    } catch (e) {
+      if (e?.name === 'QuotaExceededError' && pendientes.length < 4 &&
+          b.byteLength === i.grupos[p.grupo]) pendientes.push([p.grupo, new Blob([b])]);
+      throw e;
+    }
   }
   async function hilo() {
@@ -191,4 +235,5 @@
   await Promise.all([hilo(),hilo(),hilo(),hilo()]);
   if (error) throw error;
+  await ofrecerGrupos(i, pendientes).catch(() => {});
   return !lleno && caben.length === faltan.length;
 }
--- a/puente/directo/aislar.js
+++ b/puente/directo/aislar.js
@@ -102,4 +102,16 @@
   }
   // Lo que no cupo se baja una sola vez por sesión: se queda comprimido en memoria (840 MB como mucho, si no cabe nada).
+  if (sinSitio.has(g)) {
+    const gz = sinSitio.get(g);
+    sinSitio.delete(g);
+    if (!bajados.has(g)) {
+      try {
+        const b = await abrir(gz);
+        bajados.set(g, gz);
+        avisar(false, b.byteLength);
+        return b;
+      } catch { /* Se recupera el original por la vía habitual. */ }
+    }
+  }
   if (bajados.has(g)) {
     try {
@@ -123,9 +135,18 @@
 }

+// Una lectura pendiente puede caer de la lista de los seis grupos recientes.
+// Se comparte hasta resolverla y se libera tanto si funciona como si falla.
+const abriendoGrupos = new Map();
 async function deGrupo(n, i, avisar) {
   const orden = i.orden ??= (k => i.bloques.map(h => h ? k++ : -1))(0), g = orden[n] >> 3;
   let b = grupos.get(g);
   if (b) grupos.delete(g);
-  else b = leerGrupo(g, i, avisar);
+  else {
+    b = abriendoGrupos.get(g);
+    if (!b) {
+      b = leerGrupo(g, i, avisar).finally(() => abriendoGrupos.delete(g));
+      abriendoGrupos.set(g, b);
+    }
+  }
   grupos.set(g, b);
   if (grupos.size > 6) grupos.delete(grupos.keys().next().value);
@@ -220,5 +241,65 @@

 // El teléfono en marcha llama cada poco: sin eso el navegador apaga este worker y se pierde lo que tiene en memoria.
-self.addEventListener('message', () => {});
+// Reserva en memoria, limitada a la última tanda de la página del teléfono.
+// Los datos se comprueban otra vez al leerlos, igual que los de la red.
+const sinSitio = new Map();
+// Tras una instalación confirmada, reutilizar solo espacio que acaba de
+// liberarse. No se piden datos de red ni se escribe en el disco del usuario.
+const atendidos = new Set();
+async function aprovecharGrupos(tope) {
+  if (!bajados.size || !await caches.has(nombre)) return 0;
+  const c = await caches.open(nombre);
+  let usados = 0;
+  // Dar prioridad a los grupos ausentes del principio del disco.
+  const entradas = Array.from(bajados).sort(([a],[b]) => a-b);
+  for (const [g,gz] of entradas) {
+    if (usados >= tope) break;
+    if (publico.indice.grupos[g] !== gz.size || !gz.size ||
+        gz.size > 17*1024*1024 || usados+gz.size+4096 > tope) continue;
+    const llave = new URL('sistema/grupo/'+String(g).padStart(3,'0'),raizWeb).href;
+    if (await c.match(llave)) continue;
+    try { await c.put(llave,new Response(gz)); }
+    catch { break; }
+    usados += gz.size + 4096;
+  }
+  return usados;
+}
+
+self.addEventListener('message', e => {
+  const d = e.data;
+  if (!publico?.indice || d?.k !== 'android.reusar' || d.sha !== raiz ||
+      e.origin !== raizWeb.origin || e.source?.type !== 'window' || e.ports?.length !== 1 ||
+      !e.source.url || !Number.isInteger(d.mib) || d.mib < 4 || d.mib > 96 || d.mib%4) return;
+  const u = new URL(e.source.url);
+  if (u.origin !== raizWeb.origin || u.pathname !== raizWeb.pathname+'movil.html') return;
+  // La ventana que instaló Waze solo puede solicitar una reposición.
+  const id = e.source.id;
+  if (!id || atendidos.has(id)) { e.ports[0].postMessage(0); return; }
+  atendidos.add(id);
+  if (atendidos.size > 32) atendidos.delete(atendidos.values().next().value);
+  e.waitUntil(aprovecharGrupos(d.mib*1024*1024).catch(()=>0)
+    .then(n=>e.ports[0].postMessage(n)));
+});
+
+self.addEventListener('message', e => {
+  const d = e.data;
+  if (!publico?.indice || d?.k !== 'android.grupos' || d.sha !== raiz ||
+      e.origin !== raizWeb.origin || e.source?.type !== 'window' ||
+      !e.source.url || e.ports?.length !== 1) return;
+  const u = new URL(e.source.url);
+  if (u.origin !== raizWeb.origin || u.pathname !== raizWeb.pathname+'movil.html' ||
+      !Array.isArray(d.grupos) || !d.grupos.length || d.grupos.length > 4) return;
+  const nuevos = new Map();
+  for (const par of d.grupos) {
+    if (!Array.isArray(par) || par.length !== 2) return;
+    const [n, gz] = par;
+    if (!Number.isSafeInteger(n) || n < 0 || nuevos.has(n) || !(gz instanceof Blob) ||
+        gz.size !== publico.indice.grupos?.[n] || !gz.size || gz.size > 17*1024*1024) return;
+    nuevos.set(n,gz);
+  }
+  sinSitio.clear();
+  for (const [n, gz] of nuevos) if (!bajados.has(n)) sinSitio.set(n,gz);
+  e.ports[0].postMessage(sinSitio.size);
+});
 self.addEventListener('fetch', e => {
   const r = e.request, u = new URL(r.url);
--- a/puente/directo/pendiente.mjs
+++ b/puente/directo/pendiente.mjs
@@ -156,5 +156,5 @@
     this.id = null;
     this.reanudar = false;
-    if (id) await quitarPendiente(id).catch(() => {});
+    return id ? quitarPendiente(id).catch(() => false) : false;
   }
 }
--- a/puente/directo/movil.mjs
+++ b/puente/directo/movil.mjs
@@ -6,5 +6,5 @@
 import { empezarDiario, apuntar, cerrarDiario, ultimaCaida } from './diario.mjs';
 import { direccion, leerRele, guardarRele, probarRele } from './rele.mjs';
-import { disponibilidad, bajarAndroid, hacerSitio, prepararSDK } from './recibir.mjs';
+import { disponibilidad, bajarAndroid, hacerSitio, prepararSDK, aprovecharEspacio } from './recibir.mjs';

 const $ = id => document.getElementById(id);
@@ -173,14 +173,19 @@
       break;
     case 'pantalla': ver('ver'); break;
-    case 'instalado':
+    case 'instalado': {
+      const tam = apk?.size || 0;
       instalada = true;
       $('abrir').disabled = false;
       apk = null;
       if (guardable && m.guardado) {
-        void copia.terminar();
+        void copia.terminar().then(retirada => {
+          if (retirada && tam && !datos.imagen && !perdido && guardable && !cerrando)
+            return aprovecharEspacio(CATALOGO, tam);
+        }).catch(() => {});
         try { ficha = guardarFicha(m.version,$('motor').value); }
         catch { aviso('No se pudo guardar la versión. Comprueba el espacio de este sitio.'); }
       }
       break;
+    }
     case 'actividad':
       if (cerrando) break;
```
