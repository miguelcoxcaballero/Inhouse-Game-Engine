# Comprobaciones de la flota de tráfico

Se usaron Chromium 156.0.8078.79 en Linux y SwiftShader. Este equipo compartido renderiza por software. El objetivo de 60 FPS en la RTX 3070 queda sin verificar. La sección de recursos corresponde a la última versión. Las primeras medidas del detector se conservan con sus condiciones originales.

## Recursos actuales

Cada cifra de detalle cuenta todos los triángulos del vehículo, incluidas las ruedas colocadas. El orden de cada columna es alto, medio y bajo.

| Tipo | Estudio | Juego | GLB en bytes |
| --- | ---: | ---: | ---: |
| Utilitario | 37.290 / 6.950 / 1.120 | 24.500 / 3.906 / 395 | 1.287.280 |
| Compacto | 38.556 / 7.132 / 1.140 | 24.499 / 3.910 / 395 | 1.332.456 |
| Berlina | 39.428 / 7.412 / 1.140 | 24.500 / 3.910 / 395 | 1.358.820 |
| Familiar | 38.840 / 7.344 / 1.156 | 24.500 / 3.910 / 395 | 1.356.444 |
| SUV | 39.960 / 7.524 / 1.188 | 24.490 / 3.910 / 396 | 1.392.788 |
| Furgoneta | 35.646 / 7.678 / 1.186 | 24.500 / 3.910 / 395 | 1.236.796 |
| Autobús | 42.900 / 7.484 / 1.116 | 24.493 / 3.910 / 396 | 1.537.816 |
| Camión | 38.094 / 7.856 / 1.186 | 24.498 / 3.907 / 394 | 1.171.520 |

Los ocho GLB y el atlas compartido de 698.146 bytes suman **11.372.066 bytes**. El atlas es el único mapa del tráfico en carretera. Las miniaturas del estudio se dibujan localmente con los GLB.

- Khronos glTF Validator 2.0.0-dev.3.10 registró cero errores y cero advertencias en los ocho archivos. Emitió notas informativas sobre atributos que aplica el material de Three.
- `verificar.py` comprobó las 48 combinaciones de tipo, perfil y nivel, sus atributos, la oclusión ambiental, el apoyo en el suelo, las ópticas a ambos lados y los presupuestos de triángulos. Volver a ejecutar `ligera.mjs` en la misma máquina produjo los mismos ocho archivos byte a byte.
- En la primera versión, las ruedas lejanas del autobús y el tráiler quedaban a unos 49 mm del suelo en reposo. Se corrigió su apoyo. En la segunda revisión se añadieron 96 triángulos a la lona de detalle medio del camión para evitar una mancha oscura junto a los perfiles.

## Perfil Juego y coordinación de cámaras

Se probaron tanto la rama basada en `5a0be41` con `probar.py` como una copia local de la integración `af6f326` con la nueva flota. En esta última el simulador indica la posición de referencia en cada fotograma y recorta en cada vista por separado.

- En WebGL2 y WebGPU, una escena con cuatro vehículos de un mismo modelo, uno cerca, dos en el nivel medio y otro lejos, produjo siete llamadas. La escena vacía gastó una en la conversión de color. La diferencia fue de **seis llamadas por modelo** en los ocho modelos, con cuatro materiales compartidos. El total osciló entre 32.706 y 32.715 triángulos por grupo. Este pase aislado excluye sombras, espejos, cámaras auxiliares y terreno.
- La prueba de instancias alternó diez vistas con los mismos vehículos y comprobó una sola actualización de los datos de cada lote. El recorte ocultó y restauró instancias sin incrementar la versión del búfer. Con el recorte de la integración se comprobó también el cambio de geometría en los espejos.
- En la integración, con una media de 44,79 vehículos, se midieron 1.000 actualizaciones de tráfico aisladas en CPU después de 80 pasos de calentamiento. En las dos ejecuciones la mediana fue de 0,10 ms y el percentil 95 de 0,20 ms. Los tiempos se redondean a 0,10 ms. Son medidas de la actualización de matrices y luces, independientes del coste de dibujar el mundo.
- Se comprobó el selector del estudio en ambos motores, incluido el regreso al mismo modelo y nivel tras recargar, con anchos de 320 a 1.360 píxeles. La versión de carretera por defecto es Juego.

## Prueba de la flota de juego con el detector en `5a0be41`

El vehículo objetivo se muestra a 15, 30 y 60 m por delante y por detrás, siempre a 640 × 360. Mismo detector, umbrales, postura, iluminación y color efectivo para cada pareja. El acierto exige una intersección sobre unión de 0,50 entre una detección de vehículo y la caja de referencia. Se midieron [384 pares con WebGL2](juego-webgl2.csv) y [384 con WebGPU](juego-webgpu.csv). Las 384 configuraciones coinciden en los dos motores, incluidas las dimensiones proyectadas. No se cambiaron los pesos ni el código del detector.

| Vista | Distancia | Original GL | Juego GL | Original GPU | Juego GPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| Frontal | 15 m | 98,4 % (63/64) | 100 % (64/64) | 98,4 % (63/64) | 100 % (64/64) |
| Frontal | 30 m | 98,4 % (63/64) | 100 % (64/64) | 98,4 % (63/64) | 100 % (64/64) |
| Frontal | 60 m | 42,2 % (27/64) | 42,2 % (27/64) | 40,6 % (26/64) | 40,6 % (26/64) |
| Trasera | 15 m | 98,4 % (63/64) | 98,4 % (63/64) | 98,4 % (63/64) | 98,4 % (63/64) |
| Trasera | 30 m | 95,3 % (61/64) | 100 % (64/64) | 95,3 % (61/64) | 98,4 % (63/64) |
| Trasera | 60 m | 34,4 % (22/64) | 37,5 % (24/64) | 35,9 % (23/64) | 39,1 % (25/64) |
| Ambas | Todas | 77,9 % (299/384) | 79,7 % (306/384) | 77,9 % (299/384) | 79,4 % (305/384) |

En WebGL2 se recuperaron 17 aciertos y se perdieron 10. En WebGPU se recuperaron 15 y se perdieron 9. El perfil de juego falló a menos de 60 m en la trasera del autobús a 15 m en el escenario 4 en ambos motores y también a 30 m en el escenario 1 en WebGPU.

**La detección a 60 m sigue siendo débil.** En ambos motores pasó del 38,3 % al 39,8 % (49 a 51 de 128). A esa distancia las cajas miden entre 13,55 y 26,78 píxeles de ancho. La mejora se concentra en los pesados. Los cinco turismos y la furgoneta bajaron de 30 a 23 aciertos sobre 96 en WebGL2 y de 28 a 23 en WebGPU. Los dos pesados subieron de 19 a 28 de 32 en WebGL2 y de 21 a 28 en WebGPU. Son ocho situaciones de luz diurna por orientación y vehículo, con resultados que cambian mucho entre fondos. La medida cubre presencia, sin garantizar clasificación, frenada o distancia de seguridad.

| Tipo a 60 m | Original GL | Juego GL | Original GPU | Juego GPU |
| --- | ---: | ---: | ---: | ---: |
| Utilitario | 5/16 | 4/16 | 4/16 | 3/16 |
| Compacto | 4/16 | 4/16 | 4/16 | 3/16 |
| Berlina | 5/16 | 4/16 | 4/16 | 4/16 |
| Familiar | 5/16 | 4/16 | 4/16 | 4/16 |
| SUV | 6/16 | 4/16 | 6/16 | 5/16 |
| Furgoneta | 5/16 | 3/16 | 6/16 | 4/16 |
| Autobús | 10/16 | 15/16 | 11/16 | 15/16 |
| Camión | 9/16 | 13/16 | 10/16 | 13/16 |

La [comparación de detalle completo](estudio-webgl2.csv), anterior a la unificación de lotes, usó las mismas posiciones en WebGL2. También dio 306 de 384 y 51 de 128 a 60 m. Frente a ese ensayo, Juego perdió un acierto de furgoneta y recuperó uno del camión. Los recuentos de la primera versión en `d0000e2` corresponden a otra escena del simulador y se conservan al final como referencia histórica. El porcentaje de la propia flota original varía al cambiar de revisión.

### Conducción con la integración local

- En una copia de `af6f326` con los recursos de Juego se ejecutó el piloto original durante 7 segundos en autovía, semilla 7, posición inicial 0,02, 75 km/h iniciales y tráfico 46. Error lateral medio de 0,032 m y máximo de 0,11 m, cero salidas y cero golpes. La distancia mínima indicada fue de 95 m. La prueba apenas exigió interacción con otros vehículos. El único 404 del arranque registrado al repetir fue el icono de pestaña.
- Al comparar recorte activado y desactivado, las diferencias medias en los sensores delanteros fueron de 0,004 y 0,001 sobre 255 con las cámaras 0 y 3. En los traseros fueron 0,004 y 0,159. Tras tres segundos de marcha, forzar una nueva subida de los búferes de instancias dio 0,000 de diferencia media en los cuatro sensores.
- Una prueba de la lógica del mapa en el centro de Valencia simuló 60 s con 59 vehículos de media y 73 aparcados. Ningún solape entre coches ni golpe contra el coche propio. Hubo 12 vehículos fuera de la calzada en el 0,20 % de las muestras y una frenada máxima de 9,0 m/s². Las reglas de circulación y de trazado pertenecen al simulador y quedan fuera de esta rama.

## Cámara del piloto en la primera versión (`d0000e2`)

Se comparan la flota original y la nueva sobre el mismo recorrido generado con semilla 2026. La cámara delantera de 640 × 360 mira el frontal o la trasera de un único objetivo. Cada pareja comparte la posición, la pintura efectiva, la iluminación y el ruido del sensor. La distancia se mide sobre el trazado hasta la cara más próxima. El detector YOLOX del piloto conserva su preprocesado, sus pesos y sus umbrales.

Se cuenta un acierto si una caja de coche, autobús o camión solapa al menos un 50 % de la caja nominal proyectada, en términos de intersección sobre unión. Identificar un turismo como camión cuenta para esta medida de presencia. Las tasas describen estos fotogramas diurnos sin tráfico que tape el objetivo. Para medir otros riesgos harían falta pruebas de clasificación, falsas alarmas, oclusiones y conducción en movimiento.

### Comparación WebGL2

Se procesaron [384 pares completos](webgl2.csv), un total de 768 imágenes. Cada grupo reúne ocho tipos y ocho escenarios por tipo. La nueva flota obtuvo **342 aciertos de 384** frente a los **343 de la original**. Se recuperaron siete detecciones y se perdieron ocho. A 60 m el total pasó de 87/128 (68,0 %) a 88/128 (68,8 %).

| Vista | Distancia | Original | Nueva | Cambio en puntos porcentuales |
| --- | ---: | ---: | ---: | ---: |
| Frontal | 15 m | 100,0 % (64/64) | 100,0 % (64/64) | 0,0 |
| Frontal | 30 m | 100,0 % (64/64) | 98,4 % (63/64) | −1,6 |
| Frontal | 60 m | 76,6 % (49/64) | 75,0 % (48/64) | −1,6 |
| Trasera | 15 m | 100,0 % (64/64) | 98,4 % (63/64) | −1,6 |
| Trasera | 30 m | 100,0 % (64/64) | 100,0 % (64/64) | 0,0 |
| Trasera | 60 m | 59,4 % (38/64) | 62,5 % (40/64) | +3,1 |
| Ambas | Todas | 89,3 % (343/384) | 89,1 % (342/384) | −0,3 |

Las diferencias se calculan antes de redondear. Los dos fallos nuevos a menos de 60 m fueron el frontal de la berlina oscura a 30 m en el escenario 3 y la trasera del autobús a 15 m en el escenario 8. El detector original los había clasificado como camión.

| Tipo a 60 m | Original | Nueva |
| --- | ---: | ---: |
| Utilitario | 10/16 | 9/16 |
| Compacto | 10/16 | 9/16 |
| Berlina | 9/16 | 9/16 |
| Familiar | 9/16 | 9/16 |
| SUV | 12/16 | 11/16 |
| Furgoneta | 11/16 | 10/16 |
| Autobús | 15/16 | 16/16 |
| Camión | 11/16 | 15/16 |

La ganancia de los vehículos pesados compensa las pérdidas en otros tipos. Los cinco turismos bajaron de 50/80 a 47/80 a 60 m. A esa distancia, la mediana de la caja nominal de un turismo fue de 14,82 × 11,56 píxeles. Al exigir también la clase exacta `coche` en los cinco turismos, los aciertos pasaron de 72 a 78 a 15 m, de 52 a 57 a 30 m y de 33 a 35 a 60 m, sobre 80 casos por distancia.

La comparación utiliza los niveles alto y medio. Las distancias ensayadas quedan por debajo de los umbrales de 90 y 132 m que activan el nivel lejano.

### Ensayo de acabado

Se probaron por separado tres acabados en los 40 frontales de los cinco turismos a 60 m. La flota original obtuvo 29 aciertos y la nueva, 26. Simular luz diurna en las ópticas mantuvo los 26. Reducir la metalicidad de la pintura y limitar su oclusión a la luz ambiental dio 27, tanto con luz diurna como sin ella. El único acierto recuperado correspondía al compacto del séptimo escenario y su confianza era 0,143 frente al umbral de 0,14. Se mantuvo la pintura inicial por el escaso cambio y la pérdida de contraste que se apreciaba en los reflejos de cerca. Este ensayo reutilizó el fondo fuera del área central de la imagen. Se informa por separado de la comparativa de fotogramas completos.

### Control de WebGPU

Se procesaron [48 pares con WebGPU](webgpu-control.csv) en la primera ubicación. Cada celda representa ocho vehículos. Los dos conjuntos sumaron 8/8 aciertos en cada una de las cuatro combinaciones de 15 y 30 m. A 60 m, el original acertó 4/8 de frente y 2/8 de espaldas. La nueva flota acertó 3/8 y 2/8 respectivamente. El total pasó del 79,2 % (38/48) al 77,1 % (37/48). La cobertura de una única ubicación y una única pintura por tipo limita las conclusiones de este control.

## Integración y rendimiento de la primera versión

Se sustituyó en memoria el import de `src/trafico.js` usando `probar.py`. En el arranque normal del simulador se mostraron el asfalto, el terreno, la vegetación y la ciudad. La prueba por pasos utilizó la opción `?paso&calidad=baja&sombras=512&ms=1&simple&sin=veg,ciudad&v=60&s=.034&semilla=2026`, con `&gl` para repetirla en WebGL2.

- Chromium dibujó la flota del simulador en WebGPU y WebGL2 y se revisaron las capturas. En los dos motores, 46 vehículos se repartieron entre 2 de detalle alto, 5 medio y 39 bajo en los dos primeros muestreos. En el tercero pasaron a 3, 4 y 39. La lista interna de errores del simulador quedó vacía. El icono de pestaña del simulador original devolvía 404.
- En el estudio se revisaron la vista de escritorio y la estrecha, el perfil de los pesados y la vista nocturna de los frenos. Se recorrieron las 24 combinaciones de tipo y nivel y se probaron pintura, dirección, rodadura, luces, articulación y cámara en WebGL2. La vista del compacto se comprobó también en WebGPU.
- En la prueba de CPU aislada, 1.000 actualizaciones de la nueva flota con una media de 44,90 vehículos dieron una mediana de 0,10 ms y un percentil 95 de 0,20 ms. En otra ejecución el percentil 95 llegó a 0,30 ms. La resolución del reloj del navegador limita la precisión de estas muestras. Estas cifras excluyen el dibujo del mundo.
- En una prueba corta de la escena completa con 46 vehículos, calidad baja y 960 × 540 en WebGL2, el renderizado por software solo produjo 3 intervalos en 26,52 segundos, unos 0,11 FPS. El entorno compartía CPU con el detector y otras tareas. SwiftShader emitió advertencias de rendimiento. La muestra sirve para comprobar que la prueba termina y exporta el JSON. Es demasiado pequeña para estimar la velocidad de una tarjeta física.

La comprobación de CPU y la medición del mundo preceden al cambio de los neumáticos lejanos. Tras ese cambio se comprobaron en WebGL2 las posiciones de las 14 ruedas de los pesados con sus matrices reales. La última ampliación del JSON de rendimiento, que registra las mallas y los triángulos, se verificó con datos de control. Para repetir la medición completa, consulta [las instrucciones de Windows](README.md#medir-la-integración).

## Comprobación en la base de integración

En `5a0be41` se eliminó `DynamicDrawUsage` de la nueva flota y se verificó la carga de las ocho miniaturas y del compacto en el estudio con WebGL2 y WebGPU. Las miniaturas se dibujan al abrir el estudio. Las medidas del detector anteriores a este cambio conservan como referencia `d0000e2`.
