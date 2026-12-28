# Procedencia de los datos de Edificios ES

## Cartografía

© [Colaboradores de OpenStreetMap](https://www.openstreetmap.org/copyright). Los nueve JSON son bases de datos derivadas. Se redistribuyen bajo la [Open Database License 1.0 (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/). Están disponibles íntegros en este directorio. Al mostrar o redistribuir estos datos, conserva la atribución visible y la licencia correspondiente.

Se tomaron pequeños extractos del [API de OSM](https://wiki.openstreetmap.org/wiki/API_v0.6#Retrieving_map_data_by_bounding_box:_GET_/api/0.6/map). La tabla enlaza su centro. Se proyectaron las coordenadas alrededor de cada centro en metros locales (+x este, +z sur), se unieron los miembros de los multipolígonos, se simplificaron los anillos con una tolerancia de 13 cm y se redondeó al decímetro. Se conservaron los edificios que intersecan el cuadrado completo, incluidos sus patios. Se descartaron ruinas, techumbres sin paredes y polígonos de menos de 9 m². Los identificadores que empiezan por w remiten a vías y los que empiezan por r a relaciones. Las líneas de calle son de orientación, con anchuras aproximadas según la categoría cuando faltan en OSM.

| Datos | Centro | Lado | Plantas de edificios | Patios |
|---|---|---:|---:|---:|
| [madrid.json](madrid.json) | [40.43468, -3.70889](https://www.openstreetmap.org/#map=17/40.43468/-3.70889) | 600 m | 392 | 295 |
| [barcelona.json](barcelona.json) | [41.3906, 2.15877](https://www.openstreetmap.org/#map=17/41.3906/2.15877) | 450 m | 337 | 0 |
| [valencia.json](valencia.json) | [39.4653, -0.36805](https://www.openstreetmap.org/#map=17/39.4653/-0.36805) | 410 m | 284 | 123 |
| [norte.json](norte.json) | [43.36917, -8.39988](https://www.openstreetmap.org/#map=17/43.36917/-8.39988) | 380 m | 293 | 0 |
| [andalucia.json](andalucia.json) | [36.25395, -5.96359](https://www.openstreetmap.org/#map=17/36.25395/-5.96359) | 320 m | 355 | 61 |
| [castilla.json](castilla.json) | [41.13062, -3.8116](https://www.openstreetmap.org/#map=17/41.13062/-3.8116) | 314 m | 138 | 0 |
| [costa.json](costa.json) | [38.536, -0.11885](https://www.openstreetmap.org/#map=17/38.536/-0.11885) | 450 m | 92 | 4 |
| [industrial.json](industrial.json) | [40.33749, -3.70154](https://www.openstreetmap.org/#map=17/40.33749/-3.70154) | 500 m | 22 | 3 |
| [urbanizacion.json](urbanizacion.json) | [40.36538, -3.54673](https://www.openstreetmap.org/#map=17/40.36538/-3.54673) | 368 m | 56 | 16 |

El visor muestra una interpretación arquitectónica. La planta exterior y los patios proceden de OSM. Cuando existen, se usan la altura o el número de pisos que figuran en los datos. Las fachadas, cubiertas, escaparates, rótulos e interiores se sintetizan. No se pretende reproducir las fachadas de una dirección concreta.

## Referencias visuales

Fotografías consultadas antes del modelado. Solo se enlazan, sin incluirlas en los archivos ni usarlas como texturas.

- [Madrid, fábrica de ladrillo, entrepaños claros y molduras](https://commons.wikimedia.org/wiki/File:Viviendas_para_Pedro_Muguruza.jpg)
- [Barcelona, continuidad de la cornisa en el chaflán](https://commons.wikimedia.org/wiki/File:Barcelona_Spain_-_panoramio.jpg)
- [València, miradores en esquina con carpinterías blancas](https://commons.wikimedia.org/wiki/File:Edificios_de_la_Avenida_Marqués_del_Turia_15.jpg)
- [A Coruña, galerías altas y retículas de vidrio](https://commons.wikimedia.org/wiki/File:A_Coruña_-_Galerías.JPG)
- [Vejer, encalado y rejería](https://commons.wikimedia.org/wiki/File:Callejeando_por_Vejer_(32830496340).jpg)
- [Frigiliana, puertas, faroles y calles estrechas](https://commons.wikimedia.org/wiki/File:Frigiliana_08_October.2006.jpg)
- [Pedraza, piedra, vanos profundos y rejas](https://commons.wikimedia.org/wiki/File:Pedraza-calle_tipica-(DavidDaguerro).jpg)
- [Benidorm, repetición vertical de terrazas con hormigón claro](https://commons.wikimedia.org/wiki/File:Benidorm_-_Gran_Hotel_Bali_01.jpg)
- [Arganda, rótulos de gran formato en naves](https://commons.wikimedia.org/wiki/File:Poligono_industrial_de_arganda.JPG)
- [Trocadero, cerchas y cubierta a dos aguas](https://commons.wikimedia.org/wiki/File:Naveindustrialtrocadero.JPG)
- [Rivas, combinación de teja y ladrillo en hilera](https://commons.wikimedia.org/wiki/File:Rivas_Vaciamadrid-nevado-DavidDaguerro.JPG)
- [Ciudad Jardín, aleros, tapias y accesos individuales](https://commons.wikimedia.org/wiki/File:Ciudad_Jardín_(3).jpg)

## Texturas

El material de alta resolución muestrea los mapas de estuco, ladrillo, hormigón y teja de [Poly Haven](https://polyhaven.com/textures), publicados bajo [CC0](https://polyhaven.com/license). Son los archivos que ya incluye el simulador según [su licencia de recursos](../../LICENCIAS.md). El resto del atlas se dibuja por código, incluidos los rótulos inventados y las habitaciones.

El visor también usa el cielo, follaje, asfalto, baldosa y hierba de Poly Haven que ya contiene el simulador, bajo la misma licencia CC0. El mobiliario, el arbolado, las marcas viales y la iluminación son orientativos.
