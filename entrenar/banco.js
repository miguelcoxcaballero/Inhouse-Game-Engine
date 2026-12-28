import {cargar} from './leer.js';

// Cronometra el mismo camino que consume el piloto. La sesión se carga una vez.
// La medida interna termina tras acceder al tensor de salida en CPU.
export async function medir({proveedor,base,repeticiones,modelo}) {
  const ort=await import(base+'ort.'+proveedor+'.min.mjs');
  ort.env.wasm.wasmPaths=new URL(base,location.origin).href;
  const respuesta=await fetch('/camara-prueba.bin');
  if(!respuesta.ok) throw new Error('Falta el fotograma de prueba');
  const rgba=new Uint8Array(await respuesta.arrayBuffer());
  let ms, muestra;
  const instrumentado={
    env:ort.env,
    Tensor:ort.Tensor,
    InferenceSession:{
      async create(url,opciones) {
        const sesion=await ort.InferenceSession.create(url,opciones);
        return {
          async run(entradas) {
            const t=performance.now();
            const r=await sesion.run(entradas);
            const datos=r.lineas.data;
            ms=performance.now()-t;
            if(!muestra) muestra=Array.from(datos);
            return r;
          },
          release:()=>sesion.release()
        };
      }
    }
  };
  const red=await cargar({ort:instrumentado,modelo,proveedor});
  try {
    const tiempos=[], completos=[];
    for(let i=-6;i<repeticiones;i++) {
      const t=performance.now();
      const lineas=await red.detectar(rgba);
      const total=performance.now()-t;
      if(i>=0) {
        tiempos.push(ms);
        completos.push(total);
      }
      if(i===-6 && (lineas.length!==4 || lineas[0].length!==36 || !muestra.every(Number.isFinite)))
        throw new Error('Salida no válida');
    }
    return {proveedor,version:ort.env.versions.web,tiempos,completos,muestra};
  } finally {await red.cerrar();}
}
