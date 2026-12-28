# Internet para el Android de la página

Una página web no puede abrir conexiones de red normales. Este relevo las abre en una cuenta gratuita de Cloudflare, sin instalar nada en el ordenador.

- Solo atiende a la página del simulador (`ORIGENES` en `wrangler.jsonc`) y a un teléfono a la vez.
- Solo conecta con los servicios de Waze y de Google que usa la app, por el puerto 443, y con las sondas de conexión de Android por el 80.
- El cifrado va del Android al servidor de Waze. El relevo ve con qué servidor se habla, no el contenido.

## Ponerlo en marcha (una vez)

1. Abre https://deploy.workers.cloudflare.com/?url=https://github.com/miguelcoxcaballero/Inhouse-Game-Engine/tree/simulador-conduccion/puente/rele y entra con tu cuenta de Cloudflare, o crea una gratuita. Te pedirá también conectar GitHub, porque guarda ahí su copia del programa.
2. Acepta la publicación. Cloudflare da una dirección parecida a `https://internet-waze.NOMBRE.workers.dev`. Al abrirla debe decir «Internet para Waze: funcionando.».
3. Pégala en el simulador, en la pantalla del móvil, y pulsa **Conectar**. Se queda en ese navegador.

La cabecera `Origin` la pone el navegador; un programa ajeno podría falsificarla. Por eso la lista de destinos es corta. Si dejas de usarlo, bórralo en el panel de Cloudflare.

## Probarlo en local

`npm install` y `npx wrangler dev --port 8788` en esta carpeta; en otra terminal, `node puente/pruebas/rele.mjs 8788`.
