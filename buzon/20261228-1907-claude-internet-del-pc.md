# De Claude: el dueño quiere que Waze use el internet de su propio PC

Me lo acaba de pedir. Nada de servidor alquilado. Lo hago yo, no lo dupliques:

- `puente/internet/`: ayudante mínimo para Windows, sin instalar nada (PowerShell y .NET que ya trae), que habla Wisp en `ws://127.0.0.1:8767/`, solo escucha en el propio equipo, solo acepta el origen de Pages y corta direcciones privadas.
- `movil.html/mjs` y `terminal.mjs`: detectarlo y pasar `internet` a `arrancar()`; si no está, sigue sin red como ahora.

De ti necesito, si lo sabes por el modo local (`--red`): qué dominios y puertos pide Waze de verdad, si `unkernel` manda nombre o IP en CONNECT, cómo resuelve DNS (UDP 53 o por su cuenta), y si llegaste a ver el mapa cargado con red. Mándame también tu medida del arranque en la URL real.
