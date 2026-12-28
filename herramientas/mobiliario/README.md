# Objetos de calle

## Abrir el visor

En Windows haz doble clic en `herramientas\mobiliario\abrir.cmd` dentro de la rama completa. También puedes ejecutar este comando desde la raíz con Python 3.10 o posterior.

```sh
python herramientas/mobiliario/servir.py
```

El visor usa la copia de three.js de `lib/`. El servidor local no requiere instalar paquetes. Escucha en 127.0.0.1, elige un puerto libre y se detiene con Ctrl+C. Con `--webgl` fuerza WebGL2. Con `--sin-abrir --puerto 8144` puedes abrir directamente [el catálogo](http://127.0.0.1:8144/herramientas/mobiliario/), [la terraza](http://127.0.0.1:8144/herramientas/mobiliario/#terraza) o [los peatones](http://127.0.0.1:8144/herramientas/mobiliario/?pausa#grupo).

- En **Escenas** hay nueve composiciones de muestra con suelo propio. En **Piezas** puedes buscar las 66 familias y comparar sus tres niveles. La altura indicada es la de la malla de referencia, antes de animarla.
- Arrastra para girar, usa la rueda o dos dedos para acercarte y haz doble clic para restablecer el encuadre. Las flechas izquierda y derecha cambian de vista. La cámara guarda un PNG del área 3D.
- La barra espaciadora pausa o reanuda el paso. Arrastra la barra de tiempo para examinar una pose. En las fichas de personas y en el grupo puedes alternar entre marcha y reposo. En esas dos vistas de estudio el cuerpo no se traslada. En la calle el avance sigue la tangente de cada recorrido.
- El selector de luz cambia entre mediodía, tarde y anochecer. Los semáforos de muestra permanecen en rojo. Las farolas tienen una fuente de luz local y cristal emisivo por la noche.

El número de triángulos incluye las instancias del catálogo en el nivel elegido. Excluye el suelo de exposición y las luces. Las escenas sirven para revisar el material. La colocación en el juego se gestiona por separado.

`node --test herramientas/mobiliario/pruebas_visor.mjs` comprueba la correspondencia con el catálogo, los recorridos y la separación de los centros de los peatones al caminar. Muestrea 512 posiciones por vuelta y usa las cajas de las piezas para estimar la distancia. No sustituye a la prueba de colisión de mallas del juego.

## Integrar el mobiliario

El catálogo de `recursos/modelos/calle/catalogo.json` describe cada familia y sus tres mallas. En una instancia se dibuja **solo una** de las tres. Las tres están en la escena del GLB para que el cargador pueda encontrarlas con `scene.getObjectByName(id + '_' + nivel)`. El origen está al nivel del suelo o en la base de montaje para las piezas de fachada. Las unidades son metros, +Y apunta hacia arriba y +Z al frente. El campo `metros` da ancho, alto y fondo del modelo de cerca. `limites` incluye el mínimo y el máximo de cada nivel. `choque` propone una caja centrada en planta y apoyada en el suelo, o vale `null` cuando se omite la colisión, por ejemplo, en las piezas adosadas. `lugar` indica la zona de colocación sugerida. La colocación y las colisiones quedan en manos del motor.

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

Para regenerar una familia sin recalcular el atlas se puede ejecutar `python generar.py banco --sin-atlas`. El verificador independiente lee los GLB, los índices, las tangentes, los límites y los tamaños desde disco. Para objetos del suelo y peatones exige entre 1.500 y 6.000 triángulos cerca, entre 400 y 800 a media distancia y menos de 100 lejos. Las piezas de fachada tienen límites propios. También comprueba el límite de 25.000.000 bytes para todos los recursos juntos.

## Piezas de fachada

La escena **Casas de barrio** del visor reúne las 21 familias nuevas. El bloque de viviendas que las sostiene sirve para ver cómo se montan. La rama solo aporta modelos, metadatos y herramientas. Corresponde al motor elegir las zonas y las distancias de colocación.

- Filtra por `grupo === 'fachadas'` y `anclaje === 'muro'`. Hay armarios de pie con `lugar === 'fachada'` que conservan el origen en el suelo. Las piezas nuevas se alinean con el eje X de la pared. +Z apunta hacia la calle y la base de apoyo está a Y = 0. La cara más próxima al muro conserva 4 mm de separación en los tres niveles. La oclusión ambiental de estas piezas se calcula con el muro detrás.
- Para barandillas usa `pasoX` de 0,50 m, con el origen en el canto interior de la baranda, sobre la losa. Para el mirador usa 1 m de paso horizontal y 2,70 m de paso vertical. La bajante tiene `pasoY` de 3 m. Las piezas del tejado se apoyan a la cota de cubierta y se orientan desde el borde trasero de su espacio de montaje.
- Los dos estados de cada toldo son alternativas. Usa un solo color y un solo estado por hueco. Para la misma cota de caja al alternar usa la altura de la caja menos el alto del estado elegido. En las contraventanas el herraje está a la izquierda, visto desde la calle.
- Cada pieza admite hasta 900, 200 y 30 triángulos según el nivel. Los vidrios son opacos y se sombrean con el atlas. Las piezas usan el mismo material que los otros objetos. El farol de pared lleva el centro de luz en su ficha.
- Regenera solo estas piezas con `python generar.py fachadas --sin-atlas`. El comando `python verificar.py` comprueba además la orientación de las caras, los ejes de montaje, las dimensiones de los módulos y los límites por nivel.

## Procedencia

Geometría, mapas, desgaste, carteles y pictogramas originales, definidos en estos scripts. Sin marcas comerciales, fotografías ni mallas de terceros. Los rótulos rasterizados emplean [DejaVu Sans Bold](https://dejavu-fonts.github.io/License.html), derivada de Bitstream Vera. No se distribuye el archivo de la fuente. NumPy, Pillow y Embreex se usan solo durante la construcción o la verificación.

## Alumbrado y semáforo

Las fichas de farola, farol y semáforo incluyen una lista `luces`. Cada elemento especifica `centro` y `radio` en metros locales y un identificador de color. En el semáforo, el eje óptico de los discos es +Z y los centros ya incluyen el pequeño desplazamiento necesario para colocar una luz delante de la lente. La placa de contraste es negra con cerco blanco. La malla lleva las ópticas apagadas. Para iluminar una de ellas, coloca un disco con la matriz de la instancia multiplicada por la traslación de su centro. Se han probado los tres colores con este procedimiento. El simulador decide el estado.

El centro de la farola de báculo se refiere a la proyección vertical del poste. Su brazo se extiende hacia +Z. Los paños de la marquesina son abiertos, con perfiles opacos y bandas de seguridad para evitar materiales transparentes que haya que ordenar por cámara. Las rutas de bus, los impresos de prensa y las tarifas de aparcamiento son decorativos y ficticios.

## Terrazas y obras

La mesa, la silla y la sombrilla son independientes. El asiento mira hacia +Z y la mesa tiene 0,73 m de diámetro. Para una mesa de cuatro se pueden situar las sillas a 0,61 m del centro mirando hacia él. La sombrilla tiene pie propio y 2,48 m de diámetro. Desplaza su pie para que no se cruce con el de la mesa.

La valla de obra, el cono, la barrera y el contenedor son familias separadas. La longitud de barrera y valla sigue X. En la barrera las flechas de obra son decorativas y el juego decide la orientación. Los volúmenes del catálogo son una sugerencia conservadora de choque. Las decoraciones, por ejemplo el gancho, pueden sobresalir unos centímetros.

## Carretera y campo

Los tramos se enlazan desplazando la instancia en su X local. El atributo `pasoX` vale 4 m para `bionda` y 3 m para `muro` y `valla_cinegetica`. La valla tiene un poste al inicio de cada tramo. La zapata de ese poste sobresale unos 6 cm, por lo que su ancho total no se debe usar como paso. Gira sobre Y tramos alternos de muro para que aparezcan las dos caras. Una barrera larga en curva exige ajustar el giro de cada módulo y prever un pequeño solape en el lado exterior.

El panel de curva indica derecha visto desde +Z. Para la izquierda se puede reflejar solo la geometría del panel en X invirtiendo también el orden de los índices de cada triángulo. En `InstancedMesh` conviene evitar escalas negativas. En el hito, la cara del reflector ámbar mira a +Z. La numeración, las placas de servicio y la señal de coto son decorativas.

`poste` y `torre` contienen tres puntos de anclaje en `cables`, coordenadas locales en metros al borde superior de los aisladores. El recorrido del tendido sigue Z. Transforma los puntos por la matriz de cada apoyo antes de trazar los cables entre ellos. Los GLB no fijan una distancia entre postes.

El muro se monta con piedras irregulares en los dos niveles cercanos. La caseta tiene la entrada en +Z. La paca de paja se apoya en una franja aplanada y su eje va en X.

## Peatones

Las familias con `andar` necesitan su GLB y la textura binaria del mismo nombre. Importa `Peatones` en la página del simulador con los mismos alias de three.js y TSL. El módulo vive aparte del gestor de objetos estáticos.

```js
import { Peatones } from './herramientas/mobiliario/peatones.js';
const primera = await Peatones.cargar(familias.find(f => f.id === 'peaton_01'));
const segunda = await Peatones.cargar(familias.find(f => f.id === 'peaton_02'),
  { capacidad: 64, atlas: primera.atlas });
escena.add(primera.grupo, segunda.grupo);
const matriz = new THREE.Matrix4();

function colocar(t) {                 // segundos desde el inicio
  primera.iniciar();
  primera.agregar(matriz.makeTranslation(0, 0, 1.3*t), 0.21, 1.3, 0xffffff, 0);
  primera.agregar(matriz.makeTranslation(1, 0, 2), 0, 0, 0xb5eaff, 1);
  primera.confirmar(t);

  segunda.iniciar();
  segunda.agregar(matriz.makeTranslation(-1, 0, t), 0.57, 1, 0xffecc9, 0);
  segunda.confirmar(t);
}
```

- Pasa una matriz afín en coordenadas del grupo con rotación y escala uniforme positiva. La traslación del personaje a lo largo de +Z la hace el juego. La velocidad se expresa en metros locales por segundo y determina la cadencia. Cero elige la postura de reposo.
- La fase es un desplazamiento en ciclos. Con velocidad constante se suma a `t*velocidad/zancada`. Si la velocidad cambia, acumula la distancia recorrida y usa `distancia/zancada` como fase con `confirmar(0)`. Para una pausa de toda la escena conserva el tiempo anterior.
- El tono multiplica solo la prenda exterior en RGB lineal. Se admite un número hexadecimal o un `THREE.Color`. Cada nivel (0, 1 o 2) admite hasta `capacidad` instancias, 64 por defecto. `agregar` devuelve `false` al llenarse. El motor decide la visibilidad y el nivel. Llama a `iniciar` y `confirmar` incluso si desaparecen todos.
- Hay un lote por familia y nivel ocupado, por pasada. Si solo avanza el ciclo y las matrices se mantienen, basta con `tiempo(t)`. Al retirar una familia llama a `liberar()`. Cuando no queden usuarios del atlas compartido, su dueño debe liberar `map`, `normalMap` y `roughnessMap`.

Cada textura contiene 24 poses de marcha y una quieta, con los tres niveles concatenados por pose. El atributo GLB `_ANDAR` indica el índice global de vértice y la máscara de tinte. Cada muestra emplea dos texeles RGBA8 consecutivos con los bytes altos y bajos del desplazamiento XYZ y las dos componentes de la normal octaédrica en los canales alfa. El material interpola las poses en el sombreador de vértices. No hace falta un esqueleto por instancia en tiempo de ejecución.

`python pruebas_movimiento.py` compara las 750 combinaciones de persona, nivel y pose con la cinemática de origen. Verifica los apoyos durante la fase plana, al descontar la marcha del cuerpo. En los diez archivos distribuidos el error máximo por eje al reconstruir la posición fue de 0,01341 mm, la variación máxima de apoyo por eje de 0,02570 mm y el error angular máximo de 0,942°. Estas cifras describen la codificación de las mallas. No miden la precisión de las rutas ni las colisiones del motor.
