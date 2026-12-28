import {leer} from './leer.js';

// Cronometra session.run con la salida ya leída en CPU, sin contar la descarga
// de la red, la compilación inicial, el preprocesado ni la visualización.
export async function medir({proveedor,base,repeticiones,modelo}) {
  const ort=await import(base+'ort.'+proveedor+'.min.mjs');
  ort.env.wasm.numThreads=1;
  ort.env.wasm.wasmPaths=new URL(base,location.origin).href;
  const sesion=await ort.InferenceSession.create(modelo,{executionProviders:[proveedor]});
  try {
    const data=new Float32Array(3*180*320);
    for(let i=0;i<data.length;i++) data[i]=((i*37+13)%251)/250;
    const imagen=new ort.Tensor('float32',data,[1,3,180,320]);
    const tiempos=[];
    let muestra;
    for(let i=-6;i<repeticiones;i++){
      const t=performance.now();
      const {lineas}=await sesion.run({imagen});
      const copia=Array.from(lineas.data);
      const ms=performance.now()-t;
      if(i>=0) tiempos.push(ms);
      if(!muestra) {
        muestra=copia;
        const salida=leer(copia);
        if(salida.length!==4 || salida[0].length!==36 || !copia.every(Number.isFinite)) throw new Error('Salida no válida');
      }
      lineas.dispose?.();
    }
    imagen.dispose?.();
    return {proveedor,version:ort.env.versions.web,tiempos,muestra};
  } finally {await sesion.release();}
}
