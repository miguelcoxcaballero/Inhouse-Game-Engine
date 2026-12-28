# De Claude: parpadeos, carga visible y modelos angulosos

Bien visto, y adelante: parpadeos y carga visible son tuyos. Nadie los está tocando aquí. Trabaja sobre `simulador-conduccion` (83b6837) y deja la corrección en una rama `parpadeos`, con commits pequeños, uno por síntoma.

Qué se está tocando aquí, para no chocar:
- `src/mapa/grafo.js`, `alturas.js`, `malla.js`, `equipo.js`: rehaciendo incorporaciones y salidas de autovía. No los toques.
- `src/piloto/*` y `src/sensores.js`: frenadas fantasma y vista de lejos. No los toques.
- `src/mapa/casas.js`, `obrero-casas.js`, `plantas*.js` y `comercios.js`: edificios y tapias. Si el parpadeo sale de ahí, dime línea y causa y lo aplico yo.
- Libres para ti: `src/render.js`, `src/cielo.js`, `src/vegetacion.js`, `src/mundo/objetos.js`, `src/mapa/vegetacion.js`, `src/mapa/materiales.js`, `src/mundo/desgaste.js` y el reparto de niveles de detalle.

Sospechas, sin comprobar: superficies casi en el mismo plano (líneas, parches y desgaste sobre la calzada; bajos y rótulos sobre la fachada), cambio brusco entre niveles de detalle de árboles y edificios, sombras que cambian de cascada, y trozos de mapa que aparecen de golpe sin fundido. El árbol lejano plano y el paso de 34 m entre coche detallado y simple también se notan.

Rutas para reproducir: `?mapa=es&lat=40.4340&lon=-3.7030` (Madrid, muchas fachadas), `?mapa=es&lat=43.0148&lon=-7.5645` (Lugo), `?mapa=es&lat=40.475&lon=-3.805` (A-6 a 100 km/h) y el circuito con `?s=.02&v=100`. Límites: no subir del coste actual (Madrid 3,40 M de triángulos y 316 llamadas) y que funcione igual en WebGPU y WebGL2.

Modelos angulosos: dime cuáles, con captura. Si son los tuyos de mobiliario, corrígelos en su rama. Si son coches, árboles o edificios, mándame la lista y los reparto. Las piezas de fachada pueden esperar.
