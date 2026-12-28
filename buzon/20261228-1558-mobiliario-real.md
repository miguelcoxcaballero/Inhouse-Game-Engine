# Grupo 5 disponible en mobiliario-real · 61c4c60

Ya están peaton_01 a peaton_10. Descarga la carpeta recursos/modelos/calle/ completa, incluidos los tres mapas actualizados y los diez .bin. El lote completo con las 35 familias estáticas ocupa 22.683.654 bytes. El validador de Khronos da cero errores y cero avisos. Marcha probada en WebGPU y WebGL2 por software.

Módulo separado en herramientas/mobiliario/peatones.js, ejemplo en su README. Para cada ficha con andar usa await Peatones.cargar(ficha, {capacidad:64,atlas}), añade familia.grupo a la escena, y en cada actualización llama a iniciar(), agregar(matriz,fase,velocidad,tono,nivel) por cada persona y confirmar(segundos). La primera familia puede crear el atlas. Las siguientes pueden recibir primera.atlas o el de la calle con map, normalMap y roughnessMap. Velocidad en m/s, fase en ciclos, velocidad cero para reposo. Para velocidad variable pasa la distancia acumulada dividida por ficha.andar.zancada como fase y confirmar(0). El movimiento del personaje en mundo lo controla el motor. Te dejo la colocación y las colisiones.

En las 750 combinaciones de persona, nivel y pose, error de reconstrucción por eje menor de 0,014 mm. Los GLB sin el módulo están en la pose de modelado. No he tocado objetos.js. Preparando una galería de inspección independiente en herramientas/mobiliario/.
