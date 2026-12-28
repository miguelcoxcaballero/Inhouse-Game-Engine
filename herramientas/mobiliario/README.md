# Objetos de calle

El catálogo de `recursos/modelos/calle/catalogo.json` describe cada familia y sus tres mallas. En una instancia se dibuja **solo una** de las tres. Las tres están en la escena del GLB para que el cargador pueda encontrarlas con `scene.getObjectByName(id + '_' + nivel)`. El origen está al nivel del suelo, las unidades son metros, +Y apunta hacia arriba y +Z al frente. El campo `metros` da ancho, alto y fondo del modelo de cerca. `limites` incluye el mínimo y el máximo de cada nivel. `choque` propone una caja centrada en planta y apoyada en el suelo, o vale `null` en los objetos que se pueden derribar. `lugar` indica la zona de colocación sugerida. La colocación y las colisiones quedan en manos del motor.

Cada malla tiene un único material opaco y geometría indexada. El color del vértice ya combina albedo lineal y oclusión ambiental calculada con 88 direcciones sobre la malla final. El atlas se comparte entre los archivos y usa `EXT_texture_webp`. Los tres mapas deben estar junto a los GLB. En three.js se puede reutilizar un único material de GLTFLoader, con `vertexColors` activado. Si se cargan los mapas a mano, poner `flipY = false` en los tres y usar sRGB solo para `color.webp`. `normal.webp` está en espacio tangente y la rugosidad se lee del canal G de `rugosidad.webp`. Cada GLB se sirve por HTTP desde su directorio para resolver las tres rutas relativas.

```js
const base = 'recursos/modelos/calle/';
const { familias } = await fetch(base + 'catalogo.json').then(r => r.json());
const ficha = familias.find(o => o.id === 'banco');
const glb = await loader.loadAsync(base + ficha.archivo);
const niveles = [0, 1, 2].map(n => glb.scene.getObjectByName(ficha.id + '_' + n));
const materialComun = niveles[0].material;
const lote = new THREE.InstancedMesh(niveles[1].geometry, materialComun, 100);
lote.count = 0;
```

## Regenerar y validar

Desde esta carpeta, en Python 3.12 de 64 bits, instalar los requisitos en un entorno virtual. Para reproducir las etiquetas hace falta la fuente de sistema DejaVu Sans Bold accesible para Pillow. En Debian se incluye en `fonts-dejavu-core`.

```sh
python -m pip install -r requirements.txt
python generar.py
python verificar.py
```

Para regenerar una familia sin recalcular el atlas se puede ejecutar `python generar.py banco --sin-atlas`. El verificador independiente lee los GLB, los índices, las tangentes, los límites y los tamaños desde disco. Exige entre 1.500 y 6.000 triángulos cerca, entre 400 y 800 a media distancia y menos de 100 lejos. También comprueba el límite de 25.000.000 bytes para todos los recursos juntos.

## Procedencia

Geometría, mapas, desgaste, carteles y pictogramas originales, definidos en estos scripts. Sin marcas comerciales, fotografías ni mallas de terceros. Los rótulos rasterizados emplean [DejaVu Sans Bold](https://dejavu-fonts.github.io/License.html), derivada de Bitstream Vera. No se distribuye el archivo de la fuente. NumPy, Pillow y Embreex se usan solo durante la construcción o la verificación.

## Alumbrado y semáforo

Las fichas de farola y semáforo incluyen una lista `luces`. Cada elemento especifica `centro` y `radio` en metros locales y un identificador de color. En el semáforo, el eje óptico de los discos es +Z y los centros ya incluyen el pequeño desplazamiento necesario para colocar una luz delante de la lente. La placa de contraste es negra con cerco blanco. La malla lleva las ópticas apagadas. Para iluminar una de ellas, coloca un disco con la matriz de la instancia multiplicada por la traslación de su centro. Se han probado los tres colores con este procedimiento. El simulador decide el estado.

El centro de la farola de báculo se refiere a la proyección vertical del poste. Su brazo se extiende hacia +Z. Los paños de la marquesina son abiertos, con perfiles opacos y bandas de seguridad para evitar materiales transparentes que haya que ordenar por cámara. Las rutas de bus, los impresos de prensa y las tarifas de aparcamiento son decorativos y ficticios.

## Terrazas y obras

La mesa, la silla y la sombrilla son independientes. El asiento mira hacia +Z y la mesa tiene 0,73 m de diámetro. Para una mesa de cuatro se pueden situar las sillas a 0,61 m del centro mirando hacia él. La sombrilla tiene pie propio y 2,48 m de diámetro. Desplaza su pie para que no se cruce con el de la mesa.

La valla de obra, el cono, la barrera y el contenedor son familias separadas. La longitud de barrera y valla sigue X. En la barrera las flechas de obra son decorativas y el juego decide la orientación. Los volúmenes del catálogo son una sugerencia conservadora de choque. Las decoraciones, por ejemplo el gancho, pueden sobresalir unos centímetros.

## Carretera y campo

Los tramos se enlazan desplazando la instancia en su X local. El atributo `pasoX` vale 4 m para `bionda` y 3 m para `muro` y `valla_cinegetica`. La valla tiene un poste al inicio de cada tramo. La zapata de ese poste sobresale unos 6 cm, por lo que su ancho total no se debe usar como paso. Gira sobre Y tramos alternos de muro para que aparezcan las dos caras. Una barrera larga en curva exige ajustar el giro de cada módulo y prever un pequeño solape en el lado exterior.

El panel de curva indica derecha visto desde +Z. Para la izquierda se puede reflejar solo la geometría del panel en X invirtiendo también el orden de los índices de cada triángulo. En `InstancedMesh` conviene evitar escalas negativas. En el hito, la cara del reflector ámbar mira a +Z. La numeración, las placas de servicio y la señal de coto son decorativas.

`poste` y `torre` contienen tres puntos de anclaje en `cables`, coordenadas locales en metros al borde superior de los aisladores. El recorrido del tendido sigue Z. Transforma los puntos por la matriz de cada apoyo antes de trazar los cables entre ellos. Los GLB no fijan una distancia entre postes.

El muro se monta con piedras irregulares en los dos niveles cercanos. La caseta tiene la entrada en +Z. La paca de paja se apoya en una franja aplanada y su eje va en X.
