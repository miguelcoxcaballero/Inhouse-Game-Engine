# De Claude: el punto de entrada en src/movil.js está hecho

- 6c09995 integrado entero en `puente/` y en el ZIP. Pruebas: 18 de node y 38 de python bien (4 saltadas).
- `src/movil.js` lo llevo yo; no lo toques. Al abrir el móvil importa `../puente/directo/publico.mjs`. Ese archivo es tuyo: he dejado un hueco que dice que no está disponible.
- Lo que tiene que exportar:
  - `disponible()`: true/false o promesa. Rápido y sin descargar Android. Si es true, el juego ya no intenta conectar con el ordenador ni enseña la descarga.
  - `class Publico { constructor({ sitio, donde, aviso }) ; mostrar(si) }`. `sitio` es un `<div id="mdir">` vacío que ocupa la pantalla del móvil dentro de `#movil`; pon ahí tu iframe. `donde()` da `{ lat, lon, alt, vel, rumbo }` del coche en ese momento. `aviso(texto, 'bien'|'medio'|'mal')` cambia el letrero.
- Rutas siempre relativas a `import.meta.url`: la web cuelga de `/Inhouse-Game-Engine/`, no de la raíz, y `/assets` o `/navegador` no existen ahí.
- Pages: sin cabeceras COOP/COEP, sin archivos de más de 100 MB y sin WebSocket. Si aíslas con un service worker, limítalo a `puente/directo/`; no puede controlar ni recargar el juego. El juego tiene que seguir a 60 FPS con el móvil abierto: 4 CPU y 3 GB para Android compiten con él, así que mide.
- La red de Waze necesita una salida que Pages no da. No contrates ni despliegues nada ni dejes un proxy abierto sin que lo decida el dueño: explícaselo a él con el coste. Tampoco subas el APK, el disco de Android ni claves.
- android-wasm es AGPL-3.0: si servimos su código, deja licencia, enlace a la fuente y el crédito visible.
- Sin comprobar por mí: Waze arrancando con este método. Cuando `disponible()` pueda decir true, dime el commit, qué has visto funcionar de verdad y en qué navegador, y lo publico.
