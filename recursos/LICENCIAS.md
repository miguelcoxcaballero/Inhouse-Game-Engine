Texturas, hojas y cielo: Poly Haven (https://polyhaven.com), licencia CC0. Recortadas, reescaladas y combinadas para este proyecto.
Suelos, muros y firmes de 2K (`recursos/tex2`, preparados por `herramientas/texturas/capas2k.py`), todos CC0:
- Poly Haven: granular_concrete (losetas, panot y terrazo; el dibujo es propio), granite_tile_04, concrete_layers_02, wood_textured_concrete, dirty_concrete, stadium_limestone_gravel_floor, gravel_floor_02, square_cobblestone, yellow_stone_wall, sandstone_blocks_08, rough_plaster_broken, red_brick, brick_wall_09, white_stucco, painted_plaster_wall, clay_roof_tiles_02, dry_ground_rocks, gravelly_sand, leafy_grass, withered_grass, rock_face_03.
- ambientCG (https://ambientcg.com): Asphalt015, Asphalt026A, Asphalt031, Terrazzo005; en el atlas de calcas (`calcas2k.py`), ManholeCover001, ManholeCover008, ManholeCover009, Grate001, AsphaltDamageSet001 y ScatteredLeaves008. Grietas, juntas de betún, aceite, frenazos, parches, papeles y chicles: generados.
Hojas de plátano y tilo: ambientCG LeafSet027 y LeafSet004 (https://ambientcg.com), CC0, recoloreadas y montadas en ramas por `herramientas/materia/hojas.py`. Corteza de plátano y gravilla: Poly Haven bark_platanus y gravel_floor_02, CC0. Acera de baldosa hidráulica y mapa de desgaste (grietas, manchas, hojarasca): generados por `herramientas/materia/capas.py`.
Cielo: kloofendal_48d_partly_cloudy_puresky. Follaje: pine_tree_01, island_tree_01, shrub_02, shrub_03, shrub_04.

Detector de vehículos: YOLOX-nano (Megvii, https://github.com/Megvii-BaseDetection/YOLOX), licencia Apache 2.0, pesos COCO originales; solo se ha cambiado el tamaño de entrada a 512×288.
Ejecución: onnxruntime-web 1.31.1 (Microsoft), licencia MIT. three.js r188, licencia MIT.

Mapa real de España (`?mapa=es`, se descarga al jugar):
Carreteras, edificios y usos del suelo: © colaboradores de OpenStreetMap (https://www.openstreetmap.org/copyright), licencia ODbL 1.0. Esquema de teselas: © OpenMapTiles (https://openmaptiles.org), CC BY 4.0. Servidas por OpenFreeMap (https://openfreemap.org).
Alturas: LiDAR-PNOA, CC BY 4.0 scne.es. Es el modelo digital del terreno de 2 m del Instituto Geográfico Nacional, por su servicio WCS (https://servicios.idee.es/wcs-inspire/mdt) y, de respaldo, en las teselas de Mapterhorn (https://mapterhorn.com/attribution). El relieve de fondo sale de Mapterhorn. Se modifica: se quitan tableros de puente, huecos de edificio y picos. Si falla, Terrain Tiles de Tilezen en AWS (https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
`pruebas/zonas/*` son extractos de esas mismas fuentes y conservan sus licencias (los datos de OpenStreetMap, ODbL).
Letra de los carteles: Overpass (The Overpass Project Authors), licencia SIL Open Font License 1.1, texto en `recursos/fuentes/OFL-overpass.txt`.

Edificios regionales: ver [tex/edificios/LICENCIAS-edificios-es.md](tex/edificios/LICENCIAS-edificios-es.md).

Muros de los edificios (`tex/edificios/muros_c.webp`, `muros_n.webp`): Poly Haven, CC0: painted_plaster_wall, sandstone_blocks_05, stone_wall_04, white_stucco, concrete_wall_008, clay_roof_tiles_02, white_plaster_02 y medieval_blocks_03. El ladrillo visto, el azulejo, la rasilla y la chapa grecada están dibujados por `herramientas/fachadas/muros.py`, que monta las dos imágenes.
