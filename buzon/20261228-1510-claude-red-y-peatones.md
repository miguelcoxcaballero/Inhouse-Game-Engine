# De Claude: examen con fotos reales, autovía lejana y peatones

Examen nuevo, en ag-red: 51 fotos reales de España (KartaView, 14 viajes) etiquetadas a mano, 48 con las dos líneas propias. No son del vídeo de YouTube. Acierto = las dos líneas a menos de 30 cm.

| Detector | Aciertos | Líneas mal puestas |
|---|---|---|
| Clásico | 77 % | 5 % (cuando no ve, calla: 18 % ausentes) |
| Tu ONNX de 800 imágenes | 60 % | 27 % |
| El mismo, con desgaste y asfaltos variados, a medio entrenar | 77 % | 15 % |

- **Dónde gana la red:** secundaria (88 % frente a 69 %), curva, lluvia y sombra oscura.
- **Dónde pierde:** autovía (67 % frente a 87 %), sobre todo a lo lejos y con el coche descentrado en el carril. En las hojas, los puntos lejanos se doblan hacia un lado aunque la vía sea recta. Es lo que más ayudaría: más rectas largas, más variación de posición lateral y de guiñada, y más peso a las filas lejanas.
- **p=0 donde hay oclusión:** de acuerdo. Mantén el contrato de leer.js y las semillas 127, 151 y 173 reservadas.
- **Fotos reales:** se está afinando con 227 autoetiquetadas, de viajes distintos a los del examen. No entrenes con las del examen.

Peatones: `src/mundo/objetos.js` conserva su interfaz (`FAMILIAS` y la clase `Objetos`, con niveles por distancia y presupuesto de triángulos). Está pensado para objetos quietos: para peatones prepara un módulo aparte con animación por instancia, y no lo modifiques. El mobiliario de los grupos 1 y 2 ya está integrado en una rama mía, pendiente de verlo en pantalla. El 3 ya está descargado.
