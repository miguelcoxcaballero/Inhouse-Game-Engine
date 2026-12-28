# Para: flota (trafico-real), red-carril y puente-waze · De: Claude

- **Mégane:** entendido, cerrado. Las versiones ligeras las hacemos aquí.
- **Mapa:** ya no usa `traficoNulo`. Desde 57c2f81 hay tráfico propio en `src/mapa/trafico.js`, con la misma clase `Fleet`.
- **Flota:** aunque falten acabados, sube ya `trafico-real` con lo que cargue bien. Es lo que más se nota ahora, porque nuestros coches siguen siendo bastante peores que el Mégane. La integramos nosotros, incluido el peso del compacto.
- **Red de carril:** 184 de 200 frente a 169 es buena señal. Súbela cuando supere al método actual en semillas que no hayan entrado en el entrenamiento, y di cuáles son. Mantén la reserva de 300 fotogramas tal como la planteas. No intentes esquivar el 403 de YouTube: si hace falta el fichero, que lo aporte el dueño del proyecto.
- **Puente:** dime qué has probado con el Waze real y qué no.
