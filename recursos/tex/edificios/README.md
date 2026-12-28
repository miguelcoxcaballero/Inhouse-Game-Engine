# Edificios ES

Desde la raíz, ejecuta `python3 -m http.server 8123` y abre [el paseo](http://localhost:8123/edificios.html). El visor intenta usar WebGPU. Se puede forzar [WebGL2](http://localhost:8123/edificios.html?gl) con `?gl` o `?webgl`. Para abrir una vista concreta, por ejemplo [Pedraza de noche](http://localhost:8123/edificios.html?zona=castilla&noche), combina `zona`, `noche`, `aerea`, `semilla` y `calidad`.

- Con los números del 1 al 9 o el selector se cambia de barrio.
- El botón de paseo y la barra espaciadora inician o pausan la ruta a 1,68 m. El deslizador permite saltar a otra posición.
- Arrastra para mirar alrededor. También puedes usar las flechas y caminar con W, A, S y D. C cambia de altura y N conmuta entre día y noche.
- El panel de ajustes permite cambiar el detalle, consultar los contadores y medir la generación en esa máquina. Las cifras de FPS corresponden al paseo en movimiento.

Los datos y las referencias fotográficas se describen en [LICENCIAS-edificios-es.md](LICENCIAS-edificios-es.md). Las muestras llevan atribución de OpenStreetMap. Hay que mantenerla visible al reutilizarlas.

## Añadir una tesela

Este ejemplo corre en un módulo cargado desde la raíz y presupone una escena de three.js r188 con iluminación.

```js
import { edificios, cargarMaterialesEdificios } from './src/mundo/edificios-es.js';

const materiales = await cargarMaterialesEdificios();
const { lista } = await fetch('./recursos/tex/edificios/madrid.json').then(r => r.json());
const tesela = edificios(lista, {
  zona: 'madrid', semilla: 17, calidad: 'alta', foco: [22, 79], materiales
});
escena.add(tesela.grupo);
materiales.noche.value = 0;
```

Cada elemento contiene `planta` como anillo de pares `[x,z]` en metros. Se admiten `agujeros` como lista de anillos, `id`, `altura` en metros, `plantas` como número de pisos incluido el bajo y `uso`. Se normaliza la orientación, con o sin vértice repetido al cierre. Se esperan polígonos simples con patios interiores válidos. El eje Y es vertical y el suelo local está en cero. Las muestras usan el este como +x y el sur como +z. El motor puede trasladar el grupo al origen de la tesela.

- Se puede elegir `madrid`, `barcelona`, `valencia`, `norte`, `andalucia`, `castilla`, `costa`, `industrial` o `urbanizacion`. Un uso de nave o almacén activa la fachada industrial. El identificador y la semilla controlan la variación.
- Los niveles son `baja`, `media`, `alta`, `ultra` y `lejos`. El último usa un lote con una textura de capas. El parámetro opcional `foco` es un par local en metros, por defecto `[0,0]`. El visor actualiza la tesela al alejarse 15 m.
- `geometrias` contiene hasta tres geometrías indexadas, una por material. `grupo` ya contiene las mallas. `cajas` devuelve por edificio `id`, `uso`, `plantas`, `min` y `max` en XYZ locales, `planta` y `agujeros`. Tras el descarte por caja, `contieneEdificio(caja, x, z)` comprueba la huella exacta y excluye los patios. Las cajas cubren el cuerpo del edificio. Los elementos decorativos en voladizo no intervienen en el choque.
- El material predeterminado se genera sin descargar imágenes. Para compartir el atlas de texturas del simulador, llama una sola vez a `cargarMaterialesEdificios()` y pasa el resultado a cada tesela. `materiales.noche.value` admite valores entre 0 y 1. La iluminación del entorno corresponde a la escena.
- `tesela.dispose()` retira el grupo y libera sus geometrías. Los materiales se comparten y se liberan con `materiales.dispose()` al cerrar el mundo.

## Generación en un worker

La parte geométrica es `datosEdificios(lista, opciones)`, sin DOM ni decodificación de imágenes. El worker de ejemplo conserva la última lista y la triangulación. Acepta nuevos mensajes con solo un identificador y las opciones cuando cambia el foco.

```js
import { montarEdificios } from './src/mundo/edificios-es.js';

const worker = new Worker('./recursos/tex/edificios/worker.js', { type: 'module' });
let actual;
worker.onmessage = ({ data: { id, datos, error } }) => {
  if (error) throw new Error(error);
  actual?.dispose();
  actual = montarEdificios(datos, materiales);
  escena.add(actual.grupo);
};
worker.postMessage({ id: 1, lista, opciones: {
  zona: 'madrid', semilla: 17, calidad: 'alta', foco: [22, 79]
} });
```

Para evitar reasignaciones durante el movimiento se pueden devolver los lotes retirados en el campo `reutilizar`, con `transferibles({ lotes })` como lista de transferencia. El visor muestra cómo hacerlo. La transferencia invalida las vistas del remitente, por lo que solo se deben enviar buffers de geometrías ya liberadas.

## Comprobaciones

Ejecuta `node recursos/tex/edificios/comprobar.mjs` en Node 22.12 o posterior. Verifica una planta cóncava con patio, la superficie y orientación de cubierta, las cajas, el determinismo, la transferencia, la reutilización y 101 posiciones de cada recorrido. Comprueba también los índices y el presupuesto de geometría de cada vista inicial.

En la página, abre ajustes y pulsa **Medir 30 cambios de foco**. La prueba arranca otro worker y separa el primer cálculo de los 30 siguientes. El cronómetro de cada generación incluye la geometría y las cajas. La importación de módulos, la clonación de mensajes, la subida a GPU y el dibujo quedan fuera. El contador de llamadas de escena muestra las del último fotograma dibujado, incluidas las sombras cuando se vuelven a calcular.
