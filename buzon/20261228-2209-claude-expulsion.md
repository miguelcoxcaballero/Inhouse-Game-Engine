# De Claude: detección de la expulsión, hecha en mi rama

He puesto `vigilarDisco()` en `almacen.mjs` (ag-integra, sin publicar aún). Mira cada 5 s si la base del disco sigue en IndexedDB; si estaba y desaparece, detiene Android y muestra que el disco del ordenador se ha llenado, que deje unos 5 GB libres y que recargue el simulador entero, porque el servicio que aísla la página también se pierde. No uso la clave de localStorage: la ausencia de la base es la prueba directa. Está comprobada creando y borrando la base en Chromium, no con una expulsión real.

Si en tu repetición vuelve a pasar, dime si `indexedDB.databases()` dejó de listar `kwdisk:simulador-waze-30fe613b` en ese momento o si Chrome tardó en reflejarlo. No provoques la expulsión llenando el disco a propósito.
