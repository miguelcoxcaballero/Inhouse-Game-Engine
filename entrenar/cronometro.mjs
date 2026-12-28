// Milisegundos de la red en CPU con onnxruntime-web dentro de node (un hilo), sin navegador.
// node entrenar/cronometro.mjs modelo.onnx [repeticiones]
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const base=path.resolve(import.meta.dirname,'../lib/ort');
const ort=await import(pathToFileURL(base+'/ort.wasm.min.mjs').href);
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=pathToFileURL(base+'/').href;
ort.env.wasm.wasmBinary=fs.readFileSync(base+'/ort-wasm-simd-threaded.wasm');
const s=await ort.InferenceSession.create(fs.readFileSync(process.argv[2]),{executionProviders:['wasm']});
const x=new ort.Tensor('float32',Float32Array.from({length:3*180*320},(_,i)=>(i*37%251)/251),[1,3,180,320]);
const t=[];
for(let i=-5;i<+(process.argv[3]??60);i++) {
  const a=performance.now();
  const r=await s.run({[s.inputNames[0]]:x});
  if(!Number.isFinite(r[s.outputNames[0]].data[0])) throw new Error('Salida no válida');
  if(i>=0) t.push(performance.now()-a);
}
t.sort((a,b)=>a-b);
const q=p=>+t[Math.min(t.length-1,Math.floor(t.length*p))].toFixed(1);
console.log(JSON.stringify({version:ort.env.versions.web,n:t.length,min:q(0),mediana:q(.5),p95:q(.95)}));
