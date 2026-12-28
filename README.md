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
| `?gl` | Fuerza WebGL2 en lugar de WebGPU |

Tramos: autovía hasta 0,40; convencional hasta 0,50; avenida hasta 0,60; calle hasta 0,70; puerto de montaña hasta el final.

## Controles

| Tecla | Acción |
| --- | --- |
| W, S | Acelerar; frenar y marcha atrás |
| A, D | Girar |
| Espacio | Freno de mano |
| V, C, ratón | Cambiar de cámara, mirar atrás, mover la vista |
| ← → | Intermitentes. Con el piloto activo, piden cambio de carril |
| ↓ dos veces | Activar o desactivar el piloto |
| H, E, R | Luces, claxon, recolocar el coche |
| K, P, Tab | Calidad, comparar percepción y realidad, ocultar la pantalla lateral |

Frenar o girar desactiva el piloto. Acelerar lo anula mientras se mantiene.

## Qué ve el piloto

Solo recibe la imagen delantera, la trasera (640×360) y un GPS a 10 Hz con ruido, deriva y retardo. Corre en otro hilo y todo entra por `src/puente.js`. `node pruebas/aislamiento.mjs` falla si algún módulo de `src/piloto/` importa algo del mundo o recibe otro mensaje.

- **Carril:** crestas claras en los píxeles, ajuste conjunto de las dos líneas y seguimiento con cabeceo y cambio de rasante. Distingue líneas continuas y discontinuas.
- **Vehículos:** detector YOLOX-nano ejecutado en el navegador sobre la imagen. No hay máscaras ni posiciones del simulador. La distancia sale de la base, la anchura y la altura de la caja.
- **Límites:** se leen en la imagen de la señal.
- **Entorno 360:** une las dos cámaras. En los ángulos muertos los coches se estiman con su última velocidad y se dibujan de otra forma.
- **Control:** IDM y MOBIL para distancia y huecos, persecución pura para la dirección. Portados de `driver.rs` de Forja.

Es una simulación: no sirve para conducir un coche de verdad.

## Poner un modelo propio del coche

Copia el archivo a `modelos/coche.glb` y escribe `["coche.glb"]` en `modelos/lista.json`.

## Pruebas

| Orden | Qué comprueba |
| --- | --- |
| `node pruebas/aislamiento.mjs` | El piloto no puede leer nada del simulador |
| `node pruebas/fisica.mjs` | 0-100, velocidad máxima, frenada y agarre |
| `node pruebas/rapida.mjs 7 .02 90 v=100 camb=20` | Decisiones del piloto con percepción sintética |
| `node pruebas/bucle.cjs 7 .50 .54 v=50` | Bucle cerrado completo, con las imágenes de verdad |

<!--RESULTADOS-->

## Licencias

Texturas y modelos CC0 de Poly Haven, YOLOX-nano (Apache 2.0), onnxruntime-web y three.js (MIT). Detalle en `recursos/LICENCIAS.md`.
