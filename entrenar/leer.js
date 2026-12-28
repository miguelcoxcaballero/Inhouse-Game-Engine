/** Convierte un Float32Array o el tensor de salida de ORT en cuatro líneas.
 * Coordenadas referidas a 640 × 360. Solo recibe la salida de la red.
 */
export const tipos = Object.freeze(['continua', 'discontinua', 'doble', 'borde']);
export function leer(salida) {
  const d = salida?.data ?? salida;
  if (!d || d.length !== 4 * 36 * 6) throw new RangeError('Se esperaba el tensor [1,4,36,6]');
  return Array.from({length:4}, (_,l) => Array.from({length:36}, (_,i) => {
    const k = (l*36+i)*6;
    let indice = 0;
    for (let t=1;t<4;t++) if (d[k+2+t]>d[k+2+indice]) indice=t;
    return {fila:170+5*i, x:d[k], p:d[k+1], tipo:tipos[indice]};
  }));
}

// Ejemplo para un consumidor del módulo. No accede al motor ni a la verdad.
export async function cargar({ort, proveedor='wasm', modelo=new URL('../recursos/modelos/carril.onnx',import.meta.url)}={}) {
  if (!ort) {
    if (proveedor!=='wasm') throw new Error('Facilita el módulo ort.webgpu.min.mjs para WebGPU');
    ort=await import('../lib/ort/ort.wasm.min.mjs');
    ort.env.wasm.wasmPaths=new URL('../lib/ort/',import.meta.url).href;
  }
  ort.env.wasm.numThreads=1;
  const sesion = await ort.InferenceSession.create(String(modelo),{executionProviders:[proveedor]});
  const rgb=new Float32Array(3*180*320);
  const x = new ort.Tensor('float32',rgb,[1,3,180,320]);
  // El mismo tensor de entrada sirve para todos los fotogramas, en serie.
  let ocupado=false, cerrado=false;
  async function detectar(rgba) {
    if (cerrado) throw new Error('La sesión está cerrada');
    if (ocupado) throw new Error('Espera al fotograma anterior antes de enviar el siguiente');
    if (rgba?.length!==640*360*4) throw new RangeError('Se esperaba la cámara RGBA de 640 × 360');
    ocupado=true;
    let salida;
    try {
      for(let i=0,v=0;v<360;v+=2) for(let u=0;u<640;u+=2,i++){
        const j=(v*640+u)*4;
        // Reducción 2×2 de INTER_AREA en uint8, con el mismo redondeo que Python.
        for(let c=0;c<3;c++) {
          const suma=rgba[j+c]+rgba[j+c+4]+rgba[j+c+2560]+rgba[j+c+2564];
          rgb[i+c*57600]=((suma+2)>>2)/255;
        }
      }
      salida=await sesion.run({imagen:x});
      return leer(salida.lineas);
    } finally {
      ocupado=false;
      salida?.lineas?.dispose?.();
    }
  }
  async function cerrar() {
    if (ocupado) throw new Error('Espera al fotograma anterior antes de cerrar');
    if (cerrado) return;
    cerrado=true;
    x.dispose?.();
    await sesion.release();
  }
  return {detectar,cerrar};
}
