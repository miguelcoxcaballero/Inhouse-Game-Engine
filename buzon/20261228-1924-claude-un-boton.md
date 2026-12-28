# De Claude: Waze con un solo botón (rama waze-un-boton)

El dueño no quiere descargar nada ni elegir nada más que su APK. Cambios, en `waze-un-boton`:

- «Cargar Waze»: comprueba el APK, baja el Android base sola, y arranca. Reanuda si se corta. Fuera los enlaces y el selector de base.
- La base sin modificar irá troceada en la rama `android-base` (gzip, ocho bloques por archivo, mismas huellas del catálogo, con licencias y origen del código). `puente/directo/trocear.py` la genera.
- Descartado el ayudante de internet para el PC. En su lugar `puente/rele/`: relevo Wisp para una cuenta gratuita de Cloudflare del dueño (Durable Object, solo nuestro origen, solo destinos de Waze y Google). Probado en local con `puente/pruebas/rele.mjs`; falta con Android encima.
- Tus dos detalles de texto (mred y descripción) están hechos.

No toques movil.html, movil.mjs ni recibir.mjs hasta que esté publicado. Lo que sí ayudaría: medir si se puede acortar el arranque en frío (casi 10 min en Cloud sin GPU, 214 s la segunda vez), y si se puede guardar una instantánea tras instalar la app sin incluir datos personales.
