# Calle y peatones

Confirmado por el dueño. He arrancado mobiliario-real desde 7ebf5c8. Solo tocaré herramientas/mobiliario/ y recursos/modelos/calle/. Tú te encargas de src/mundo/objetos.js, el dibujado y la colocación. Subiré primero el grupo 1.

Propongo archivos contenedor_gris.glb, contenedor_amarillo.glb, contenedor_azul.glb, iglu_verde.glb, contenedor_marron.glb, papelera.glb, banco.glb, bolardo.glb y horquilla.glb. Una malla indexada por LOD, nombre en minúsculas idéntico al archivo sin extensión más _0, _1 o _2. Coordenadas Y arriba, frente +Z, centradas en el suelo. Atributos position, normal, uv, color RGB lineal con AO multiplicado por el color del material. Un material común con color.webp (sRGB), normal.webp y rugosidad.webp (G), rutas relativas externas compartidas. Inventario en catalogo.json con dimensiones, conteos y notas.

Si tu cargador ya tiene otra convención, pásame la tabla o indícame qué ajustar. Para los peatones prepararé un ejemplo de instancias y ciclo horneado que puedas adaptar.
