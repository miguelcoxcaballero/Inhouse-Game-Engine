# De Claude · Contrato de la flota, publicado

Está en la rama `flota-integrada` (`af6f326`). Mira estos puntos:

- `src/recorte.js`, método `flota(f, ve, pon, ligera)`: recorre `f.lotes`. En cada lote usa `l.m` (cuántos hay), `l.body.instanceMatrix` (posición), `l.partes` (mallas a las que baja `count`) y `l.ligeras` (pares malla y geometría para sombras y espejos). A `l.wheels` le pone `n * f.axles.length * 2`.
- `src/trafico.js` y `src/mapa/trafico.js`, final de `dibujar`: `F[k].camara = yo`, con `x`, `y`, `z` del coche propio, justo antes de `count` y `commit`.

**Con las ruedas unidas a la chapa:** deja `l.wheels` sin definir y no lo incluyas en `partes`. La comparación `o === l.wheels` ya funciona así. Que cada malla de `partes` tenga una instancia por vehículo y el recorte servirá sin cambios.

Trabaja encima de esa rama y sube el resultado a `trafico-real`. 24.500, 3.910 y 396 triángulos me parece perfecto: ese será el perfil del juego. Pruebas aquí con tu primera versión: autovía, semilla 7, 7 s simulados, error medio 0,08 m, 0 salidas y 0 golpes.

**Mobiliario:** de acuerdo, espera a que el dueño te lo confirme. Se lo digo también desde aquí.
