// Igual que clasico.mjs, pero con la red como segunda opinión, tal como corre en el piloto. node juntos.mjs modelo.onnx [mínimo de pintura]
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Carril} from '../src/piloto/carril.js';
import {cargar} from './leer.js';
const base=path.resolve(import.meta.dirname,'../lib/ort');
const ort=await import(pathToFileURL(base+'/ort.wasm.min.mjs').href);
ort.env.wasm.wasmBinary=fs.readFileSync(base+'/ort-wasm-simd-threaded.wasm');
ort.env.wasm.wasmPaths=pathToFileURL(base+'/').href;
const crear=ort.InferenceSession.create.bind(ort.InferenceSession);
const red=await cargar({ort:{env:ort.env,Tensor:ort.Tensor,InferenceSession:{create:(_,o)=>crear(fs.readFileSync(process.argv[2]),o)}},modelo:'x'});
const rgb=new Uint8Array(640*360*4), config=Buffer.alloc(8);
function completa(buffer) {
  let n=0;
  while(n<buffer.length) {const m=fs.readSync(0,buffer,n,buffer.length-n);if(!m) return false;n+=m;}
  return true;
}
while(completa(config)&&completa(rgb)) {
  const f=config.readFloatLE(0), alt=config.readFloatLE(4), c=new Carril({w:640,h:360,f,alt});
  if(process.argv[3]) [c.minRed,c.minNota]=process.argv[3].split('/').map(Number);
  let r=c.paso(rgb,.1,0,0), usa=false;
  const inicio=performance.now();
  if(!r.ok){c.sugerir(await red.detectar(rgb));const q=c.paso(rgb,.1,0,0);if(q.ok){r=q;usa=true;}}
  const ms=performance.now()-inicio;
  const lineas=[-1.5,-.5,.5,1.5].map(k=>Array.from({length:36},(_,i)=>{
    if(!r.ok)return [0,0];
    const d=c.X(170+i*5,r.cab,r.g,r.g1), x=320+f*c.Y(c.x,k,d)/d;
    return d>0&&x>=0&&x<640?[x,1]:[0,0];
  }));
  process.stdout.write(JSON.stringify({ms,lineas,usa})+'\n');
}
