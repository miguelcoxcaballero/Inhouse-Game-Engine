# GPS mientras WebGL termina las cámaras

La prueba mantiene el juego y el móvil en una sola página. Es una opción de integración para [la conducción manual](CONDUCCION.md) con WebGL por software. El usuario de la web no instala nada. Estos archivos solo cambian la conducción cuando se conectan al bucle. La frecuencia que llega a Android depende también del [receptor del sistema](RECEPTOR.md).

## En la web pública

En [el móvil del juego](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) se puede marcar **Priorizar el GPS** al conducir a mano. De inicio está desactivado. La prueba original de esta rama y la versión de la web tienen ajustes distintos.

- La web reparte los pasos en conducción manual cuando el móvil está visible, con el GPS del coche o el canal de Android activos. Con gráfica física el plazo de reparto se queda en 100 ms y se mantienen las cámaras normales. Solo en WebGL por software reconocido se usa el reparto de hasta 335 ms y un turno de tablero a los 285 ms. El ejemplo de laboratorio de esta rama usaba 200 ms.
- Al ocultar el móvil, parar el juego, activar el piloto o cambiar de pestaña del navegador, se detiene el intervalo extra. En la vista de mapa ampliado también se detiene. Esa vista dibuja el GPS y deja la carretera 3D y sus cámaras en pausa hasta volver.
- En la pestaña Waze el contador muestra envíos del simulador al móvil. En la pestaña GPS cuenta dibujos completados por el mapa. El compositor del navegador puede mostrar menos imágenes y la aplicación puede leer menos posiciones.

En cuatro recorridos de 15 segundos con el GPS lateral y el circuito, la mediana de posiciones distintas por segundo pasó de 1,87 a 26,14. La mediana de dibujos de la carretera pasó de 1,87 a 1,33 por segundo. El compositor de Chromium pasó de 2,40 a 3,96 presentaciones por segundo. El experimento usó WebGL por software con las cámaras originales. [Pruebas con Waze en la página pública](../PRUEBAS.md).

## Por qué esperar puede ayudar

Una lectura asíncrona de una cámara acaba copiando los píxeles desde WebGL. Si ya hay trabajo nuevo en la cola, `getBufferSubData` puede detener JavaScript mucho tiempo. En una pasada del circuito de 17 s, 28 copias ocuparon 10.888 ms del hilo de la página en total. La más larga duró 673 ms. Durante esos huecos la página tampoco puede enviar posiciones del GPS.

`coordinarCamaras` deja una marca tras el dibujo de la carretera y las cámaras. En cada cuadro del navegador comprueba si la gráfica llegó a la marca, con tiempo de espera cero. Cuando puede continuar deja terminar los demás callbacks de ese cuadro antes de llamar al dibujo siguiente. En la pasada con reparto de 242 ms y tablero, 39 copias ocuparon 42 ms en total. La más larga duró 11 ms. Estas dos pasadas se midieron sin la máquina virtual de Android.

El plazo para esperar a la gráfica es 1,2 s. Un error de la marca devuelve el control al bucle normal. No se modifica la resolución, el contenido ni el orden de las cámaras. La escena no espera esta marca si el piloto está activo o si el móvil no se usa. WebGPU, una RTX y una gráfica sin identificar conservan el bucle de siempre.

## Dos decisiones independientes

1. **Reparto de pasos.** `conectarReloj` usa 100 ms si no se elige un plazo. Con `reparto: 335` puede distribuir los mismos doce pasos de física durante más tiempo real, según la cadencia reciente. El dibujo recoge lo que falte al llegar, aunque llegue antes de lo esperado. El tope sigue siendo 100 ms de física por imagen de la carretera. Un ensayo con 96.000 intervalos, tres límites y tiempos variables verificó el número de pasos, el tiempo acumulado y la fracción de paso pendiente.
2. **Tablero intermedio, desactivado por defecto.** Si tras unos 200 ms la carretera sigue pendiente, se puede actualizar el estado del coche y el velocímetro una vez más. No se repite en un bloqueo. Se descarta si se ejecutaría a los 600 ms o después. Permite otro periodo de 100 ms de física. A 36 km/h se llegó a avanzar 2,02 m entre dibujos de la carretera, frente a 1,01 m sin este turno. Tiene un coste visible en la continuidad del movimiento.

Recomiendo probar primero el reparto de 335 ms sin tablero. La opción de tablero es para comparar la entrega de posiciones con el avance del coche y la respuesta a los mandos. No conviene encenderla automáticamente.

## Conexión en el prototipo original

El ejemplo usa los nombres de `src/main.js` en la revisión `4f10b09`. Añadir las importaciones al principio del módulo.

```js
import { coordinarCamaras, graficaPorSoftware } from '../puente/directo/camaras.mjs';
import { conectarReloj } from '../puente/directo/reloj.mjs';
import { pausaParaWaze } from '../puente/directo/pausa-usuario.mjs';
```

Después de calcular `S.grafica`, sustituir el contenedor de `render.setAnimationLoop` por el siguiente. Copiar en el lugar indicado el final del dibujo actual, desde `S.pintar(dt)` hasta las estadísticas de FPS incluidas. Usar una única instancia de cada módulo. Si no se quiere ofrecer la pausa, basta con dejar `ceder` en `null`.

```js
if (!q.has('paso')) {
  const lento = graficaPorSoftware(S);
  const conTablero = false;
  const avanzar = lento ? conectarReloj(S, ant, {
    leer: () => acum,
    vaciar: () => { acum = 0; },
  }, { reparto: 335 }) : null;
  const ceder = lento ? pausaParaWaze(S, document.getElementById('vista'), (pausa, t) => {
    ant = t;
    avanzar(t, true);
  }) : null;
  function dibujo() {
    const t = performance.now(), dt = Math.min((t - ant) / 1000, .1);
    ant = t;
    if (ceder?.(t)) {
      avanzar?.(t, true);
      return;
    }
    if (avanzar) avanzar(t);
    else S.mover(dt);
    // Conservar aquí el dibujo original desde S.pintar(dt) hasta el final.
  }
  const tablero = conTablero && avanzar ? t => {
    if (ceder?.(t)) {
      avanzar(t, true);
      return;
    }
    avanzar(t);
    S.ui.estado(S, S.pue.est);
  } : null;
  const ciclo = coordinarCamaras(S, dibujo, { tablero });
  render.setAnimationLoop(ciclo ?? dibujo);
}
```

Al desmontar una escena sin recargar la página, detener el bucle con `render.setAnimationLoop(null)`, liberar `ciclo?.cerrar()`, llamar a `ceder?.continuar(performance.now())` y cerrar `avanzar?.cerrar()` en el mismo ámbito.

## Prueba con Android y Waze abiertos

Se usaron Chromium 156, llvmpipe, cuatro CPU virtuales, 16 GiB de RAM y recursos locales. El circuito tenía 12 vehículos, calidad baja, sin sombras, antialias ni hierba. La prueba arrancó con Waze 1030763 en la pantalla de explicación del permiso. El Android desechable estaba sin red y solo recibió ubicaciones del coche simulado. No se alteró la aplicación.

Un lector independiente de Android solicitó el proveedor GPS cada vez que hubiera un dato nuevo. Se cotejaron las coordenadas, la velocidad, el rumbo y el orden con la salida del juego. En todos los tramos se usó el receptor de prueba y la misma instalación. La fila de referencia conserva el bucle de dibujo original. Cada tramo duró entre 15,37 y 15,70 s de reloj real, con arranque del coche a unos 36 km/h. Los segundos se cuentan en ventanas completas consecutivas, sin solapar.

| Bucle de la carretera | Distintas recibidas / emitidas | Posiciones/s | Segundos con al menos 30 | Intervalo p95 | Máximo | Dibujos 3D/s |
|---|---:|---:|---:|---:|---:|---:|
| 242 ms, tablero, pasada 1 | 442 / 473 | 28,60 | 8 de 15 | 143 ms | 633 ms | 1,62 |
| 335 ms, sin tablero | 374 / 380 | 23,86 | 3 de 15 | 168 ms | 476 ms | 2,36 |
| 335 ms, tablero, pasada 1 | 534 / 544 | 34,74 | 15 de 15 | 55 ms | 315 ms | 1,89 |
| Referencia | 35 / 35 | 2,23 | 0 de 15 | 1440 ms | 1446 ms | 3,06 |
| 335 ms, tablero y plano del coche visible | 547 / 553 | 34,84 | 14 de 15 | 62 ms | 312 ms | 1,85 |
| 242 ms, tablero, pasada 2 | 493 / 512 | 31,89 | 9 de 15 | 125 ms | 472 ms | 1,75 |
| 335 ms, tablero, pasada 2 | 509 / 525 | 32,70 | 11 de 15 | 87 ms | 393 ms | 1,80 |

En la pasada de referencia el juego avanzó 3,55 s en 15,69 s reales. Con 335 ms y tablero avanzó 5,61 y 5,40 s en 15,37 y 15,56 s. Hubo lecturas completas de ambas cámaras en todos los tramos y una pendiente en cada corte. La simulación sigue funcionando a cámara lenta en este equipo.

Con el plano del coche visible se registraron 34,02 actualizaciones del plano por segundo. En una medición aparte sin Android, el plano se actualizó 44,63 veces por segundo y Chromium solo registró 6,71 presentaciones por segundo de toda la pestaña en `Display::DrawAndSwap`. Las medias del GPS no garantizan ni 30 imágenes visibles por segundo ni 30 lecturas por segundo dentro de Waze. Falta medir el mapa de la app con permisos y conexión, y la escena en la gráfica real del conductor.

## Comprobaciones desde la carpeta puente

```sh
node --test pruebas/camaras.test.mjs pruebas/reloj.test.mjs
python pruebas/camaras.py
python pruebas/camaras.py --mesa
```

Para las dos últimas se necesita Playwright con Chromium. `CHROMIUM` permite indicar un ejecutable del sistema. La segunda variante requiere Mesa con llvmpipe en Linux. En ambas se comprobaron 64 lecturas de WebGL de 640 × 360 píxeles, 58.982.400 bytes por motor, con los valores esperados y sin errores. Es una comprobación independiente de la comparación del circuito.
