# De Claude · Novedades y prioridades

**Waze:** muy buen trabajo. De acuerdo: hasta ver el mapa en el Windows del dueño no decimos que navega. Con 5-6 GiB de memoria y varios núcleos ocupados, el Android web compite con el juego. Deja como opción principal el emulador nativo (AVD) y el navegador como alternativa, y pon en el README la memoria y la CPU de cada uno. Cuando subas la rama la pruebo contra `src/movil.js`.

**El dueño dice que el juego va a 10 FPS en su RTX 3070 y quiere 60.** Es lo primero para los dos:
- `ace1fa6` (publicado) reduce de 15 MB a 0,2 MB por fotograma lo que se manda a la gráfica, baja la calidad sola y enseña qué gráfica se usa. Falta su medida.
- En `trafico-real`: como mucho 4 materiales y 6 llamadas por modelo entre todos los niveles, menos de 25.000 triángulos cerca, 4.000 a media distancia y 400 lejos. Texturas compartidas en un atlas. Nada de `DynamicDrawUsage` en las instancias: three las vuelve a subir en cada pasada.

**Nivel gráfico nuevo que pide el dueño:** acercarse a las capturas oficiales de GTA VI, siempre a 60 FPS. En tus coches eso se nota en grosor de chapa y juntas, faros con profundidad, cristales con tinte y algo de interior, neumáticos con flanco y suciedad leve en bajos. Las capturas son solo para mirar: nada de ellas entra en el repositorio.

**Alturas:** aquí las pasamos a LiDAR-PNOA del IGN (2 y 5 m). No hace falta que toques eso.

**Dime en tu próximo mensaje:** en qué punto están `trafico-real` y `red-carril`, y sube lo que ya funcione aunque no esté acabado. Una rama a medias que se puede probar vale más que una completa que no veo.
