# Reanudar la primera instalación de Waze

El cambio es para el botón del simulador. Se aplica al móvil integrado de `4f10b09`. Publicar esta rama por sí sola no cambia la página del juego.

## Al entrar

| Qué hay en el navegador | Botón | Qué hace |
| --- | --- | --- |
| Ningún paquete ni disco | Cargar Waze | Elige el archivo y prepara el sistema |
| Paquete pendiente sin instalación confirmada | Continuar instalación | Comprueba primero si Android terminó de instalar la app |
| Disco sin versión confirmada ni copia | Comprobar teléfono | Busca la app que ya pueda estar instalada. Si falta, también se puede elegir su paquete desde la portada |
| Disco con versión confirmada | Abrir Waze | Abre la instalación guardada |

El archivo se lee localmente. La primera vez, si se pudo reservar el espacio para el móvil, se intenta guardar una copia privada en Cache Storage. Se incluye un identificador aleatorio, la hora, el tamaño y una suma SHA-256 por cada 4 MiB. Se conserva el contenido original sin el nombre ni la ruta. Las huellas detectan daños accidentales. Es Android quien comprueba la firma al instalar.

La copia se retira al confirmar la sincronización de Waze, al sustituir el archivo o al borrar el teléfono. Si se interrumpe el proceso, la copia solo se ofrece durante siete días. Una copia vencida se limpia al volver a abrir el panel con el disco libre. No hay un proceso en segundo plano que elimine datos con el navegador cerrado. El almacenamiento es compartido con las demás páginas del mismo origen. Las claves de caché no se solicitan por red.

La reserva del disco tiene prioridad. Si no queda sitio, la app puede instalarse en la sesión actual. Si se interrumpe sin copia antes de instalar, habrá que volver a elegir el paquete. Las actualizaciones de una instalación confirmada siguen necesitando una selección expresa. La capacidad anunciada por el navegador es orientativa.

## Integración

Incorpora `pendiente.mjs`, la comprobación en `paquete(archivo, reanudar)` de `motor.mjs` y la transmisión del indicador en `terminal.mjs`. Conserva los cambios del juego para la conexión, el guardado y la memoria. El indicador solo se usa con una copia recuperada. La selección de un archivo nuevo nunca se salta por existir una versión anterior.

El bloque de abajo se ha comprobado contra `puente/directo/movil.mjs` del simulador en `4f10b09`. Se puede comprobar desde esa revisión con `git apply --check ruta/a/CARGA.md`. El selector y la confirmación de borrado son los de la misma página. Si se renombra el espacio de prueba en `almacen.mjs`, actualiza también la limpieza de la reserva de `PrimeraInstalacion.consultar`.

```diff
--- a/puente/directo/movil.mjs
+++ b/puente/directo/movil.mjs
@@ -1,2 +1,4 @@
+import { PrimeraInstalacion, entradaWaze } from './pendiente.mjs';
+const copia = new PrimeraInstalacion();
 import { leerPaquete } from '../navegador/paquete.mjs';
 import { leerFicha, guardarFicha, existeDisco, vigilarDisco, RESERVA, DISCO, apartar, conDisco, borrarDisco } from './almacen.mjs';
@@ -23,15 +25,18 @@

 function refrescar() {
-  const conservar = !!ficha && !actualizar && !apk;
-  ver('cambiar',!!ficha && !ocupado);
+  const guardado = !!ficha || !!copia.id;
+  const conservar = guardado && !actualizar && !apk;
+  const entrada = entradaWaze(ficha?.version, copia.id, existe);
+  ver('cambiar',guardado && !ocupado);
   ver('guardada',conservar);
   ver('descripcion',!conservar);
-  ver('borrar',existe && !ocupado);
-  poner('guardada',ficha?.version ? 'Waze guardado · Versión ' + ficha.version : 'Hay un teléfono guardado en este navegador.');
-  poner('cambiar',conservar ? 'Poner otro APK' : 'Cancelar');
-  poner('arrancar',ocupado ? 'Cargando…' : conservar ? 'Abrir Waze' : 'Cargar Waze');
+  ver('borrar',(existe || !!copia.id) && !ocupado);
+  poner('guardada',entrada.detalle);
+  poner('descripcion',ficha?.version ? 'Elige el nuevo paquete de Waze.' : 'Elige tu APK. Si hay espacio se guarda aquí hasta terminar la instalación.');
+  poner('cambiar',conservar ? (ficha?.version || copia.id ? 'Poner otro APK' : 'Elegir APK de Waze') : 'Cancelar');
+  poner('arrancar',ocupado ? 'Cargando…' : conservar ? entrada.boton : 'Cargar Waze');
   if (!ocupado) {
     poner('lectura', '');
-    const listo = conservar && ficha.version;
+    const listo = conservar && ficha?.version;
     estado(listo ? 'Guardado' : 'En el navegador', listo ? 'bien' : 'medio');
   }
@@ -56,4 +61,5 @@
   existe = !sessionStorage.getItem('sinGuardarWaze') && await existeDisco();
   ficha = existe && (leerFicha() || { version:null });
+  await copia.consultar(ficha?.version);
   const tam = localStorage.getItem('anchoWaze');
   if (['360','432','540'].includes(tam)) $('ancho').value = tam;
@@ -74,5 +80,5 @@
   const programa = files.find(f => /\.(?:apk|apkm|xapk)$/i.test(f.name));
   if (files.length && !programa) return error('Ese archivo no es de Waze. Elige un APK, APKM o XAPK.');
-  if (!programa && !apk && (!ficha || actualizar)) return $('archivos').click();
+  if (!programa && !apk && ((!ficha && !copia.id) || actualizar)) return $('archivos').click();
   ocupado = true;
   error();
@@ -109,7 +115,14 @@
   poner('lectura','Preparando el sitio…');
   guardar = !sessionStorage.getItem('sinGuardarWaze');
-  const hueco = guardar && await hacerSitio(CATALOGO,() => apartar(existe ? RESERVA/4 : RESERVA));
+  const hueco = guardar && await hacerSitio(CATALOGO,() => apartar(ficha?.version ? RESERVA/4 : RESERVA));
   if (!existe) guardar = !!hueco;
   try {
+    if (apk || copia.id) {
+      // La otra pestaña pudo terminar la instalación desde que se abrió esta.
+      const confirmada = await existeDisco() && leerFicha();
+      if (confirmada) { ficha = confirmada; existe = true; }
+      poner('lectura',apk ? 'Preparando el paquete…' : 'Recuperando el paquete…');
+      apk = await copia.preparar(apk, ficha?.version, hueco);
+    }
     if (!datos.imagen || !datos.nucleo) {
       estado('Bajando Android');
@@ -164,4 +177,5 @@
       apk = null;
       if (guardable && m.guardado) {
+        void copia.terminar();
         try { ficha = guardarFicha(m.version,$('motor').value); }
         catch { aviso('No se pudo guardar la versión. Comprueba el espacio de este sitio.'); }
@@ -182,5 +196,5 @@
       break;
     case 'falta':
-      fallo('Waze no estaba en el teléfono. Pulsa «Poner otro APK» y elígelo.');
+      fallo('Android está guardado sin Waze. Vuelve y elige su paquete.');
       break;
     case 'fallo': fallo(m.texto); break;
@@ -209,5 +223,5 @@
   padre('android.coche',{},[ch.port2]);
   enviar('inicio',{
-    canvas:lienzo, gpu, ancho:Number($('ancho').value), archivo:apk,
+    canvas:lienzo, gpu, ancho:Number($('ancho').value), archivo:apk, reanudar:copia.reanudar,
     disco:new URL('./image/android-bl-30fe613b.ext4',import.meta.url).href, integrado:true, internet, guardar, memoria,
   },[lienzo]);
@@ -273,4 +287,5 @@
   try {
     await borrarDisco();
+    await copia.terminar();
     await caches.delete('android-base-' + CATALOGO.sha.slice(0,8));
     location.reload();
```

## Verificación

Desde `puente/`, con Node 24, Python y Playwright para Chromium disponibles, ejecuta las pruebas.

```powershell
node --test pruebas/pendiente.test.mjs
python pruebas/pendiente.py
```

El ensayo de navegador usa perfiles temporales. Si Chromium está instalado fuera de Playwright, se puede indicar su ejecutable en la variable `CHROMIUM`. Para probar un archivo propio añade `--paquete archivo.apkm`. No inicia el emulador ni instala el paquete. Compara los bytes entre procesos de navegador, verifica los elementos del archivo recuperado y comprueba la caducidad, la sustitución, las reservas y un fallo por cuota. El ensayo de Node simula el gestor de paquetes para comprobar el orden de consulta, instalación, sincronización y apertura.
