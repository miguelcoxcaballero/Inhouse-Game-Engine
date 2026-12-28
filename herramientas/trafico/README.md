# Flota de tráfico

Consulta [los recuentos de triángulos y los resultados de las pruebas](MEDIDAS.md).

## Abrir el estudio y conducir

Desde la raíz del repositorio en Windows 11, ejecuta en PowerShell

```powershell
py -3 herramientas/trafico/probar.py
```

En Linux y macOS se puede usar `python3` en lugar de `py -3`. Este servidor de pruebas escucha solo en el equipo local. Al servir `src/trafico.js`, sustituye su importación de `cars.js` por la de `flota.js` en memoria. Los archivos del simulador permanecen intactos. Se puede cambiar el puerto con `--puerto 8124`.

| Página | Para qué sirve |
| --- | --- |
| [Estudio](http://127.0.0.1:8123/flota.html) | Inspeccionar ocho vehículos, cambiar pintura, probar luces, girar ruedas y elegir cualquiera de los tres niveles |
| [Simulador](http://127.0.0.1:8123/) | Conducir con los modelos de esta rama al usar `probar.py` |
| [Detector](http://127.0.0.1:8123/herramientas/trafico/medir.html) | Medir los dos conjuntos con el detector original del piloto y descargar los pares en JSON |
| [Rendimiento](http://127.0.0.1:8123/herramientas/trafico/rendimiento.html) | Medir los fotogramas del simulador con la configuración elegida |

Las páginas son estáticas. También sirven con `py -3 -m http.server 8123 --bind 127.0.0.1`. En ese caso el simulador conserva la flota original. El estudio y la comparación del detector funcionan con ambos servidores. Añade `?gl` para forzar WebGL2. La selección automática prefiere WebGPU y muestra qué motor se ha activado.

En el estudio, arrastra para girar y usa la rueda del ratón o dos dedos para acercarte. Las flechas del teclado recorren la lista. Para apagar un intermitente pulsa otra vez su botón. El camión tiene un ajuste de articulación. Un enlace como [flota.html?gl&tipo=camion&nivel=1](http://127.0.0.1:8123/flota.html?gl&tipo=camion&nivel=1) abre directamente el detalle medio de ese modelo.

## Integración en la rama del simulador

El cambio permanente que queda fuera de las rutas asignadas a esta rama es una línea de `src/trafico.js`.

```diff
-import { Fleet, SPECS, randomPaint } from './cars.js';
+import { Fleet, SPECS, randomPaint } from './flota.js';
```

La distribución `TIPOS` de esa versión del simulador asigna peso a siete clases. El compacto se puede instanciar y probar en el estudio y en el detector. Para verlo también en el tráfico aleatorio habría que darle peso en esa lista. El modelo del jugador y la física del piloto son independientes de esta sustitución.

La rama parte de `5a0be41`. Las primeras mediciones se hicieron en `d0000e2`. Una comparación de fuentes con `2eeaa22` confirma que se mantienen el import y las llamadas a `Fleet`, las cotas, la cámara, el detector y sus pesos. Cambian parte del trazado, la escena y la lógica de incorporación. El modo opcional `?mapa=es` de esa revisión utiliza `traficoNulo` en `src/mapa/modo.js`. Activar tráfico en ese mapa requeriría trabajo adicional en la rama del simulador. Las pruebas aquí corresponden al recorrido normal de la revisión de partida.

### Contrato de Fleet

El módulo espera a que se carguen los ocho GLB y el atlas compartido antes de resolver el import. A partir de ahí el constructor y las actualizaciones de instancias son síncronos.

```js
import { Fleet } from './src/flota.js';

const flota = new Fleet('compacto', 16).addTo(escena);
flota.set(0, matriz, rodadura, direccion, freno, izq, der, faros);
flota.setColor(0, color, vehiculo);
flota.count(1);
flota.commit();
```

- Las distancias están en metros y los ángulos en radianes. El origen se encuentra en el suelo. X positivo apunta a la izquierda del conductor, Y hacia arriba y Z hacia delante.
- `color` es un `THREE.Color`. Conviene conservar el mismo objeto `vehiculo` como clave para que la matrícula y el historial de giro acompañen al vehículo cuando cambie de lote. El atlas contiene 128 matrículas sintéticas y las reutiliza al agotarse.
- Los cuatro estados de luces admiten valores entre 0 y 1. El simulador decide cuándo parpadean. La flota usa superficies emisivas. Los focos que proyectan haces en el suelo son exclusivos del estudio.
- La novena entrada de `set` admite la matriz de suspensión. La décima permite fijar, opcionalmente, el ángulo del semirremolque. Si el simulador pasa cero en la dirección, se estima el giro por curvatura de la trayectoria. El semirremolque pivota al pasar una curva. Su articulación es visual y conserva la caja de colisión del simulador.
- Se aceptan las opciones originales `ego`, `size` y `bajo`. Las mallas y el atlas ya vienen horneados. `bajo` fija el nivel inicial de un lote lejano hasta disponer de cámara. `nivel` permite fijar 0, 1 o 2 y vuelve al modo automático con `null`.
- En la cámara principal, el cambio de nivel está a 21 y 90 m para turismos, y a 31 y 132 m para furgoneta, autobús y tráiler. Se agrupan las instancias por modelo y nivel. Cada grupo activo usa tres mallas de carrocería, cristal y ruedas, más una cuarta en el articulado. Las ruedas comparten una única geometría por modelo y nivel. El pase de sombras conserva la selección de la cámara.
- El camión mide 15,30 m con el remolque. Su origen corresponde al centro de la caja de colisión de 15,30 m. Las cotas de 5,90 m de `SPECS.camion` corresponden a la tractora.
- El estudio indica las cotas nominales de la carrocería. Los retrovisores, antenas y marcos de matrícula sobresalen de ese volumen. En el nivel lejano se simplifican la cabina y los contornos y el atlas aporta los radios de las llantas. A esa distancia cada rueda se representa con ocho o diez segmentos.

## Reproducir los recursos

Los modelos, los materiales y los dibujos del atlas se han creado aquí por código. No se han incorporado modelos, fotografías, fuentes ni texturas de terceros. La prueba usa los recursos del mundo, Three y ONNX Runtime que ya incluye el simulador.

En el equipo de generación se usaron Blender 4.3.2 y Pillow 13.0.0. Solo se necesitan para regenerar los modelos. El juego y el estudio los cargan directamente.

```powershell
py -3 -m pip install Pillow
py -3 herramientas/trafico/atlas.py
& "C:\Program Files\Blender Foundation\Blender 4.3\blender.exe" --background --threads 2 --factory-startup --python-exit-code 1 --python herramientas/trafico/generar.py -- --muestras 32
py -3 herramientas/trafico/verificar.py
```

Para regenerar una selección se puede añadir, por ejemplo, `--tipos compacto camion` después de `--muestras 32`. El exportador lee las cotas de `src/cars.js`. Construye mallas con `bpy`, utiliza las normales de Blender y hornea oclusión ambiental por vértice con una BVH y 32 rayos hemisféricos ponderados por coseno. El radio de oclusión es de 44 cm. Cada GLB contiene una escena por nivel. El recuento incluye cada rueda colocada.

El canal `_ACABADO` contiene rugosidad, metalicidad, identificador de pintura o luz y oclusión. Los materiales TSL de `src/flota.js` aplican estos datos y el atlas de 2048 × 2048. Un visor glTF genérico solo muestra materiales básicos. El estudio dibuja las ocho miniaturas con estos mismos recursos al abrir la página.

## Medir la integración

La página de rendimiento identifica la flota realmente cargada. Elige el mismo motor, resolución y calidad en ambas pruebas. Para comparar, sirve la rama en un puerto con `probar.py` y en otro con un servidor estático normal. En Windows, usa la misma pantalla y mantén la pestaña en primer plano. Una frecuencia de pantalla inferior a 60 Hz puede limitar los FPS.

La medición arranca el simulador con semilla 2026 y 46 vehículos. Solo en el marco de prueba, oculta la franja lateral del tablero y fija la escala interna en el 100 % del tamaño indicado. Espera cinco segundos de calentamiento. Después registra los tiempos al terminar cada llamada a `sim.pintar`. El resultado incluye la sincronización del navegador y la simulación entre fotogramas, sin aislar el tiempo de GPU. El JSON contiene cada intervalo para poder examinar tirones. Incluye dos recuentos del tráfico, al inicio y al final, con las mallas activas, los triángulos antes del recorte de la GPU y, en la flota nueva, los vehículos por nivel. En una pantalla de 60 Hz el presupuesto es de unos 16,67 ms por fotograma.

El botón **Comprobar instancias** verifica las matrices de carrocería y ruedas, la suspensión, la pintura, las luces, las matrículas, la quinta rueda y el reparto de los ocho modelos entre los tres niveles. Después usa la versión de `Trafico` servida en ese puerto. Ejecuta 80 pasos de calentamiento y mide 1.000 actualizaciones de `Trafico.dibujar` y la selección de nivel. La cámara avanza a 26 m/s en pasos de 1/60 s. Esta prueba aislada de CPU prescinde del renderizado, el terreno y la generación de pasos de peatones. El reloj del navegador puede redondear a cero los intervalos muy cortos.

## Repetir la comparación del piloto

La página del detector usa `src/sensores.js`, el trabajador `src/piloto/detector.js` y `recursos/modelos/vehiculos.onnx`. Para ejecutar directamente el conjunto completo de WebGL2, abre [medir.html?gl&auto](http://127.0.0.1:8123/herramientas/trafico/medir.html?gl&auto). Para una comprobación corta se puede añadir `&casos=1`, que limita el recorrido a la primera posición. Al terminar, el botón de descarga guarda los resultados de todos los pares.

- La cámara delantera observa el frontal o la trasera del objetivo a 15, 30 y 60 m. La distancia se mide sobre el eje del trazado, desde la cámara a la cara del vehículo. La imagen de 640 × 360 pasa por el preprocesado original a 512 × 288.
- Hay ocho posiciones de autovía de la semilla 2026, con pintura, carril y desplazamiento lateral predeterminados. Cada par reutiliza la cámara, la pintura efectiva, la hora del sensor y el ruido. Para centrar el volumen del camión original se compensa el desplazamiento de 4,70 m de la tractora.
- La escena incluye cielo, calzada, terreno simplificado, señales, biondas y sombra local. Se coloca un único objetivo sin otros vehículos que lo tapen. Las condiciones representan una prueba controlada de día.
- Cada par aporta un resultado por versión. Es un acierto si una caja de coche, autobús o camión del detector original tiene al menos 0,50 de intersección sobre unión con la caja nominal proyectada. Se descartan las motos. Las marcas de color se añaden después de obtener las detecciones. La prueba mide presencia de vehículo. No evalúa la clasificación exacta del tipo, los falsos positivos fuera de la zona ni el funcionamiento del piloto en tráfico denso.

Para validar la descarga, recalcular el solapamiento de las cajas y guardar un CSV por escenario, ejecuta desde la raíz

```powershell
py -3 herramientas/trafico/resumir.py "$HOME\Downloads\comparacion-flota.json" --csv pares.csv
```

La columna `escenario` del CSV y la página empiezan en 1. El índice `caso` del JSON empieza en 0. Cada fila indica el tamaño en píxeles de la caja de referencia, el color efectivo, la clase de mayor solapamiento, su confianza `p`, la IoU y el resultado binario. Cuando no hay una caja de vehículo que solape la referencia, las celdas de clase y confianza quedan vacías.
