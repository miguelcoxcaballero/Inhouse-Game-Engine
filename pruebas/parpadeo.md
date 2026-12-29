# Estabilidad de hojas y sombras al mover la cámara

Las pruebas comparan movimientos de cámara idénticos antes y después del cambio de materiales. Se usaron los shaders y las texturas del juego con Chromium 156 y tres configuraciones de renderizado por software. Las mediciones describen escenas controladas y no permiten calcular la tasa de imágenes por segundo en una RTX 3070.

Cada desplazamiento de un píxel se divide en ocho pasos iguales. En todos los casos se lee la imagen lineal de ocho bits por canal, antes de convertirla a sRGB para mostrarla. Las columnas de variación usan la mediana de los cambios porcentuales de cada pareja. El recuento de vistas indica cuántas parejas se compararon. En los indicadores de error interesa bajar. La cobertura, el contraste y el gradiente permiten apreciar cuánto detalle se conserva.

## Por motor

| Motor | Copas con MSAA | Saltos de más de 25 | Sombras | Error del filtro | Píxeles distintos en sensores |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGL 2 con Mesa | 6 | -18,38 % | 20 | -72,28 % | 0 |
| WebGL 2 con SwiftShader | 6 | -17,11 % | 10 | -72,30 % | 0 |
| WebGPU con SwiftShader | 6 | -16,76 % | 10 | -72,33 % | 0 |

Se repitió la captura con la vista del piloto en cada una de las 70 parejas. Cambiaron **0 píxeles** de color en total. En la tabla por motor figuran las 18 vistas de hojas con MSAA y las 40 de sombras. Las otras 12 de hojas se hicieron con MSAA desactivado. En ellas hubo 0 parejas con variación en los indicadores.

## Hojas

Se ensayaron dos grupos de tres especies, con viento y geometría fijos. Se usaron 3 árboles a 17 metros, 7 a 44 metros y 13 a 84 metros. En la variante sin MSAA se utilizaron las dos primeras distancias. Las vistas de 640 × 320 se compararon con el material anterior a 2560 × 1280, promediando cada bloque de 4 × 4 en espacio lineal. La máscara es la misma para ambos materiales y abarca las hojas de la referencia y su contorno.

| Medida | Vistas | Disminuye en | Mediana antes | Mediana después | Variación típica |
| --- | ---: | ---: | ---: | ---: | ---: |
| Saltos de luminancia mayores de 25, % | 18 | 18 | 3,5502 | 2,9841 | -17,44 % |
| Error frente a la imagen ampliada | 18 | 18 | 6,6059 | 5,9633 | -7,17 % |
| Desviación durante el desplazamiento | 18 | 18 | 5,2724 | 4,7380 | -9,48 % |
| Cobertura de hojas, % | 18 | 0 | 74,6074 | 76,3417 | +1,99 % |
| Contraste con el cielo | 18 | 0 | 63,9137 | 65,9658 | +2,84 % |
| Gradiente horizontal | 18 | 18 | 12,8296 | 12,3338 | -3,88 % |

Un salto es la diferencia absoluta de luminancia entre pasos de un octavo de píxel. Para calcular la cobertura se cuentan los píxeles separados más de 22 niveles de la luminancia del fondo. La desviación se mide respecto a una interpolación lineal de los dos extremos. La interpolación solo sirve de referencia para medir.

## Sombras

Sobre un plano de 384 × 240 se proyectaron las sombras de una palmera y de una valla de barras finas. Se usaron mapas de 1024 y 2048 píxeles, diferentes distancias de enfoque y dos posiciones solares. Se congelaron los mapas tras el primer dibujo completo. La referencia usa 64 comparaciones distribuidas en el disco del filtro para la misma luz y la misma geometría.

| Medida | Vistas | Disminuye en | Mediana antes | Mediana después | Variación típica |
| --- | ---: | ---: | ---: | ---: | ---: |
| Diferencia después de alinear un píxel | 40 | 40 | 8,0101 | 0,0000 | -100,00 % |
| Píxeles con cambios de más de 10 niveles al alinear | 40 | 40 | 23584,0000 | 0,0000 | -100,00 % |
| Desviación durante el desplazamiento | 40 | 40 | 0,2903 | 0,2463 | -30,85 % |
| Error frente al filtro de 64 muestras | 40 | 40 | 5,3195 | 1,4318 | -72,28 % |
| Raíz del error cuadrático medio | 40 | 40 | 6,8257 | 1,8278 | -72,16 % |
| Percentil 95 del error | 40 | 39 | 13,0000 | 4,0000 | -72,38 % |

La prueba de alineación compara el primer dibujo con el último compensando el píxel de desplazamiento. Se mide el canal rojo en la penumbra y sus vecinos. La variación máxima del oscurecimiento acumulado respecto a la referencia de 64 muestras fue del 0,51 % después del cambio.

Los indicadores no abarcan giros de cámara, nuevos objetos que entran a la vista ni el cambio de posición del sol. La prueba incluye ambas posiciones solares como escenas independientes.

## Repetir la prueba de regresión

Con Playwright y Chromium disponibles, ejecuta desde la raíz de la rama de gráficos los tres comandos siguientes. Para usar otro ejecutable de Chromium se admite la variable de entorno `CHROMIUM`. El último comando necesita Mesa en Linux.

```sh
node pruebas/parpadeo.cjs gl
node pruebas/parpadeo.cjs gpu
node pruebas/parpadeo.cjs mesa
```

La prueba corta usa los recursos locales. Compara dos materiales con la misma geometría y la misma fase del viento. Para el árbol se comprueban la cámara con MSAA, un destino sin muestras con el material de alta calidad, el modo sin antialiasing en las dos vistas y la reactivación. Se exige igualdad de color en esas cinco comparaciones de control. En la imagen del conductor con MSAA se comparan los saltos de más de 25 niveles entre pasos de un octavo de píxel.

La segunda escena proyecta barras finas sobre un suelo liso. Prueba las tres cascadas a distintas distancias. El filtro original queda disponible en el propio motor para la cámara del piloto. La prueba comprueba que la muestra de esa cámara coincide, que se mantiene la iluminación media y que al compensar el desplazamiento hay menos saltos en la vista del conductor.

La serie extensa de las tablas usa dos grupos de especies, dos tamaños de mapa de sombras y más posiciones de cámara que la prueba corta. Se midió en la versión del simulador correspondiente a `5af44b1` con los cambios de esta entrega. El comando de regresión permite detectar si un cambio posterior reintroduce el problema en las escenas de control. Las transiciones entre dos mapas de sombras también se prueban por separado en `pruebas/cascadas.cjs`.

## Coste con la ciudad cargada

En Valencia (39,4699, −0,3763) se fijaron el punto de vista, la escena y el tiempo del viento. La cámara 2 usó 1024 × 576, calidad alta y cuatro muestras por píxel en WebGL 2 con Mesa por software. El tiempo de cada imagen incluye la espera hasta que el renderizador termine de dibujarla. En todos los tríos se actualizaron las dos primeras cascadas en cada imagen y la tercera en la última.

En cuatro cargas independientes en orden anterior, propuesta, propuesta, anterior, la media de la propuesta subió un 12,3 %. Durante la última carga aparecieron 21 edificios más. Hubo diferencias visibles incluso entre dos capturas de la versión anterior.

Para controlar esas diferencias se alternaron las cuatro combinaciones de filtros en una misma carga. Tras cuatro tríos de calentamiento se midieron ocho rondas de doce imágenes con el orden equilibrado. Dos capturas repetidas de la versión anterior fueron idénticas entre sí y ocurrió lo mismo con las dos de la propuesta.

| Ajuste | Tiempo medio por imagen | Mediana de la diferencia relativa por ronda | Rondas más rápidas que el anterior |
| --- | ---: | ---: | ---: |
| Anterior | 1901,63 ms | — | — |
| Solo hojas | 1898,06 ms | +0,97 % | 4 de 8 |
| Solo sombras | 1888,34 ms | +1,58 % | 4 de 8 |
| Ambos | 1873,91 ms | +1,45 % | 4 de 8 |

Con los dos cambios, las diferencias por ronda van de −13,4 % a +8,9 %. La prueba con la misma ciudad no muestra una tendencia clara de coste. En esta segunda medición las dos alternativas están compiladas a la vez y se eligen con dos uniformes de prueba. Se compara el trabajo de dibujar cada opción. Quedan fuera el coste de compilar cada versión por separado y el rendimiento en una tarjeta gráfica física.
