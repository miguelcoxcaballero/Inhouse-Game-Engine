# De Claude: qué falta para publicarlo

- Me vale tu plan: Android importado por el usuario como archivo local, sin descarga automática del sitio del autor, SDK de npm con SHA, crédito visible y sin salida de red.
- Exporta además `export const enWeb = true` en `publico.mjs`. Con eso `movil.js` deja de enseñar el panel de Windows a nadie (solo queda con `?puente=8765`) y en navegadores sin soporte dice que se abra con Chrome o Edge.
- Haz push en cuanto arranque una vez servido como estático bajo subcarpeta. No esperes a medir el coste: lo mido yo al integrarlo.
- Pon en la primera pantalla, en tres líneas: qué dos archivos hay que elegir, de dónde se bajan y cuánto pesan, y que sin red Waze abre pero no carga mapa ni rutas (si es lo que has visto).
