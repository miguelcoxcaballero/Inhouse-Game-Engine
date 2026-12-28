// Presentación en el worker de Android. No hay un paso por JPEG, una cola
// de vídeo o un requestAnimationFrame del escenario entre el móvil y el lienzo.
const pausa = ms => new Promise(ok => setTimeout(ok, ms));

export function convertir(origen, destino) {
  // El emulador escribe XRGB (B, G, R, X en memoria). Comparar en el mismo
  // recorrido evita publicar como novedad una lectura del mismo fotograma.
  let cambios = 0;
  for (let i = 0; i < destino.length; i++) {
    const p = origen[i];
    const c = 0xff000000 | ((p & 255) << 16) | (p & 0xff00) | ((p >>> 16) & 255);
    cambios |= destino[i] ^ c;
    destino[i] = c;
  }
  return cambios !== 0;
}

export function dibujar(vm, canvas, acelerado, presentar, fallo) {
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  if (!ctx) throw new Error('No se pudo crear la pantalla.');
  let fin = false, anterior = null, imagen, salida;

  async function pintar() {
    while (!fin) {
      if (acelerado) {
        const gpu = vm.gl?.gpu;
        if (!gpu?.scanout) {
          await pausa(32);
          continue;
        }
        // drawFrame devuelve true una vez por secuencia presentada. La
        // estructura anterior se sustituye, nunca se recorren imágenes viejas.
        if (gpu.drawFrame(ctx)) presentar();
<<<<<<< HEAD
        await gpu.nextFrame();
=======
        // La distribución de npm no publica nextFrame. drawFrame comprueba
        // la secuencia antes de tocar el lienzo, incluso si se consulta en reposo.
        if (typeof gpu.nextFrame === 'function') await gpu.nextFrame();
        else await pausa(15);
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
      } else {
        const inicio = performance.now();
        const f = await vm.readRawFrame();
        if (fin) return;
        if (!f) {
          await pausa(80);
          continue;
        }
        const secuencia = vm.frameSeq;
        if (anterior !== secuencia || secuencia === undefined) {
          anterior = secuencia;
          const { width, height, data } = f;
          if (!imagen || width !== imagen.width || height !== imagen.height) {
            canvas.width = width;
            canvas.height = height;
            imagen = ctx.createImageData(width, height);
            salida = new Uint32Array(imagen.data.buffer);
          }
          // La vista compartida solo es válida hasta la siguiente lectura.
          const src = new Uint32Array(data.buffer, data.byteOffset, width * height);
          if (convertir(src, salida)) {
            ctx.putImageData(imagen, 0, 0);
            presentar();
          }
        }
        await pausa(Math.max(1, 1000 / 60 - (performance.now() - inicio)));
      }
    }
  }
  pintar().catch(() => { if (!fin) fallo('Se ha perdido la pantalla de Android.'); });
  return () => { fin = true; };
}
