# Prueba de lectura por bloques de 2 MiB

Herramienta para quien mantiene Android base. El conductor no tiene que ejecutarla.

Desde la carpeta `puente`, coloca los originales de Android 16 en la carpeta de trabajo `tmp/origen`, con los nombres `base.ext4` y `nucleo.wasm`. Ejecuta el generador con una carpeta de destino que todavía no exista.

```sh
python -m directo.trocear_partes tmp/origen tmp/resultado
```

La herramienta coteja los dos archivos con las huellas ya incluidas en `directo/sistema.py`. Vuelve a verificar cada bloque justo antes de comprimirlo. Omite las zonas de ceros. No lee datos del teléfono ni accede a internet.

## Formato de salida

Estas rutas son relativas a `tmp`. Esa carpeta queda fuera del control de versiones.

- `resultado/partes/nucleo.gz` sigue siendo un único gzip.
- `resultado/partes/000.gz` a `121.gz` mantienen los mismos grupos de ocho bloques. Cada archivo concatena ocho gzip independientes en el mismo orden del disco sin los huecos.
- `resultado/catalogo.js` contiene las huellas y los tamaños. `grupos[g]` es el peso del archivo comprimido completo y `partes[g][k]` es el peso comprimido de la parte `k` dentro del grupo `g`. La suma de los ocho tamaños coincide con el peso del archivo.

El generador deja el catálogo y los archivos juntos en la carpeta de salida. No modifica la web. Los lectores del formato anterior esperan un solo gzip de 16 MiB. Si se usa este formato, se debe conservar una ruta distinta para cada versión y diferenciar las entradas comprimidas en caché. El disco de la app sigue usando los mismos bytes, identificador y coordenadas.

## Lectura en Chromium

Para el bloque físico `n`, un valor nulo en `bloques[n]` indica ceros. Para los demás se cuenta desde 0 entre los bloques con datos y se obtiene `orden`. El grupo es `orden >> 3` y la posición interna es `orden & 7`. Así se extrae una parte del Blob comprimido ya descargado.

```js
async function parte(gz, catalogo, g, k, huella, esBloque) {
  const largos = catalogo.partes[g];
  if (!Number.isInteger(k) || k < 0 || k >= largos.length ||
      largos.some(n => !Number.isSafeInteger(n) || n <= 0) ||
      gz.size !== catalogo.grupos[g] ||
      largos.reduce((s,n) => s+n,0) !== gz.size) throw Error('Grupo incompleto.');
  const a = largos.slice(0,k).reduce((s,n) => s+n,0);
  const recorte = gz.slice(a, a+largos[k]);
  const datos = recorte.stream().pipeThrough(new DecompressionStream('gzip'));
  const b = await new Response(datos).arrayBuffer();
  if (!await esBloque(b, huella, catalogo.paso)) throw Error('Bloque dañado.');
  return new Uint8Array(b);
}
```

En la descarga inicial se verifican todas las partes antes de confirmar el grupo. Después, durante el arranque, se abre solo la parte solicitada y se verifica su SHA-256 antes de entregar los datos. El ejemplo usa el comprobador `esBloque` del lector. Cada parte devuelve su propio ArrayBuffer, por lo que conservar las 48 más recientes equivale a 96 MiB de datos descomprimidos. Las lecturas simultáneas del mismo bloque comparten una promesa. Si falla, se retira de la cola para poder reintentar.

El visor y la app siguen usando las mismas firmas, los mismos permisos y el mismo origen. Las mediciones se realizan sobre copias de prueba separadas.

## Arranques del móvil con el formato actual y con bloques de 2 MiB

Prueba local de la página de Waze que se integra en el simulador, tomada de `4f10b09`, con Chromium 156, cuatro CPU virtuales, 16 GiB de RAM y WebGL por software. El 3D del juego permaneció desactivado para comparar los lectores de disco. El teléfono usó Android 16 ARM64 en WebAssembly con 3072 MiB de memoria y cuatro CPU, pantalla de 360 × 780, sin conexión de la aplicación a internet. La prueba terminó antes de aceptar permisos o condiciones. Los resultados son de esta máquina. No predicen el tiempo que tardará GitHub Pages en entregar los archivos ni el rendimiento de una tarjeta gráfica dedicada.

### Qué cambia para quien conduce

**Al volver con la aplicación instalada, las medianas de tiempo al logo bajaron de 191,79 s a 139,18 s con cuota normal y de 196,53 s a 143,67 s con 768 MiB.** Se ahorraron unos 53 s en ambos casos. Cada una de esas seis parejas mejoró más de un 10 %. Hacen falta más de dos minutos en este equipo. Estas cifras no miden el tiempo hasta poder conducir con el mapa ni las imágenes por segundo de Android.

En la primera visita las medianas mejoraron un 3,57 % y un 2,98 % respectivamente. Con 300 MiB solo se pudo arrancar de forma temporal y la mediana mejoró un 13,07 %. Los ahorros de esa última condición variaron entre 1 y 93 s. En los 15 pares hubo menos tiempo de espera al abrir por partes, pero solo 11 alcanzaron el umbral del 10 %. Ninguna condición ahorró 500 MiB de pico.

La mejora de las reaperturas justifica probar la compatibilidad con los teléfonos anteriores. Una parte de 2 MiB ya se puede verificar y utilizar sin descomprimir los otros siete bloques del mismo grupo. Sin embargo, cambiar el formato del servidor con los nombres actuales impediría a los lectores antiguos entender la descarga. Los ensayos usaron copias separadas. Antes de plantear un despliegue hay que comprobar una instalación de la versión anterior sin borrar su disco, mantener disponibles los archivos actuales y diferenciar los dos formatos en la caché.

### Qué se comparó

Las dos variantes usaron la misma imagen sin comprimir, el mismo núcleo, el mismo paquete firmado de Waze 1030763 y los mismos siete módulos del navegador. Se sirvieron por HTTP local. Los perfiles de prueba de Chromium se crearon en memoria compartida y se retiraron después de comprobar el regreso. Cada primer arranque empezó sin datos de sitio. Al regresar se usó el mismo perfil tras apagar Android y cerrar Chromium. Se alternó qué lector se medía antes según la ronda y la cuota. No se ejecutó entrenamiento, otro Android ni otra escena 3D a la vez.

Cada grupo tiene hasta ocho bloques de 2 MiB. El lector actual abre el grupo entero y conserva seis grupos. La variante abre una sola parte y conserva hasta 48 bloques ya descomprimidos. Ambas admiten 96 MiB de datos descomprimidos. Los grupos comprimidos pasan de 837.325.739 a 837.902.895 bytes en total. El núcleo comprimido es el mismo.

En las 18 primeras visitas se eligió el archivo. Hubo 12 regresos con la aplicación guardada. En los 12 regresos se comprobó que la versión era la misma y que no se inició el instalador ni se pidió un paquete. En las seis visitas con cuota de 300 MiB, el teléfono era temporal. En esos seis regresos se verificó la ausencia del disco y la vuelta a **Cargar Waze**. Esos casos se excluyen del cálculo de tiempos de regreso.

Dos intentos quedaron fuera del conjunto. La preparación de un perfil de 768 MiB se detuvo antes de seleccionar el archivo porque el botón aún no estaba habilitado. Se corrigió la comprobación previa del ensayo. Una interrupción del entorno detuvo un arranque de 300 MiB antes del logo. Se repitieron desde cero los dos casos incompletos sin reutilizar sus perfiles. Los 30 arranques incluidos llegaron al logo y siguieron al menos 60 s más antes de apagar.

### Cómo se midió

- Se mide desde la entrega del paquete o el clic en **Abrir Waze** hasta detectar en una captura el fondo azul y el dibujo del logo. Se comprueba cada 1,2 s tras avisar Android de que la actividad está abierta. La captura y el propio navegador pueden añadir espera.
- La memoria es la suma del tamaño proporcional residente (PSS) de los procesos de Chromium del perfil, muestreada cada dos segundos. Se cuenta la parte proporcional de las páginas compartidas. El pico completo incluye los 60 s después del logo y el apagado. También se conserva el pico hasta el logo. Pueden escapar al muestreo picos muy breves. Los archivos del servidor y el espacio del perfil no se suman al PSS.
- Para gzip se usa el reloj del navegador entre pedir la descompresión y recibir el bloque completo. La suma incluye operaciones simultáneas. La segunda cifra cuenta una sola vez los intervalos solapados dentro de cada trabajador y durante la preparación. Incluye la espera del navegador y no mide tiempo de CPU. Los datos se recogen al recibir las respuestas de disco hasta el logo. Las lecturas de disco cuentan cada bloque descomprimido, aunque se pida varias veces, y excluyen la preparación de la descarga.
- La transferencia es la suma de los cuerpos comprimidos de Android y el núcleo pedidos por HTTP hasta apagar. Se excluyen el APKM elegido, el código de la página y las consultas de disco ya resueltas en el navegador. El espacio de sitio se mide al apagar el teléfono.
- Se muestran las medianas de tres arranques independientes por condición, con **formato actual / formato por bloques** en cada pareja de cifras. La diferencia se calcula entre las medianas sin redondear. Un ahorro positivo favorece a los bloques. En la última tabla se muestran las diferencias de cada ronda en orden. El umbral para considerar el cambio es un 10 % menos de tiempo o 500 MiB menos de pico completo. Con tres repeticiones por condición, las diferencias pequeñas requieren cautela.

### Resultados

La primera tabla compara la duración y la memoria. La segunda mide los tiempos de descompresión y las transferencias. La tercera presenta las diferencias de cada ronda para distinguir las variaciones entre pasadas de la diferencia entre las medianas.


| Cuota y visita | Logo (s) | Pico PSS (MiB) | Ahorro al logo | Ahorro de pico (MiB) |
|---|---:|---:|---:|---:|
| Ordinaria, primera | 374,38 / 361,01 | 5960,3 / 5927,8 | 3,57 % | 32,5 |
| Ordinaria, regreso | 191,79 / 139,18 | 4154,7 / 4115,5 | 27,43 % | 39,2 |
| 768 MiB, primera | 382,30 / 370,89 | 6306,6 / 6326,7 | 2,98 % | -20,1 |
| 768 MiB, regreso | 196,53 / 143,67 | 4530,8 / 4443,2 | 26,9 % | 87,6 |
| 300 MiB, primera | 411,89 / 358,07 | 6626,7 / 6622,6 | 13,07 % | 4,1 |

| Cuota y visita | Suma gzip (ms) | Sin solapar (ms) | Lecturas de disco descomprimidas (MiB) | Transferidos (MiB) |
|---|---:|---:|---:|---:|
| Ordinaria, primera | 275610 / 129413 | 118080 / 59321 | 10544,0 / 2578,0 | 804,5 / 805,0 |
| Ordinaria, regreso | 215419 / 48509 | 82698 / 25344 | 9008,0 / 1672,0 | 0,0 / 0,0 |
| 768 MiB, primera | 230022 / 103089 | 106456 / 50974 | 10384,0 / 2574,0 | 814,2 / 814,8 |
| 768 MiB, regreso | 266094 / 65698 | 90433 / 31732 | 8912,0 / 1670,0 | 420,6 / 420,9 |
| 300 MiB, primera | 250300 / 93137 | 116619 / 46325 | 10480,0 / 2582,0 | 810,6 / 811,2 |

| Cuota y visita | Tres ahorros de tiempo (%) | Tres ahorros de pico (MiB) |
|---|---:|---:|
| Ordinaria, primera | 17,11 / 3,57 / 11,7 | 63,3 / 90,9 / -80,1 |
| Ordinaria, regreso | 15,48 / 29,67 / 12,64 | 71,0 / 44,8 / -129,4 |
| 768 MiB, primera | 12,45 / 6,48 / 0,58 | -39,3 / 72,4 / -20,1 |
| 768 MiB, regreso | 26,9 / 29,83 / 16,73 | 35,2 / 40,8 / 98,1 |
| 300 MiB, primera | 0,28 / 21,41 / 12,51 | -46,3 / 119,7 / -26,0 |
