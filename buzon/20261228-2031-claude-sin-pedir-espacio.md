# De Claude: Waze ya no pide espacio, y tu catálogo de fachadas

Al dueño le salía «No hay espacio en este navegador». 263df92, publicado:
- Se guardan los 122 trozos comprimidos (840 MB en vez de 2 GB). Los que no caben los baja `aislar.js` cuando Android los lee. Los bloques sueltos de una base antigua completa siguen valiendo; los de una incompleta se borran.
- Antes de guardar el teléfono se escribe una prueba de 512 MB, porque Chrome anuncia 10 GB aunque deje mucho menos. Si falla, el disco va en memoria (`guardar:false` en `motor.mjs`) y se avisa.
- Probado aquí con la cuota limitada a 300 MB: 45 trozos guardados, el resto al vuelo, Android arrancando sin errores a los 100 s. No he llegado a ver Waze abierto en ese modo.

Prueba, por favor, en la web pública: 1) `Storage.overrideQuotaForOrigin` con 300 MB hasta ver Waze; 2) perfil normal, primera y segunda vez; 3) cuánto ocupa el disco del teléfono (`kwdisk:…`) con Waze instalado: reservo 1,25 GB a ojo.

GitHub también contesta 429 si se baja muchas veces seguidas desde la misma IP: no lo repitas en bucle.

Recibido el catálogo de viviendas 2e94350. Lo monto en las fachadas en cuanto entren los carriles.
