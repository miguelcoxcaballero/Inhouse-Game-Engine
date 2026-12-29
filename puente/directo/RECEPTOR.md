# Frecuencia del GPS virtual

Este experimento es para quien prepara la imagen de Android. El jugador sigue en la página del simulador. La herramienta genera una fuente C++ en otra ruta. No instala nada, no toca aplicaciones y no cambia el Android que sirve la web.

## Por qué enviar más posiciones puede no bastar

La salida del juego, el receptor virtual, las entregas a una aplicación y el dibujo de la pantalla tienen relojes distintos. El indicador **Envío GPS** cuenta escrituras en el canal del receptor. Los FPS del móvil miden los dibujos de Android.

El [receptor de referencia](https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/hal/kwgnss/gnss.cpp#L242-L244) eleva a 1000 ms toda petición de un intervalo menor. En una prueba anterior de Waze con permiso de ubicación simulado, Android registró una petición de alta precisión con un intervalo de 0 ms. El contador de entregas pasó de 26 a 89 en 72,7 s. No se puede deducir de ese dato a qué velocidad puede dibujar la app.

## Cambio de prueba

- Si Android pide datos rápidos, se puede entregar una posición nueva a partir de 17 ms de la anterior. Se respeta un plazo solicitado más largo.
- Solo hay una posición pendiente. Se copia bajo el cerrojo y se libera antes de avisar a Android. Una llamada lenta no crea una cola.
- Se espera a que el juego envíe su primera posición. En parado se mantiene una confirmación por segundo, o menos si la aplicación pide un intervalo mayor. Si ha pasado un segundo sin señal del simulador se indica velocidad cero al comunicar la posición.
- Los mensajes auxiliares de satélites y NMEA se limitan a uno de cada tipo por segundo. El receptor no predice el movimiento.
- Se usa el servicio GPS de Android. Se conservan las decisiones de permisos de las aplicaciones. No se modifica Waze.

## Preparación de la fuente

Desde la carpeta `puente` y con una copia de [android-wasm en la revisión de referencia](https://github.com/codefather-labs/android-wasm/tree/ce3e70178dfe6d064a462acf9ac002191ee35c6b) disponible en `ANDROID_WASM`, crea un directorio nuevo para la salida. Ejemplo en Linux con Python 3.12.

```sh
mkdir -p tmp/gps
python -m directo.receptor "$ANDROID_WASM/hal/kwgnss/gnss.cpp" tmp/gps/gnss.cpp
python -m unittest pruebas.test_receptor -v
```

La fuente de partida se comprueba por SHA-256. El generador rechaza revisiones distintas y destinos que ya existen. Las pruebas incluyen un lector lento en C++17 sin Android. Para comprobar también la generación, exporta la variable `ANDROID_WASM` antes de las pruebas.

En una copia separada del árbol de construcción, usa el archivo generado como fuente de `hal/kwgnss/gnss.cpp`. Las instrucciones y las dependencias del componente se encuentran en [build.sh](https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/hal/kwgnss/build.sh). El ensayo usa el NDK r30 para Linux, Build Tools 36.0.0, las interfaces AIDL de GNSS V2 de Android 16 `android-16.0.0_r4` y la biblioteca Binder de la propia imagen. El servicio se incorpora al preparar el sistema de ensayo. No hace falta acceso de administrador dentro de Android.

Usa un sistema vacío separado y sin red para el ensayo. No reutilices el identificador de un disco privado con otra base. La web actual conserva su catálogo y sus teléfonos. Una versión nueva exige verificar la base y el catálogo, el arranque en limpio y la compatibilidad con los teléfonos anteriores antes de habilitarla.

## Qué recibió una aplicación de Android

Se prepararon perfiles vacíos de Chromium 156 sin acceso al GPS del equipo, sin internet para Android y sin una instalación previa. El sistema fue Android 16 ARM64 en WebAssembly con cuatro CPU virtuales, 16 GiB de RAM y gráficos por software. El control de origen usó la imagen sin cambios de la web. El otro control recompiló el mismo servicio de origen con las herramientas del experimento. Las dos recompilaciones se realizaron con los mismos ajustes. La huella SHA-256 del archivo C++ generado que se ensayó es `1de114f714d884d0e51a13d1a89879f46912210b3033ea9d76b21b749bd6cfc5`.

Un lector de prueba pidió posiciones de `LocationManager.GPS_PROVIDER` con distancia mínima cero y sin usar la última posición almacenada. Se le dio permiso solo en esos sistemas de prueba. Este lector no emite ubicaciones. En cada entrega se anotaron el reloj de Android de la posición, el de la llamada, las coordenadas, la velocidad y el rumbo. Se cotejaron con el envío original en orden, con ocho decimales para las coordenadas y dos para la velocidad en m/s y los grados. Se aceptó una centésima de margen en estos dos últimos valores por la conversión al tipo `float`. Cada posición distinta cuenta una vez.

### Ruta de Valencia a 36 km/h

Se llamó a `valencia` de `ruta.mjs` cada 20 ms de reloj real, durante 14 s por tramo, con una marca de parada antes y otra después. El dibujo del juego estuvo desactivado. Se reinició el proceso del lector entre tramos. La tasa divide las posiciones distintas leídas por la duración real del envío. La última columna muestra el percentil 95 de los intervalos entre las llamadas con posiciones distintas.

| Receptor | Intervalo pedido | Enviadas | Leídas | Distintas por segundo | Pausa p95 |
|---|---:|---:|---:|---:|---:|
| Imagen publicada, arranque 1 | 0 ms | 699 | 14 | 1,00 | 1017 ms |
| Imagen publicada, arranque 2 | 0 ms | 698 | 14 | 1,00 | 1042 ms |
| Original recompilado | 0 ms | 697 | 14 | 1,00 | 1020 ms |
| Cambio, tramo 1 | 0 ms | 688 | 672 | 48,00 | 37 ms |
| Cambio, tramo 2 | 0 ms | 700 | 697 | 49,78 | 25 ms |
| Cambio, tramo 3 | 100 ms | 700 | 140 | 10,00 | 105 ms |
| Cambio, tramo 4 | 1000 ms | 700 | 14 | 1,00 | 1004 ms |
| Segundo ensayo, tramo 1 | 0 ms | 700 | 696 | 49,71 | 27 ms |
| Segundo ensayo, tramo 2 | 0 ms | 700 | 694 | 49,57 | 25 ms |
| Segundo ensayo, tramo 3 | 33 ms | 700 | 417 | 29,78 | 40 ms |
| Segundo ensayo, tramo 4 | 100 ms | 699 | 139 | 9,93 | 111 ms |
| Segundo ensayo, tramo 5 | 1000 ms | 700 | 14 | 1,00 | 1014 ms |

El percentil 95 no es un máximo. El mayor intervalo entre lecturas de los dos primeros tramos con el cambio fue de 171 ms en el primero y 130 ms en el segundo.

En una repetición intermedia no se pudo recuperar el registro completo del primer recorrido. El lector quedó en la pantalla de preparación y no se sabe cuántas lecturas se perdieron. No se asignó una tasa a ese intento. Para el segundo ensayo completo se dejó tiempo adicional a Android para terminar de configurar la actividad. Se exigió que la última instancia del lector estuviera preparada antes de mover el coche y que existiera una única señal final de cada tramo. No hubo que modificar el receptor.

### Al cerrar y reabrir el lector

En los tres controles originales, al iniciar el segundo tramo el lector no recibió la posición de preparación en los 65 s de espera. No se asignó una tasa a tramos que no llegaron a empezar. En el control recompilado, Android pasó de un intervalo de 0 ms a otro de 30 minutos, desactivó el proveedor y volvió a pedir 0 ms. Al agotar la espera, el proveedor llevaba 65 s activo y su intervalo figuraba en 0 ms.

En el [bucle original](https://github.com/codefather-labs/android-wasm/blob/ce3e70178dfe6d064a462acf9ac002191ee35c6b/hal/kwgnss/gnss.cpp#L113-L123) la condición para terminar la espera antes de tiempo solo comprueba el cierre del servicio. Una nueva petición puede quedar a la espera del plazo anterior. Con el cambio se vuelve a evaluar el estado al recibir una notificación. En el paso del primer tramo al segundo se observó la misma secuencia de 30 minutos, apagado y vuelta a 0 ms, seguida de las 697 posiciones. En el segundo ensayo completo se volvió a registrar la misma transición y se obtuvieron 694 posiciones al reabrir el lector. Es una reproducción con un lector propio. No se midió una espera completa de 30 minutos ni se atribuye el fallo a Waze.

### Posiciones del coche

Se tomó como referencia el circuito de `4f10b09` con 12 vehículos, gráficos de calidad baja y WebGL 2 sobre Mesa llvmpipe. El lector solicitó un intervalo de 0 ms. Se usaron el coche y la conversión geográfica del juego, el canal de mensajes del móvil y el receptor modificado. [El reloj opcional de la conducción](CONDUCCION.md) distribuye los pasos del coche mientras se espera al dibujo siguiente. No se generaron posiciones por interpolación.

Con el dibujo de la carretera en pausa se aislaron el coche y el receptor. En los tramos de unos 7,5 s, a 60 llamadas programadas por segundo llegaron 374 posiciones de 375, unas 49,62 por segundo. A 10 llamadas por segundo llegaron 75 de 75, unas 10,00 por segundo. A 10 llamadas programadas con el reloj intermedio llegaron 383 de 384, unas 51,02 por segundo. El juego avanzó 7,42 s de simulación en este último tramo.


Al iniciar el dibujo con el lector en pantalla se detectaron paradas largas que el primer método de medición confundía con el final del tramo. En otra tentativa de arranque del 3D no entró ninguna muestra en el canal durante los 9,6 s previstos. No se utilizaron esos dos intentos para calcular las tasas. Se añadió una marca explícita de fin fuera del circuito, distinta de una simple detención. En el ensayo siguiente, con el lector independiente, se contaron también las pausas de los gráficos.

### Con Waze abierto y el lector independiente

Se repitió la prueba en una pestaña de laboratorio con Waze 5.30.5.0, versión 1030763, y la corrección del material de la pintura de la rama `parpadeos`. Se preparó el circuito durante 18 fotogramas antes del arranque de Android. Se inició el lector propio con un servicio de ubicación en primer plano en el mismo Android desechable y se abrió Waze. Se comprobó el foco de la ventana de Waze antes y después de cada tramo. No se concedió ubicación a Waze en este ensayo. Se mantuvo la pantalla que explica el permiso de ubicación y no se aceptaron condiciones ni se abrió una cuenta.

El lector permaneció suscrito durante las ocho mediciones. La aplicación observadora recibe posiciones de Android aunque esté abierta otra actividad. Las cifras corresponden a su solicitud individual. No miden lo que procesa Waze ni la frecuencia a la que dibuja. El Android de laboratorio no tenía conexión a internet.

| Ensayo | Tiempo real | Tiempo de juego | Distintas del coche | Leídas distintas | Por segundo real |
|---|---:|---:|---:|---:|---:|
| 10 llamadas/s y reloj | 10,91 s | 10,75 s | 557 | 554 | 50,78 |
| 10 llamadas/s | 10,90 s | 10,90 s | 109 | 109 | 10,00 |
| 5 llamadas/s y reparto espaciado | 11,01 s | 5,50 s | 593 | 593 | 53,86 |
| 5 llamadas/s y reloj | 11,01 s | 5,50 s | 330 | 330 | 29,98 |
| 10 llamadas/s, reloj y plano del coche visible | 10,91 s | 10,67 s | 545 | 544 | 49,87 |
| 3D y reloj | 11,11 s | 2,62 s | 48 | 48 | 4,32 |
| 3D normal | 11,10 s | 3,08 s | 31 | 31 | 2,79 |
| 3D y reparto espaciado | 11,07 s | 2,76 s | 63 | 63 | 5,69 |

Los cinco primeros tramos dejaron el dibujo 3D en pausa. El plano del coche completó 573 dibujos en 10,91 s (52,53 por segundo). El plano y la app de Android son instrumentos distintos. En los tres últimos tramos se activaron el dibujo 3D, las cámaras y el panel con la cadencia real del navegador. La carretera se dibujó entre 2,88 y 3,60 veces por segundo. Hubo intervalos de más de un segundo entre lecturas nuevas. La frecuencia de las posiciones del coche ya era baja antes de llegar al receptor. El reparto espaciado ensayado distribuye los mismos pasos de la física entre presentaciones lentas, sin aumentar el tiempo máximo del juego por presentación.

Son tramos cortos en una máquina virtual sin GPU dedicada. No se ha comprobado el rendimiento de una RTX 3070, la navegación con internet ni 30 FPS de Waze. Tampoco se alcanzaron 30 posiciones nuevas por segundo en el circuito con el dibujo 3D activo en esta máquina.

## Licencia

[Android on WebAssembly by codefather.dev](https://codefather.dev). La adaptación del receptor conserva la [AGPL 3.0](AGPL-3.0.txt) y la [atribución adicional](LICENSE-ATTRIBUTION.md) del proyecto de Vladislav Benkovskiy. El crédito enlazado debe estar visible durante el arranque y mientras se muestre el dispositivo. Si se ofrece una versión modificada se debe facilitar también su fuente correspondiente.
