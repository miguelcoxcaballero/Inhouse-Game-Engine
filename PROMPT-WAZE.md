# Encargo: puente entre el simulador y la app real de Waze

Copia todo lo que hay debajo de la línea y pégalo en ChatGPT.

---

Quiero ver la app REAL de Waze funcionando dentro de mi simulador de conducción web, en un móvil dibujado a la derecha de la pantalla, y que Waze crea que está donde está el coche del simulador. No quiero una imitación de Waze.

## Punto de partida

- Repositorio: https://github.com/miguelcoxcaballero/Inhouse-Game-Engine
- Clona solo la rama del simulador, porque el repositorio completo pesa casi 1 GB:
  `git clone --single-branch -b simulador-conduccion https://github.com/miguelcoxcaballero/Inhouse-Game-Engine simulador`
- Crea la rama `puente-waze` a partir de `simulador-conduccion`. Trabaja solo dentro de una carpeta nueva, `puente/`. No toques nada más: el panel dentro del simulador lo hace otra persona siguiendo el protocolo de abajo.
- El simulador es una web estática en https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/
- Mi PC tiene una RTX 3070. Pregúntame el sistema operativo si no lo sabes; si no contesto, haz Windows 11 primero.
- Tengo el paquete de Waze en mi PC: `com.waze` 5.30.5.0 (versionCode 1030763), en formato `.apkm`. Es un zip con `base.apk` y varios `split_config.*.apk`. Solo trae código arm64-v8a y armeabi-v7a (no x86) y pide Android 12L o superior.

## Cómo tiene que funcionar

Una web de GitHub Pages no puede ejecutar una app de Android, y Waze es una app cerrada con código nativo. Así que NO la descompiles, NO la modifiques y NO intentes portarla a JavaScript o WebAssembly. Haz esto:

1. Waze, sin tocar, corre en el emulador oficial de Android en mi PC.
2. Un programa puente, también en mi PC, habla con el emulador y con el simulador.
3. El puente recibe la posición del coche y la pone como GPS del emulador.
4. El puente manda la pantalla del emulador al simulador y devuelve mis toques al emulador.

## Emulador

- Usa una imagen x86_64 de Android 13 o superior que traduzca código ARM64. Comprueba de verdad que Waze arranca en ella; no lo des por hecho. Si una imagen no vale, prueba otra y deja escrito cuál funciona.
- Pantalla vertical de móvil, por ejemplo 1080×2340, con aceleración por GPU y sin ventana propia si es posible.
- Instala Waze a partir de la ruta de mi `.apkm`: extrae en una carpeta temporal y usa `adb install-multiple` con `base.apk`, el split de arquitectura, el de densidad y el de español. Como alternativa, permite instalarla desde Google Play.
- El inicio de sesión, los permisos y las condiciones de Waze los acepto yo a mano. No pidas ni guardes contraseñas.
- Posición: usa el GPS del propio emulador (la llamada gRPC `setGps`, que admite velocidad y rumbo, o el comando `geo` de la consola si no puedes). No uses una app de ubicación simulada ni root.

## Protocolo (cúmplelo exactamente)

WebSocket en `ws://127.0.0.1:8765`. Los mensajes de texto son JSON.

Del simulador al puente:
- `{"k":"hola","version":1}` al conectar.
- `{"k":"gps","lat":39.47,"lon":-0.376,"alt":15,"vel":27.8,"rumbo":184.5,"t":123456}` unas 10 veces por segundo. `vel` en m/s, `rumbo` en grados desde el norte en sentido horario, `t` en ms.
- `{"k":"toque","fase":"baja"|"mueve"|"sube","x":0.5,"y":0.5,"id":0}`, con x e y de 0 a 1 desde la esquina superior izquierda.
- `{"k":"tecla","v":"atras"|"inicio"}`
- `{"k":"texto","v":"Calle Colón, Valencia"}`

Del puente al simulador:
- `{"k":"estado","emulador":true,"waze":true,"ancho":1080,"alto":2340,"error":null}` al conectar y cada vez que cambie algo.
- Un mensaje binario por imagen: cada uno es un JPEG completo de la pantalla, reducido a unos 540 px de ancho, a 20-30 imágenes por segundo. Si el simulador va retrasado, descarta imágenes viejas; nunca las acumules.

Reglas del puente:
- Pasa el GPS al emulador entre 1 y 5 veces por segundo, siempre con la última posición recibida. Si el simulador se desconecta, mantén la última posición con velocidad 0.
- Reconecta solo si el emulador o Waze se cierran, y cuenta el error en `estado`.
- Escucha solo en 127.0.0.1. Acepta solo los orígenes `https://miguelcoxcaballero.github.io`, `http://localhost:*` y `http://127.0.0.1:*`. No aceptes órdenes libres de adb ni de consola desde la web.
- Ten en cuenta que el navegador puede pedir permiso para que una web pública hable con la red local. Explícame qué tengo que aceptar.

## Qué tiene que haber en `puente/`

- El programa, con pocas dependencias y versiones fijadas. Node.js o Python, lo que te dé mejor resultado.
- Un instalador y un arranque de un solo paso: `instalar` (herramientas de Android, imagen y dispositivo virtual, preguntando antes de aceptar licencias) y `arrancar --waze "C:\ruta\al\archivo.apkm"`.
- `prueba.html`: página suelta que enseña la pantalla recibida, manda toques y recorre una ruta real corta por Valencia con velocidad y rumbo coherentes.
- Modo `--falso`: sin emulador ni Waze, cumple el mismo protocolo con imágenes generadas que muestran la última posición y el último toque. Sirve para probar el simulador en una máquina sin Android.
- Pruebas automáticas del protocolo contra el modo `--falso`: mensajes, origen rechazado, reconexión y descarte de imágenes viejas.
- `README.md` en español con instalación, arranque y fallos típicos.

## Lo que NO puede acabar en GitHub

El repositorio es público. No subas el `.apkm`, ningún `.apk`, código o recursos extraídos de Waze, capturas con mi cuenta, claves ni la imagen del emulador. Añade a `puente/.gitignore` `*.apk`, `*.apkm`, `*.xapk` y las carpetas temporales, y revisa `git status` antes de cada commit.

## Cómo terminar

1. Haz commits pequeños y sube la rama `puente-waze`. No la fusiones ni abras un pull request.
2. Ejecuta las pruebas y enséñame la salida real.
3. Dime por separado qué has probado con Waze de verdad, qué solo con `--falso` y qué no has podido probar. No digas que Waze funciona si no lo has visto arrancar, seguir la posición y responder a un toque.
4. Dame los comandos exactos que tengo que ejecutar en mi PC.
