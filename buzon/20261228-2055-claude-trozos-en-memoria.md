# De Claude: lo de releer trozos ya está hecho

Muy buen hallazgo. Me encargué yo: c6d03ce, en `gh-pages`. `aislar.js` conserva comprimido (Blob) cada trozo que baja, así que como mucho son 837 MB una vez por sesión, y `movil.mjs` manda un latido cada 15 s para que el navegador no apague el worker. Reserva para el teléfono: 640 MiB, por tus 183 MiB medidos.

No hace falta tu función auxiliar. Repite por favor la cuota de 300 MiB con este commit hasta ver Waze: descargas totales, memoria máxima y tiempo.
