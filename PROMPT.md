# Encargo: simulador de conducción autónoma con dos cámaras (WebGPU)

Trabaja en la rama `simulador-conduccion` del repositorio `miguelcoxcaballero/Inhouse-Game-Engine`. Lee primero `README.md` y todo `src/`. Ya existe la base (trazado de carretera y modelos de coche); todo lo demás falta. No toques `main`.

## Para qué es

Quiero poner una Raspberry Pi en mi coche, un Renault Megane, y acabar teniendo un sistema de ayuda a la conducción parecido a openpilot. Esta web es el banco de pruebas: un entorno realista donde conducir a mano y probar el piloto. El código de percepción y control debe estar separado del simulador para poder portarlo después.

## Resultado

Una web estática, sin compilación, con three.js `WebGPURenderer` y WebGL2 como respaldo, publicada en GitHub Pages. Tiene que ir fluida (objetivo: 60 FPS a 1080p) en un portátil con gráfica integrada.

Orden de prioridad:
1. Coche que conduzco: modelo y conducción.
2. Detección y mantenimiento de carril.
3. Velocidad adaptativa y cambio de carril.
4. Interfaz.
5. Detalle del mundo.

Haz que funcione de principio a fin cuanto antes y mejora después. Haz commit en cada paso que funcione.

## Mundo

- España, generado con semilla (`?semilla=7`). Usa `src/road.js`: autovía 2+2, carretera convencional, avenida, calle de ciudad y puerto de montaña.
- Carreteras que se curvan, con cambios de rasante e irregularidades: parches, grietas, marcas gastadas, baches leves que muevan la suspensión.
- Marcas viales según la norma española: discontinuas de 5 m con 12 m de hueco en autovía, 3,5/9 en convencional y 2/5,5 en ciudad; líneas de borde continuas.
- Montañas, relieve mediterráneo, pinos, olivos, naranjos, cipreses y palmeras. Bionda, señales de límite, pórticos azules y postes kilométricos.
- Ciudad con edificios de viviendas españoles: ladrillo y estuco, balcones, toldos, persianas, bajos comerciales, coches aparcados y calles laterales.
- Sol con sombras, cielo con nubes, niebla de distancia y reflejos en los coches.

## Usar Forja

Forja es mi motor en Rust, en `main`, carpeta `engine/`. No se ejecuta aquí: porta su lógica a JavaScript.
- `crates/forja_ai/src/driver.rs`: IDM, MOBIL y pure pursuit, para el tráfico y el control.
- `data/handling/cars.toml`: parámetros de manejo por tipo de coche.
- `crates/forja_city/src/`: paletas, fachadas y mobiliario de Madrid y Valencia.

## Coches

- El coche propio es un Megane de cinco puertas con las medidas reales. La base actual es un diseño propio con esas medidas: corrige la trasera, que parece de familiar, los faros y los pilotos. Permite sustituirlo por un GLB en `modelos/coche.glb` si existe.
- Lleva una cámara delantera tras el retrovisor, como el dispositivo de comma, y otra trasera.
- Tráfico variado con los tipos de `src/cars.js`: distintos modelos, colores y velocidades, en los dos sentidos, con adelantamientos.

## Controles (teclado de GTA V)

- W acelerar, S frenar y marcha atrás, A/D girar, Espacio freno de mano, V cambiar cámara, C mirar atrás, H luces, E claxon, ratón para mover la cámara.
- Flechas izquierda y derecha: intermitentes, con sonido y luces.
- Doble pulsación de flecha abajo: activar o desactivar el piloto, con un aviso sonoro propio al activar y otro al desactivar.
- Frenar o girar el volante desactiva el piloto. Acelerar lo anula mientras mantengo la tecla.

Física: modelo de bicicleta dinámico con neumáticos que saturan, transferencia de carga visible, colisiones y salida de la vía.

## Piloto: regla principal

El piloto solo recibe tres entradas:
1. La imagen de la cámara delantera.
2. La imagen de la cámara trasera.
3. Un GPS simulado: posición, velocidad y rumbo a 10 Hz, con ruido y retardo.

No puede leer velocímetro, posición exacta, trazado, estado del tráfico ni ningún otro dato del simulador. Pon la percepción y el control en módulos que no importen nada del mundo, y añade una prueba que falle si lo hacen. Puede conocer los parámetros de sus cámaras y sus propias órdenes.

### Percepción

- Carril: con los píxeles reales de la cámara. Vista de pájaro, detección de líneas, ajuste de curva para las dos líneas a la vez, seguimiento temporal y corrección del cabeceo usando que las líneas son paralelas. Distinguir discontinua de continua y detectar los carriles contiguos.
- Vehículos: lo ideal es un detector real en el navegador. Si no va bien con imagen sintética, se acepta una máscara de clases renderizada desde la misma cámara, que respete oclusiones y campo de visión. En ese caso la distancia se calcula solo con píxeles (base de la caja y ancho aparente), y la interfaz y el README deben decir que esa parte es simulada.
- Señales de límite: leerlas en la imagen.
- Entorno 360: combinar las dos cámaras con memoria. Los coches que entran en los ángulos muertos laterales se siguen estimando con su última velocidad y se dibujan de otra forma, para que se note que son una estimación. Las líneas ya recorridas también se recuerdan.

### Control

- Mantener el carril centrado, incluidas curvas de montaña.
- Velocidad adaptativa: el menor valor entre el límite leído, la velocidad segura para la curva que ve y la distancia al coche delantero. Debe poder parar detrás de uno detenido y volver a arrancar.
- Con el piloto activo, el intermitente pide un cambio de carril. Solo lo hace si hay carril, la línea es discontinua y no hay coche delante, detrás ni al lado. Si no puede, espera y dice el motivo. El intermitente se apaga al terminar.
- Si pierde las líneas, avisa y pide que tome el control.

## Interfaz

Panel lateral al estilo de la pantalla de un Tesla, con diseño propio y sin logotipos:
- Velocidad, límite leído, velocidad fijada y estado del piloto.
- Vista 3D de lo que percibe el coche: carriles, coches alrededor y trayectoria prevista. Debe dibujarse solo con la salida de la percepción.
- Imagen de las dos cámaras con las líneas y cajas detectadas encima.
- Tecla para comparar la percepción con la realidad, con el error en metros. Es solo para depurar.

Textos en español, cortos.

## Comprobación

- Modo sin interfaz a paso fijo para probar el piloto en bucle cerrado con Playwright. SwiftShader sirve si no hay gráfica; es lento.
- Mide por tramo (autovía, avenida, calle, montaña) y con al menos 3 semillas: error lateral medio y máximo, salidas de carril, distancia mínima al coche delantero y cambios de carril completados. Objetivo: vuelta completa sin salirse.
- Prueba tanto WebGPU como WebGL2: al leer una textura cambian la orientación vertical y la alineación de filas a 256 bytes.
- Mira capturas del coche, de cada tramo y de la interfaz antes de dar algo por terminado.
- No des por hecho lo que no hayas medido. Al acabar, dime qué funciona, qué falla y con qué cifras.

## Publicación

Publica en GitHub Pages desde la rama `gh-pages` y dame el enlace. Si no puedes activar Pages, dime qué opción tengo que tocar.
