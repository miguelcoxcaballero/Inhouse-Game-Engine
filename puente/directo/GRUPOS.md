# Lecturas de Android con poco espacio

El lector de [grupos.js](grupos.js) está preparado para la descarga automática del simulador. Se usa solo cuando falta un grupo de la base pública en el almacenamiento del navegador. La selección manual de esta rama no lo necesita.

El teléfono lee el disco en un orden que depende del arranque. Un mismo grupo de ocho bloques puede solicitarse muchas veces. El lector conserva los datos gzip en la memoria del service worker, comparte peticiones simultáneas y descarta primero lo usado hace más tiempo. No guarda en esta memoria el paquete de Waze, el disco con cambios, las coordenadas ni los datos del juego. Comprueba en cada lectura los hashes del catálogo del sitio. El navegador puede liberar la memoria al cerrar el worker. Después sería necesario volver a pedir los grupos ausentes del disco.

El presupuesto para los datos comprimidos es de 640 MiB si el navegador indica al menos 16 GiB de memoria, 384 MiB si indica 8 GiB, 128 MiB si indica 4 GiB o no da el dato y 32 MiB en equipos más pequeños. El lector solo ocupa ese espacio a medida que llegan los grupos. Es independiente del límite de espacio del sitio y de la ventana de grupos ya descomprimidos.

## Integración con la descarga automática

En `publica.js`, cargar `importScripts('./grupos.js')` antes de construir `self.baseAndroid`. Separar la petición de la descompresión. La función `descargar(nombre)` debe devolver la respuesta HTTP gzip sin abrir, sin cambiar las opciones de la petición existente. Conservar `bajar(nombre)` para el núcleo y la ruta anterior.

```js
async function bajar(nombre) {
  const r = await descargar(nombre);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

self.baseAndroid = {
  indice: CATALOGO, archivo, bajar,
  grupo: lectorDeGrupos(CATALOGO, descargar),
};
```

En `leerGrupo` de `aislar.js`, dentro del bucle de reintentos y después de intentar leer de disco, insertar esta línea justo antes de llamar a `publico.bajar`. Se sigue usando el verificador de cada bloque y los reintentos del teléfono.

```js
if (publico.grupo) return await publico.grupo(g, vale, avisar);
```

## Verificación

Ejecutar `node --test pruebas/grupos.test.mjs` desde `puente`. Los casos incluyen el descarte de una parte corrupta, las peticiones simultáneas, los errores de red y los tamaños inválidos.

También se usó Chromium con una copia local de los dos workers de `5e92e1c`. Se pidieron 36 intervalos de 2 MiB procedentes de doce grupos reales de la base, primero en orden ascendente dos veces y después en orden inverso. En cada caso se comprobó la huella SHA-256 de los intervalos. La versión anterior hizo 30 descargas que sumaron 191.364.944 bytes. Con el lector fueron 12 y 76.242.070 bytes. Solo se midió esta secuencia de lecturas. El ahorro durante una partida depende de la memoria y de las partes ya guardadas.
