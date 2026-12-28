# Simulador de conducción con visión

Simulador en el navegador con un piloto que conduce mirando. El coche es un Renault Megane Classic 1.6 16V RXE de 1999.

**Probar:** https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/ (Chrome o Edge en un ordenador)

Rama independiente: no comparte historial con `main`, donde está el motor Forja.

## Abrir en local

`python3 -m http.server 8123` y después `http://localhost:8123`. No hay que compilar nada.

| Parámetro | Para qué |
| --- | --- |
| `?semilla=21` | Otra carretera y otro tráfico |
| `?calidad=baja`, `media`, `alta`, `ultra` | Nivel gráfico (también con K) |
| `?s=.56` | Punto de salida, de 0 a 1 en la vuelta |
| `?movil` | Abre con el móvil a la derecha (también con M; se recuerda) |
| `?puente=8765` | Móvil por el programa puente de Windows, en ese puerto |
| `?movil=gps` | Abre el móvil en el GPS del coche |
| `?gl` | Fuerza WebGL2 en lugar de WebGPU |
| `?mapa=es&lat=40.4968&lon=-3.6460` | España real, empezando en esas coordenadas |
| `?op=1` | Con la segunda opinión de openpilot (apagada mientras se corrige) |
| `?carril=1` | Sale en el carril izquierdo |
| `?medir` | Recorrido automático que mide FPS y qué parte del dibujo cuesta más |

Tramos: autovía hasta 0,40; convencional hasta 0,50; avenida hasta 0,60; calle hasta 0,70; puerto de montaña hasta el final.

### Mapa real de España

Se abre con **J** o con el botón «Conducir por España»: hay 57 lugares en la lista y también acepta coordenadas. Las calles, los edificios y la altitud se descargan por zonas alrededor del coche. Hay tráfico (`src/mapa/trafico.js`). El piloto se activa donde ve las dos líneas del carril: autovías, nacionales y calles con marcas. En calles sin líneas se niega, y si las líneas se acaban en marcha avisa («Toma el control»). No elige ruta en los cruces ni entiende los semáforos.

El trazado, los sentidos, los puentes y los túneles vienen de OpenStreetMap. El número de carriles es el de OpenStreetMap donde está anotado (`recursos/carriles/`, 630.618 vías); en el resto, y siempre en las anchuras, las marcas y las pendientes máximas, es una estimación por tipo de vía (`CLASES` en `src/mapa/grafo.js`), porque las teselas no los traen. Las alturas de puentes y túneles se calculan: OpenStreetMap solo dice qué vía pasa por encima.

Los carteles usan la referencia de la vía, el número de salida y las poblaciones que hay en las teselas. El destino es la población que se encuentra siguiendo la vía y la distancia se mide sobre su traza. Los límites son los genéricos de cada tipo de vía, no los reales de cada tramo. Un ramal sin número en OpenStreetMap no lleva cartel de salida.

Los pasos de peatones, los cedas, los stops y sus líneas también son estimados, según el tipo de vía y la forma del cruce (`src/mapa/pasos.js`): OpenStreetMap los tiene, pero estas teselas no los traen. Las señales verticales salen del catálogo `src/mundo/senales-es.js`.

La vegetación sale del uso del suelo y del LiDAR del IGN, que dice dónde hay copas; la especie se elige por región (`deCalle` en `src/mapa/plantas.js`). El estilo de los edificios también va por región (`src/mapa/zonas-edificios.js`): las fachadas no son las reales. Si OpenStreetMap no da la altura, se mide en el LiDAR de superficies, con un error de cerca de una planta. Los edificios que le faltan se piden a Overture. Si alguno de esos servidores no contesta, el mapa se carga sin ese dato.

Los nombres de los comercios son los de OpenStreetMap. El mobiliario usa las posiciones de OpenStreetMap donde las hay y el resto se reparte. Los semáforos, las medianas y los coches aparcados se deducen de la forma de la calle. La edad del asfalto y el desgaste de la pintura cambian por vía y por tramo, y son inventados. El tráfico puede usar `sim.mapa.red.carriles` (`src/mapa/carriles.js`): carriles paralelos con su sentido, tramo siguiente y salidas en cada nudo.

## Controles

| Tecla | Acción |
| --- | --- |
| W, S | Acelerar; frenar y marcha atrás |
| A, D | Girar |
| Espacio | Freno de mano |
| V, C, ratón | Cambiar de cámara, mirar atrás, mover la vista |
| 3 | Cámara 360: el suelo visto desde arriba, montado solo con las dos cámaras del coche y lo que han ido viendo |
| ← → | Intermitentes. Con el piloto activo, piden cambio de carril |
| ↓ dos veces | Activar o desactivar el piloto |
| ↑ / ↓ con el piloto activo | Subir o bajar la velocidad fijada de 5 en 5 km/h |
| H, E, R | Luces, claxon, recolocar el coche |
| G | Cambio automático o manual |
| Z, X en manual | Bajar y subir de marcha (R, punto muerto, 1 a 5) |
| L, N | Limpiaparabrisas (parado, lento, rápido), antiniebla |
| O | Cambiar la hora del día |
| K, P, Tab | Calidad, comparar percepción y realidad, ocultar la pantalla lateral |
| M | Mostrar u ocultar el móvil |
| J | Elegir dónde conducir: una ciudad, unas coordenadas o el circuito |

Frenar o girar desactiva el piloto. Acelerar lo anula mientras se mantiene.

## Mandos del coche

Con la cámara interior (V) se ve moverse todo: volante, palanca, pedales, freno de mano, palancas de la columna y cuadro.

- **Volante:** 16,5 vueltas del aro por cada vuelta de rueda.
- **Velocímetro:** marca un 3 % más que la velocidad de las ruedas, como los de serie. Va de 0 a 240 y sus ángulos salen de una foto del cuadro real.
- **Cuadro:** cuentavueltas, combustible, temperatura, testigos y pantalla con total y parcial, que de vez en cuando enseña el consumo. Al arrancar se encienden los testigos unos segundos. Las luces lo iluminan en naranja.
- **Espejos:** los tres reflejan la carretera y el tráfico. Solo se dibujan en la cámara interior, uno por fotograma, y sin recalcular sombras. `?sin=espejos` los quita.
- **Intermitente:** vuelve solo al enderezar tras un giro.
- **Cambio manual:** el embrague es automático y el motor corta a 6400 rpm. No deja reducir si se pasaría de 6200, ni meter marcha atrás en movimiento. Desde punto muerto en marcha entra la primera marcha que no se pase de vueltas. El piloto usa siempre el automático.

Las piezas se modelan en `herramientas/megane/mandos.py` (Python con `bpy`), que genera `recursos/modelos/megane/mandos.glb`.

## Móvil con la app real

La pantalla derecha (tecla M) ejecuta Android y la app real de Waze dentro de la página, en Chrome o Edge de escritorio, sin instalar nada (`puente/directo/publico.mjs`).

- **Un solo botón:** «Cargar Waze» pide tu APK (APK, APKM o XAPK) y hace lo demás: comprueba el archivo, baja Android 16 (unos 840 MB, solo la primera vez, de la rama `android-base` de este repositorio), lo guarda en el navegador y abre Waze. Si se corta, al pulsar otra vez sigue por donde iba. Tu APK no se sube a ningún sitio.
- **Internet:** una página no puede abrir conexiones de red normales, así que hace falta un relevo. `puente/rele/` lo prepara para una cuenta gratuita de Cloudflare y su dirección se pone en `puente/directo/rele.mjs`. Mientras esté vacía, ese Android no tiene red. Waze se abre, pero no carga su mapa ni sus rutas. La pestaña «GPS del coche» enseña aparte la posición y las vías del simulador; no es Waze.
- **Memoria:** unos 3,3 GB entre el juego y Android al empezar a arrancar. El arranque tarda varios minutos.

- **Puente (opcional, `?puente=8765`):** programa aparte que corre en el mismo ordenador y escucha en `ws://127.0.0.1:8765`. Está en `puente/`, con sus instrucciones; el encargo y el protocolo, en `PROMPT-WAZE.md`. El panel ofrece un ZIP con esa carpeta (`descargas/puente-waze.zip`, se rehace con `python herramientas/zip-puente.py`). `navegador.cmd` abre Waze sin modificar dentro de Android en otra pestaña. El archivo de Waze lo pone cada uno: aquí no se distribuye. La carga del mapa y la navegación de Waze en Windows están sin comprobar.
- **Qué manda el simulador:** posición, velocidad y rumbo a 10 Hz, toques, Atrás, Inicio y texto (se envía con Intro).
- **Conexión:** solo se intenta con el móvil a la vista. Reintenta a los 1, 2, 4, 8, 15 y 30 s; «Reintentar» lo hace al momento. El navegador anota un error por cada intento fallido y puede pedir permiso para la red local.
- **Dónde está el coche:** `src/geo.js` coloca el mundo del simulador en Valencia (39.4699, -0.3763), con x al este y z al sur. En el circuito la carretera es inventada y no coincide con las calles de Waze. En el mapa de España la posición es la real.
- **Piloto:** no recibe nada de esto.

## Qué ve el piloto

Solo recibe la imagen delantera, la trasera (640×360) y un GPS a 10 Hz con ruido, deriva y retardo. Corre en otro hilo y todo entra por `src/puente.js`. `node pruebas/aislamiento.mjs` falla si algún módulo de `src/piloto/` importa algo del mundo o recibe otro mensaje.

- **Carril:** crestas claras en los píxeles, ajuste conjunto de las dos líneas y seguimiento con cabeceo y cambio de rasante. Distingue líneas continuas y discontinuas.
- **Red de carril:** si el detector no ve el carril, una red pequeña (3 MB, en su propio hilo) mira la misma imagen y propone dónde buscar. El detector tiene que encontrar pintura en las dos líneas; si no, no hay carril. No opina en los cambios de carril. `?red=0` la quita, y si el archivo no se descarga todo sigue igual.
- **Vehículos:** detector YOLOX-nano ejecutado en el navegador sobre la imagen. La cámara delantera tiene 1280×720 píxeles y se analiza dos veces: entera a la mitad y, a la vez, su centro sin reducir, para los coches lejanos (`src/piloto/fino.js`; se mide con `pruebas/lejos.cjs`). No hay máscaras ni posiciones del simulador. La distancia sale de la base, la anchura y la altura de la caja. Una sombra pintada en el suelo no asoma por encima del horizonte y, medida como coche, sale demasiado baja: por ella no se frena.
- **Segunda opinión (openpilot):** el modelo de conducción de openpilot (comma.ai, MIT, 70 MB) mira la misma cámara delantera en su propio hilo. Si no ve a nadie delante, un objeto nuevo, dudoso o plano, como una sombra, no hace frenar. No recibe nada más: ni velocidad ni radar. Usa WebGPU a 10 Hz y, si no hay, WASM a 5 Hz; en equipos lentos se apaga solo. Se carga después de arrancar. **Apagada por defecto:** si openpilot no veía un coche parado y nuestro detector dudaba, el piloto no frenaba. `?op=1` la enciende; `?op=wasm` y `?op=gpu` fuerzan el motor. Detalle en `src/piloto/openpilot/`.
- **Límites:** se leen en la imagen de la señal.
- **Entorno 360:** une las dos cámaras. En los ángulos muertos los coches se estiman con su última velocidad y se dibujan de otra forma.
- **Control:** IDM y MOBIL para distancia y huecos, persecución pura para la dirección. Portados de `driver.rs` de Forja.

Es una simulación: no sirve para conducir un coche de verdad.

La cámara 360 (tecla 3, `src/camara360/`) usa lo mismo que el piloto: las dos imágenes y el GPS con ruido. Proyecta el suelo visto por cada cámara en un mapa que se mueve con el coche, y corrige el movimiento comparando imágenes seguidas. Lo que no ha visto ninguna cámara sale rayado. Lo que tiene altura, como un coche aparcado, sale estirado. Prueba: `node pruebas/camara360.mjs grabacion`.

## Poner un modelo propio del coche

Copia el archivo a `modelos/coche.glb` y escribe `["coche.glb"]` en `modelos/lista.json`.

## Pruebas

| Orden | Qué comprueba |
| --- | --- |
| `node pruebas/modulos.cjs` | No falta ningún archivo de los que cargan la página y los workers |
| `node pruebas/aislamiento.mjs` | El piloto no puede leer nada del simulador |
| `node pruebas/fisica.mjs` | 0-100, velocidad máxima, frenada y agarre |
| `node pruebas/mapa.mjs` | Mapa de España: nudos, gálibos, pendientes y recorridos en cinco zonas reales. Hoy da fallos conocidos en nudos muy enredados |
| `node pruebas/mandos.mjs` | Agujas, palanca en H, pedales, volante, intermitente, testigos, espejos y cambio manual |
| `node pruebas/trafico-mapa.mjs` | Tráfico del mapa: solapes, salidas de calzada, atascos y coste |
| `node pruebas/biondas.mjs` | Quitamiedos: onda hacia la calzada y postes detrás, en el circuito y en diez zonas |
| `node pruebas/suelo-mapa.cjs 40.4838,-3.6773` | La altura que pisa el coche coincide con la calzada, en un navegador |
| `node pruebas/lugares-mapa.cjs` | Los 57 lugares del selector cargan calzada |
| `node pruebas/movil.cjs` | Móvil contra un puente falso: GPS, toques, teclas, imágenes y reconexión |
| `node pruebas/rapida.mjs 7 .02 90 v=100 camb=20` | Decisiones del piloto con percepción sintética. `real=1` añade los fallos medidos del detector y `frena=10,6` hace frenar al coche de delante |
| `node pruebas/sombra.mjs` | No frena por la sombra propia (cajas grabadas en la A-3 con el sol bajo detrás) ni por la de un puente (M-40) y sí ve coches bajos, en cambio de rasante y con cabeceo |
| `node pruebas/bucle.cjs 7 .50 .54 v=50` | Bucle cerrado completo, con las imágenes de verdad. `graba=ruta` guarda lo que recibe el piloto para repetirlo |
| `node pruebas/bucle-mapa.cjs 40.475 -3.805 clase=9 v=100` | Bucle cerrado en el mapa de España: desvío respecto al carril real |
| `node pruebas/openpilot.mjs grabación salida.json` | Qué ve openpilot en una grabación. Con `repite.mjs … op=salida.json` se compara el piloto con y sin él |
| `node pruebas/pinta-sombras.mjs grabación salida tipo=banda` | Pinta sombras en una grabación y repite el detector |
| `node pruebas/openpilot-gpu.cjs grabación` | El hilo de openpilot en un navegador, sin el juego (`openpilot-hilo.cjs`: el hilo del piloto entero con él) |
| `node pruebas/red.cjs foto.rgba focal altura` | La red en el hilo real del piloto: con ella, sin ella y sin el archivo |
| `node pruebas/mapa-piloto.mjs nudo clase=9 n=8 T=15` | Lo mismo sin gráficos, con muchas salidas al azar por zona |

Medido el 28-12-2026 en un ordenador sin tarjeta gráfica, calidad baja, con cámaras, detector y tráfico reales del simulador (`pruebas/bucle.cjs`). Son recorridos cortos, de 5 a 20 s simulados.

| Tramo | Semilla | Error medio | Error máximo | Salidas | Golpes |
|---|---|---|---|---|---|
| Autovía, desde la salida | 7 | 0,03 m | 0,11 m | 0 | 0 |
| Autovía (WebGPU) | 5 | 0,06 m | 0,17 m | 0 | 0 |
| Convencional | 33 | 0,04 m | 0,15 m | 0 | 0 |
| Calle | 33 | 0,01 m | 0,02 m | 0 | 0 |
| Carril izquierdo que se acaba | 21 | 0,17 m | 0,34 m | 0 | 0 |
| Carril izquierdo que se acaba | 7 | 0,28 m | 0,71 m | 0 | 0 |
| De avenida a calle | 33 | 0,13 m | 0,31 m | 0 | 0 |
| Montaña | 7 | 0,11 m | 0,36 m | 0 | 0 |
| Montaña | 21 | 0,24 m | 0,89 m | 0 | 0 |

En el mapa real de España (`pruebas/bucle-mapa.cjs`, unos 8 s simulados por sitio):

| Sitio | Velocidad | Error medio | Error máximo | Salidas |
|---|---|---|---|---|
| A-7, Valencia | 88 km/h | 0,013 m | 0,03 m | 0 |
| Autovía en Lerma | 100 km/h | 0,009 m | 0,03 m | 0 |

Fallo conocido: a más de 60 m, la distancia al coche de delante puede salir mucho menor que la real y provocar una frenada innecesaria.

Los FPS en una tarjeta gráfica real están sin medir. Para medirlos, abre la página con `?medir` y copia la tabla que sale al final.

## Licencias

Mapa de España: © OpenStreetMap (ODbL), OpenMapTiles, OpenFreeMap y alturas LiDAR-PNOA, CC BY 4.0 scne.es (IGN y Mapterhorn). Texturas y modelos CC0 de Poly Haven, YOLOX-nano (Apache 2.0), modelo de conducción de openpilot (comma.ai, MIT), onnxruntime-web y three.js (MIT). Detalle en `recursos/LICENCIAS.md`.
