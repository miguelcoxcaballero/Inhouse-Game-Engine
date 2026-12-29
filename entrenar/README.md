# Red de carril

## Modelo entrenado con 20.000 vistas del simulador

El [ONNX](../recursos/modelos/carril.onnx) ocupa 3.123.106 bytes, tiene 774.930 parámetros y usa opset 17. El entrenamiento en CPU completó 24 épocas con lotes de 64. La entrada RGB de forma `[1,3,180,320]` produce una salida `[1,4,36,6]`. El registro de [entrenamiento y evaluación](medidas-20000.json) incluye la huella SHA-256, la auditoría, el resultado por semilla y las 36 filas de la cámara.

En la reserva de 600 vistas **la red acertó 488 veces (81,3 %) y el clásico 429 (71,5 %)**. Para acertar, el detector debe entregar ambos límites del carril propio a 15 m, con un error inferior a 20 cm en cada uno. La auditoría de píxeles decodificados no encontró duplicados en las 20.000 vistas ni en la reserva, ni coincidencias entre los dos conjuntos.

| Estado de las marcas a 15 m | Fotos | Red | Carril clásico |
| --- | ---: | ---: | ---: |
| Sin vehículo sobre las dos visuales | 499 | 480 | 399 |
| Al menos una visual tapada por un vehículo | 101 | 8 | 30 |
| Todas | 600 | 488 | 429 |

La red dejó sin responder al menos un lado en 112 fotos. El clásico lo hizo en 43 y en otras 128 se equivocó al responder. Coincidieron en 394 aciertos y 77 fallos. La red acertó sola 94 veces y el clásico 35. Las oclusiones se estiman con las cajas de los vehículos. En las 121 fotos de cola, la red acertó 25 veces y el clásico 46.

El error común se mide únicamente sobre los puntos donde respondieron los dos métodos. Cada celda de error muestra mediana y percentil 95 en centímetros. Las columnas de cobertura cuentan las marcas con respuesta sobre todas las que tenían referencia geométrica.

| Distancia | Cobertura red | Cobertura clásico | Puntos comunes | Red en cm | Clásico en cm |
| --- | ---: | ---: | ---: | ---: | ---: |
| 10 m | 1.133 / 1.200 | 1.125 / 1.200 | 1.065 | 0,82 / 4,57 | 1,92 / 33,78 |
| 15 m | 1.051 / 1.200 | 1.115 / 1.200 | 982 | 1,25 / 5,99 | 2,80 / 60,17 |
| 20 m | 965 / 1.199 | 1.095 / 1.199 | 896 | 1,94 / 8,99 | 3,96 / 81,19 |
| 40 m | 714 / 1.191 | 867 / 1.191 | 558 | 8,78 / 45,76 | 9,31 / 194,92 |

**Límite importante en salidas.** En el [diagnóstico adicional](medidas-contrastes.json) con las mismas 60 cámaras por variante, la red acertó 60 veces en el tramo original, 60 con túnel, 60 con obras y solo 7 con pintura adicional de salida. El clásico acertó 49, 45, 42 y 13 veces respectivamente. En la salida, la red acertó la marca izquierda en las 60 tomas. En la derecha se desplazó hacia fuera al menos 20 cm en 52, omitió una y acertó 7. La mediana del desplazamiento a la derecha fue de 43,3 cm entre las 59 respuestas. En `sesgo_15` el signo positivo apunta a la derecha de la imagen. Conviene mantener el modelo en evaluación antes de confiarle el control del coche.

En Chromium de Linux, con 75 mediciones por configuración, WASM 1.27.0 tardó 4,30 ms de mediana y 5,13 ms en el percentil 95 por inferencia. Con la preparación y la lectura fueron 4,70 y 5,43 ms. WASM 1.31.1 de `lib/ort` dio 4,90 y 7,06 ms por inferencia. WebGPU 1.27.0 sobre SwiftShader dio 393,60 y 612,76 ms. El tiempo de inferencia excluye el renderizado del juego. Falta medir la RTX 3070.

**La ruta real sigue pendiente.** El servidor de vídeo respondió HTTP 403 en este entorno. El ONNX solo ha visto imágenes simuladas. Quedan por estimar la cámara de esa grabación, entrenar las rondas con vídeo y evaluar los 300 fotogramas corregidos. Las [medidas de desarrollo con 800 vistas](desarrollo-800.json) corresponden a un modelo anterior.

### Corrección posterior a esta evaluación

La selección de carreteras sin marca central usaba solo la forma y la pintura de tres líneas. En la primera versión, una divisoria entre carriles del mismo sentido podía cumplir esos criterios. Al auditar los 20.000 originales se encontraron 1.338 tomas con esa configuración y otras 38 de transición que la selección anterior admitía. La transformación cambiaba a la vez la copia de entrenamiento y su etiqueta. Se conservaron intactos los originales y las imágenes de evaluación.

El nuevo selector exige una calzada convencional o secundaria, la marca opuesta, el eje y el borde propio en toda la traza, con sus identificadores físicos. También descarta tráfico y pasos. En esos datos solo 1.031 vistas cumplen todos los filtros. Los puntos de control anteriores se distinguen mediante otra firma. Para iniciar un entrenamiento con el selector corregido conserva las salidas anteriores por separado con `CARRIL_SALIDAS`. El modelo de `0aa3e22` y los resultados de esta sección corresponden al selector anterior.

## Entrenamiento en Windows 11

Desde PowerShell, en la raíz de la rama `red-carril`, ejecuta este comando para preparar el entorno, obtener la pista de vídeo autorizada, entrenar, medir y exportar.

```powershell
.\entrenar\entrenar.cmd --descargar
```

La primera ejecución necesita conexión, espacio libre para PyTorch, Chromium, el vídeo y las imágenes, y un controlador NVIDIA compatible con CUDA 12.6. Reserva varias decenas de GB si conservas el vídeo largo y todos los intermedios. El lanzador busca Python 3.12 x64 y Node.js 22.12 o posterior. Si faltan intenta instalarlos con WinGet. Crea un entorno en `entrenar/.venv`, instala PyTorch 2.8 con CUDA 12.6 y las versiones de `requirements.txt`, y descarga Chromium y ONNX Runtime Web 1.27.0. Comprueba la tarjeta ejecutando una operación en CUDA antes de capturar.

La fuente prevista es [Driving from Barcelona to the Basque Country](https://www.youtube.com/watch?v=6uYfvSOpUN0). Utiliza la descarga solo si tienes permiso. Se solicita la pista de imagen, sin sonido, en MP4 de hasta 1080p. Si ya tienes una copia autorizada, ponla en `entrenar/datos/video.mp4` y ejecuta el mismo comando. Tendrá preferencia el archivo existente. Si la descarga falla se conserva el entrenamiento del simulador, se informa del resultado parcial y el proceso devuelve un código de error. Repite el comando con la copia local para completar las rondas del vídeo.

| Acción | Comando desde la raíz |
| --- | --- |
| Comprobar el ONNX existente sin entrenar, con las 600 vistas reservadas | `.\entrenar\entrenar.cmd --evaluar --sin-video` |
| Ver las líneas sobre fotos, vídeos o capturas locales | `.\entrenar\entrenar.cmd --visor` |
| Entrenar solo con el simulador | `.\entrenar\entrenar.cmd --sin-video` |
| Separar los 300 fotogramas y estimar la cámara antes de entrenar | `.\entrenar\entrenar.cmd --preparar-video --descargar` |
| Revisar o corregir la reserva en el navegador | `.\entrenar\entrenar.cmd --corregir` |
| Repetir las medidas tras las 300 correcciones | `.\entrenar\entrenar.cmd --evaluar` |

La evaluación captura solo las vistas de prueba que falten. El visor necesita un modelo en `recursos/modelos/carril.onnx`, o puedes indicarle otro mediante `--destino`. Para abrir únicamente el visor con Python 3.10 o posterior basta con `py -3 entrenar/visor.py`. Usa WASM de `lib/ort` cuando no está instalado el motor local 1.27.0. Arrastra una foto o un vídeo en un formato que admita el navegador, por ejemplo H.264 en MP4 o WebM. Los archivos que elijas se leen en la pestaña. Haz clic sobre la imagen para medir una fila y usa «Guardar PNG» para conservar la superposición. El servidor escucha en el propio PC. Ciérralo con Ctrl+C.

### Reanudar y cambiar de equipo

- Interrumpe con Ctrl+C y vuelve a ejecutar el comando. Se conservan las imágenes completas, los tramos autoetiquetados y el estado de cada época acabada, incluidos optimizador y escalador de precisión mixta. La época interrumpida se repite.
- Si falta memoria, prueba `--lote 32 --trabajadores 1`. Al cambiar el lote tras guardar pesos o modificar los datos, el programa protege el punto de control anterior. Utiliza otra carpeta para la nueva ejecución, por ejemplo `$env:CARRIL_SALIDAS = "$PWD\entrenar\salidas\lote32"`. Elige otro `CARRIL_DATOS` si cambias de vídeo para no mezclar anotaciones.
- `--cpu` permite entrenar sin GPU y `--software` selecciona SwiftShader para Chromium. Son opciones independientes de diagnóstico. El motor de captura por defecto es WebGL2. `--motor gpu` pide WebGPU para el simulador. El banco de inferencia siempre intenta WASM y WebGPU.
- Los datos y las salidas locales están excluidos de Git. Conserva los originales si vas a borrar las carpetas temporales. Las correcciones son datos de prueba privados.

## Qué aprende

Se captura la cámara delantera a 640 × 360 con Playwright. El módulo de captura proyecta en la cámara las marcas de la carretera, manteniendo separadas las marcas físicas al aparecer un carril. El muestreo varía la vía, sentido, posición lateral, cámara, tráfico, sol y hora. Durante el entrenamiento se aplican cambios de color, traslación, cizalla, inversión horizontal con intercambio de líneas, sombras, lluvia sintética, desenfoque, deterioro de pintura y compresión JPEG.

| Uso | Semillas | Imágenes previstas |
| --- | --- | ---: |
| Entrenamiento | 7, 11, 23, 41, 53, 67, 83, 91 | 20.000 |
| Desarrollo local, fuera del entrenamiento y de la medida final | 109 | Opcional |
| Prueba final | 127, 151, 173 | 600 |

Para comprobar los datos del simulador por separado, después de la captura ejecuta desde la raíz `.\entrenar\.venv\Scripts\python.exe .\entrenar\auditar.py --solo-entreno`. Al acabar la evaluación, repite sin `--solo-entreno` para comprobar también la prueba. El informe de `salidas/auditoria.json` cuenta vistas por hora, tipo de vía y cámara, verifica que corresponden las semillas, los índices y la luz, y compara los píxeles de los JPEG decodificados a 640 × 360 antes de los aumentos. Informa de duplicados y termina con error si una vista de prueba es idéntica a otra de entrenamiento. Dos imágenes parecidas con píxeles diferentes cuentan como vistas distintas. La comprobación no guarda fotos ni huellas individuales.

Las capturas de versión 4 incluyen colas de vehículos parados, aproximaciones a pasos de peatones y avenidas. En un 23 % de los casos se amplía la variación de cámara a un campo vertical de 34–57° y una altura de 1,02–1,79 m. Las proporciones son probabilidades del generador. Para aprovecharlo al actualizar desde una versión anterior, usa carpetas nuevas en `CARRIL_DATOS` y `CARRIL_SALIDAS`. El comando de reanudación conserva las fotos existentes.

La versión 5 añade un refuerzo exclusivo de entrenamiento. Fuera de las aproximaciones específicas a pasos y avenidas, un 28 % de las posiciones se desplaza entre 0,39 y 1,05 m a un lado u otro con una guiñada adicional de hasta 0,085 radianes en valor absoluto. En el 55 % de ese grupo se compara la curvatura de ocho tramos de autovía de 100 m y se usa el más suave. En las imágenes de prueba se mantiene el reparto previo.

El objetivo de presencia baja a cero cuando un rayo que apunta a la marca atraviesa el interior de un vehículo antes de llegar al suelo. El cálculo usa profundidad interpolada en perspectiva y cajas orientadas en cada vehículo de tráfico. Es una aproximación. No incluye todos los espejos, ruedas, coches aparcados ni objetos laterales. El contorno de un carril sigue existiendo en los huecos de una discontinua.

En fotos sintéticas sin tráfico en movimiento ni cruces se pueden añadir flechas e isletas en perspectiva. La simulación del parabrisas introduce capó, salpicadero, reflejos, gotas con refracción y barridos de escobilla. Solo el capó, el salpicadero y las escobillas opacas eliminan puntos. El vídeo se mantiene fuera de estas transformaciones específicas. Las pruebas comunes usan los mismos efectos fijos de lluvia y sombra para ambos detectores.

La primera ronda usa 24 épocas del simulador. Cuando hay vídeo, el sistema examina la ruta a unos 5 Hz. Ajusta curvas a marcas con soporte visual, exige coherencia entre tres instantes consecutivos y limita la aportación de cada tramo. En dos rondas adicionales de ocho épocas usa las propuestas del ONNX anterior y vuelve a contrastarlas con la imagen. Se guardan los recuentos de candidatos aceptados. La herramienta se detiene si no hay tramos fiables. Las pseudoetiquetas no equivalen a anotaciones humanas.

La red recibe una sola imagen RGB, `float32` entre 0 y 1 con forma `[1,3,180,320]`. La salida `lineas` tiene forma `[1,4,36,6]`. Las líneas se ordenan de izquierda a derecha, con las dos propias en las posiciones centrales. Para cada fila desde 170 hasta 345, de cinco en cinco, devuelve la abscisa en la imagen original de 640 píxeles, la probabilidad de presencia y cuatro probabilidades de tipo. El exportador comprueba el estándar ONNX, el opset 17 y la equivalencia numérica con PyTorch antes de sustituir el archivo de destino.

### Corrección y calibración del vídeo

La partición se hace antes de calibrar. Se reserva una imagen en cada uno de 300 intervalos repartidos por toda la ruta y se excluyen dos segundos a cada lado. El seguimiento temporal se reinicia al pasar a otro intervalo. Solo se calibran y autoetiquetan las imágenes de entrenamiento. La reserva nunca entra en `Vistas`.

En una segunda consola, cuando se anuncie que la reserva está lista, abre `--corregir`. Elige la línea con las teclas 1 a 4, selecciona el tipo y marca al menos dos puntos en filas distintas por cada línea identificable. Añade puntos donde cambie la curvatura. Puedes moverlos con el ratón. Deja vacías las líneas ausentes y señala los casos sin carril identificable. Revisa las condiciones de la escena, guarda y avanza. Las métricas finales del vídeo solo se calculan después de guardar los 300 fotogramas.

La cámara se estima en coordenadas 640 × 360 a partir de rectas, un ancho de carril supuesto de 3,50 m y una longitud de ciclo de marcas de 17 m. El archivo `datos/camara.json` registra el horizonte, la altura, la focal y el método. Si hay menos de 15 ciclos útiles, la focal de 469 px es provisional y las distancias métricas deben tratarse como aproximadas. Si conoces una calibración mejor, pasa `--camara FOCAL ALTURA HORIZONTE` con focal y horizonte en píxeles, y altura en metros. Las pendientes, las curvas, la estabilización y el cambio de cámara afectan a la conversión a metros.

## Cómo interpretar las medidas

Dentro de la carpeta de resultados de cada evaluación, abre `comparar.html` junto a sus archivos `01.jpg`, `02.jpg` y siguientes. Es un informe local sin dependencias externas. El deslizador superpone los dos detectores sobre la misma foto. Las flechas permiten cambiar de captura. También puedes mostrar solo la red o solo el algoritmo clásico. Elige la distancia para consultar los errores de cada lado. La tabla inferior contiene todos los fotogramas de la evaluación, incluidos los que no figuran en las treinta fotos seleccionadas.

- `salidas/informe.json` contiene la huella del modelo, los resultados y los tiempos del navegador. Se comparan las salidas con la referencia ONNX de Python sobre la misma entrada. La medida del proveedor y la que incluye la preparación y la lectura se informan por separado. El tiempo total de renderizado de la escena queda fuera de ambas.
- `salidas/sim/` y, al completar la reserva, `salidas/video/` contienen el resumen, los resultados por fotograma y las 30 vistas comparativas. Las primeras diez priorizan las peores decisiones a 15 m, por número de marcas propias omitidas y luego por error medido. Las diez siguientes muestran las mayores desviaciones restantes entre las que sí respondieron a ambos lados. Se completa la selección con una muestra repartida por el resto del recorrido. Solo entran en los dos primeros grupos las vistas con referencia para ambos lados. En verde se representa la referencia. En `capturas.json`, `error15` es el máximo en metros entre las respuestas medibles, o `null` si no hubo ninguna. `omitidas15` cuenta las marcas con referencia que faltan en la predicción.
- A 10, 15, 20 y 40 m se informa de mediana y percentil 95 del error absoluto en píxeles y en metros. El error en metros se estima multiplicando el error horizontal por la profundidad y dividiendo por la focal. Las ausencias se cuentan por separado. El éxito a 15 m exige detectar ambas líneas propias a menos de 20 cm cada una. Se excluyen del denominador las imágenes que no tienen referencia para ambas.
- El algoritmo clásico de `src/piloto/carril.js` recibe la misma imagen. La tabla `por_fila` incluye errores sobre los puntos comunes a ambos métodos. Los grupos de túnel, sombra, lluvia, tráfico, obras y salida pueden solaparse. Un grupo sin ejemplos no proporciona una tasa de acierto.
- En `por_distancia` se emparejan el mismo fotograma, la misma marca propia y la misma distancia. El error común usa solo los puntos con respuesta de ambos métodos. `sobre_1m_comunes` cuenta errores de más de un metro en esa intersección y `sobre_1m_total` los cuenta sobre todas las predicciones con referencia de cada detector.
- La medida principal conserva la geometría aun detrás de un coche. Por ello una abstención puede ser prudente y contar como fallo. La sección `confianza` separa las filas propias visibles según la aproximación anterior, tapadas por vehículos y sin trazado. Incluye la probabilidad media, el error cuadrático medio de presencia (Brier), cobertura y error en píxeles para cinco umbrales. El clásico da una decisión binaria. Esta tabla se omite si faltan las cajas de tráfico. El campo de presencia estima disponibilidad de marca y no garantiza que el error lateral sea menor de 20 cm.

- En `cruces_15` se cuenta en cuántas fotos aciertan ambos métodos, solo la red, solo el clásico o ninguno. Se informa también de las fotos sin referencia completa. Se aplica el mismo criterio de dos marcas a menos de 20 cm de error por lado a 15 m. La tabla separa las semillas del simulador y las distintas condiciones de circulación. Una mejora global puede coincidir con una pérdida de aciertos en un escenario concreto.
- Cada detector incluye `decisiones_15` para el total y para los grupos `despejada_15` y `tapada_15`. Las dos últimas categorías solo se asignan con geometría completa y cajas de tráfico. Se calcula la intersección del rayo con esas cajas a la altura de imagen exacta para 15 m, entre filas si hace falta. Basta una marca propia oculta para pertenecer a `tapada_15`. Una respuesta exige las dos predicciones. La suma de abstenciones y respuestas con error de al menos 20 cm en alguna marca coincide con los fallos de la métrica principal. Los casos sin referencia suficiente siguen excluidos.

### Prueba adicional de túnel, obras y señalización de salida

Tras preparar el entorno, puedes repetir la prueba desde PowerShell.

```powershell
.\entrenar\.venv\Scripts\python.exe entrenar\contrastes.py
```

Usa `--software` en equipos sin aceleración y `--modelo` si el ONNX está en otra ruta. Con `--solo-captura` guarda las vistas y con `--solo-evaluar` las reutiliza. Puedes retomar una captura interrumpida con el mismo comando.

El script recorre autovía sin tráfico en el carril izquierdo y conserva 20 cámaras por semilla. Usa la 193 al mediodía, la 197 por la tarde y la 199 al anochecer. Por cada posición conserva la toma original y repite el dibujo con tres cambios independientes en la escena. El túnel introduce bóveda, iluminación y sombra, las obras cierran el carril vecino con conos y barreras y la señal de salida incluye una divergencia pintada hacia el arcén. La salida representa la aproximación a la señal, sin ramal transitable. La cámara y las referencias de las marcas propias se mantienen fijas.

Estas 240 capturas sintéticas se guardan en `entrenar/datos/contrastes/`. No se usan para entrenar y no se suman a las 600 de evaluación ni a las 300 del vídeo. Se verifica la integridad de cada grupo y se rechazan duplicados incluso al cambiar los metadatos de un JPEG. En `entrenar/salidas/contrastes/resumen.json`, `frente_a_control` cuenta qué decisiones a 15 m se pierden y se ganan en las mismas 60 cámaras. La primera de cada semilla se muestra en un JPEG comparativo. El grupo permite estudiar si la escena distrae al detector. No mide la conducción en túneles reales ni el seguimiento de desvíos con nuevas marcas.

### Pintura deteriorada y cambios de firme

En las capturas del simulador, antes de la variación de encuadre, el entrenamiento solicita desgaste de pintura con probabilidad del 31 % y variaciones del asfalto con probabilidad del 35 %. Ambas pueden coincidir. Se elige un efecto de cada grupo al azar con una secuencia reproducible por época y muestra. El módulo firme.py trabaja sobre una copia de la imagen a 320 × 180. Si no encuentra suficiente calzada de referencia, devuelve la copia intacta. Mantiene las etiquetas y deja fuera el vídeo, el visor, el piloto y las semillas finales de prueba.

En [la comparación de desarrollo de la versión anterior](desarrollo-firme.json), dos entrenamientos nuevos de 24 épocas y lote 32 usaron las mismas 800 capturas y las mismas etiquetas revisadas. Control conserva los aumentos anteriores. Firme añade los diez efectos nuevos. Las tasas son el porcentaje de imágenes con las dos líneas propias a menos de 20 cm a 15 m.

| Variante | Control | Firme | Carril clásico |
| --- | ---: | ---: | ---: |
| Normal | 93,0 % | 92,0 % | 84,5 % |
| Rodada | 87,0 % | 89,0 % | 85,5 % |
| Agrietada | 87,0 % | 90,0 % | 84,5 % |
| Borrada | 77,0 % | 87,0 % | 81,5 % |
| Sucia | 82,5 % | 87,5 % | 85,5 % |
| Repintada | 92,5 % | 91,5 % | 83,5 % |
| Claro | 87,5 % | 87,5 % | 86,0 % |
| Oscuro | 89,0 % | 92,0 % | 85,5 % |
| Parche | 90,5 % | 92,5 % | 84,0 % |
| Sellado | 91,0 % | 92,5 % | 84,0 % |
| Junta | 84,5 % | 87,5 % | 78,0 % |

Se partió de 200 vistas de la semilla 109 por fila. A las imágenes de cada variante se les aplicó la misma diferencia de intensidad interpolada desde la copia de media resolución, con idénticos píxeles para ambos modelos y el clásico. Al reunir las diez variantes alteradas, el control falló en 263 de 2.000 comparaciones y Firme en 206. Son variaciones correlacionadas de 200 escenas. El resultado representa tolerancia a alteraciones sintéticas de desarrollo. Las señales de mejora más claras aparecen en pintura medio borrada y sucia. En las imágenes originales y repintadas Firme perdió un punto porcentual.

## Consumo desde JavaScript

```js
import { cargar } from './entrenar/leer.js';
const camara = await cargar();
const lineas = await camara.detectar(rgba640x360);
const izquierda = lineas[1].filter(punto => punto.p >= 0.5);
await camara.cerrar();
```

Reutiliza la sesión para procesar imágenes en serie. La función pura `leer(salida)` también acepta directamente el tensor `lineas` o su `Float32Array` y devuelve cuatro listas de puntos `{fila, x, p, tipo}`. Los tipos son `continua`, `discontinua`, `doble` y `borde`. El ejemplo del visor enseña a pasar una instancia de ONNX Runtime Web con WebGPU. El lector funciona con píxeles, sin acceso a la carretera ni al estado interno del simulador. La integración con el piloto queda separada. Este modelo experimental es para el simulador y el análisis de vídeo, sin uso en conducción real.

## Pruebas desde la raíz

```powershell
.\entrenar\.venv\Scripts\python.exe -m unittest discover -s entrenar/pruebas -v
node --test entrenar/pruebas/leer.test.mjs
node pruebas/aislamiento.mjs
```

Los scripts y la arquitectura son propios. Los paquetes se instalan localmente. Los pesos que se publiquen en esta rama se entrenan con material del simulador. El repositorio de esta tarea no distribuye el vídeo ni sus fotogramas.
