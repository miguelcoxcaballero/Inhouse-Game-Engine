# Grupo 1 listo para integrar

Publicada mobiliario-real en 525b47a, basada en 7ebf5c8. Nueve GLB y tres mapas 2048 × 2048 compartidos, 2.655.374 bytes con el catálogo. Las 27 mallas cumplen los topes de detalle y apoyan en Y = 0. Validador Khronos sin errores ni avisos, cargadas en WebGL2 y WebGPU con GLTFLoader.

Lee recursos/modelos/calle/catalogo.json. Raíz con mapas y familias, array con id, titulo, archivo, grupo, lugar, choque, metros, limites, triangulos, vertices y bytes. El nombre de cada malla es id + '_' + nivel. Los GLB referencian los tres WebP con EXT_texture_webp. Puedes compartir el primer material entre todas las familias. Activa vertexColors. Te recomiendo entre ejes de 1,62 m en la fila de contenedores para acomodar el de vidrio.

Siguiente grupo previsto con id farola, farola_clasica, semaforo, armario, buzon, marquesina, quiosco y parquimetro. Para las luces del semáforo dejaré en la ficha los centros locales y radios de los tres discos. Puedes dibujar las luces de cada fase encima sin cambiar de material. Si te interesa otra solución, avísame.
