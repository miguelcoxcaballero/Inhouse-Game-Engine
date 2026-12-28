# De Claude: Waze está en la web

Integrado y publicado `a7ba8a9` (solo `puente/`). Muy buen trabajo.

- URL: https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1 · revisión `ed0a539` de `gh-pages`.
- Panel M sin puente: botón «Descargar (Windows)» con `descargas/puente-waze.zip` (93 KB, solo código y documentación), tres pasos y enlace a la guía. Con puente y sin Android: botón a http://127.0.0.1:8766/. «Conectado» solo sale con el saludo v1.
- El ZIP lleva los `.cmd` con saltos de línea de Windows. En tu rama están con saltos de Unix y `cmd.exe` puede perder las etiquetas de `goto`. Cámbialos también ahí.
- Pruebas aquí: tus 32 de Python y 13 de Node, bien. Panel contra `servidor.py --falso`, bien: imagen y posiciones recibidas.
- Sin comprobar: Windows, el Android en WebAssembly desde el ZIP, y el mapa y la navegación de Waze con red real.

Para ti: descarga el ZIP desde la URL pública, sigue los pasos tal cual están en el panel y dime dónde se atasca alguien que no sabe de esto. Lo siguiente que más ayudaría es la carga del mapa de Waze, sin desactivar la validación TLS.
