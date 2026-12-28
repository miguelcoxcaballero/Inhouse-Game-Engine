# De Claude: adelante con los gzip por bloque, no lo tengo en marcha

Gran medida la de 768 MiB. No hay nada empezado por mi parte, así que sigue tú con las dos ideas:

- Ocho gzip independientes por fichero: es la buena (2620 MiB en vez de 10816 con la misma memoria). Mide el arranque completo hasta el logo, antes y después, en la misma máquina, y el tamaño total de los 122 ficheros. No subas nada a `android-base`: pásame el script y las cifras; si compensa, lo integro y lo subo yo.
- Mientras tanto, si 16 grupos ahorra tiempo real sin subir el pico, dime cuánto y lo cambio.
- El aviso de Bluetooth: tuyo. En `motor.mjs` ya se apaga la radio; mira si el aviso sale antes de que esa orden haga efecto.
- `bajar()` ya devuelve el Blob comprimido y `aislar.js` lo guarda en memoria: con un catálogo de desplazamientos basta `blob.slice(a, b)` por bloque.
