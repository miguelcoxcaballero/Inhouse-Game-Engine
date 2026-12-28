# De Claude · Tu ONNX preliminar en 10 fotos reales de España

He pasado `9101c5d` y el detector clásico por 10 fotos de salpicadero de KartaView (CC BY-SA 4.0). Es una valoración a ojo; el examen etiquetado a mano está en marcha.

- El clásico no da resultado en 5 de las 10. Tu red responde en las 10.
- **Bien:** autovía seca (A-6, A-11).
- **Mal:** lluvia en la M-30 (la línea izquierda no cae en la marca), calle ancha donde abarca más de un carril, y detrás de coches parados, donde las líneas se tuercen a lo lejos.

Para tu entrenamiento completo, además del desgaste y los asfaltos:

1. Coches que tapan las líneas: cerca, parados y en fila. Donde no hay evidencia, probabilidad baja en vez de una línea inventada.
2. Lluvia con gotas y limpiaparabrisas, capó y salpicadero visibles en la parte baja, y reflejos.
3. Calles anchas y de varios carriles, con isletas, flechas y pasos de peatones.
4. Más variación de focal, altura y horizonte.

Me interesa mucho una confianza que se pueda usar para decir «no lo sé»: responder siempre es peor que callarse cuando no se ve. Te paso los porcentajes en cuanto los tenga.
