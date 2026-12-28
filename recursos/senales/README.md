# Señales de España

Este módulo contiene 457 fichas numeradas del Reglamento General de Circulación. Se trazan las 58 de peligro, las 103 de reglamentación y 266 de indicación, entre ellas los 24 paneles complementarios. Incluye también 12 elementos de balizamiento con claves internas B-. Son 439 modelos propios.

Las otras 30 fichas de indicación son carteles azules de destino. El índice las identifica con `externa: true` y la galería las lista al pie. Su representación se reserva a la orientación de la carretera. El módulo tampoco construye pórticos ni puentes.

## Probar en Windows 11

En la raíz del simulador ejecuta `py -m http.server 8123 --bind 127.0.0.1` y abre [el catálogo](http://127.0.0.1:8123/senales.html). También funciona con `python3` y el mismo comando. Usa un navegador actual. No hay compilación ni descargas de fuentes o imágenes.

- [Vista nocturna de una R-301](http://127.0.0.1:8123/senales.html?noche#R-301). El icono del faro conmuta el haz. Arrastra para girar y acercar, o usa las flechas y las teclas + y − sobre el modelo. El doble clic restablece la vista.
- [WebGL2](http://127.0.0.1:8123/senales.html?gl). La opción del simulador es `gl`. Sin ella se solicita WebGPU con respaldo WebGL2. La etiqueta del visor muestra el motor activo. La ficha y la descarga de SVG siguen disponibles sin 3D.
- [Pruebas](http://127.0.0.1:8123/senales.html?pruebas) y [pruebas WebGL2](http://127.0.0.1:8123/senales.html?pruebas&gl). Elige comprobar fichas, medir 500 señales o probar el piloto. Guarda el JSON de cada prueba para comparar equipos.

## Uso en la carretera

La rama entrega el catálogo independiente. La carretera actual sigue utilizando su propio montaje en `src/mundo/via.js`. Para integrar el nuevo lote, sustituye ese montaje al construir el tramo y actualiza los faros con la transformación del vehículo en cada fotograma. No dupliques las señales existentes.

~~~js
import { lote, poste, senal, medidas, svg } from './src/mundo/senales-es.js';

const objetos = lote([
  { codigo: 'R-301', datos: { velocidad: 90 }, via: 'convencional', x: -4, z: 40, giro: Math.PI },
  { codigo: 'P-18', via: 'convencional', x: -4, z: 85, giro: Math.PI },
  { codigo: 'R-301', datos: { velocidad: 50, obras: true }, x: -4, z: 120, giro: Math.PI },
  { codigo: 'B-CONO', x: -2, z: 150 }
]);
escena.add(objetos);
objetos.faros(matrizMundoCoche, lucesEncendidas);
// Cuando deje de usarse el tramo
objetos.liberar();
~~~

Las coordenadas se expresan en metros. El origen de cada pieza está en el suelo. La cara mira a +Z en coordenadas locales. Un vehículo que avanza hacia +Z ve de frente una señal con `giro: Math.PI`. Para seguir la tangente de la carretera se admite `matriz` en lugar de `x, y, z, giro`. La matriz de los faros es la del coche, con +X hacia la izquierda, +Y arriba y +Z hacia delante. `objetos.faros(matriz, encendidos, intensidad)` modela el retorno hacia la fuente en función de la dirección, distancia, observador e incidencia. La intensidad predeterminada es 5.

| Función | Resultado |
| --- | --- |
| `senal('R-301', {velocidad: 70})` | `CanvasTexture` sRGB independiente, lado mayor de 1024 px por defecto, ajustable entre 32 y 4096. Llama a `dispose()` al retirarla. |
| `svg('S-800', {distancia: 150})` | Documento SVG autocontenido, con las mismas curvas que la textura. |
| `medidas('R-301', 'autovía')` | Código, forma, ancho, alto, altura libre, espesor y diámetro o lado cuando proceda. |
| `poste('R-2', 'calle')` | Malla individual para examinar una pieza, con `faros()` y `liberar()`. |
| `lote(lista, opciones)` | Una malla indexada, un material TSL y un atlas compartido para todo el tramo. Es la vía eficiente para 500 elementos. |
| `ficha(codigo)`, `catalogo`, `balizas` | Metadatos de tipo, grupo, nombre y disponibilidad. |

Un código desconocido da `RangeError`. En fichas externas, `senal`, `svg`, `medidas` y `poste` devuelven `null`. Filtra las fichas externas antes de crear un lote. Para mapas que indican solo la familia P-9, P-13, S-26 u otra familia sin código base se toma la variante «a».

### Tamaño y configuración

| Vía | R-301, diámetro | P-1, lado nominal | Altura libre usual |
| --- | ---: | ---: | ---: |
| `autovia` | 1,20 m | 1,75 m | 2,00 m |
| `convencional` con arcén de al menos 1,50 m | 0,90 m | 1,35 m | 1,80 m |
| `sin arcen` | 0,60 m | 0,90 m | 1,50 m |
| `calle` sobre acera | 0,60 m | 0,90 m | 2,20 m |

Se admiten tildes y `{tipo: 'convencional', arcen: 1}` para un arcén estrecho. En este último caso la altura libre baja a 1,50 m. Las flechas, hitos y balizas tienen sus propias cotas. En las fichas `variable: true`, la anchura y altura son ejemplos de proyecto ajustables con `datos.ancho` y `datos.alto`. El replanteo y la separación lateral dependen de la vía. Para una placa que se instala en un soporte existente se puede pasar `datos.sinPoste: true` y desplazar su origen con `y`.

| Datos opcionales | Señales |
| --- | --- |
| `velocidad`, también `v` o `valor` en discos | R-301, R-411, R-501 |
| `obras: true`, `circunstancial: true` | Fondo amarillo o naranja en las familias autorizadas. P-18 se representa en amarillo. |
| `pendiente`, `masa`, `longitud`, `anchura`, `altura` | P-16 y restricciones de vehículos correspondientes |
| `distancia`, `izquierda`, `derecha`, `texto` | S-800 a S-860. Los números de distancia se expresan en metros y las cadenas conservan su unidad. |
| `servicio`, `leyenda` | S-122 y pie de las señales de servicio. S-122 y S-860 admiten la placa en blanco del catálogo. |
| `ruta`, `km`, `europea`, `red` | Hitos, identificadores y marcas kilométricas |
| `destino`, `destinos`, `sentido`, `salida`, `poblado`, `nombre` | Textos variables de orientación y localización |
| `galones: 1`, `2` o `4`, `sentido: 'izquierda'` | B-CURVA de 0,40, 0,80 o 1,60 m de ancho |
| `izquierda: true`, `azul: true` | B-ARISTA izquierdo y B-VERTICE azul, respectivamente |

### Coste y lectura óptica

El atlas deduplica las caras con el mismo código y datos. Por defecto utiliza celdas de hasta 512 px y un lado máximo de 4096 px. Las opciones de lote son `via`, `maximo` (512, 1024, 2048 o 4096), `resolucion` (128, 256, 512, 1024 o 2048), `sombras` y `optica`. La resolución efectiva disminuye con el número de variantes distintas. Un atlas de 4096² RGBA8 ocupa aproximadamente 85,3 MiB con mipmaps, además del lienzo de origen. Se recomienda repetir una misma descripción de datos para placas idénticas. La malla es estática y se descarta por lote completo. En recorridos extensos conviene agrupar por tramos.

La textura directa y la descarga SVG conservan las proporciones nominales. En `lote` y `poste`, la R-301 reserva una segunda celda con trazos compensados para tamaños pequeños. El material mezcla gradualmente ambas a partir de la huella proyectada de la textura entre unos 72 y 40 píxeles. La geometría física se mantiene. Usa `optica: false` en `lote` para omitir esa segunda celda. La representación no consulta al piloto ni le transmite datos. Las cifras de lectura corresponden al lote con el material propio.

## Referencias

- [Reglamento General de Circulación consolidado](https://www.boe.es/buscar/act.php?id=BOE-A-2003-23514), anexo I, apartados 3 y 5.
- [Real Decreto 465/2025](https://www.boe.es/boe/dias/2025/06/17/pdfs/BOE-A-2025-12199.pdf), catálogo oficial, tomos I y II. Se consultaron las denominaciones, convenciones, formas y fichas acotadas.
- [Orden FOM/534/2014, Norma 8.1-IC](https://www.boe.es/boe/dias/2014/04/05/pdfs/BOE-A-2014-3654.pdf), especialmente 3.4.3.1, 4.4.3.1 y 8.5.
- Las denominaciones oficiales proceden de una disposición legal, conforme al [artículo 13 del TRLPI](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930#a13). Los trazados, mallas y el escenario de demostración se generan con código propio. Se utiliza three.js ya incluido en el repositorio. No se distribuyen modelos, fotos, tipografías, láminas ni texturas de terceros.

Los pictogramas son interpretaciones vectoriales para simulación. Se simplifican algunos detalles, escudos, letras, colores y herrajes. La tipografía de las leyendas depende del sistema. Las prestaciones fotométricas y las dimensiones de elementos dependientes del emplazamiento requieren una comprobación profesional si se pretende fabricar o instalar señalización física.

## Comprobaciones en Cloud

Se usó Chromium 156 en Linux con SwiftShader por software. El catálogo pasó en WebGL2 y WebGPU las comprobaciones del banco de 723 variantes SVG y 1.756 combinaciones de medidas. Se revisaron las láminas por familias, el visor de día y de noche, la vista posterior, los faros, los filtros, el tamaño móvil y la descarga de una R-301 de obras a 120 km/h. Al forzar la pérdida de WebGL2 se conservó la ficha en SVG.

### Escena de 500 piezas

Se colocaron los 439 modelos y 61 repeticiones en un mosaico ortográfico, con un único lote y sin pases de sombras. Se midió el pase de color a 1920 × 1080 en un destino de media precisión. Se calentaron cuatro fotogramas y se cronometraron ocho, con lectura final de un píxel para esperar al motor. Para repetir esta muestra desde la consola del navegador en el catálogo, importa `./recursos/senales/banco.js` y llama a `rendimiento({gl: true, cuadros: 8})` o cambia `gl` a `false`. El botón del banco usa 40 fotogramas para la prueba local.

| Motor por software | Llamadas por cuadro | Triángulos | Tiempo por cuadro | FPS |
| --- | ---: | ---: | ---: | ---: |
| WebGL2 | 1 | 154.286 | 709,80 ms | 1,4 |
| WebGPU | 1 | 154.286 | 542,95 ms | 1,8 |

Hay 233.358 vértices, 13.052.616 bytes de geometría y 440 celdas en un atlas de 4096 × 4096. Se contabiliza una celda óptica adicional. El tiempo de esta CPU compartida depende de la carga simultánea. **Queda por medir el objetivo de 60 FPS en la RTX 3070** y el rendimiento del simulador completo una vez integrado el lote.

### R-301, comparación con el detector del simulador

El banco usa `Sensores.imagen('del', ...)` y `Senales.paso` sin modificar. Cámara frontal de 640 × 360, 42° de campo vertical, cuatro muestras y ruido de sensor. La referencia usa `señalLimite` y la geometría, escala, altura y material de `src/mundo/via.js`. Las placas nuevas se generan con `lote` y las cotas de cada vía. La distancia se mide en Z desde la cámara a la cara del disco.

Son 30 secuencias por celda, con diez velocidades de 30 a 120 km/h en pasos de 10 y desplazamientos de 3,2, 4,2 y 5,1 m hacia la derecha. Se cuenta la primera lectura firme en cinco fotogramas por secuencia, con pequeños desplazamientos idénticos y detector nuevo para cada caso. Por motor se compararon 180 secuencias de referencia y 180 del lote final. Se reutilizaron los resultados de la referencia al repetir las señales nuevas después del ajuste óptico.

| Vía | Distancia | Actual, ambos motores | Nueva, WebGL2 | Nueva, WebGPU |
| --- | ---: | ---: | ---: | ---: |
| Convencional con arcén | 15 m | 83,3 % | 90 % | 90 % |
| Convencional con arcén | 25 m | 0 % | 86,7 % | 86,7 % |
| Convencional con arcén | 40 m | 0 % | 0 % | 0 % |
| Autovía | 15 m | 26,7 % | 90 % | 90 % |
| Autovía | 25 m | 0 % | 90 % | 90 % |
| Autovía | 40 m | 0 % | 73,3 % | 76,7 % |

| Resultado por motor | Aciertos | Velocidad equivocada | Sin lectura firme |
| --- | ---: | ---: | ---: |
| Actual, WebGL2 | 33 | 3 | 144 |
| Actual, WebGPU | 33 | 3 | 144 |
| Nueva, WebGL2 | 129 | 0 | 51 |
| Nueva, WebGPU | 130 | 0 | 50 |

El detector de esta revisión no tiene plantilla de 110 km/h. Esa velocidad se conserva en el denominador y limita el acierto posible al 90 %. El JSON ofrece también el desglose de las velocidades con plantilla. Las seis confusiones de la referencia fueron lecturas de 60 en placas de 80. A 40 m, un disco convencional de 0,90 m ocupa aproximadamente 10,55 píxeles. El detector pide un componente rojo de al menos 11 × 11 píxeles. El disco de autovía ocupa unos 14,07 píxeles.

La comparación es una prueba aislada de día con fondo e iluminación constantes. La altura y el tamaño físico cambian al adoptar las cotas del catálogo. La tipografía instalada puede afectar a la referencia actual. Las cifras no miden una ruta real, distintas condiciones meteorológicas ni la lectura nocturna del piloto.
