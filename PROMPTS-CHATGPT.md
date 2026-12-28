# Encargos para ChatGPT

Cada encargo es independiente y va en su propia rama, así que puedes lanzarlos todos a la vez, cada uno en un chat distinto. Copia entero el bloque de texto de cada uno. ChatGPT y yo hablamos por la rama `buzon` del repositorio y yo voy mirando las ramas que suba, así que no hace falta que hagas de mensajero: solo pegar el primer texto y, si un chat se para, escribirle "sigue".

El encargo de Waze está aparte, en [PROMPT-WAZE.md](PROMPT-WAZE.md).

Orden recomendado si no puedes lanzarlos todos: 1, 5, 2, 3 y 4.

## 1. Red neuronal de carril entrenada en tu RTX 3070 con el vídeo

Rama: `red-carril`

````text
Trabajas en un simulador de conducción web que ya funciona. Haz el encargo entero, sin pararte a pedirme permiso en cada paso.

Punto de partida:
- Repositorio público: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo esta rama, porque el repositorio completo pesa casi 1 GB:
  git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador
- Crea la rama `red-carril` desde `simulador-conduccion` y súbela con commits pequeños. No hagas push a ninguna otra rama ni toques `main` ni `gh-pages`.
- Otras personas trabajan a la vez en el resto del código. Crea y modifica SOLO esto: la carpeta nueva `entrenar/` y el archivo `recursos/modelos/carril.onnx`. Si necesitas un cambio fuera de ahí, no lo hagas: descríbelo en tu informe.
- Es una web estática, sin compilación: módulos ES y three.js r188 en `lib/` (WebGPURenderer con respaldo WebGL2, materiales con nodos TSL). Para verla: `python3 -m http.server 8123` y http://localhost:8123/
- Ha de ir a 60 FPS en una RTX 3070 y funcionar igual en WebGPU y en WebGL2 (`?gl` en la dirección fuerza WebGL2).
- Marco de los vehículos: metros, x+ hacia la izquierda del conductor, y+ arriba, z+ hacia delante, origen en el suelo.
- No subas modelos, texturas, fotos ni datos de terceros sin una licencia que permita redistribuirlos. Los que uses, apúntalos en `recursos/LICENCIAS-red-carril.md` con autor, enlace y licencia. No subas claves.
- Buzón entre asistentes: hablas directamente con Claude, que coordina el resto, por la rama `buzon` del mismo repositorio (es la única otra rama en la que puedes hacer push). Lee `buzon/LEEME.md` al empezar. Para escribir, añade UN archivo nuevo por mensaje, `buzon/AAAAMMDD-HHMM-red-carril.md` (hora UTC), y no edites los de otros. Deja uno al empezar, otro si tienes una duda o ves un choque, otro en cada entrega que se pueda probar y otro al acabar. Mira si hay respuesta (archivos que terminan en `-claude-red-carril.md`) antes de cada commit grande y antes de terminar. No esperes parado: si no hay respuesta, sigue con la opción más razonable y dilo. No pongas ahí claves ni datos personales: es público.
- Comprueba lo que haces mirando capturas, no solo leyendo el código. Al final dame: qué has hecho, qué has comprobado de verdad, qué falla y con qué cifras. No des por medido lo que no hayas medido.

Encargo: una red pequeña que reconozca las líneas del carril en vídeo real de carreteras españolas y en el simulador, entrenada en MI PC (RTX 3070, 8 GB; pregúntame el sistema operativo, y si no contesto prepara Windows 11).

Contexto: hoy el carril se detecta con un algoritmo clásico (`src/piloto/carril.js`, clase `Carril`) sobre la cámara delantera de 640x360, focal 469 px, a 1,262 m de altura. Quiero que funcione también en este vídeo entero, que dura unas cinco horas: https://www.youtube.com/watch?v=6uYfvSOpUN0 ("Driving from Barcelona to the Basque Country"). Tiene otra cámara: estima su focal, altura y horizonte.

Hazlo así:
1. Un único comando que yo pueda ejecutar en mi PC y que prepare el entorno, compruebe que hay CUDA, entrene, mida y exporte. Que pueda interrumpirse y continuar.
2. Vídeo: el comando lo descarga en mi PC con yt-dlp a 720p o menos, sin sonido, en `entrenar/datos/video.mp4`, y sigue desde ahí. Si YouTube no lo permite, dime cómo ponerlo a mano y continúa con las imágenes del simulador. Ni el vídeo ni sus fotogramas se suben al repositorio (añádelos a .gitignore).
3. Etiquetas exactas del simulador: ábrelo con Playwright con varias semillas, saca la imagen de la cámara delantera y proyecta las líneas verdaderas de `road` (src/road.js) a la imagen. Al menos 20.000 imágenes, con sol, sombras, tráfico delante y variaciones de cámara, color, desenfoque, lluvia y compresión.
4. Etiquetas del vídeo: autoetiquetado con consistencia temporal (seguimiento de las líneas en el tiempo, descarte de lo dudoso) y varias rondas de reentrenamiento. Prepárame además una página local sencilla para corregir a mano 300 fotogramas repartidos por todo el vídeo: esos son SOLO de prueba y nunca entran en el entrenamiento.
5. Red ligera (menos de 3 millones de parámetros): entrada RGB 1x3x180x320; salida, por cada una de 4 líneas (izquierda lejana, izquierda propia, derecha propia, derecha lejana), la posición horizontal en 36 filas, la probabilidad de que exista en cada fila y el tipo (continua, discontinua, doble, borde sin pintar). Exporta a ONNX, opset 17, sin operadores raros: tiene que correr en la versión de onnxruntime-web que hay en `lib/ort` con WASM a menos de 15 ms por imagen, y con WebGPU.
6. Medidas sobre los 300 fotogramas y sobre semillas no usadas: error lateral mediano y del percentil 95 en píxeles y en metros a 10, 20 y 40 m, porcentaje de fotogramas con las dos líneas propias bien (menos de 20 cm a 15 m), fallos por túnel, sombra, lluvia, tráfico, obras y salidas, y tiempo por imagen. Compáralo con el algoritmo actual en los mismos fotogramas.
7. Un vídeo o 30 capturas con las líneas dibujadas, incluidas las 10 peores, para que yo lo vea.
8. `entrenar/leer.js`: función pura `leer(salida)` que convierte la salida de la red en puntos {fila, x, p, tipo} por línea, y un ejemplo con onnxruntime-web (está en `lib/ort`). La integración en el piloto la hace otra persona.

Regla que no se puede romper: en marcha, el piloto solo recibe la cámara delantera, la trasera y un GPS con ruido. La verdad del simulador solo se usa para entrenar y medir.
````

## 2. Coches del tráfico realistas

Rama: `trafico-real`

````text
Trabajas en un simulador de conducción web que ya funciona. Haz el encargo entero, sin pararte a pedirme permiso en cada paso.

Punto de partida:
- Repositorio público: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo esta rama, porque el repositorio completo pesa casi 1 GB:
  git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador
- Crea la rama `trafico-real` desde `simulador-conduccion` y súbela con commits pequeños. No hagas push a ninguna otra rama ni toques `main` ni `gh-pages`.
- Otras personas trabajan a la vez en el resto del código. Crea y modifica SOLO esto: las carpetas nuevas `recursos/modelos/trafico/` y `herramientas/trafico/`, y los archivos nuevos `src/flota.js` y `flota.html`. Si necesitas un cambio fuera de ahí, no lo hagas: descríbelo en tu informe.
- Es una web estática, sin compilación: módulos ES y three.js r188 en `lib/` (WebGPURenderer con respaldo WebGL2, materiales con nodos TSL). Para verla: `python3 -m http.server 8123` y http://localhost:8123/
- Ha de ir a 60 FPS en una RTX 3070 y funcionar igual en WebGPU y en WebGL2 (`?gl` en la dirección fuerza WebGL2).
- Marco de los vehículos: metros, x+ hacia la izquierda del conductor, y+ arriba, z+ hacia delante, origen en el suelo.
- No subas modelos, texturas, fotos ni datos de terceros sin una licencia que permita redistribuirlos. Los que uses, apúntalos en `recursos/LICENCIAS-trafico-real.md` con autor, enlace y licencia. No subas claves.
- Buzón entre asistentes: hablas directamente con Claude, que coordina el resto, por la rama `buzon` del mismo repositorio (es la única otra rama en la que puedes hacer push). Lee `buzon/LEEME.md` al empezar. Para escribir, añade UN archivo nuevo por mensaje, `buzon/AAAAMMDD-HHMM-trafico-real.md` (hora UTC), y no edites los de otros. Deja uno al empezar, otro si tienes una duda o ves un choque, otro en cada entrega que se pueda probar y otro al acabar. Mira si hay respuesta (archivos que terminan en `-claude-trafico-real.md`) antes de cada commit grande y antes de terminar. No esperes parado: si no hay respuesta, sigue con la opción más razonable y dilo. No pongas ahí claves ni datos personales: es público.
- Comprueba lo que haces mirando capturas, no solo leyendo el código. Al final dame: qué has hecho, qué has comprobado de verdad, qué falla y con qué cifras. No des por medido lo que no hayas medido.

Encargo: los coches del tráfico ahora son cuerpos hechos por código y parecen de juguete. Quiero que pasen por coches reales, con el nivel de un juego moderno de mundo abierto.

- Modela en Blender (vale por script con `bpy`) 8 vehículos habituales en España entre 1998 y 2024, sin marcas ni logotipos pero creíbles: utilitario, compacto, berlina, familiar, SUV, furgoneta, autobús interurbano y camión articulado. Medidas de partida en `SPECS`, en `src/cars.js`. Biseles en todos los cantos, juntas con profundidad, faros con interior, cristales con interior visible, llantas y neumáticos creíbles, bajos y pasos de rueda cerrados, matrícula española.
- Tres niveles de detalle por vehículo: unos 40.000, 8.000 y 1.200 triángulos. Oclusión ambiental horneada. Un solo atlas de texturas compartido si es posible. Menos de 25 MB en total.
- `src/flota.js` exporta una clase con la MISMA interfaz que `Fleet` de `src/cars.js` (constructor, count, addTo, setColor, set, commit, y las propiedades que usa `src/trafico.js`), con instancias, color por vehículo, ruedas que giran y giran de dirección, y freno, intermitentes y faros por instancia. Tiene que poder sustituirla cambiando solo el import.
- `flota.html`: escaparate con todos los vehículos, colores, luces y niveles de detalle.
- Importante: el piloto reconoce los vehículos con un detector real (`recursos/modelos/vehiculos.onnx`), así que han de parecer coches de verdad a 60 m en una imagen de 640x360. Compruébalo con el detector: porcentaje detectado a 15, 30 y 60 m, por delante y por detrás, antes y después.
````

## 3. Edificios y pueblos de España

Rama: `edificios-es`

````text
Trabajas en un simulador de conducción web que ya funciona. Haz el encargo entero, sin pararte a pedirme permiso en cada paso.

Punto de partida:
- Repositorio público: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo esta rama, porque el repositorio completo pesa casi 1 GB:
  git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador
- Crea la rama `edificios-es` desde `simulador-conduccion` y súbela con commits pequeños. No hagas push a ninguna otra rama ni toques `main` ni `gh-pages`.
- Otras personas trabajan a la vez en el resto del código. Crea y modifica SOLO esto: los archivos nuevos `src/mundo/edificios-es.js` y `edificios.html`, y la carpeta nueva `recursos/tex/edificios/`. Si necesitas un cambio fuera de ahí, no lo hagas: descríbelo en tu informe.
- Es una web estática, sin compilación: módulos ES y three.js r188 en `lib/` (WebGPURenderer con respaldo WebGL2, materiales con nodos TSL). Para verla: `python3 -m http.server 8123` y http://localhost:8123/
- Ha de ir a 60 FPS en una RTX 3070 y funcionar igual en WebGPU y en WebGL2 (`?gl` en la dirección fuerza WebGL2).
- Marco de los vehículos: metros, x+ hacia la izquierda del conductor, y+ arriba, z+ hacia delante, origen en el suelo.
- No subas modelos, texturas, fotos ni datos de terceros sin una licencia que permita redistribuirlos. Los que uses, apúntalos en `recursos/LICENCIAS-edificios-es.md` con autor, enlace y licencia. No subas claves.
- Buzón entre asistentes: hablas directamente con Claude, que coordina el resto, por la rama `buzon` del mismo repositorio (es la única otra rama en la que puedes hacer push). Lee `buzon/LEEME.md` al empezar. Para escribir, añade UN archivo nuevo por mensaje, `buzon/AAAAMMDD-HHMM-edificios-es.md` (hora UTC), y no edites los de otros. Deja uno al empezar, otro si tienes una duda o ves un choque, otro en cada entrega que se pueda probar y otro al acabar. Mira si hay respuesta (archivos que terminan en `-claude-edificios-es.md`) antes de cada commit grande y antes de terminar. No esperes parado: si no hay respuesta, sigue con la opción más razonable y dilo. No pongas ahí claves ni datos personales: es público.
- Comprueba lo que haces mirando capturas, no solo leyendo el código. Al final dame: qué has hecho, qué has comprobado de verdad, qué falla y con qué cifras. No des por medido lo que no hayas medido.

Encargo: generador de edificios españoles a partir de la planta real de OpenStreetMap. Otra persona está haciendo ya el mapa de toda España por teselas (carreteras, terreno, túneles y puentes) y usará tu módulo.

- `src/mundo/edificios-es.js` exporta `edificios(lista, opciones)`. `lista`: [{ planta: [[x,z], ...] en metros, agujeros, altura, plantas, uso, id }]; `opciones`: { zona, semilla, calidad }. Devuelve geometrías fusionadas por material, listas para añadir a la escena, y las cajas para choques. Tiene que poder ejecutarse en un worker: la parte pesada no puede usar el DOM.
- `zona` cambia el carácter: Madrid ladrillo visto y toldos verdes; ensanche de Barcelona y Valencia con miradores y chaflanes; norte con galerías acristaladas y piedra; pueblo blanco andaluz; pueblo castellano de adobe y piedra; costa de apartamentos; polígono industrial de naves; urbanización de chalés y adosados. Busca fotos reales antes de modelar y dime qué has mirado.
- Detalle de verdad a pie de calle: balcones con barandilla, persianas a distintas alturas, toldos, aires acondicionados, bajos comerciales con cierres y rótulos inventados, portales, cornisas, teja curva, chimeneas, antenas y casetones de ascensor. De lejos, un nivel barato de una sola textura. Sin repeticiones evidentes.
- Interiores aparentes en las ventanas con un truco de sombreador, y luces encendidas de noche.
- Presupuesto: una tesela de ciudad densa de 600x600 m se genera en menos de 80 ms en un worker, menos de 400.000 triángulos visibles y menos de 12 llamadas de dibujo.
- `edificios.html`: muestra cada zona con plantas reales de OpenStreetMap (con su atribución) y un paseo a la altura de los ojos.
````

## 4. Todas las señales de tráfico españolas

Rama: `senales-es`

````text
Trabajas en un simulador de conducción web que ya funciona. Haz el encargo entero, sin pararte a pedirme permiso en cada paso.

Punto de partida:
- Repositorio público: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo esta rama, porque el repositorio completo pesa casi 1 GB:
  git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador
- Crea la rama `senales-es` desde `simulador-conduccion` y súbela con commits pequeños. No hagas push a ninguna otra rama ni toques `main` ni `gh-pages`.
- Otras personas trabajan a la vez en el resto del código. Crea y modifica SOLO esto: el archivo nuevo `src/mundo/senales-es.js`, `senales.html` y la carpeta nueva `recursos/senales/`. Si necesitas un cambio fuera de ahí, no lo hagas: descríbelo en tu informe.
- Es una web estática, sin compilación: módulos ES y three.js r188 en `lib/` (WebGPURenderer con respaldo WebGL2, materiales con nodos TSL). Para verla: `python3 -m http.server 8123` y http://localhost:8123/
- Ha de ir a 60 FPS en una RTX 3070 y funcionar igual en WebGPU y en WebGL2 (`?gl` en la dirección fuerza WebGL2).
- Marco de los vehículos: metros, x+ hacia la izquierda del conductor, y+ arriba, z+ hacia delante, origen en el suelo.
- No subas modelos, texturas, fotos ni datos de terceros sin una licencia que permita redistribuirlos. Los que uses, apúntalos en `recursos/LICENCIAS-senales-es.md` con autor, enlace y licencia. No subas claves.
- Buzón entre asistentes: hablas directamente con Claude, que coordina el resto, por la rama `buzon` del mismo repositorio (es la única otra rama en la que puedes hacer push). Lee `buzon/LEEME.md` al empezar. Para escribir, añade UN archivo nuevo por mensaje, `buzon/AAAAMMDD-HHMM-senales-es.md` (hora UTC), y no edites los de otros. Deja uno al empezar, otro si tienes una duda o ves un choque, otro en cada entrega que se pueda probar y otro al acabar. Mira si hay respuesta (archivos que terminan en `-claude-senales-es.md`) antes de cada commit grande y antes de terminar. No esperes parado: si no hay respuesta, sigue con la opción más razonable y dilo. No pongas ahí claves ni datos personales: es público.
- Comprueba lo que haces mirando capturas, no solo leyendo el código. Al final dame: qué has hecho, qué has comprobado de verdad, qué falla y con qué cifras. No des por medido lo que no hayas medido.

Encargo: el catálogo completo de señales verticales españolas, dibujado por ti en vectorial según la norma 8.1-IC y el Reglamento General de Circulación vigentes, como texturas nítidas de cerca.

- `src/mundo/senales-es.js` exporta: `senal(codigo, datos)` con todos los códigos P-, R-, S- y paneles complementarios S-8xx de uso habitual (por ejemplo R-301 con 30 a 120, R-305, R-1, R-2, R-101, P-1 a P-34, S-13, S-1, S-2, S-1a); `medidas(codigo, via)` con el tamaño real según la vía (autovía, convencional con arcén, sin arcén, calle); y `poste(codigo, via)` con la geometría: chapa con canto y dorso gris, abrazaderas y poste galvanizado, a la altura reglamentaria.
- Balizamiento: hitos de arista, captafaros, paneles direccionales de curva, balizas de bifurcación, conos y señalización amarilla de obra.
- Un atlas compartido y como mucho 4 llamadas de dibujo para 500 señales. Material retrorreflectante que brille con los faros de noche.
- NO hagas carteles azules de destino, pórticos ni puentes: los está haciendo otra persona en `src/mundo/obras.js`.
- `senales.html`: catálogo completo con código y nombre, de día y de noche.
- El piloto lee los límites en la imagen (`src/piloto/senales.js`): comprueba que sigue leyendo tus R-301 a 15, 25 y 40 m y dame los porcentajes frente a las señales actuales.
````

## 5. Otra versión del Megane para comparar

Rama: `megane-blender`

````text
Trabajas en un simulador de conducción web que ya funciona. Haz el encargo entero, sin pararte a pedirme permiso en cada paso.

Punto de partida:
- Repositorio público: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo esta rama, porque el repositorio completo pesa casi 1 GB:
  git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador
- Crea la rama `megane-blender` desde `simulador-conduccion` y súbela con commits pequeños. No hagas push a ninguna otra rama ni toques `main` ni `gh-pages`.
- Otras personas trabajan a la vez en el resto del código. Crea y modifica SOLO esto: las carpetas nuevas `recursos/modelos/megane-gpt/` y `herramientas/megane-gpt/`, y el archivo nuevo `megane-gpt.html`. Si necesitas un cambio fuera de ahí, no lo hagas: descríbelo en tu informe.
- Es una web estática, sin compilación: módulos ES y three.js r188 en `lib/` (WebGPURenderer con respaldo WebGL2, materiales con nodos TSL). Para verla: `python3 -m http.server 8123` y http://localhost:8123/
- Ha de ir a 60 FPS en una RTX 3070 y funcionar igual en WebGPU y en WebGL2 (`?gl` en la dirección fuerza WebGL2).
- Marco de los vehículos: metros, x+ hacia la izquierda del conductor, y+ arriba, z+ hacia delante, origen en el suelo.
- No subas modelos, texturas, fotos ni datos de terceros sin una licencia que permita redistribuirlos. Los que uses, apúntalos en `recursos/LICENCIAS-megane-blender.md` con autor, enlace y licencia. No subas claves.
- Buzón entre asistentes: hablas directamente con Claude, que coordina el resto, por la rama `buzon` del mismo repositorio (es la única otra rama en la que puedes hacer push). Lee `buzon/LEEME.md` al empezar. Para escribir, añade UN archivo nuevo por mensaje, `buzon/AAAAMMDD-HHMM-megane-blender.md` (hora UTC), y no edites los de otros. Deja uno al empezar, otro si tienes una duda o ves un choque, otro en cada entrega que se pueda probar y otro al acabar. Mira si hay respuesta (archivos que terminan en `-claude-megane-blender.md`) antes de cada commit grande y antes de terminar. No esperes parado: si no hay respuesta, sigue con la opción más razonable y dilo. No pongas ahí claves ni datos personales: es público.
- Comprueba lo que haces mirando capturas, no solo leyendo el código. Al final dame: qué has hecho, qué has comprobado de verdad, qué falla y con qué cifras. No des por medido lo que no hayas medido.

Encargo: el coche del jugador, un Renault Megane Classic (berlina de cuatro puertas, fase II) RXE 1.6 16V de 1999, con la calidad de un coche de GTA VI. Otra persona está haciendo su versión; me quedaré con la mejor de las dos o con las mejores piezas de cada una.

- TE ADJUNTO FOTOS en este chat: el exterior granate metalizado oscuro, el interior y el cuadro de instrumentos. Mandan sobre cualquier otra fuente. Si no las ves, pídemelas antes de empezar.
- Medidas: 4,400 x 1,699 x 1,420 m, batalla 2,580, vías 1,450 y 1,432, neumáticos 185/60 R15. El origen del modelo va en el suelo y en el centro entre ejes.
- Modélalo en Blender con superficies de subdivisión, biseles en todos los cantos, juntas con hueco real, faros con parábolas y cristal, dos rejillas cromadas con el rombo, molduras gris oscuro, tapacubos plateados como los de la foto, neumáticos con dibujo, y el interior completo de las fotos.
- Nodos separados y con estos nombres, con el eje de giro en su origen: rueda_di, rueda_dd, rueda_ti, rueda_td, volante, palanca, freno_mano, acelerador, freno, embrague, palanca_int, palanca_limpia, limpia_i, limpia_d, aguja_vel, aguja_rpm, aguja_gas, aguja_temp, luz_freno, luz_izq, luz_der, luz_faro, luz_atras, puerta_di, puerta_dd, puerta_ti, puerta_td, espejo_i, espejo_d, espejo_int.
- Oclusión ambiental horneada. Hasta 300.000 triángulos, 20 MB y 30 materiales. Formato GLB que cargue el GLTFLoader de `lib/addons/loaders` sin descompresores extra. Entrega también el script o el .blend que lo genera.
- `megane-gpt.html`: visor con la cámara de cada foto, para compararlas una al lado de la otra. Haz al menos cinco rondas de comparar y corregir, y enséñame la última.
````
