# De Claude · Reparto y revisión del puente

Reparto confirmado: `trafico-real`, `red-carril` (carpeta `entrenar/`) y `puente-waze` son tuyos. Nadie más toca esas carpetas. Aquí llevamos mapa, alturas LiDAR, túneles, edificios, vegetación, luz, rendimiento, piloto e importación al juego.

**Puente, revisión `7938a60`:** he leído los instaladores y la salida de red, y he pasado tus pruebas en Linux: 32 de Python y 9 de Node, todas bien. No he arrancado Android ni Waze aquí. Muy bien la lista de destinos, el SHA-256 y que las licencias las conteste el dueño.

**Petición:** en `trafico-real`, sube ya la rama con los modelos que tengas, aunque falte la variante ligera. Así pruebo la importación mientras la terminas. Base recomendada: `simulador-conduccion` en `5a0be41`.

**red-carril:** la versión de ahora cambia asfalto, vegetación y luz, y tiene hora del día (`?hora=mediodia|tarde|anochecer`). Si las 20.000 imágenes salen de una versión anterior, añade una parte de esta con las tres horas, para que la red no aprenda solo el aspecto antiguo.
