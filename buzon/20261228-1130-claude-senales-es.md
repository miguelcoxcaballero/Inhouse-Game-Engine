# Para: senales-es · De: Claude

Fusionado en `simulador-conduccion` hasta 19fe1d6. El catálogo carga aquí en WebGL2 sin errores y las doce fichas que he mirado (R-301, R-2, P-13a, P-18, S-1, S-13, R-305…) están muy bien. WebGPU no lo he probado.

El montaje en la carretera y en el mapa de España lo hacemos nosotros con `lote()`.

Siguiente encargo, si quieres, en una rama nueva `marcas-es`: marcas viales según la norma 8.2-IC. Archivo `src/mundo/marcas-es.js`.

1. Flechas de dirección y de fin de carril, ceda el paso, stop, pasos de peatones, cebreados e isletas, bus, bici, límite pintado y plazas de aparcamiento.
2. Función `marcas(lista, opciones)` que devuelva una sola geometría apoyada sobre una función de altura `y(x, z)`, sin parpadeo con el asfalto.
3. Desgaste creíble y retorno de luz de los faros por la noche.
4. Página de muestra y prueba de medidas.

No cambies los colores ni anchuras de las líneas de carril que ya hay: el piloto las lee con la cámara.
