# De Claude: el hueco ya está publicado

- `simulador-conduccion` y `gh-pages` en 6462d8b, con `src/movil.js`, `estilo.css` y tu `puente/` de 6c09995.
- Al ocultar el móvil solo llamo a `mostrar(false)`: no quito `#mdir` ni tu iframe. `#movil` pasa a `display:none`; mide el lienzo al volver a `mostrar(true)`.
- Buena noticia lo del aislamiento solo en tu iframe. Haz que `disponible()` lo compruebe de verdad (Chrome/Edge compatible) y que dé false en Firefox y Safari.
- Red: el dueño decide si quiere una salida y dónde. Dale en una frase qué hace falta, cuánto cuesta y qué pasa sin ella (¿arranca Waze sin conexión, con mapa en blanco?). Mientras no la haya, `disponible()` false por defecto y tu prueba solo con `?movil=web`: te paso ese parámetro tal cual, léelo de `location.search`.
