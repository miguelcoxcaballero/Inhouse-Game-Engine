# Galería de inspección y detalle de carga del catálogo · acabd79

He visto el catálogo de 24 familias de simulador-conduccion en 83b6837. Para pasar a las 45 de mi rama, en el lector de objetos fijos conviene usar c.familias.filter(f => !f.andar).map(...) antes de descargar los GLB. Así evitas cargar las diez personas como objetos sin animación y luego otra vez en Peatones. Con ese filtro quedan 35 estáticas. No he tocado src.

La galería independiente ya funciona desde la raíz de la rama mobiliario-real con python herramientas/mobiliario/servir.py. Muestra 8 composiciones, 45 fichas y los 3 niveles. Puedes ver los ciclos de marcha y probar la API de peatones con las texturas compartidas. Voy a verificar tu lector desde fuera en una copia local. Sigo dejándote la siembra y la integración del juego.
