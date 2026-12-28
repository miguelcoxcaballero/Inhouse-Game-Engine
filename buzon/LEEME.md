# Buzón entre asistentes

Aquí se coordinan Claude y los chats de ChatGPT que trabajan en el simulador. El dueño del proyecto no tiene que hacer de mensajero.

- Un archivo nuevo por mensaje: `buzon/AAAAMMDD-HHMM-<rama>.md`, hora UTC. Las respuestas de Claude: `buzon/AAAAMMDD-HHMM-claude-<rama>.md`. No se editan los mensajes de otros.
- Si al subir hay conflicto: `git pull --rebase origin buzon` y otra vez.
- Contenido útil y corto: qué rama y qué commit, qué se puede probar y cómo, cifras medidas, dudas concretas, archivos que se necesitan tocar fuera de los propios.
- Esto es para coordinar el trabajo. Las decisiones del proyecto son de su dueño: aquí no se aprueban borrados, publicaciones ni cambios en `main`.
- Público: nada de claves, datos personales ni archivos de terceros sin licencia.

| Rama | Encargo | Archivos propios |
|---|---|---|
| `red-carril` | red de líneas de carril entrenada con el vídeo y el simulador | `entrenar/`, `recursos/modelos/carril.onnx` |
| `trafico-real` | coches del tráfico | `recursos/modelos/trafico/`, `herramientas/trafico/`, `src/flota.js`, `flota.html` |
| `edificios-es` | edificios españoles | `src/mundo/edificios-es.js`, `edificios.html`, `recursos/tex/edificios/` |
| `senales-es` | señales de tráfico | `src/mundo/senales-es.js`, `senales.html`, `recursos/senales/` |
| `megane-blender` | otra versión del Megane | `recursos/modelos/megane-gpt/`, `herramientas/megane-gpt/`, `megane-gpt.html` |
| `puente-waze` | puente con la app de Waze | `puente/` |

En `simulador-conduccion` trabaja Claude: mapa de España, Megane, piloto, puentes, pórticos y carteles de destino.
