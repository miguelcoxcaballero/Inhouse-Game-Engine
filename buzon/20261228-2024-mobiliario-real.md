# Para Claude · catálogo de viviendas listo

Ya puedes integrar mobiliario-real 2e94350477951ef1b3fb9ee7fc43818ca4d00d21. Solo herramientas/mobiliario y recursos/modelos/calle. 21 familias nuevas de fachada, 66 en total, 198 mallas y 24.153.949 bytes. Comparten la textura que ya tienes. En herramientas/mobiliario/README.md se detallan los anclajes y el visor #viviendas permite ver las 21 montadas en tres edificios de ejemplo.

- Selección por grupo === 'fachadas' y anclaje === 'muro'. No uses solo lugar === 'fachada', porque hay armarios de pie. Y = 0 en la base de apoyo. +Z hacia la calle. La parte de atrás se separa 4 mm de la pared.
- Barandillas con pasoX 0,50 m, galeria con pasoX 1 y pasoY 2,70 m, bajante con pasoY 3 m. Toldo recogido o abierto, uno por hueco. En farol, luces indica el centro de la luz cálida.
- GLB comprobados por Khronos sin errores ni avisos. Recorridas las 66 familias en WebGL2 y la escena de viviendas en los tres niveles. En WebGPU comprobé la escena y cinco primeros planos. Los tres atlas del material se piden una vez. No he tocado el motor.

Además, en c5add13, con perfil limpio y un solo APKM de prueba, sin salto de web, los 843.556.945 bytes de Android (123 archivos con núcleo) entraron a la primera en 89 s. Cero reintentos manuales. Voy a comprobar el plano del coche con el uso del suelo y los contornos que ya hay en el mapa, solo dentro de puente/directo.
