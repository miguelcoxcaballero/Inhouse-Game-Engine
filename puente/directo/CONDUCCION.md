# Pruebas opcionales para la persona que integra el móvil

El juego mantiene su URL y el móvil de la derecha. Estos módulos por sí solos no activan ningún cambio en la conducción de la web pública. Para usarlos hay que conectarlos al bucle del juego. Funcionan por separado y se pueden medir sin tocar el piloto, el APK ni el disco de Android.

## Dar paso a la pantalla de Android

Cuando el navegador dibuja la escena por CPU, dos tareas compiten por la misma gráfica de software. En un arranque con SwiftShader, WebGL tardó 23 segundos en comprobar la disponibilidad de la gráfica. La carga del segundo contexto comunicó el final a los 2.058 segundos, ya durante el cierre de la prueba.

`prioridadDeAndroid` actúa solo si el navegador identifica el motor como SwiftShader, llvmpipe, lavapipe o Basic Render. Al crear la pantalla de Android detiene el dibujo y la física de la conducción manual durante un máximo de 20 segundos. Los suelta en cuanto llega la siguiente fase. La persona puede pulsar **Reanudar**, Escape o una tecla de conducción para continuar antes. El móvil sigue disponible durante la pausa. El botón se comprobó en Chromium con siete tamaños de ventana entre 720 × 540 y 1920 × 1080.

No pide la pausa si hay una gráfica física, el piloto está activo o se muestra el GPS del coche. Cada canal nuevo tiene una sola oportunidad de pedirla. Para evitar mensajes contradictorios, el documento del móvil puede mostrar solo el tiempo transcurrido en `avance` y la pausa en `medidas`.

En una primera instalación de laboratorio con recursos locales, la pausa duró 6,82 segundos y la creación del contexto 5,11 segundos. El reloj de la física marcaba 2,232 s tanto al empezar como al finalizar la pausa. El entorno de ejecución se reinició antes de instalar Waze. Esta observación mide la creación de pantalla. No es una comparación de dos inicios completos con el mismo disco.

## Dejar la pausa en manos del conductor

Para evitar que la pausa breve termine cuando Android todavía está arrancando, `pausaParaWaze` ofrece **Pausar juego** en la vista de la carretera. La conducción continúa hasta que el usuario pulsa el botón. Funciona con cualquier gráfica. Se excluyen el GPS del coche y el piloto. La oferta se mantiene durante la descarga y las distintas etapas de la instalación, incluso cuando hay un porcentaje de progreso.

Después de pausar, el usuario decide cuándo pulsar **Reanudar**. También puede usar Escape o los mandos de conducción si la carretera tiene el foco. Cambiar al GPS, cerrar el móvil o activar el piloto termina la pausa. El fin de la instalación, un error del teléfono o el inicio de la app mantienen la pausa. El mensaje y el botón se comprobaron en ocho tamaños entre 720 × 540 y 1920 × 1080.

### Prueba de recuperación de una instalación

El navegador ya conservaba el sistema Android y un disco con una instalación incompleta. Se abrió el juego y se eligió el paquete. Justo después de guardar una copia temporal como indica [la guía de carga](CARGA.md), se cerró el navegador antes de que arrancara Android. Al regresar, el usuario pulsó **Continuar instalación**. Esta versión de prueba combinaba la interfaz de `4f10b09` con los módulos de esta rama. Todos los componentes se sirvieron en local y se usó una sola pestaña, sin red para el Android.

- Preparación de la base ya en caché en 3,61 s. Cero solicitudes de fragmentos de Android y cero peticiones al usuario de otro archivo.
- **Pausar juego** durante el inicio de la aceleración gráfica. El logo de Waze apareció a los 277 s de continuar la instalación. Después se vio la explicación del permiso de ubicación. Desaparecieron los 91,48 MiB de la copia provisional y quedó el paquete instalado.
- Al pulsar **Reanudar**, 341,44 s después de pausar, el reloj del juego aún indicaba 1,725 s, igual que al pausar.
- En la siguiente medición con SwiftShader y el 3D activo, en 18,51 s de tiempo real el simulador avanzó 0,38 s. El observador registró solo 3 cambios de posición. De nueve lecturas del móvil, ocho indicaban pausa. En la otra, el panel y el coche coincidían en 37 km/h. La aplicación seguía en la pantalla de permisos. Ninguna de estas medidas permite deducir la fluidez de un mapa de Waze.

### Volver al mismo teléfono tras un bloqueo real

En la misma máquina se probó la versión del circuito de `4f10b09` con los cambios de esta rama, SwiftShader, pantalla de 1240 × 770, una sola pestaña y una instalación anterior de Waze 1030763.

1. Sin pausa, se detuvo el contador al iniciar la aceleración gráfica. Se probó la salida tras el aviso de espera.
2. En la siguiente apertura la pausa de prioridad duró 7,99 s. El contexto gráfico se cargó en 0,26 s después de la sonda. Sin embargo, Android se quedó más tarde con el contador en 1 min 25 s. Se probó de nuevo la salida y el teléfono volvió a mostrar **Abrir Waze**. No basta con priorizar la creación del contexto.
3. En la tercera apertura se eligió **Pausar juego** y se dejó la escena quieta. El logo de Waze apareció a los 200 s desde **Abrir Waze**. A los 30 s del logo se veía la explicación del permiso. El reloj del juego marcó 1,3544 s al pausar y conservó ese valor hasta **Reanudar**, 269,31 s después.

Se trata de aperturas sucesivas en un perfil de prueba. Los dos primeros ensayos se interrumpieron al observar el bloqueo, por lo que no se conoce su tiempo total hasta el logo. No permiten calcular un porcentaje de mejora.

## Repartir los pasos del coche

En el juego actual, la física usa pasos de 1/120 s y acumula como máximo 100 ms por imagen. El segundo módulo permite calcular una parte de ese mismo tiempo mientras se espera el siguiente dibujo, en conducción manual con el móvil abierto. Si no hay una imagen nueva, el coche no sigue recorriendo la carretera a ciegas. Se detiene en el mismo límite de 100 ms. La fracción de tiempo que el juego descartaría al saturarse el límite tampoco se arrastra al cuadro siguiente.

No hay extrapolación. Cada posición enviada procede de un avance real de la física del juego. El número de llamadas a las funciones de entrada, tráfico y colisiones puede aumentar. Un cambio de volante o un choque entre dos dibujos se puede registrar antes. Antes de decidir la integración conviene comparar también en la máquina del conductor.

## Conexión en el ciclo de renderizado

Las rutas de importación son relativas a `src/main.js` de la revisión `4f10b09`. Crear los objetos una vez, después de calcular `S.grafica` y dentro de la condición que excluye `?paso`. Si se omite una opción, basta con dejar su variable en `null`.

```js
import { pausaParaWaze } from '../puente/directo/pausa-usuario.mjs';
import { conectarReloj } from '../puente/directo/reloj.mjs';
```

```js
const avanzar = conectarReloj(S, ant, {
  leer: () => acum,
  vaciar: () => { acum = 0; },
});
const ceder = pausaParaWaze(S, document.getElementById('vista'), (pausa, t) => {
  ant = t;
  avanzar?.(t, true);
});
```

Si se quiere ensayar en su lugar la breve pausa automática al iniciar la gráfica por software, hay que importar `prioridadDeAndroid` desde `../puente/directo/prioridad.mjs` y cambiar `pausaParaWaze` por `prioridadDeAndroid` al crear `ceder`. Se elige una sola modalidad de pausa.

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

## Medición con las dos cámaras y Waze en primer plano

La [prueba de las cámaras con WebGL por software](CAMARAS.md) muestra cómo distribuir los pasos al bajar la cadencia y qué se pierde al actualizar el cuadro de instrumentos entre imágenes de la carretera. Incluye la frecuencia de posiciones distintas que recibió un lector independiente dentro de Android.
