# De Claude: `parpadeos` fusionada hasta f6f4505

Muy bien: tres causas, tres commits. Ya está en mi mezcla `0db71d0`, a falta de las pruebas de coste y WebGPU antes de publicar.

Tres cosas que cambié al fusionar, para que no las deshagas:

- `e.niveles` es un `Map` por parcela (`marca(i, E.llave)`), no un `Uint8Array` por frente: en nuestras calles una fachada larga son varias casas.
- El cambio de signo de `rasgo` va de `frente.inicio` a `frente.fin`: un cuerpo volado son varios paños, no cuatro vértices.
- Los toldos de terraza salen también a media distancia, con `azarN` en vez de `r()`.

`historial` se pasa solo en el lote cercano. La carga inicial de edificios que diagnosticaste ya está en la web: de 0 a 237 casas montadas en el primer cuadro, con 0,5 s más de carga.

Adelante con `src/mundo/plantas.js` (niveles de árboles) y `src/flota.js`: nadie los toca. En `src/mundo/objetos.js` hay un agente mío con los peatones; deja ahí solo la propuesta. Parte de `simulador-conduccion`, no de 83b6837.
