# Pruebas opcionales para la persona que integra el móvil

El juego mantiene su URL y el móvil de la derecha. Estos módulos por sí solos no activan ningún cambio en la conducción de la web pública. Para usarlos hay que conectarlos al bucle del juego. Funcionan por separado y se pueden medir sin tocar el piloto, el APK ni el disco de Android.

## Dar paso a la pantalla de Android

Cuando el navegador dibuja la escena por CPU, dos tareas compiten por la misma gráfica de software. En un arranque con SwiftShader, WebGL tardó 23 segundos en comprobar la disponibilidad de la gráfica. La carga del segundo contexto comunicó el final a los 2.058 segundos, ya durante el cierre de la prueba.

`prioridadDeAndroid` actúa solo si el navegador identifica el motor como SwiftShader, llvmpipe, lavapipe o Basic Render. Al crear la pantalla de Android detiene el dibujo y la física de la conducción manual durante un máximo de 20 segundos. Los suelta en cuanto llega la siguiente fase. La persona puede pulsar **Reanudar**, Escape o una tecla de conducción para continuar antes. El móvil sigue disponible durante la pausa. El botón se comprobó en Chromium con siete tamaños de ventana entre 720 × 540 y 1920 × 1080.

No pide la pausa si hay una gráfica física, el piloto está activo o se muestra el GPS del coche. Cada canal nuevo tiene una sola oportunidad de pedirla. Para evitar mensajes contradictorios, el documento del móvil puede mostrar solo el tiempo transcurrido en `avance` y la pausa en `medidas`.

En una primera instalación de laboratorio con recursos locales, la pausa duró 6,82 segundos y la creación del contexto 5,11 segundos. El reloj de la física marcaba 2,232 s tanto al empezar como al finalizar la pausa. El entorno de ejecución se reinició antes de instalar Waze. Esta observación mide la creación de pantalla. No es una comparación de dos inicios completos con el mismo disco.

## Repartir los pasos del coche

En el juego actual, la física usa pasos de 1/120 s y acumula como máximo 100 ms por imagen. El segundo módulo permite calcular una parte de ese mismo tiempo mientras se espera el siguiente dibujo, en conducción manual con el móvil abierto. Si no hay una imagen nueva, el coche no sigue recorriendo la carretera a ciegas. Se detiene en el mismo límite de 100 ms. La fracción de tiempo que el juego descartaría al saturarse el límite tampoco se arrastra al cuadro siguiente.

No hay extrapolación. Cada posición enviada procede de un avance real de la física del juego. El número de llamadas a las funciones de entrada, tráfico y colisiones puede aumentar. Un cambio de volante o un choque entre dos dibujos se puede registrar antes. Antes de decidir la integración conviene comparar también en la máquina del conductor.

## Conexión en el ciclo de renderizado

Los dos imports son relativos a `src/main.js` de la revisión `4f10b09`. Crear los objetos una vez, después de calcular `S.grafica` y dentro de la condición que excluye `?paso`. Si se omite una opción, basta con dejar su variable en `null`.

```js
import { prioridadDeAndroid } from '../puente/directo/prioridad.mjs';
import { conectarReloj } from '../puente/directo/reloj.mjs';
```

```js
const ceder = prioridadDeAndroid(S, document.getElementById('vista'));
const avanzar = conectarReloj(S, ant, {
  leer: () => acum,
  vaciar: () => { acum = 0; },
});
```

Dentro de la función de `render.setAnimationLoop`, conservar el cálculo de `t` y `dt`. El siguiente fragmento sustituye únicamente a `ant = t; S.mover(dt);` antes de `S.pintar(dt)`. El resto del dibujo y las cámaras se quedan como están.

```js
ant = t;
if (ceder?.(t)) {
  avanzar?.(t, true);
  return;
}
if (avanzar) avanzar(t);
else S.mover(dt);
```

Si el juego cambia de escena sin descargar la página, llamar antes a `avanzar?.cerrar()` y `ceder?.continuar()`. Si el motor cambia la integración temporal o la duración del paso de física habrá que revisar el reparto.

## Alcance de las mediciones

Las pruebas de Node reproducen 30.000 intervalos regulares e irregulares. Coincidieron el tiempo total de simulación, el número de pasos del coche y la fracción de paso pendiente en cada presentación. También se ensayan la pestaña oculta, los mandos de conducción, el cambio al piloto y las salidas de la pausa.

Se hicieron 40 mediciones en Chromium con la física real, un receptor de mensajes que confirma cada dato y sin Android. El 3D permanecía en modo por pasos. Se pidió la actualización del juego a cinco frecuencias, con y sin reparto. Se muestran las medianas de cuatro pasadas por combinación de algo más de cinco segundos, alternando el orden. Se cuentan las coordenadas distintas que recibió el canal y las actualizaciones que confirmó el lienzo del mapa. La frecuencia de presentación del monitor puede ser menor. En conjunto llegaron 6.671 mensajes, con mediana de 0,1 ms entre la emisión y la recepción en la misma pestaña.

| Actualizaciones solicitadas por segundo | Coordenadas/s antes | Coordenadas/s con reparto | Dibujos/s del plano antes | Dibujos/s con reparto |
| ---: | ---: | ---: | ---: | ---: |
| 5 | 4,81 | 28,43 | 5,00 | 27,76 |
| 10 | 9,61 | 45,84 | 9,71 | 46,13 |
| 15 | 14,94 | 47,60 | 15,13 | 48,66 |
| 30 | 28,55 | 46,36 | 28,94 | 48,95 |
| 60 | 47,30 | 47,49 | 54,42 | 54,31 |

Hay un límite importante. Con el dibujo 3D en marcha en el circuito, calidad baja, modo simple sin hierba y SwiftShader en la misma máquina, el juego dibujó 11 veces en 30,96 segundos en el control y 10 en 30,68 segundos con el cambio. Las posiciones distintas recibidas pasaron de 7 a 18. El tiempo de física fue de 0,985 y 1,000 segundos en esas dos pasadas. El planificador no resuelve un bloqueo prolongado del renderizado. Estas pruebas no miden los FPS de Waze ni el rendimiento de una RTX 3070.
