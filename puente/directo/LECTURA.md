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
