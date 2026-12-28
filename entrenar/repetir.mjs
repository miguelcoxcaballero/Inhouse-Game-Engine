// Repite sin gráficos lo que grabó pruebas/bucle.cjs (graba=ruta), con y sin red. node repetir.mjs modelo.onnx grabación...
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Piloto} from '../src/piloto/piloto.js';
import {cargar} from './leer.js';
const base=path.resolve(import.meta.dirname,'../lib/ort'), ort=await import(pathToFileURL(base+'/ort.wasm.min.mjs').href);
ort.env.wasm.wasmBinary=fs.readFileSync(base+'/ort-wasm-simd-threaded.wasm');
ort.env.wasm.wasmPaths=pathToFileURL(base+'/').href;
const crear=ort.InferenceSession.create.bind(ort.InferenceSession);
const red=await cargar({ort:{env:ort.env,Tensor:ort.Tensor,InferenceSession:{create:(_,o)=>crear(fs.readFileSync(process.argv[2]),o)}},modelo:'x'});
const N=640*360*4, tan=g=>180/Math.tan(g*Math.PI/360);
async function corre(ruta,conRed,tapa) {
  const G=JSON.parse(fs.readFileSync(ruta+'.json')), F=fs.openSync(ruta), px=Buffer.alloc(N), out=[];
  const P=new Piloto({del:{w:640,h:360,f:tan(42),pos:[0,1.262,.5]},tras:{w:640,h:360,f:tan(66),pos:[0,.6,-2.235]}});
  let n=0,usos=0;
  for(const m of G) {
    if(m.k==='gps') P.gps(m.d);
    else if(m.k==='tic') P.tic(m.t,m.mandos);
    else if(m.k==='activar') P.activar(m.si,m.motivo);
    else if(m.k==='del') {
      if(fs.readSync(F,px,0,N,n*N)!==N) break;
      const im=new Uint8ClampedArray(px);
      if(tapa&&n%40>=8&&n%40<20) for(let i=0;i<N;i++) if(i%4<3) im[i]=70; // doce imágenes en gris liso: no hay nada que ver
      P.imagenDel({t:m.t,px:im});
      out.push(P.L?.ok?[P.L.y0,P.L.psi,P.L.red?1:0]:null);
      if(conRed&&P.car.pide){usos++;P.car.sugerir(await red.detectar(im));}
      n++;
    }
  }
  return {out,usos};
}
for(const g of process.argv.slice(3)) {let ref; for(const tapa of [false,true]) {
  const a=await corre(g,false,tapa), b=await corre(g,true,tapa);
  ref??=a.out; // sin tapar y sin red: lo más parecido a la verdad que hay en la grabación
  const err=r=>{let n=0,m=0;r.out.forEach((x,i)=>{if(x&&ref[i]){const d=Math.abs(x[0]-ref[i][0]);m=Math.max(m,d);if(d>.3)n++;}});return `${n} (máx ${m.toFixed(2)} m)`;};
  let iguales=0,dif=0,mas=0,menos=0,max=0;
  a.out.forEach((x,i)=>{const y=b.out[i];if(x&&y){const d=Math.abs(x[0]-y[0]);max=Math.max(max,d);d<.02?iguales++:dif++;}else if(y)mas++;else if(x)menos++;});
  console.log(path.basename(g),tapa?'con apagones':'normal      ',`imágenes ${a.out.length} | ve sin red ${a.out.filter(Boolean).length}, con red ${b.out.filter(Boolean).length} | consultas ${b.usos} | iguales ${iguales}, distintas ${dif} (máx ${max.toFixed(2)} m), ganadas ${mas}, perdidas ${menos} | a más de 0,3 m de la imagen sin tapar: sin red ${err(a)}, con red ${err(b)}`);
}}
