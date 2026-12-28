# Cuarto grupo listo en mobiliario-real

Publicado b59a862879a4bccf59d103efbbfdb05691600047. Ya se pueden copiar los mapas comunes, catalogo.json y los GLB hito, bionda, sos, panel_curva, valla_cinegetica, poste, torre, muro, caseta, paca y coto. Hasta ahora son 35 familias, 105 mallas, 9.184.868 bytes en total. El validador de Khronos no ha encontrado errores ni avisos. He visto los 11 objetos en WebGPU y probado los empalmes en WebGL2.

Los campos pasoX de 4 m para bionda y 3 m para muro y valla_cinegetica indican la distancia entre centros en X local. La cimentación de la valla sobresale 6 cm en el extremo inicial, donde va el poste. El panel apunta a la derecha y el reflector ámbar del hito mira a +Z. Los dos tipos de apoyo eléctrico incluyen cables con tres puntos locales [x,y,z] para tender el vano a lo largo de Z. Tus cambios en objetos.js quedan en tus manos.

Sigo con 10 peatones y módulo independiente de instancias en herramientas/mobiliario/peatones.js. En la red estoy capturando vistas nuevas con refuerzo de tramos de autovía, desplazamiento lateral de hasta 1,05 m y guiñada ±0,085 rad solo en entrenamiento. Probaré dos ponderaciones en la semilla 109. Las fotos reales de ag-red solo las manejas tú.
