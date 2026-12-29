# Lectura de Android en el navegador

## Lectura al volver a abrir Waze

El [lector de la página pública](https://github.com/miguelcoxcaballero/Inhouse-Game-Engine/blob/3cc680a5059446d651da27f95cfb96e7810ad606/puente/directo/aislar.js) cambió en `3cc680a`. La instalación se conserva. Al volver al mismo navegador sigue bastando con pulsar **Abrir Waze**.

Al reabrir, la mediana hasta el logotipo bajó de 153,13 a 141,68 segundos y el pico de memoria proporcional del navegador bajó 226,6 MiB. La instalación inicial resultó 4,19 segundos más lenta en la mediana. Se hicieron tres comparaciones por visita. La variación entre arranques es grande. El lector nuevo fue más rápido en dos de las tres reaperturas.

El disco virtual recibe los datos en páginas de 256 KiB y ya mantiene en su memoria las que ha leído. Para evitar guardar lo mismo dos veces, se retienen en la caché del navegador las páginas que probablemente se pidan después. Esta reserva usa memoria temporal. El límite conjunto de grupos y páginas sigue siendo de 256 MiB cuando el navegador declara 16 GiB de RAM o más, y de 96 MiB en los demás casos. Se descartan primero los grupos que llevan más tiempo sin usarse. Los datos personales de la app y las posiciones del coche quedan fuera de la previsión.

Se comparan dos formas de leer los mismos 122 grupos del sistema. Ambos lectores verifican por SHA-256 los ocho bloques de cada grupo tras descomprimirlo. El formato de la instalación y las comprobaciones de integridad se conservan.

- **grupos** corresponde al lector de la web del simulador en la revisión `5af44b1`. Conserva los grupos completos más recientes.
- **páginas** conserva dos grupos completos y aprovecha la memoria restante para páginas de 256 KiB aún pendientes de leer. La lista orientativa se calculó a partir de dos aperturas anteriores sin cuenta. Solo describe zonas de la imagen de Android de solo lectura `30fe613b`. Cuando falta una página, se vuelve a leer y comprobar el grupo completo desde la caché.

### Medianas de tres perfiles nuevos por lector

| Visita | Lector | Hasta el logotipo | Hasta el aviso de permiso | Tiempo descomprimiendo en la lectura | CPU hasta el logo | Pico proporcional | Al apagar |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| primera | grupos | 359,00 s | 359,0 a 379,1 s | 68,30 s | 1327,7 s | 6044,4 MiB | 996,2 MiB |
| primera | páginas | 363,19 s | 363,2 a 383,4 s | 54,32 s | 1344,0 s | 5881,3 MiB | 996,4 MiB |
| regreso | grupos | 153,13 s | 173,3 a 193,4 s | 53,27 s | 578,2 s | 4298,9 MiB | 1000,0 MiB |
| regreso | páginas | 141,68 s | 161,9 a 182,0 s | 27,00 s | 536,5 s | 4072,3 MiB | 999,2 MiB |

Se usaron seis perfiles temporales de Chromium 156 y se alternó el orden de las parejas entre rondas. Cada perfil recibió el APKM de prueba de Waze 1030763 en la primera visita. Se apagó el Android, se cerró Chromium y se volvió a abrir con el mismo perfil. Las seis segundas visitas conservaron un solo teléfono sin volver a elegir el paquete, reinstalar Waze ni descargar ninguna parte del sistema. En cada visita inicial se descargaron 123 partes distintas que suman 843.556.945 bytes.

El móvil de prueba se basó en la revisión `4f10b09`, con cada uno de los dos lectores y contadores de tiempo. El equipo tenía cuatro núcleos virtuales y 16 GiB de RAM. Se configuró Android 16 ARM64 con 3072 MiB de memoria y una pantalla de 360 × 780. El móvil se ejecutó sin la escena 3D del juego. El perfil del navegador y los archivos servidos localmente se guardaron en memoria compartida. En otro equipo o con las descargas por internet, los tiempos pueden variar.

En la primera visita se cuenta desde la entrega del paquete. En la segunda se cuenta desde el clic en **Abrir Waze**. Se detectó visualmente el logotipo y se guardaron tres capturas más, a intervalos aproximados de 20 segundos. Los límites para el primer aviso completo se obtienen de las medianas de la última captura de espera y de la primera con el botón y su texto. Las capturas no dan el momento exacto en que termina de aparecer el texto. El tiempo de descompresión cuenta intervalos solapados solo una vez dentro de cada trabajador y excluye la descarga inicial. El pico de memoria proporcional de Chromium incluye la espera tras el logotipo y el apagado. La ocupación al apagar recoge los datos guardados por el sitio.

El paquete de prueba se preparó con los APK firmados de la misma versión en formato XAPK. La app permaneció sin conexión y sin cuenta. Se dejó el aviso de permisos sin tocar y no se aceptaron las condiciones de uso. La prueba se limita a la puesta en marcha y la conservación de los datos. El mapa de Waze y la navegación quedan fuera del ensayo.

### Lectura aislada de la imagen del sistema

| Visita de origen | Lector | Presupuesto | Peticiones | Grupos abiertos | Tiempo | P95 por lote | Pico proporcional |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Primera | grupos | 256 MiB | 2152 | 429,0 | 47,89 s | 335,6 ms | 1068,8 MiB |
| Primera | páginas | 256 MiB | 2152 | 301,5 | 37,63 s | 299,2 ms | 1073,2 MiB |
| Regreso | grupos | 96 MiB | 1772 | 600,0 | 64,42 s | 474,2 ms | 958,4 MiB |
| Regreso | páginas | 96 MiB | 1772 | 372,5 | 44,12 s | 402,8 ms | 928,0 MiB |
| Regreso | grupos | 256 MiB | 1772 | 346,0 | 36,45 s | 343,4 ms | 1075,5 MiB |
| Regreso | páginas | 256 MiB | 1772 | 167,0 | 22,29 s | 271,8 ms | 979,8 MiB |

Se reprodujeron en Chromium las peticiones de disco de otras dos visitas a la web pública, distintas de las dos usadas para elegir las páginas. En cada pasada se reinició Chromium con la misma instalación en caché, se procesaron hasta cinco peticiones a la vez y se comprobaron el estado HTTP 206, el intervalo y la huella SHA-256 de cada respuesta. Se recorrieron las variantes en orden directo e inverso. La tabla resume las dos pasadas. En la columna P95 figura la media de los percentiles 95 de los lotes de cada pasada.

El presupuesto cubre los bytes mantenidos en caché después de entregar las respuestas. El pico proporcional incluye el navegador, los grupos que se están abriendo, las copias temporales y otros datos del proceso. En esta prueba aislada Android está apagado y el tiempo incluye el cálculo de las huellas de comparación. Sirve para separar el coste de lectura del tiempo de ejecución de la aplicación.

### Compatibilidad y exactitud

El navegador de prueba empezó con 123 descargas del lector anterior. Tras actualizar el lector y reiniciar se comprobó la respuesta de 155 intervalos de distintos tamaños y dos series de 976 y 1772 peticiones. Se volvieron a descargar exclusivamente los dos grupos dañados al probar la recuperación ante archivos corruptos. En las comparaciones de lectura aislada se verificaron 22.784 respuestas. Los [controles automáticos de las páginas](https://github.com/miguelcoxcaballero/Inhouse-Game-Engine/blob/3cc680a5059446d651da27f95cfb96e7810ad606/puente/pruebas/paginas.test.mjs) cubren también los intervalos parciales y el reintento tras un fallo.

## Lector anterior con grupos completos

El cambio publicado en `5af44b1` conserva el catálogo, los archivos de la rama `android-base` y los datos del teléfono. Cuando la imagen necesita una parte, se verifican en paralelo las huellas SHA-256 de los bloques del grupo que la contiene. Cada comprobación recibe una vista del mismo búfer de datos. Para utilizar el grupo tienen que ser correctos todos sus bloques.

Cada grupo completo ocupa 16 MiB descomprimido y contiene ocho bloques de 2 MiB. Si el navegador comunica 16 GiB de RAM o más, se conservan los 16 grupos más recientes. En los demás casos se conservan seis. Una lectura que sigue en marcha se comparte aunque deje de figurar entre las más recientes. El límite se refiere a los grupos retenidos. A la memoria del navegador hay que sumar las lecturas en curso, el Android, el juego y las texturas.

### Compatibilidad con una instalación anterior

En un navegador desechable se descargaron las 123 partes de Android con el lector de `3428a78`. Se cerró el navegador y se actualizó el servicio de lectura del móvil al de `5af44b1`. Chromium comunicó 16 GiB de RAM. El servicio mantuvo 16 grupos recientes y no necesitó volver a descargar ninguno. Se verificaron tanto los rangos devueltos como el contenido de cada respuesta.

| Prueba | Lecturas | Tiempo |
| --- | ---: | ---: |
| Rangos de varios tamaños, incluidos los que atraviesan límites | 155 | 3,15 s |
| Una lectura dentro de cada bloque con datos | 976 | 14,66 s |
| Repetición de una apertura real, en lotes de ocho | 1785 | 45,77 s |

Después se alteraron dos grupos solo en ese perfil de prueba. En el primero se sustituyó el comprimido por una cadena corta. El segundo recibió el comprimido válido de otro grupo. Al reiniciar y hacer 28 lecturas se recuperaron esos dos grupos una vez cada uno. Las 28 respuestas coincidieron con los originales. Las pruebas no modificaron ningún APK ni la base del servidor.

## Cuánto tarda Waze en abrirse dentro del navegador

Se eligió una sola vez el APKM de prueba de Waze 1030763 en cada perfil. En cada pareja se apagó Android, se cerró Chromium y se volvió a abrir con el mismo perfil. Se confirmó una sola instalación, sin pedir el archivo ni descargar Android en la segunda visita. En la primera se descargaron 123 partes distintas para cada una de las variantes.

### Medianas de tres perfiles nuevos por variante

En la tabla, `actual` identifica al lector de referencia de `4f10b09` y `paralelo16` al elegido para la web de `5af44b1` cuando hay suficiente RAM. Los tiempos se midieron en el laboratorio, con la escena 3D del juego desactivada. El tiempo en el PC del conductor puede variar.

| Serie | Hasta el logo al instalar | Hasta el logo al volver | Ahorro al volver | Pico de memoria proporcional al volver | Ocupación tras el segundo apagado |
| --- | ---: | ---: | ---: | ---: | ---: |
| actual | 374,38 s | 191,79 s | — | 4154,7 MiB | 1001,0 MiB |
| local | 439,25 s | 145,89 s | 23,9 % | 4252,6 MiB | 1003,0 MiB |
| amplio | 349,76 s | 152,31 s | 20,6 % | 4339,5 MiB | 999,5 MiB |
| paralelo16 | 351,18 s | 149,84 s | 21,9 % | 4263,2 MiB | 1001,2 MiB |
| paralelo24 | 358,47 s | 145,61 s | 24,1 % | 4410,8 MiB | 999,9 MiB |
| plano | 363,53 s | 124,49 s | 35,1 % | 4116,0 MiB | 2153,3 MiB |

- **actual** usa seis grupos en memoria, 96 MiB.
- **local** usa compresión local de las partes de dos MiB.
- **amplio** usa dieciséis grupos en memoria, 256 MiB.
- **paralelo16** usa dieciséis grupos, verificación en paralelo sin copiar.
- **paralelo24** usa veinticuatro grupos, verificación en paralelo sin copiar.
- **plano** usa grupos de datos sin comprimir en el perfil, lectura a trozos.

Recomprimir en el navegador añadió 64,87 s al hacer la primera instalación. En los arranques posteriores ahorró 45,90 s de mediana. Se mantuvo el formato del servidor.

Con dieciséis grupos se conservaron el catálogo y los paquetes ya descargados. El límite de memoria para grupos descomprimidos aumentó de 96 a 256 MiB. El pico de memoria de la segunda sesión subió 184,8 MiB de mediana.

En la web del simulador, la versión `5af44b1` usa dieciséis grupos y comprobaciones en paralelo si el navegador informa de al menos 16 GiB de RAM. En el ensayo `paralelo16`, la mediana al volver bajó 41,95 s frente a la versión de referencia y el pico de memoria subió 108,5 MiB. Ampliar a veinticuatro grupos ahorró otros 4,23 s al volver y añadió 147,6 MiB al pico de RAM. En el resto de equipos se mantuvo el límite de seis grupos. Las ocho partes de cada grupo se verifican en paralelo también en ellos.

Guardar los grupos sin comprimir ocupó 1152,3 MiB adicionales en el perfil frente a la referencia `actual`. Al reabrir, la mediana hasta el logotipo fue de 25,35 s menos que con `paralelo16`. La velocidad de lectura y escritura en un disco físico puede variar respecto a la memoria compartida de esta prueba.

Se usó una copia de la versión `4f10b09` del móvil con cuatro núcleos virtuales, 16 GiB de RAM y Chromium 156. El Android 16 ARM64 tenía 3072 MiB de memoria y una pantalla de 360 × 780. El teléfono se ejecutó en una página sin la escena 3D del juego. El perfil temporal y las partes servidas desde el equipo del ensayo estaban en memoria compartida. Las mediciones no describen la velocidad de internet del usuario. La transferencia, la verificación y la instalación sí se incluyen en el tiempo de la primera visita.

En la primera sesión el contador comienza justo antes de entregar el paquete al selector. Al volver, comienza justo antes del clic en **Abrir Waze**. Se detiene en la primera captura donde se identifica el logotipo. El tiempo de apertura de la actividad de Android se registra aparte. El pico de memoria proporcional de los procesos de Chromium se mide hasta el apagado. El teléfono se mantuvo abierto un minuto tras detectar el logotipo. Las series se ejecutaron en distintos momentos, no se alternaron todas las parejas. Hay variaciones en la carga del equipo. Las diferencias de medianas corresponden a este ensayo.

El APKM se preparó con los APK firmados de la misma versión en formato XAPK. La aplicación permaneció sin conexión. No se concedieron permisos, no se aceptaron condiciones y no se inició sesión. Las capturas muestran la aplicación sin cuenta antes de que pueda verse el mapa. Este ensayo no mide los FPS de Waze, el tráfico de la red ni la navegación.

### Cuándo se ve el primer botón de la app

Se guardaron imágenes al aparecer el logotipo y unos 20, 40 y 60 segundos más tarde. Se comprobó en cuántas de las tres visitas ya se veían la explicación del permiso y el botón azul de continuar con su texto. Las pantallas a medio dibujar se contaron como espera. No se pulsó ese botón.

| Serie | Visita | A los 20 s | A los 40 s | A los 60 s | Intervalo de la mediana desde el clic |
| --- | --- | ---: | ---: | ---: | ---: |
| actual | primera | 2/3 | 3/3 | 3/3 | 374,4 a 394,5 s |
| actual | regreso | 0/3 | 3/3 | 3/3 | 212,0 a 232,1 s |
| local | primera | 1/3 | 3/3 | 3/3 | 459,5 a 479,6 s |
| local | regreso | 0/3 | 3/3 | 3/3 | 166,1 a 186,2 s |
| amplio | primera | 3/3 | 3/3 | 3/3 | 349,8 a 369,9 s |
| amplio | regreso | 0/3 | 3/3 | 3/3 | 172,6 a 192,7 s |
| paralelo16 | primera | 3/3 | 3/3 | 3/3 | 351,2 a 371,3 s |
| paralelo16 | regreso | 0/3 | 3/3 | 3/3 | 170,1 a 190,2 s |
| paralelo24 | primera | 2/3 | 3/3 | 3/3 | 358,5 a 378,6 s |
| paralelo24 | regreso | 0/3 | 3/3 | 3/3 | 165,9 a 186,0 s |
| plano | primera | 2/3 | 3/3 | 3/3 | 363,5 a 383,7 s |
| plano | regreso | 0/3 | 3/3 | 3/3 | 144,7 a 164,9 s |

El intervalo va de la mediana de la última captura de espera a la mediana de la primera con el aviso completo. Se usaron los tiempos de escritura de los PNG relativos al del logotipo. El tiempo exacto de transición entre capturas es desconocido. En la primera visita el origen de tiempo es la selección del paquete.

### Lecturas de la imagen de Android

Se reprodujeron 1.780 peticiones de una apertura real del simulador, en lotes de cinco. Se comprobaron los rangos devueltos y sus huellas contra la base de Android, incluidos los ajustes de idioma del lector. Cada serie leyó los mismos 999.817.216 bytes con el sistema ya en caché, sin ejecutar Android. Las cifras son la media de dos pasadas en orden directo e inverso.

| Grupos de 16 MiB | Comprobación | Tiempo de las 1.780 lecturas | Descompresiones | Percentil 95 por lote de cinco |
| ---: | --- | ---: | ---: | ---: |
| 6 | serie | 67,94 s | 597 | 535,0 ms |
| 16 | serie | 40,70 s | 348 | 406,8 ms |
| 16 | vista | 37,92 s | 348 | 369,9 ms |
| 16 | paralelo | 36,30 s | 348 | 336,2 ms |
| 24 | paralelo | 29,81 s | 276 | 329,9 ms |
| 32 | paralelo | 27,34 s | 238 | 306,1 ms |

En **serie** se verifica una copia de cada bloque por turno. En **vista** se comprueban los mismos datos sin hacer la copia explícita. En **paralelo** se esperan juntas las verificaciones de los ocho bloques. En todos los casos se aplica la misma comprobación SHA-256. El percentil por lote incluye el trabajo de comparar cada respuesta con su referencia. Los tiempos de esta tabla no se deben sumar a los de apertura de la aplicación.

## Prueba de lectura por bloques de 2 MiB

Herramienta para quien mantiene Android base. El conductor no tiene que ejecutarla.

Desde la carpeta `puente`, coloca los originales de Android 16 en la carpeta de trabajo `tmp/origen`, con los nombres `base.ext4` y `nucleo.wasm`. Ejecuta el generador con una carpeta de destino que todavía no exista.

```sh
python -m directo.trocear_partes tmp/origen tmp/resultado
```

La herramienta coteja los dos archivos con las huellas ya incluidas en `directo/sistema.py`. Vuelve a verificar cada bloque justo antes de comprimirlo. Omite las zonas de ceros. No lee datos del teléfono ni accede a internet.

## Formato de salida

Estas rutas son relativas a `tmp`. Esa carpeta queda fuera del control de versiones.

- `resultado/partes/nucleo.gz` sigue siendo un único gzip.
- `resultado/partes/000.gz` a `121.gz` mantienen los mismos grupos de ocho bloques. Cada archivo concatena ocho gzip independientes en el mismo orden del disco sin los huecos.
- `resultado/catalogo.js` contiene las huellas y los tamaños. `grupos[g]` es el peso del archivo comprimido completo y `partes[g][k]` es el peso comprimido de la parte `k` dentro del grupo `g`. La suma de los ocho tamaños coincide con el peso del archivo.

El generador deja el catálogo y los archivos juntos en la carpeta de salida. No modifica la web. Los lectores del formato anterior esperan un solo gzip de 16 MiB. Si se usa este formato, se debe conservar una ruta distinta para cada versión y diferenciar las entradas comprimidas en caché. El disco de la app sigue usando los mismos bytes, identificador y coordenadas.

## Lectura en Chromium

Para el bloque físico `n`, un valor nulo en `bloques[n]` indica ceros. Para los demás se cuenta desde 0 entre los bloques con datos y se obtiene `orden`. El grupo es `orden >> 3` y la posición interna es `orden & 7`. Así se extrae una parte del Blob comprimido ya descargado.

```js
async function parte(gz, catalogo, g, k, huella, esBloque) {
  const largos = catalogo.partes[g];
  if (!Number.isInteger(k) || k < 0 || k >= largos.length ||
      largos.some(n => !Number.isSafeInteger(n) || n <= 0) ||
      gz.size !== catalogo.grupos[g] ||
      largos.reduce((s,n) => s+n,0) !== gz.size) throw Error('Grupo incompleto.');
  const a = largos.slice(0,k).reduce((s,n) => s+n,0);
  const recorte = gz.slice(a, a+largos[k]);
  const datos = recorte.stream().pipeThrough(new DecompressionStream('gzip'));
  const b = await new Response(datos).arrayBuffer();
  if (!await esBloque(b, huella, catalogo.paso)) throw Error('Bloque dañado.');
  return new Uint8Array(b);
}
```

En la descarga inicial se verifican todas las partes antes de confirmar el grupo. Después, durante el arranque, se abre solo la parte solicitada y se verifica su SHA-256 antes de entregar los datos. El ejemplo usa el comprobador `esBloque` del lector. Cada parte devuelve su propio ArrayBuffer, por lo que conservar las 48 más recientes equivale a 96 MiB de datos descomprimidos. Las lecturas simultáneas del mismo bloque comparten una promesa. Si falla, se retira de la cola para poder reintentar.

El visor y la app siguen usando las mismas firmas, los mismos permisos y el mismo origen. Las mediciones se realizan sobre copias de prueba separadas.

## Arranques del móvil con el formato actual y con bloques de 2 MiB

Prueba local de la página de Waze que se integra en el simulador, tomada de `4f10b09`, con Chromium 156, cuatro CPU virtuales, 16 GiB de RAM y WebGL por software. El 3D del juego permaneció desactivado para comparar los lectores de disco. El teléfono usó Android 16 ARM64 en WebAssembly con 3072 MiB de memoria y cuatro CPU, pantalla de 360 × 780, sin conexión de la aplicación a internet. La prueba terminó antes de aceptar permisos o condiciones. Los resultados son de esta máquina. No predicen el tiempo que tardará GitHub Pages en entregar los archivos ni el rendimiento de una tarjeta gráfica dedicada.

### Qué cambia para quien conduce

**Al volver con la aplicación instalada, las medianas de tiempo al logo bajaron de 191,79 s a 139,18 s con cuota normal y de 196,53 s a 143,67 s con 768 MiB.** Se ahorraron unos 53 s en ambos casos. Cada una de esas seis parejas mejoró más de un 10 %. Hacen falta más de dos minutos en este equipo. Estas cifras no miden el tiempo hasta poder conducir con el mapa ni las imágenes por segundo de Android.

En la primera visita las medianas mejoraron un 3,57 % y un 2,98 % respectivamente. Con 300 MiB solo se pudo arrancar de forma temporal y la mediana mejoró un 13,07 %. Los ahorros de esa última condición variaron entre 1 y 93 s. En los 15 pares hubo menos tiempo de espera al abrir por partes, pero solo 11 alcanzaron el umbral del 10 %. Ninguna condición ahorró 500 MiB de pico.

La mejora de las reaperturas justifica probar la compatibilidad con los teléfonos anteriores. Una parte de 2 MiB ya se puede verificar y utilizar sin descomprimir los otros siete bloques del mismo grupo. Sin embargo, cambiar el formato del servidor con los nombres actuales impediría a los lectores antiguos entender la descarga. Los ensayos usaron copias separadas. Antes de plantear un despliegue hay que comprobar una instalación de la versión anterior sin borrar su disco, mantener disponibles los archivos actuales y diferenciar los dos formatos en la caché.

### Qué se comparó

Las dos variantes usaron la misma imagen sin comprimir, el mismo núcleo, el mismo paquete firmado de Waze 1030763 y los mismos siete módulos del navegador. Se sirvieron por HTTP local. Los perfiles de prueba de Chromium se crearon en memoria compartida y se retiraron después de comprobar el regreso. Cada primer arranque empezó sin datos de sitio. Al regresar se usó el mismo perfil tras apagar Android y cerrar Chromium. Se alternó qué lector se medía antes según la ronda y la cuota. No se ejecutó entrenamiento, otro Android ni otra escena 3D a la vez.

Cada grupo tiene hasta ocho bloques de 2 MiB. El lector actual abre el grupo entero y conserva seis grupos. La variante abre una sola parte y conserva hasta 48 bloques ya descomprimidos. Ambas admiten 96 MiB de datos descomprimidos. Los grupos comprimidos pasan de 837.325.739 a 837.902.895 bytes en total. El núcleo comprimido es el mismo.

En las 18 primeras visitas se eligió el archivo. Hubo 12 regresos con la aplicación guardada. En los 12 regresos se comprobó que la versión era la misma y que no se inició el instalador ni se pidió un paquete. En las seis visitas con cuota de 300 MiB, el teléfono era temporal. En esos seis regresos se verificó la ausencia del disco y la vuelta a **Cargar Waze**. Esos casos se excluyen del cálculo de tiempos de regreso.

Dos intentos quedaron fuera del conjunto. La preparación de un perfil de 768 MiB se detuvo antes de seleccionar el archivo porque el botón aún no estaba habilitado. Se corrigió la comprobación previa del ensayo. Una interrupción del entorno detuvo un arranque de 300 MiB antes del logo. Se repitieron desde cero los dos casos incompletos sin reutilizar sus perfiles. Los 30 arranques incluidos llegaron al logo y siguieron al menos 60 s más antes de apagar.

### Cómo se midió

- Se mide desde la entrega del paquete o el clic en **Abrir Waze** hasta detectar en una captura el fondo azul y el dibujo del logo. Se comprueba cada 1,2 s tras avisar Android de que la actividad está abierta. La captura y el propio navegador pueden añadir espera.
- La memoria es la suma del tamaño proporcional residente (PSS) de los procesos de Chromium del perfil, muestreada cada dos segundos. Se cuenta la parte proporcional de las páginas compartidas. El pico completo incluye los 60 s después del logo y el apagado. También se conserva el pico hasta el logo. Pueden escapar al muestreo picos muy breves. Los archivos del servidor y el espacio del perfil no se suman al PSS.
- Para gzip se usa el reloj del navegador entre pedir la descompresión y recibir el bloque completo. La suma incluye operaciones simultáneas. La segunda cifra cuenta una sola vez los intervalos solapados dentro de cada trabajador y durante la preparación. Incluye la espera del navegador y no mide tiempo de CPU. Los datos se recogen al recibir las respuestas de disco hasta el logo. Las lecturas de disco cuentan cada bloque descomprimido, aunque se pida varias veces, y excluyen la preparación de la descarga.
- La transferencia es la suma de los cuerpos comprimidos de Android y el núcleo pedidos por HTTP hasta apagar. Se excluyen el APKM elegido, el código de la página y las consultas de disco ya resueltas en el navegador. El espacio de sitio se mide al apagar el teléfono.
- Se muestran las medianas de tres arranques independientes por condición, con **formato actual / formato por bloques** en cada pareja de cifras. La diferencia se calcula entre las medianas sin redondear. Un ahorro positivo favorece a los bloques. En la última tabla se muestran las diferencias de cada ronda en orden. El umbral para considerar el cambio es un 10 % menos de tiempo o 500 MiB menos de pico completo. Con tres repeticiones por condición, las diferencias pequeñas requieren cautela.

### Resultados

La primera tabla compara la duración y la memoria. La segunda mide los tiempos de descompresión y las transferencias. La tercera presenta las diferencias de cada ronda para distinguir las variaciones entre pasadas de la diferencia entre las medianas.


| Cuota y visita | Logo (s) | Pico PSS (MiB) | Ahorro al logo | Ahorro de pico (MiB) |
|---|---:|---:|---:|---:|
| Ordinaria, primera | 374,38 / 361,01 | 5960,3 / 5927,8 | 3,57 % | 32,5 |
| Ordinaria, regreso | 191,79 / 139,18 | 4154,7 / 4115,5 | 27,43 % | 39,2 |
| 768 MiB, primera | 382,30 / 370,89 | 6306,6 / 6326,7 | 2,98 % | -20,1 |
| 768 MiB, regreso | 196,53 / 143,67 | 4530,8 / 4443,2 | 26,9 % | 87,6 |
| 300 MiB, primera | 411,89 / 358,07 | 6626,7 / 6622,6 | 13,07 % | 4,1 |

| Cuota y visita | Suma gzip (ms) | Sin solapar (ms) | Lecturas de disco descomprimidas (MiB) | Transferidos (MiB) |
|---|---:|---:|---:|---:|
| Ordinaria, primera | 275610 / 129413 | 118080 / 59321 | 10544,0 / 2578,0 | 804,5 / 805,0 |
| Ordinaria, regreso | 215419 / 48509 | 82698 / 25344 | 9008,0 / 1672,0 | 0,0 / 0,0 |
| 768 MiB, primera | 230022 / 103089 | 106456 / 50974 | 10384,0 / 2574,0 | 814,2 / 814,8 |
| 768 MiB, regreso | 266094 / 65698 | 90433 / 31732 | 8912,0 / 1670,0 | 420,6 / 420,9 |
| 300 MiB, primera | 250300 / 93137 | 116619 / 46325 | 10480,0 / 2582,0 | 810,6 / 811,2 |

| Cuota y visita | Tres ahorros de tiempo (%) | Tres ahorros de pico (MiB) |
|---|---:|---:|
| Ordinaria, primera | 17,11 / 3,57 / 11,7 | 63,3 / 90,9 / -80,1 |
| Ordinaria, regreso | 15,48 / 29,67 / 12,64 | 71,0 / 44,8 / -129,4 |
| 768 MiB, primera | 12,45 / 6,48 / 0,58 | -39,3 / 72,4 / -20,1 |
| 768 MiB, regreso | 26,9 / 29,83 / 16,73 | 35,2 / 40,8 / 98,1 |
| 300 MiB, primera | 0,28 / 21,41 / 12,51 | -46,3 / 119,7 / -26,0 |
