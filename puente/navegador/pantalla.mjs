// Cada muestra se lee directamente del framebuffer XRGB de Android. Se
// promedian cuatro píxeles por destino y se convierten BGRX → RGBA a la vez.
export const ANCHO = 540, ALTO = 1170;

function indices(n, destino) {
  const tabla = new Uint16Array(destino * 2);
  for (let i = 0; i < destino; i++) {
    tabla[2*i] = Math.floor((i + .25) * n / destino);
    tabla[2*i+1] = Math.floor((i + .75) * n / destino);
  }
  return tabla;
}

export function reducir(ancho, alto, salida, w = ANCHO, h = ALTO) {
  const ix = indices(ancho, w), iy = indices(alto, h);
  return datos => {
    const fuente = new Uint32Array(datos.buffer, datos.byteOffset, ancho * alto);
    let cursor = 0;
    for (let y = 0; y < h * 2; y += 2) {
      const fila = iy[y] * ancho, otra = iy[y+1] * ancho;
      for (let x = 0; x < w * 2; x += 2) {
        const i = ix[x], j = ix[x+1];
        const a = fuente[fila + i], b = fuente[fila + j];
        const c = fuente[otra + i], d = fuente[otra + j];
        const rb = (a & 0xff00ff) + (b & 0xff00ff) + (c & 0xff00ff) + (d & 0xff00ff);
        const g = (a & 0xff00) + (b & 0xff00) + (c & 0xff00) + (d & 0xff00);
        salida[cursor++] = 0xff000000 | ((rb >>> 18) & 255) | ((g >>> 2) & 0xff00) | ((rb << 14) & 0xff0000);
      }
    }
  };
}

// El reloj y el codificador viven en el worker. Una pestaña en segundo
// plano no depende de requestAnimationFrame para alimentar al simulador.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let canvas, ctx, imagen, copiar, ancho, alto;
  let comprimiendo = false, anterior = 0;
  function solicitar() {
    anterior = performance.now();
    self.postMessage({ k: 'leer' });
  }
  self.onmessage = ({ data: m }) => {
    if (m.canvas) {
      canvas = m.canvas;
      canvas.width = ANCHO;
      canvas.height = ALTO;
      ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
      imagen = ctx.createImageData(ANCHO, ALTO);
      solicitar();
      return;
    }
    // Un único pedido pendiente y un límite de 30 capturas reales por segundo.
    const hasta = (m.reposo ? 200 : 34) - (performance.now() - anterior);
    setTimeout(solicitar, Math.max(0, hasta));
    if (!m.f) return;
    const { width, height, data } = m.f;
    if (width !== ancho || height !== alto) {
      ancho = width;
      alto = height;
      copiar = reducir(width, height, new Uint32Array(imagen.data.buffer));
    }
    copiar(data);
    ctx.putImageData(imagen, 0, 0);
    if (!m.video || comprimiendo) return;
    comprimiendo = true;
    canvas.convertToBlob({ type: 'image/jpeg', quality: .79 }).then(jpeg => {
      if (jpeg.type === 'image/jpeg') self.postMessage({ k: 'jpeg', jpeg });
    }).catch(() => self.postMessage({ k: 'error' })).finally(() => { comprimiendo = false; });
  };
}

export function dibujar(canvas, vm, enlace, alPintar, fallo) {
  const worker = new Worker(new URL('./pantalla.mjs', import.meta.url), { type: 'module' });
  worker.onerror = () => fallo('Error al procesar la pantalla de Android.');
  worker.onmessage = async ({ data: m }) => {
    if (m.k === 'leer') {
      try {
        // Si el visor está oculto y no hay clientes, no leas 18 MB de vídeo
        // en cada vuelta. Android, la red y el GPS continúan activos.
        if (document.hidden && !enlace.pideImagen()) {
          worker.postMessage({ reposo: true });
          return;
        }
        const f = await vm.readRawFrame();
        worker.postMessage({ f, video: enlace.pideImagen() });
        if (f) alPintar();
      } catch {
        fallo('Se ha perdido la pantalla de Android.');
      }
    } else if (m.k === 'jpeg') enlace.imagen(m.jpeg);
    else if (m.k === 'error') fallo('El navegador no ha podido codificar la imagen JPEG.');
  };
  const superficie = canvas.transferControlToOffscreen();
  worker.postMessage({ canvas: superficie }, [superficie]);
  return () => worker.terminate();
}
