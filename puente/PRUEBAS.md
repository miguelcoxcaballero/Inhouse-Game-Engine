# Qué se ha comprobado

La prueba se hizo en Linux x86_64, con Chromium 156 y Python 3.12. El equipo de Cloud tenía una cuota de cuatro núcleos, 16 GiB de memoria y gráficos por software. Las cifras sirven para reproducir los ensayos. Falta medir el rendimiento en Windows 11 con la RTX 3070.

## Conducir durante el arranque

En la [página del simulador](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) con la versión `c6bff3b`, abrí Waze 1030763 en un perfil que ya lo tenía instalado. La prueba usó el circuito a 1240 × 770 en calidad baja y WebGL 2 por software. El navegador mantuvo una sola pestaña y un disco del móvil. Hubo cero selectores de archivo, cero descargas de Android y ninguna aparición del panel de instalación de Windows. Al volver al 3D se conservó el mismo teléfono. El apagado terminó sin recargar la página.

Tomé el clic en **Abrir Waze** como origen. A los 8,30 s se detectó **Conducir con GPS** y a los 17,80 s ya se veían el plano y el móvil juntos. El arranque de la aplicación se detectó a los 124,20 s. Durante los 109,91 s de observación de la vista conjunta hasta la primera captura de la aplicación transcurrieron 106,89 s de simulación. El coche se controló manualmente, con las cámaras y el dibujo 3D en pausa.

| Tramo | Tiempo | Posiciones distintas | Posiciones/s | Cambios visibles en vídeo | Media/s | Mínimo en 1 s | Segundos con 30 o más | Pausa máxima |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Durante el arranque | 12,00 s | 607 | 50,57 | 466 en 11,38 s | 40,94 | 28 | 10/11 | 216,66 ms |
| Con Waze abierto | 12,01 s | 630 | 52,47 | 580 en 11,27 s | 51,48 | 38 | 11/11 | 133,33 ms |

Los vídeos cubren parte de cada tramo. La media usa el tiempo entre el primer fotograma y el último. El mínimo y el recuento de segundos usan intervalos completos de un segundo desde el primero. Las posiciones se contaron antes de la entrega a Android. En el primer tramo el receptor aún no ofrecía lecturas. En el segundo, la mediana de las 11 lecturas del indicador fue de 52,90 escrituras por segundo.

El plano medido pertenece al simulador. Waze permaneció sin conexión en la pantalla de permisos. La prueba no mide los fotogramas de su mapa ni demuestra que la aplicación procesara todas las posiciones. Las pausas del vídeo impiden garantizar una cadencia continua de 30 imágenes por segundo.

## Reutilizar la instalación con el lector de páginas

Probé la [web pública](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en `3cc680a` con el perfil usado en `5af44b1`. Chromium 156 usó WebGL 2 sobre Mesa llvmpipe y calidad baja. En la nueva visita se reconoció Waze 1030763. No se repitió la descarga de Android ni apareció el selector del paquete. El navegador comunicó 16 GiB de RAM. Se observaron dos grupos completos y hasta 770 páginas en las muestras del lector.

1. Pulsé **Abrir Waze** y **Pausar juego**. La aplicación apareció con su logotipo a los 110,3 segundos del primer clic. En la captura de los 140,8 segundos ya se veía el aviso de ubicación y el botón para continuar. Dejé el aviso sin confirmar. Android estaba sin conexión y sin cuenta.
2. Pulsé **Reanudar** y **Waze + GPS**. El coche se movió durante 11,97 segundos de simulación en 12,01 segundos reales. Hubo 673 posiciones diferentes enviadas, 56,1 por segundo. El medidor de escrituras del receptor virtual marcó una mediana de 56,6 por segundo y una diferencia mediana de 0,25 km/h respecto al envío más próximo. Los diez intervalos medidos superaron las 30 escrituras por segundo.
3. En los 11,35 segundos centrales del vídeo del mapa del juego hubo 626 cambios visibles, 55,16 por segundo. Los once segundos completos tuvieron entre 47 y 59 cambios. La mayor pausa fue de 150 ms. El juego no pidió dibujos en 3D ni imágenes de las cámaras durante la medida. El indicador de Android en el aviso estático marcó entre 0 y 1 FPS. No se midió la frecuencia del mapa interno de Waze.
4. Volví al 3D con **Esc** y oculté y mostré el teléfono con **M**. La app seguía abierta. Tras pulsar **Apagar**, la vuelta a la pantalla de apertura se confirmó en 12,1 segundos. Quedó un solo disco en el navegador. Hubo una única pestaña del juego y cero conexiones al equipo local.

La [comparación de doce visitas](directo/LECTURA.md#lectura-al-volver-a-abrir-waze) recoge la variación entre arranques independientes del móvil. Los 110,3 segundos de la visita pública son una observación individual.

## Abrir Waze después de actualizar el lector del sitio

Con `5af44b1` se volvió a probar [la misma web pública](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en el perfil donde se había usado la vista conjunta de `2d60609`. Ya tenía instalado Waze 1030763. Se pulsaron **Abrir Waze** y **Pausar juego**, sin elegir archivos. La página seguía en una sola pestaña. Chromium indicó 16 GiB de RAM y el servicio de lectura utilizó sus 16 grupos. Se comprobaron las 36 rutas previstas del despliegue. [Detalle del lector y la comparación local](directo/LECTURA.md#lector-de-la-web-pública).

- **Primera imagen.** Se vio el logo a los 137,3 s del clic. La captura de los 167,8 s todavía mostraba el logo y la de los 198,2 s ya mostraba el mensaje de ubicación con el botón **Continue**. Las capturas se espaciaron 30 s. La conexión de Android estaba desactivada y no se pulsó ese botón.
- **Conducción.** Al reanudar y pulsar **Waze + GPS** se enviaron 627 posiciones diferentes en 12,011 s. La velocidad bajó de 30,8 a 17,2 km/h. El medidor de escrituras del GPS virtual indicó una mediana de 53,9 Hz. Las 11 lecturas superaron 30 Hz. Android marcaba 0 FPS en el mensaje estático de permisos.
- **Mapa del juego.** Se midieron 564 cambios visibles en 11,350 s, una media de 49,7 por segundo. En cada segundo completo hubo entre 43 y 55. La pausa más larga fue de 217 ms. La carretera y las cámaras del juego estaban en pausa. Estas mediciones no describen el renderizado del mapa de Waze.
- **Al volver al 3D.** Se comprobó que la app seguía abierta tras pulsar **Esc** y alternar el móvil con **M**. El guardado tardó 9,3 s. Solo había un disco, con 196,1 MiB en IndexedDB y 816,82 MiB en caché. No se descargó ninguna parte del sistema. El pico PSS fue de 6675,6 MiB.

## Instalar una vez y volver a abrir Waze

Se abrió [la web pública](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en `3428a78`, dos veces en el mismo perfil de Chromium. El navegador se cerró por completo entre visitas. La primera empezó con un perfil nuevo. Se eligió el circuito de pruebas y se utilizó una sola pestaña de 1240 × 770, con calidad baja y WebGL2 mediante Mesa llvmpipe.

1. Se pulsó **Cargar Waze** y se eligió un paquete de prueba de Waze 5.30.5.0. El contenedor se preparó con los APK firmados de la versión 1030763. Se pulsó **Pausar juego** durante la descarga y se marcó **Pausar al abrir Waze si estoy parado**. El sistema estuvo disponible a los 76,7 s de elegir el paquete. La primera apertura tardó 391,9 s en total. Al pulsar **Apagar** se confirmó el guardado en 12,2 s.
2. Al volver, el panel indicaba **Waze guardado · Versión 1030763**. Se frenó el coche hasta detenerlo, se soltó el freno y se pulsó **Abrir Waze**. La pausa se activó por sí sola. Se desmarcó la casilla para las siguientes aperturas. Android registró la actividad de Waze 153,4 s después de pulsar el botón.

Se midió hasta que Android detectó la actividad de la aplicación. En las dos visitas se vio el logotipo y después la explicación del permiso. El Android de prueba seguía sin red. No se concedieron permisos, no se aceptaron condiciones ni se inició sesión.

El navegador retiró la copia temporal del paquete después de instalar Waze. Al consultar la protección frente al borrado automático, Chromium devolvió `false` durante la primera instalación y `true` durante el segundo arranque. Limpiar los datos del sitio, usar otro perfil o cambiar de dispositivo puede requerir una nueva instalación.

| Medida | Primera visita | Segunda visita |
| --- | ---: | ---: |
| Elecciones del APKM | 1 | 0 |
| Partes descargadas de Android, incluido el núcleo | 123 | 0 |
| Bytes descargados para esas partes | 843.556.945 | 0 |
| Instalaciones de Waze | 1 | 0 |
| Discos de Waze al apagar | 1 | 1 |
| Memoria máxima de los procesos de la prueba, PSS | 8629 MiB | 6494,8 MiB |
| IndexedDB tras el apagado | 178,67 MiB | 184,54 MiB |
| Caché del sitio tras el apagado | 816,82 MiB | 816,82 MiB |

En ambas sesiones se ocultó el móvil con **M** y se volvió a abrir sin cambiar el documento de Android. No apareció la descarga de Windows ni se intentó conectar con el programa local. Tras pulsar **Apagar** por segunda vez, se confirmó el guardado en 10,7 s.

Al usar **Waze + GPS** en la segunda visita, se enviaron 591 posiciones distintas del coche en 12 s. En el vídeo se contaron 526 cambios en la zona del mapa del juego durante 11,333 s. La media fue de 46,4 por segundo, con entre 41 y 52 cambios en cada uno de los 11 segundos completos. El intervalo más largo fue de 150 ms. Estaban en pausa el 3D y sus cámaras. El indicador de Android marcaba 0 FPS en la pantalla estática del permiso. La mediana de 50,9 escrituras por segundo en el receptor virtual tampoco mide cuántas recibe la app.

## Cuánto tarda en abrirse Waze en la web pública

Se hizo una serie de pruebas con la app real en el [móvil del simulador](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1). Se usaron perfiles de Chromium desechables independientes, el mismo APKM de prueba de la versión 1030763 descrito debajo y el circuito WebGL2 por pasos con doce coches. Las cuotas son límites de almacenamiento del sitio establecidos con Chromium. El pico de RAM es la memoria proporcional (PSS) de los procesos de la prueba, incluido el escenario, muestreada cada diez segundos.

El tiempo comienza al elegir el archivo con **Cargar Waze** o al pulsar **Abrir Waze**. Termina cuando Android registra la actividad de la app. Abrir la actividad y ver el mapa son cosas distintas. El Android de estas pruebas estaba sin conexión y no llegó a cargar un mapa de Waze.

| Cuota del sitio y visita | Hasta la actividad | Pico de RAM | Resultado al apagar |
| --- | ---: | ---: | --- |
| 300 MiB, primera | 680 s | 8557 MiB | Temporal, ningún disco de Waze |
| 768 MiB, primera | 707 s | 8323 MiB | Guardado, un disco de Waze |
| 768 MiB, vuelta | 366 s | 8155 MiB | Se conservó el disco ya instalado |
| Sin cuota forzada, primera en `b08edac` | 737 s | 7745 MiB | Guardado, un disco de Waze |
| Sin cuota forzada, primera en `8470db7` | 736 s | 7841 MiB | Guardado, un disco de Waze |
| Mismo perfil, segunda en `8470db7` | 336 s | 7589 MiB | Se conservó Waze 1030763 |
| Mismo perfil tras actualizar a `3085a83` | 232 s | 7582 MiB | Se conservó Waze 1030763 |
| Mismo perfil tras actualizar a `4f10b09` | 224 s | 7669 MiB | Se conservó Waze 1030763 |

- Con **300 MiB** en `c6d03ce`, la página avisó de que el teléfono era temporal. Se vio el logo y luego la explicación del permiso. Las 124 respuestas correctas de Android sumaron 850,6 MB, con cuatro partes repetidas. El sistema reutilizó en memoria lo que no pudo guardar.
- Con **768 MiB** en `4959831`, la reserva de espacio dejó sitio para el teléfono. La ocupación total llegó a 767,7 MiB al descargar, bajó a 257,9 MiB antes del arranque y terminó en 439,5 MiB, de los que 181,6 MiB eran datos de IndexedDB. Se recuperaron dos fallos HTTP 503 automáticamente. El logotipo ya se veía al detectar la actividad. Luego apareció sobre Waze un diálogo de error de la radio Bluetooth virtual.
- Se cerró Chromium y se volvió a abrir con la misma cuota y perfil. Apareció **Abrir Waze** con la versión correcta. No se abrió el selector y no se ejecutó el instalador. Al detectar la actividad se veía el logo. Dos minutos después seguía visible la explicación del permiso, sin avisos de Bluetooth. Se descargaron 437,5 MB de Android, incluida una parte repetida. Tras apagar el móvil la ocupación final fue de 642,3 MiB. No hubo envíos HTTP de los archivos ni se abrieron ventanas o conexiones WebSocket.

- Con la cuota normal de Chromium en `b08edac` se descargaron 843.556.945 bytes de Android en 116,8 s. Se verificaron los 123 archivos y ninguno se pidió dos veces. Unos 438 s correspondieron al arranque de Android y 126 s al tramo de verificación e instalación final del paquete. Se vio el logo y un minuto después la explicación del permiso. El máximo de almacenamiento observado fue de 1323,2 MiB durante la descarga y tras apagar quedaron 995,1 MiB, incluidos 178,2 MiB en IndexedDB. Durante este ensayo también se estaban preparando datos del simulador y probando otra compresión en segundo plano.
- **Fallo con poco espacio físico.** En la vuelta al perfil anterior, a los 299 s de la prueba el sitio ocupaba 1.043.872.286 bytes. Cinco segundos después Chromium indicaba cero bytes para la caché, IndexedDB y los registros de los service workers. Antes de desaparecer los datos quedaban unos 2 GB libres en la unidad. La cuota del navegador era de 20.262.115.737 bytes. La pérdida de los datos interrumpió el arranque. La cuota anunciada por la web y la reserva temporal no garantizan la conservación del teléfono cuando se llena el disco.

### Volver con el juego abierto

Se cargó [la URL pública del móvil](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en una sola pestaña. Se usó el mismo perfil de escritorio con la instalación de Waze 1030763 en cuatro ocasiones. En las cuatro, la calidad guardada del juego era baja. El renderizador WebGL2 usó Mesa llvmpipe a 1240 × 770. Se pulsó **Abrir Waze** después del selector de ciudad.

| Versión al entrar | Pausa del juego | Hasta la actividad | Pico PSS del navegador | De Apagar a la confirmación de Abrir Waze |
| --- | --- | ---: | ---: | ---: |
| `4f10b09` | Ninguna | 937,4 s | 6672,6 MiB | 17,4 s |
| `184b7b0` | Desde los 9,9 s | 167,0 s | 6604,2 MiB | 10,9 s |
| `814dcfe` | Desde los 8,2 s | 160,3 s | 6543,2 MiB | 7,3 s |
| `2d60609` | Desde los 5,0 s | 156,6 s | 6538,9 MiB | 11,9 s |

En la primera visita, Android mostró «IU del sistema no responde». En la segunda se vio el logotipo al detectar la actividad y la explicación del permiso en la siguiente captura. Mientras se mantuvo la pausa voluntaria, el tiempo del coche marcó 4,0741 s antes y después de 232,3 s de reloj. Al **Reanudar**, avanzó hasta 6,0040 s durante los siguientes 13,6 s. El juego siguió por debajo de la velocidad normal en este equipo.

En la tercera visita se mantuvo el coche parado durante 227,3 s de reloj. Se vio el logotipo a los 160,3 s de pulsar **Abrir Waze**. Android mostró 5,9 imágenes por segundo en una lectura del arranque. La explicación del permiso quedó quieta. Se mantuvo Android sin conexión, sin conceder permisos ni iniciar sesión. No se verificaron búsquedas ni rutas de Waze.

Tras **Reanudar**, se seleccionó **Priorizar el GPS** y se pulsó W. El juego cambió de posición 420 veces en 18,512 segundos de reloj, 4,054 s del simulador. Se enviaron 428 mensajes al teléfono. El receptor virtual registró una mediana de 28,3 escrituras por segundo y llegó a 30 en cinco de 15 lecturas. El error absoluto mediano de la velocidad respecto a la lectura del juego más próxima fue 0,23 km/h. Estas escrituras no miden cuántas posiciones llegó a leer la app. Durante esas lecturas no cambió la pantalla de permisos.

En las cuatro visitas se abrió **GPS del coche** y se volvió a Waze. Al pulsar **M** dos veces siguió el mismo documento del teléfono. No aparecieron el selector de archivos ni el instalador de Windows. No hubo descargas de Android ni peticiones al PC. Se confirmó un solo disco guardado tras el primer clic en **Apagar**. Las versiones y la carga del equipo variaron entre visitas. Con estas cuatro muestras no se puede atribuir toda la diferencia a la pausa ni predecir la velocidad de una RTX 3070.

### Conducir con el GPS del simulador

La prueba lateral se hizo en Valencia en `ad95906` a 1480 × 908. **Destino** trazó una ruta de 187,45 m. Después de acelerar, frenar y ocultar y mostrar el móvil con M, el avance era de 24,78 m. También se pasó de GPS a Waze y se volvió a la misma ruta.

En la [web pública con el GPS abierto](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=gps) de `a217505` se amplió el plano y se condujo a mano en Valencia. Se mantuvo una única pestaña. Se dejaron de dibujar el 3D y las cámaras mientras el mapa cubría la ventana. Se recuperó la carretera con Esc. Tras ampliar de nuevo y pulsar M dos veces siguió la misma ruta. La página no solicitó archivos ni abrió Android.

La ventana era de 1240 × 770. Se seleccionaron calidad baja, resolución 3D de 0,8, cámara 2, WebGL y tráfico 12. Se aceleró con W y se soltó al superar los 28 km/h. El coche se mantuvo en movimiento durante toda la medición. La velocidad longitudinal mínima fue de 12,1 km/h. El avance sobre la ruta al final fue de 55,7 m.

| Medida en el mapa ampliado | Resultado |
| --- | ---: |
| Tiempo real y tiempo simulado | 8,501 y 7,644 s |
| Posiciones distintas por segundo | 47,88 |
| Dibujos terminados por segundo | 45,29 |
| Presentaciones del compositor de Chromium por segundo | 43,17 |
| Cambios visibles en la grabación del mapa | 325 en 7,750 s, 41,94 por segundo |
| Cambios por segundo completo | 51, 36, 40, 22, 47, 59, 32 |
| Pausa más larga entre cambios | 366,7 ms |

Se solicitó una captura de Chromium por imagen en JPEG con calidad 80. Se recortaron 0,4 s al principio y al final según los tiempos de recepción. Se comparó cada imagen con la anterior con las marcas de tiempo de Chromium. Se excluyeron los 155 píxeles superiores, los 152 inferiores y dos franjas laterales de 16 y 80 píxeles. Sobre la rejilla de un punto de cada dos por eje se contó un cambio cuando más del 0,1 % difería al menos tres niveles en algún canal RGB. El tráfico del juego también se ve en la zona medida. La grabación añade trabajo y puede perder imágenes. La prueba mide el GPS del juego en este equipo y en este recorrido. No indica los FPS de Waze.

### Waze y el plano en la misma ventana

En la cuarta visita, en `2d60609`, se mantuvo el coche parado durante 227,1 s. Tras reanudar, se pulsó **Waze + GPS** en el circuito de pruebas. El mapa de la izquierda mostró el tráfico del juego. Waze permaneció sin conexión en la explicación del permiso de ubicación, a la derecha. Se comprobó que seguían abiertos el mismo documento de Android y el mismo canal de GPS. El piloto, el dibujo 3D y el de las cámaras permanecieron inactivos. Se aceleró con W y se soltó al superar los 28 km/h.

| Medición durante el avance | Resultado |
| --- | ---: |
| Tiempo real y tiempo simulado | 12,008 y 11,990 s |
| Velocidad longitudinal | Entre 16,7 y 30,5 km/h |
| Envíos al móvil con posición distinta | 656 de 656, 54,63 por segundo |
| Mediana de escrituras del GPS virtual por segundo | 54,9 |
| Lecturas con al menos 30 escrituras por segundo | 11 de 11 |
| Error absoluto mediano de velocidad respecto al envío más próximo | 0,19 km/h |
| Cambios en la grabación del plano | 620 en 11,350 s, 54,63 por segundo |
| Cambios por segundo completo | 57, 52, 56, 52, 57, 56, 51, 58, 53, 56, 52 |
| Pausa más larga entre cambios | 133,3 ms |

Se usó el mismo método de comparación de imágenes que en Valencia, limitado al plano del simulador. Se excluyeron los indicadores y el rectángulo de Android. Se comprobaron los tiempos de las 621 imágenes exportadas. La pantalla de permisos permaneció quieta y el contador de Android marcó cero. No se midieron las lecturas internas ni las imágenes de la cartografía de Waze. Al pulsar **Esc** se recuperó la carretera y siguió abierta la misma aplicación. Al final se midieron 195,14 MiB en IndexedDB y 816,82 MiB en caché.

### Recuperación de la primera instalación

En una copia de la versión `184b7b0` servida en local, se cerró el navegador después de guardar el paquete y antes de descargar Android. El perfil de pruebas estaba vacío al empezar. Se usó el motor original. El código de la prueba registró la fase de cierre y el estado del almacenamiento. Se omitió la escena 3D para aislar el móvil.

- Tras abrir el mismo perfil, **Continuar instalación** completó la instalación y la verificación sin volver a elegir el paquete. Apareció el logotipo a los 472,12 s. Se recibieron 123 recursos de Android, 804,48 MiB. La copia temporal se retiró al confirmar la instalación.
- Tras volver a cerrar y abrir, **Abrir Waze** llegó al logotipo a los 240,93 s sin seleccionar archivo, instalar ni volver a descargar Android. Quedaba un solo disco.
- Los dos tiempos van desde la selección del botón hasta la primera detección de Waze. No incluyen el tiempo de la visita interrumpida ni indican que la navegación funcione sin internet.

### Instalación conservada y pantalla táctil

También se probó la [portada sin parámetros](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/) en `3085a83`, a 1250 × 770, con el bucle de conducción normal y calidad baja. En un perfil nuevo se cerró el selector de lugar y se pulsó **M**. El teléfono mostró **Cargar Waze**. Se observaron los cambios del panel desde la carga de la página. El instalador de Windows no llegó a ser visible y tampoco se abrieron otras pestañas, conexiones WebSocket o descargas de Android antes de elegir el APK.

La prueba `pruebas/portada.py` se ejecutó en `4f10b09` con `--software` y perfiles vacíos independientes. En la portada sin parámetros se usó **M**. En la entrada con `?movil=1` se interrumpió la primera petición de `puente/directo/publico.mjs` y se pulsó **Reintentar**. Ambas visitas terminaron en **Cargar Waze** con el teléfono aislado dentro de la misma página. No aparecieron el botón de Windows, conexiones al PC, pestañas adicionales ni descargas de Android.

En `e078b69` se repitieron la portada con **M** y el enlace con el móvil abierto. También se ensayó un marcador antiguo con puerto y fragmento `#juego`. Al elegir **Usar Waze en esta web** se eliminó solo el parámetro del puerto. Se provocó un fallo al descargar `plano.mjs`, y **Reintentar** recuperó el panel en la misma pestaña. Los tres perfiles, nuevos e independientes, llegaron a **Cargar Waze** sin mostrar el instalador de Windows ni abrir conexiones con el PC. Esta comprobación termina antes de pedir el APK.

Para repetir los tres accesos con Playwright de Python y Chromium, ejecuta desde `puente` estos comandos. Se puede omitir `--software` en equipos con aceleración gráfica. Las capturas opcionales se guardan en la carpeta local `capturas`.

```powershell
python pruebas/portada.py --software --captura
python pruebas/portada.py --software --movil --corte --captura
python pruebas/portada.py --software --marcador --corte-plano --captura
```

En la primera visita de la serie `8470db7`, el navegador partía con 5,7 GiB libres en la unidad. Tardó 88,3 s en descargar y verificar 123 archivos de Android. Se vieron el logotipo y la explicación del permiso. Se apagó el teléfono y se cerró Chromium. Al volver se abrió **Waze** sin elegir archivos, instalar la app ni descargar bloques de Android. Los botones del marco respondían, pero al arrastrar dentro de Android se produjo `vm.evdev.touch is not a function`.

Se repitió la apertura tras la actualización a `3085a83`. Se cotejaron 23 archivos de GitHub Pages con el código publicado. No apareció el panel del instalador de Windows. Se vio el logo a los 233 s desde el botón y la explicación del permiso a los 295 s. Se arrastró la cortina de notificaciones, se volvió a Waze con **Atrás** y se abrió el menú contextual del escritorio de Android. Una pulsación larga abrió ese menú en lugar de la lista de aplicaciones. Se volvió a la app con el botón **Waze** del marco. Al apagar seguía habiendo un solo disco y se habían pedido cero archivos de Android. Estos tiempos reflejan pruebas individuales con carga variable en el equipo.

En el gesto de 33 s, el indicador de Android tuvo una mediana de 2 FPS y un máximo de 11,6 FPS en 32 muestras. El controlador de la prueba tardó 33 s en entregar 104 movimientos. Esta medición incluye esa limitación. No se verificaron 30 FPS, navegación por internet ni permisos de ubicación en esta ejecución. No hubo conexiones WebSocket ni envíos de archivos.

Se comprobaron los 24 archivos del móvil de la versión `4f10b09` en la URL pública. Al pulsar **Abrir Waze** se vio el logo a los 224 s, hubo una espera con pantalla negra y luego se vio la explicación del permiso. Android ya mostraba los menús en español. La bienvenida de Waze seguía en inglés. Se desplegó la barra del sistema y se entró en **Lista de aplicaciones** desde el lanzador. Al tocar el icono de Waze se volvió al mismo diálogo. Se apagó el móvil y quedó un único disco de 187,4 MiB. No hubo descargas de Android, selección de archivo, pestañas adicionales ni ventanas del instalador de Windows.

Con 356 muestras del puntero en seis segundos al bajar la barra de Android, su indicador marcó una mediana de 3,9 FPS en las seis lecturas de ese tramo. En otra prueba de siete segundos, con el escenario 3D quieto y la física del coche activa, se midieron 58,4 pasos de física, 45,7 mensajes de posición y 51,8 dibujos del plano por segundo. El compositor de Chromium registró 27,25 eventos `Display::DrawAndSwap` por segundo. Este último contador incluye composiciones de toda la pestaña. No equivale al número de imágenes distintas de Waze.

### Conducción con Waze visible en la misma pestaña

Se volvió a la versión pública `4f10b09` con un teléfono guardado, 360 × 780, y una sola pestaña de Chromium a 1240 × 770. Se mantuvo activo el circuito con tráfico, calidad baja y WebGL2 en Mesa llvmpipe. No se usó la opción de avance manual `paso`. Estas medidas corresponden a una ejecución y no predicen el rendimiento de una tarjeta dedicada.

- La actividad de Waze apareció a los 609 s de pulsar **Abrir Waze**. La pantalla todavía estaba negra. La primera captura que mostró la explicación del permiso de ubicación llegó a los 715 s. No se concedió el permiso en esta ejecución.
- Con la tecla de acelerar pulsada y Waze visible, pasaron 18,6 s y el juego avanzó 3,20 s. Se observaron 36 posiciones distintas en la salida del coche, unas 1,9 por segundo. El canal envió 13,1 mensajes por segundo, incluidas las repeticiones. La mediana de la diferencia absoluta de velocidad entre el coche y el dato del teléfono fue de 0,26 km/h. Esto mide la entrada al Android, sin confirmar lo que Waze leyó o representó.
- Al mostrar **GPS del coche** en lugar de la app durante otros 26,5 s, el juego avanzó 3,67 s. Hubo 1,89 llamadas de animación y 1,51 actualizaciones del plano por segundo. Con la gráfica por software, las dos vistas quedaron lejos de 30 imágenes distintas por segundo.
- El primer clic en **Apagar** devolvió el móvil a **Abrir Waze**. Se conservó una instalación. No se pidió el paquete, no se descargaron partes de Android y no se abrió otra pestaña ni el instalador de Windows.

### Bluetooth virtual y cierre de la pestaña

Se compararon tres instalaciones nuevas de Waze 1030763 en un servidor de pruebas local con el motor de `4f10b09`, sin escena 3D, con 3072 MiB para Android, pantalla de 360 × 780, WebGL2 y la misma base sin comprimir. Se contaron los eventos `am_crash` de `com.android.bluetooth` antes de abrir Waze y justo antes de apagar el teléfono. También se comprobó la ventana activa y se revisaron las capturas del teléfono en los dos minutos siguientes a la aparición del logo.

| Preparación del Bluetooth virtual | Fallos antes de abrir Waze | Fallos acumulados al apagar | Hasta el logo |
| --- | ---: | ---: | ---: |
| Apagar al completar el arranque | 3 | 6 | 479,7 s |
| Apagar en cuanto responde el servicio de ajustes | 0 | 0 | 484,6 s |
| Probar un controlador virtual con más respuestas | 0 | 0 | 473,8 s |

En las tres pruebas Waze acabó mostrando la explicación del permiso. Ninguna de las capturas mostró un diálogo de Bluetooth. Los seis fallos del primer ensayo constan en el registro del sistema. Se eligió el cambio de orden porque evita esos reinicios sin necesitar un controlador nuevo. La orden anterior sigue disponible si los ajustes no responden a tiempo. El cambio no toca la radio del PC.

**Cerrar sin pulsar Apagar.** Se probó también el ajuste de esta rama en una copia local del móvil con el lector experimental por bloques de 2 MiB y una cuota de 768 MiB. Se seleccionó una vez el APKM de prueba, se esperó hasta ver Waze y se cerró la pestaña mientras la app estaba en primer plano en la pantalla de ubicación. La siguiente pestaña reconoció la versión 1030763. Se cerró Chromium y se volvió a iniciar con el mismo perfil.

| Visita | Tiempo hasta el logo | Pico PSS | Datos de Android recibidos | Ocupación del sitio |
| --- | ---: | ---: | ---: | ---: |
| Elegir archivo | 475,6 s | 6274,1 MiB | 850,8 MB | 449,4 MiB |
| Abrir Waze | 237,2 s | 4395,3 MiB | 426,3 MB | 643,6 MiB |

La segunda apertura volvió a la pantalla previa al permiso de ubicación. No se abrió el selector y no se ejecutó el instalador. Se conservó un solo disco. El registro del Bluetooth siguió a cero en ambas visitas. Parte de Android se descargó de nuevo por la cuota reducida. Estas dos observaciones no miden el beneficio de cambiar de compresión. Tampoco prueban que se conserve el móvil ante un corte durante la escritura del disco. Para terminar una sesión conviene pulsar **Apagar**.

### Espera entre Android y el lienzo del teléfono

Se ejecutó el SDK `unkernel@0.3.0-261211-8c60aa6` de la web pública en un servidor de pruebas local, con un perfil guardado, 360 × 780, cuatro CPU virtuales, 3072 MiB y gráficos por software. El ensayo incluyó el arranque, la pantalla de ubicación de Waze, el menú de Android y la vuelta a la aplicación. La posición del toque se actualizó cada 16 ms durante seis segundos en el menú superior. En este ensayo se reprodujo el gesto sin el escenario 3D del juego. En el equipo había otras tareas gráficas en marcha.

Se contaron los incrementos de `gpu.stats.presents` al recibir la imagen y las veces que `drawFrame` confirmó un dibujo nuevo. La espera se mide desde la entrega de esa imagen al trabajador hasta que termina de copiarla en el lienzo. No incluye el tiempo que Android tarda en generarla ni la presentación final del navegador.

| Modo en el SDK web | Imágenes de Android | Dibujos del lienzo | Espera mediana | Percentil 95 | Dibujos en los 6 s del gesto |
| --- | ---: | ---: | ---: | ---: | ---: |
| Aviso de imagen disponible, A | 328 | 328 | 0,075 ms | 0,140 ms | 18 |
| Consulta cada 15 ms, A | 332 | 310 | 2,535 ms | 39,165 ms | 31 |
| Consulta cada 15 ms, B | 324 | 301 | 2,480 ms | 25,700 ms | 16 |
| Aviso de imagen disponible, B | 332 | 332 | 0,075 ms | 0,200 ms | 19 |

Se repitió la comparación en orden inverso. En la primera pareja, el inicio del gesto se estimó con las marcas del registro. Un desplazamiento de 100 ms en la ventana de medida puede alterar en una unidad el primer recuento. En la segunda se usó el reloj de alta resolución de la página y el trabajador.

En estas cuatro sesiones, las señales del dedo llegaron a entre 57,3 y 59,1 Hz. El aviso redujo la espera de las imágenes ya disponibles y se dibujaron 660 de 660, frente a 611 de 656 al consultar periódicamente. Durante el gesto, con el aviso se midieron 3,0 y 3,2 dibujos por segundo. Con la consulta se midieron 5,2 y 2,7. No se observó un aumento consistente de FPS y ninguna de las pruebas alcanzó 30 FPS de Android.

### Resolución y color sin WebGL

En este mismo equipo se cambió una configuración por arranque. A 288 × 624 y 120 ppp, con cuatro CPU virtuales, se contaron 25 dibujos en seis segundos de gesto (4,2 por segundo). A 360 × 780 y 150 ppp con dos CPU y 2304 MiB se contaron seis (1,0 por segundo). Ninguno de estos ensayos aislados justifica rebajar la resolución o el número de CPU para todos los usuarios.

Con el modo sin WebGL del disco `30fe613b` y la distribución de npm, el rojo y el azul se intercambiaban al mostrar la salida de `readFrame`. Se corrigió el orden de los canales y se reutilizó el búfer entre lecturas. El área interior del logotipo y su fondo coincidieron píxel a píxel con WebGL. En un segundo arranque se verificaron el botón azul (0, 153, 255) y el icono amarillo (253, 214, 50) de la pantalla de ubicación. No se pulsó el botón.

En una prueba aislada de 110 lecturas a 360 × 780, el número de búferes de lectura asignados pasó de 110 a uno. La mediana del tiempo de comparación y copia de imágenes cambiantes pasó de 2,17–2,30 a 0,30 ms. La prueba usa datos sintéticos, omite las diez primeras mediciones y excluye la generación de la imagen y el dibujo real del navegador. La espera del sistema sigue dominando en modo sin WebGL. El primer arranque corregido tardó 905 segundos en mostrar el logotipo aun con el perfil guardado, y solo dibujó dos imágenes durante el gesto de seis segundos.

### Posiciones repetidas con la escena 3D activa

La frecuencia del pie del móvil cuenta escrituras al receptor virtual. Para comprobar si una escritura aporta una posición nueva se midió también el reloj de la física del juego. En una primera ejecución de Pages `4f10b09` con WebGL2 en SwiftShader, circuito, calidad baja y Waze visible, pasaron 18,5 segundos de reloj real y 0,3 de simulación. Se observaron cuatro instantes distintos. La mediana de 17 lecturas del receptor fue de 46,2 Hz. Esta ejecución tenía otras tareas activas. Al reabrir el perfil, Chromium restauró varias pestañas del simulador, por lo que estos tiempos ilustran el problema bajo carga y no son una medida de un equipo con una sola pestaña.

Con el cambio de esta rama, si se repiten la posición, la velocidad, la altura y el rumbo se confirma la lectura cada medio segundo. Cuando el reloj del juego supera un segundo sin avanzar, el mensaje indica `enPausa` y la velocidad enviada pasa a cero. Si el canal deja de responder, el receptor se detiene igualmente a los 1,1 segundos. El primer cambio o reanudación se envía en el siguiente sondeo disponible. Se mantiene una sola muestra pendiente y se descarta la posición recibida con más de un segundo de retraso.

Se reprodujeron los tiempos registrados en Node, con una latitud sintética por instante de física, un sondeo separado del anterior por al menos 20 ms y confirmación inmediata. Los 517 envíos del código de la web se redujeron a 35, conservando los cuatro instantes. En doce segundos con 15, 30, 45 y 60 posiciones distintas por segundo se enviaron respectivamente 15, 30, 45 y 50 por segundo. Es una prueba del canal. No acredita los FPS del mapa ni implica que Waze procese cada escritura.

En esa ejecución Chromium pudo restaurar pestañas de otras pruebas del juego. En una repetición con **una sola pestaña**, la instalación guardada y el 3D en modo por pasos, el logo tardó 265 segundos en aparecer. No hubo descargas de Android ni peticiones del APK. Con la física en marcha se midieron 57,9 posiciones distintas por segundo y una mediana de 49 escrituras por segundo en el receptor. La pantalla de permisos permaneció quieta. Se confirmó el cierre en 2,4 segundos. Esta prueba aísla el coste de la escena, y no permite inferir una velocidad de navegación ni los FPS con el 3D activo.

### Espera al crear los gráficos

Con una sola pestaña, el mismo perfil y la escena 3D activa bajo SwiftShader, la sonda de WebGL tardó 23 segundos. El contador de Android se quedó en el segundo 26 al iniciar los gráficos. La interfaz del móvil aún contestaba después de quince minutos sin avanzar. Un equipo con GPU dedicada puede dar resultados muy distintos.

Para el documento del móvil que usa el juego, la rama proporciona `vigilarArranque` en `directo/espera.mjs`. Justo después de asignar el manejador de mensajes del trabajador se llama a `const dejarEspera = vigilarArranque(worker, $('avance'), $('apagar'))`. Se llama a `dejarEspera()` al salir, antes de terminar el trabajador. Si el contador no se actualiza durante 90 segundos visibles, o lleva tres minutos iniciando los gráficos, aparece la opción de detener el arranque. Nunca se pulsa por temporizador. El aviso se retira al reanudarse el arranque. Cubre también un bloqueo del contador durante **Arrancando Android**. Deja de vigilar cuando empieza la preparación del teléfono, antes de instalar Waze. Una captura de la pantalla reinicia el contador de silencio. El límite de tres minutos solo se aplica a la preparación de los gráficos.

Se comprobó el aviso con el HTML del móvil, un reloj de prueba y mensajes simulados en cinco tamaños de 206 × 404 a 390 × 640. En Node se simularon también un kernel aún sin crear, una inicialización de WebGL bloqueada y un fallo al cerrar el disco. El trabajador espera al cierre antes de confirmarlo y conserva el fallo si el disco no se pudo cerrar. Si el propio hilo queda bloqueado sin procesar mensajes, sigue siendo necesario el límite de tiempo de apagado del documento.

También se reprodujo el bloqueo real en una copia de la web con estos cambios y el circuito activo, usando SwiftShader. El contador visible se detuvo en 18 s. Mientras el trabajador de Android no respondía, continuaron las lecturas del sistema. Apareció **Detener y volver** y se pulsó. Venció la espera de 70 s sin confirmación de apagado. Tras pulsar **Volver a preparar**, la versión antes instalada, 1030763, y **Abrir Waze** volvieron en la misma pestaña. Transcurrieron 97 s desde el primer clic. No se pidieron archivos. En este caso se recuperó la entrada al móvil sin que se pudiera confirmar la escritura de los cambios de la sesión bloqueada.

### Recuperar un móvil que no llega a abrirse

El navegador puede avisar de que ha cargado el marco del móvil aunque el servidor no haya entregado la página o su programa. En una copia de `4f10b09`, un error 503 al servir `movil.html` dejaba la pantalla blanca. El mismo error al servir `movil.mjs` dejaba **Cargar Waze** desactivado.

En esta rama, `directo/publico.mjs` muestra el teléfono al recibir una señal de la página incorporada. Si a los 25 segundos sigue esperando, ofrece **Reintentar**. La carga original sigue en curso hasta que se pulse el botón. Si contesta por sí sola, el aviso se retira automáticamente. Cuando el móvil ya ha respondido, este botón no puede sustituirlo.

Para comprobarlo, instala Playwright para Python y Chromium y ejecuta `python pruebas/marco.py` desde `puente`. Por defecto usa Chromium de Playwright. La variable de entorno `CHROMIUM` permite indicar otro ejecutable. El programa solo sirve la interfaz de la rama en un puerto temporal de la propia máquina. Comprueba el arranque normal, los dos fallos, una respuesta tardía y que los mensajes de la página principal no se confundan con los del móvil.

Con la interfaz integrada de `4f10b09` y este cambio en local pasaron las cuatro situaciones en Chromium. Después de cada fallo se pudo pulsar **Cargar Waze** en la misma pestaña. En la prueba lenta se recuperó la única página del móvil sin volver a solicitar el documento. No se seleccionaron APK ni se descargó Android en estas pruebas.

### Pruebas entre dos imágenes del juego

El [informe de conducción](directo/CONDUCCION.md) recoge los ensayos del reparto de pasos, sus límites con render por software, la pausa breve al crear la pantalla y el botón opcional para pausar el juego mientras se abre Waze. Estos módulos requieren integración en la escena.

### Movimiento del GPS del coche en esta rama

Se reprodujeron doce segundos de movimiento con un recorte de las calles, fachadas y zonas de Valencia del simulador. Se usó un panel de 306 × 797 píxeles, a escala 1, con giro y rastro. El recorrido circular sintético sirvió para medir el dibujo sobre datos reales del mapa. El escenario 3D y el Android de esta pestaña estaban apagados. En la máquina se seguían generando otras escenas de prueba en segundo plano.

| Dibujo del mapa | Dibujos del worker por segundo | Composiciones por segundo | Imágenes distintas por segundo |
| --- | ---: | ---: | ---: |
| Lienzo desincronizado, primer ensayo | 41,1 | 11,08 | 10,93 |
| Mismo método al final de la serie | 52,7 | 21,25 | 22,05 |
| Preferencia de lectura frecuente en los tres lienzos | 50,2 | 42,16 | 41,00 |

La última columna cuenta cambios consecutivos en las imágenes JPEG que Chromium devuelve mediante `Page.startScreencast`, entre el primer y último fotograma del tramo central. El navegador puede omitir imágenes y la propia captura tiene coste. La columna de composiciones usa `Display::DrawAndSwap` en la traza de todo el recorrido. Los dos contadores cubren intervalos ligeramente diferentes. Son pruebas del instrumento del coche. Los FPS de la aplicación Waze se miden por separado.

**Dentro del juego.** Se cargó el simulador de `4f10b09` en un servidor local con el móvil de esta rama. Se usó WebGL2 en Valencia, con el escenario preparado en modo por pasos, doce coches y el GPS en 255 × 657. Se hizo avanzar la física del juego sin volver a dibujar el escenario 3D. Android permaneció apagado.

- Con captura de la ventana a 1240 × 770, en 12 s el plano dibujó 42,7 veces por segundo y se registraron 23,33 composiciones por segundo. En el recorte central del mapa, sin controles ni indicadores, se contaron 272 cambios en 11,45 s, unos 23,8 por segundo. Para contar un cambio se exigió una diferencia de tres niveles de color en más del 0,1 % de los puntos muestreados.
- Al repetir sin capturar la ventana, en 15,2 s se registraron 41,7 dibujos por segundo y 33,54 composiciones por segundo. Con la captura a la mitad de resolución se midieron 253 cambios en 11,05 s, unos 22,9 por segundo. Las pruebas no demuestran una frecuencia mínima de 30 imágenes distintas por segundo durante la conducción normal.

## Botón único en la web pública del juego

Se abrió el [móvil del simulador](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en Chromium en un perfil de prueba. Se usó el circuito a 1460 × 916, con doce coches, calidad baja y avance por pasos. El juego permanece visible y no vuelve a dibujar el escenario 3D en cada paso. Hubo otras tareas activas en la máquina. Los tiempos dependen de la CPU, del almacenamiento y de la conexión.

- **Perfil vacío con la descarga corregida**. En `c5add13` se pulsó **Cargar Waze** una vez y se eligió un APKM de prueba. Contenía los APK firmados de la versión 1030763 en la estructura de nombres de APKMirror, sin modificar ninguno de los APK. No se pudo usar el adjunto original. En 89 s se descargaron y verificaron 123 archivos de Android, incluido el núcleo, con 843.556.945 bytes en total. No se pidió reintentar. Desde la elección del archivo hasta detectar la actividad pasaron 616 s. A los 647 s ya se veía el logotipo y a los 678 s la explicación del permiso. El proceso de instalación se ejecutó dentro de Android. Se comprobó **Inicio** con el lanzador de Android y luego el botón **Waze** para volver a la app. Se apagó el teléfono y se vio **Abrir Waze**. El pico muestreado fue de 7703 MiB de PSS. En el tramo de movimiento de siete segundos, el móvil recibió 49,1 envíos por segundo, el plano se dibujó 48,9 veces por segundo y se midieron 19,8 intercambios por segundo en el compositor de la página.
- **Prueba anterior de reanudación**. Se eligió solo el XAPK de la versión 1030763. Primero se probó a seleccionar un archivo incompleto y se rechazó antes de descargar el sistema. Con el paquete válido y la primera versión del selector integrado (`1931056`), la descarga se interrumpió por HTTP 503. Se cerró el navegador. Al volver, el núcleo y 21 partes seguían guardados. Se eligió el mismo XAPK. La página obtuvo las 101 partes pendientes en 157 s, con cinco reintentos manuales que ya no abrieron el selector.
- **Arranque tras reanudar**. Desde que terminó la descarga pasaron 662 s hasta detectar la actividad de Waze. A los 694 s ya se veía su logotipo y a los 725 s la explicación del permiso de ubicación. No se pulsó **Continue**, ni se aceptaron permisos o condiciones, ni se inició sesión. Al pulsar **Apagar** apareció **Abrir Waze** y se conservó la misma página. El pico muestreado fue de 9465 MiB de PSS para Chromium y sus procesos, incluido el escenario.
- **Abrir Waze**. Se cerró Chromium y se volvió con el mismo perfil al juego ya actualizado a `c5add13`. Se reconoció la versión 1030763 sin seleccionar ningún archivo. No hubo descargas de Android ni instalación. Desde la pulsación pasaron 168 s hasta que terminó el arranque de Android y 186 s hasta detectar la actividad. A los 217 s se veía el logotipo. La captura a los 248 s salió negra y a los 294 s ya estaba visible la explicación del permiso, sin avisos encima. El pico muestreado fue de 7556 MiB de PSS. En ambas visitas se confirmó que no se abrían páginas adicionales, no había entregas de archivos por HTTP y el juego no abría un WebSocket.
- **Pantalla y posición**. Durante siete segundos de movimiento con 54,6 pasos de física por segundo, el móvil recibió 47,1 envíos de posición por segundo y el plano del coche dibujó 47,8 veces por segundo. El compositor del navegador realizó 14,0 intercambios por segundo (`Display::DrawAndSwap`). En la segunda visita se repitió la prueba con 45,7 envíos, 48,7 dibujos y 26,7 intercambios por segundo, respectivamente. Estos tres contadores miden operaciones diferentes. La pantalla de Android presentó entre 1 y 8,8 FPS en las muestras durante el inicio de la app y dejó de producir imágenes nuevas en la pantalla estática. La entrega de posiciones a las aplicaciones a través del servicio GNSS tiene un límite propio de una por segundo.

También se abrió la zona de Valencia con un perfil que ya tenía el disco de la versión con selector manual. El móvil integrado mostró **Abrir Waze** con la versión correcta. La pestaña **GPS del coche** utilizó el plano de las calles del juego y dibujó el recorrido. Con Android apagado, 47,0 pasos de física por segundo y el escenario en modo de avance por pasos, el plano dibujó 39,8 imágenes por segundo y el compositor de la página realizó 17,4 intercambios por segundo.

En todos los casos, la versión pública se conectó solo a los recursos de la web. El Android de estas pruebas estaba sin salida a internet y no se pudieron comprobar las rutas ni los mapas de Waze.

## Pruebas anteriores con el selector manual

En [GitHub Pages](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) se probó la primera instalación con la revisión `acd7da7` y la vuelta a la web con `76660c1`. El perfil de Chromium era persistente y estaba vacío al empezar. Para aislar la carga de Android se usó el circuito a 1460 × 916 en modo de avance por pasos, WebGL2 por software, calidad baja y 12 coches. La escena estaba visible. El juego no dibujaba la escena 3D de forma continua durante esa medición.

- **Primera apertura.** Se eligieron juntos Android compacto de 827 MiB y el XAPK de Waze 1030763 descrito debajo. Se verificaron y guardaron los datos del sistema en unos 44 s. Desde **Abrir Waze** hasta ver el inicio de la app pasaron unos 9 min 45 s. De ese tiempo, casi seis minutos correspondieron al arranque de Android. La pantalla en que Waze explica el permiso de ubicación estaba visible al comprobarla 105 s después. Se pulsaron **Inicio de Android** y **Waze** y la misma pantalla volvió. No se concedieron permisos en esta instancia.
- **Recursos y privacidad.** El máximo observado durante el arranque y uso fue de 7475 MiB de memoria proporcional (PSS), sumada para los procesos de Chromium del ensayo, cada diez segundos. Incluye la escena 3D y el renderizado por software. El documento del juego siguió funcionando sin aislamiento. Solo la parte del teléfono estaba aislada. No se abrieron otras páginas, no hubo envíos HTTP de los archivos ni se abrieron conexiones WebSocket. En **Apagar** reapareció **Continuar** en la misma página.
- **Segunda visita.** Se cerró Chromium y se volvió a abrir con el mismo perfil. Se provocó un fallo en la descarga inicial de `publico.mjs` para comprobar **Reintentar**. La página ofreció reintentar sin pedir el puente. Mostró la versión 1030763 y permitió pulsar **Continuar** con el selector de archivos vacío. A los 214 s ya se veía el arranque de la misma app sin llamar al instalador. Se observó un diálogo de error de la radio Bluetooth virtual sobre la bienvenida de Waze. Al pulsar **Atrás** se retiró y Waze siguió visible. El pico muestreado fue de 7854 MiB de PSS.
- **Radio virtual.** Se añadió una orden para desactivar el Bluetooth del Android integrado cuando la radio está encendida. La radio no interviene en la ubicación. En dos arranques locales consecutivos con el mismo disco guardado, Waze llegó a la pantalla previa a pedir ubicación sin el aviso. El segundo se observó unos 140 s desde la detección de la actividad. El receptor de GPS siguió recibiendo datos.
- **Movimiento.** En siete segundos con física del vehículo a 58,2 pasos/s y sin dibujar de nuevo la escena 3D se contaron 32,8 mensajes/s de posición hacia Android y 29,5 dibujos/s en el plano del coche. En la segunda visita se contaron 31,0 envíos/s, 25,1 dibujos/s del plano y 16,4 intercambios/s de pantalla para el conjunto de la página en la traza de Chromium (`Display::DrawAndSwap`). Estas dos mediciones son anteriores al cambio de reloj en `8aa191b`. La tasa de dibujo en el worker no mide las presentaciones físicas de Chrome ni el ritmo de la app de Android. La imagen del sistema entrega como máximo una posición por segundo a las aplicaciones a través de su servicio GNSS. No se ha comprobado que Waze presente 30 imágenes/s.
- **Conexión.** En estas revisiones el Android de la web pública no tiene salida a internet. No se verificaron rutas, búsquedas, mapa ni navegación por voz. El mapa de la pestaña **GPS del coche** es un instrumento independiente del simulador.

También se abrió la URL pública normal con `?movil=1`, con el renderizado continuo y sin opciones de prueba. En esta visita el selector inicial de ciudad apareció sobre la escena y el móvil ofreció **Continuar**, sin pedir instalar el programa para Windows.

En una prueba local con la misma estructura de rutas se verificó también la selección de los archivos por separado, el rechazo de un sistema incompleto y la detección de un disco creado sin instalación confirmada. La opción de cancelar un borrado conservó el disco de la prueba.

## Waze real con el programa local opcional

- **Paquete.** Se probó `com.waze` 5.30.5.0, código 1030763, obtenido en [formato XAPK](https://apkpure.com/waze-navigation-live-traffic/com.waze/download/5.30.5.0). La identidad y versión se comprobaron con las herramientas del SDK. Se verificaron los APK con `apksigner` y se contrastó el certificado con los [enlaces publicados por Waze](https://www.waze.com/.well-known/assetlinks.json). Para probar la otra estructura ZIP se usaron los mismos APK intactos con los nombres de entrada `base.apk` y `split_config.*.apk`. No se pudo leer el APKM original del usuario. Estos archivos no se distribuyen.
- **Instalador.** Se interrumpió la descarga después de 16 MiB y unos bytes. El descargador reanudó desde el último tramo completo, descargó y verificó los 11 archivos (4.728.771.415 bytes). Se comprobó una segunda ejecución con los archivos ya descargados.
- **Arranque.** La pestaña restauró Android 16 AOSP ARM64, comprobó el usuario 2000, instaló cuatro partes del paquete y abrió una actividad de Waze. En dos inicios limpios la actividad apareció a los 115 y 132 segundos. Hasta que la interfaz respondió hubo que esperar más. El proceso de la pestaña ocupó aproximadamente 5,5 GiB y llegó a ocupar unos tres núcleos durante la instalación. Una medición del proceso gráfico en Cloud incluye la rasterización por software.
- **Toque.** Pulsar «Continue» desde la prueba web hizo que Android mostrase el diálogo de ubicación. En la primera máquina desechable se autorizó ubicación precisa solo en primer plano para el ensayo. Se comprobó que la ubicación en segundo plano seguía denegada. En otra sesión se verificó el diálogo en español sin conceder el permiso.
- **Teclado web.** En otra instancia desechable de la misma imagen, el buscador de Ajustes recibió «Calle Colón, Valencia» con el acento y la coma a través del módulo de entrada. La prueba comprueba la escritura en Android. Falta probar la búsqueda de un destino en Waze.
- **Ubicación.** Con el permiso de prueba, el GPS virtual registró desplazamiento a 8 m/s con rumbo 90°. El contador acumulado de ubicaciones de `com.waze` en Android pasó de 26 a 89. En otra serie de la misma sesión, con el simulador, el contador llegó a 528. Al desconectar se conservó el último punto de prueba. El coche mandó 39.4573517, −0.3767212, 0 m/s y 276,4°. Android indicó 39.457352, −0.376721, 0 m/s y 276,4°. Estas son observaciones del sistema de ubicación. No se verificó el marcador en el mapa de Waze.
- **Vídeo.** Con la app en la pantalla de bienvenida, la página de Valencia recibió 1.737 JPEG de 540 × 1170 en 65,65 s (26,46 imágenes/s). Al cerrar la página se comprobó que el teléfono indicaba 0 km/h. El contador visual mide las imágenes que llega a dibujar el navegador, que pueden ser menos. Los FPS del juego se miden por separado.
- **Integración.** En el panel de `simulador-conduccion` se verificó el móvil derecho con una copia local del simulador. En el ensayo por pasos de la revisión `7ae8b79` se recibieron 1.603 JPEG y se dibujaron 1.096. Se descartaron 506 sustituidos por otros más recientes, había uno en tránsito y no se registraron errores de decodificación. El panel envió 633 mensajes GPS. En modo privado se comprobó que dejaban de llegar imágenes. Al cerrar Waze, el supervisor detectó la pérdida de la actividad y la reabrió. En `ace1fa6` se interrumpió y se volvió a iniciar el servidor local con `--sin-abrir`. La misma máquina Android se reconectó, el panel volvió a recibir imágenes y el contador GPS volvió a crecer.

- **Conducción continua.** Con WebGL2 y SwiftShader en Cloud, a 1366 × 768 y calidad baja, el panel del juego llegó a indicar 1 FPS. Durante las pausas de más de un segundo el emisor del simulador manda 0 m/s. En una muestra en movimiento el coche indicó 15,49 m/s a 191,6° y la página del teléfono mostró 56 km/h a 192°. En la última lectura había 915 imágenes recibidas y 21 dibujadas por el panel, sin errores de decodificación. El dibujo del juego por software limitó lo que se veía.

**Pendiente de confirmar en el PC.** El proxy de Cloud permitió conexiones TCP a servicios de Waze. Android encontró errores de confianza TLS. Se conservó la validación de certificados. No se aceptaron las condiciones de Waze ni se inició sesión. La navegación, el mapa, el cálculo de rutas en la app y las indicaciones por voz siguen sin verificar. La prueba web usa AOSP sin Google Play Services. También falta comprobar el acceso a la red local desde el GitHub Pages público en el equipo de destino.

## Sitio público y esperas durante la carga

- Se descargó el ZIP desde el panel de [la web pública](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) y se comprobó su contenido contra la entrega de la rama. En una ruta local con espacios, el arranque en Chromium instaló los cuatro APK y abrió Waze. Con solo el servidor, el panel ofreció abrir la pestaña de Android.
- Con la página pública en modo por pasos, el móvil mostró Waze, dibujó 189 imágenes y envió 231 muestras de GPS. El puente mostró 36 km/h y 170° al avanzar. En esta instancia limpia se dejó la pantalla de permisos sin confirmar.
- En la prueba continua bajo carga, la confirmación de imagen podía tardar más que los cinco segundos que se permitían al principio. Esto desconectaba el teléfono en plena carga. Con el plazo ampliado, una sola conexión se mantuvo hasta el final de la prueba de 252 segundos, con 1.519 imágenes recibidas y 636 muestras enviadas al puente. El renderizado por software solo presentó siete imágenes del teléfono y el juego avanzó 1,37 segundos de simulación. Estas cifras prueban la continuidad del transporte durante bloqueos, no la fluidez en una GPU dedicada.
- La prueba automática de receptor lento interrumpe la lectura de la conexión de vídeo durante más de cinco segundos. Comprueba que el puente pone el GPS a cero, mantiene el cliente y vuelve a transmitir vídeo actual y coordenadas nuevas al retomar la lectura.

## Emulador oficial

- Con la imagen x86_64 de Android 14 con Google APIs, API 34 revisión 14, se comprobó la traducción ARM64 mediante `libndk_translation.so`, se instaló Waze y se observó su pantalla de inicio. En Cloud se usó emulación por software sin KVM y la instalación por etapas. No se validó el recorrido dentro de Waze en este dispositivo.
- La imagen de Android 13 con Google APIs ensayada carecía de la traducción requerida. En la de Android 14 con Google Play el arranque en esta CPU sin KVM no fue estable.
- En pruebas independientes con una aplicación de diagnóstico se comprobó el GPS de gRPC, la entrada y la parada al desconectar. A 36 km/h Android midió unos 10 m/s. La conversión compensa las unidades en nudos de este emulador. En un ensayo de transporte se obtuvieron 121 JPEG en 6 s, unas 20,2 imágenes/s.

## Pruebas automáticas y modo falso

Ejecuta los [comandos del README](README.md#pruebas-reproducibles). Las pruebas usan conexiones locales, dobles de los adaptadores y archivos ZIP sintéticos. Cubren el saludo v1, orígenes, mensajes inválidos, reconexión, clientes lentos, descarte de imágenes antiguas, aislamiento de la red, descargas parciales, selección de APK, controles y lectura del GPS. Una prueba independiente de la ruta completa de Valencia con `--falso` alcanzó el final sin errores. El modo falso nunca comprueba la aplicación Android real.

También se probó el panel en Chromium con la ruta, el lector del paquete y los dos canales WebSocket locales en funcionamiento. En esa prueba específica se sustituyó el adaptador de Android por respuestas controladas. Se comprobaron el incremento y el reinicio del contador, la pausa, un cliente abierto sin datos nuevos, la desconexión, la reconexión y una respuesta que llegó después de activar el modo privado. En ambos cortes el panel pasó a «En espera», indicó 0 km/h y omitió la comparación. Los datos de Android real se detallan arriba.

## Componentes externos

- [Android on WebAssembly by codefather.dev](https://codefather.dev) · [fuentes de android-wasm](https://github.com/codefather-labs/android-wasm/tree/ce3e70178dfe6d064a462acf9ac002191ee35c6b) · [AGPL-3.0-only](https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/LICENSE) y [atribución adicional](https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/LICENSE-ATTRIBUTION.md). Conserva el crédito enlazado, legible durante el arranque y junto al teléfono, también al mostrar el vídeo en el simulador. El autor ofrece una licencia comercial para omitirlo.
- [unkernel](https://github.com/pithings/unkernel/tree/7bd38d8854f9e66c1c3c529c9afa37b138e3f038) · SDK MIT y kernel GPL-2.0. Android usa las licencias de sus componentes AOSP. El lanzador obtiene los artefactos de la distribución pública de Android en WebAssembly y comprueba los resúmenes fijados en [recursos.py](navegador/recursos.py).
- Waze mantiene sus propios derechos y condiciones. El paquete lo elige el usuario en su ordenador. No se incorpora al código, al ZIP ni a la imagen base de Android.
