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
// Estropea la imagen de la cámara, nunca la verdad: pintura que se confunde con el asfalto por manchas fijas al suelo, noche con ruido, contraluz y lluvia
let azar=1; const rnd=()=>(azar=(azar*1103515245+12345)&0x7fffffff)/0x7fffffff;
function castiga(im,modo,n) {
  azar=n*7919+13; if(/^todo\d/.test(modo)) { const o=im.slice(), k=modo.slice(4)/100; castiga(im,'todo',n); for(let i=0;i<N;i++) im[i]=o[i]*(1-k)+im[i]*k; return; } const todo=modo==='todo';
  if(modo==='gastada'||todo) for(let v=186;v<360;v++) {
    const X=1.262*470/(v-180), fila=[]; for(let u=0;u<640;u+=8) fila.push(im[(v*640+u)*4+1]); fila.sort((a,b)=>a-b); const firme=fila[fila.length>>1];
    for(let u=0;u<640;u++) { const i=(v*640+u)*4, Y=(u-320)/470*X, q=.5+.5*Math.sin(Y*41+Math.sin((X+n*1.4)*2.3)*3)*Math.sin((X+n*1.4)*5.1+Y*17); const k=.12+.33*q; for(let c=0;c<3;c++) if(im[i+c]>firme+14) im[i+c]=firme+14+(im[i+c]-firme-14)*k; }
  }
  if(modo==='contraluz'||todo) for(let i=0;i<N;i+=4) { const v=(i>>2)/640|0,u=(i>>2)%640, g=190*Math.exp(-((u-330)**2+(v-150)**2)/26000); for(let c=0;c<3;c++) im[i+c]=im[i+c]*.55+g; }
  if(modo==='lluvia'||todo) { for(let i=0;i<N;i+=4) for(let c=0;c<3;c++) im[i+c]=im[i+c]*.45+75; for(let g=0;g<90;g++) { const x=rnd()*600|0,y=rnd()*330|0,r=4+rnd()*14|0; for(let v=y;v<Math.min(360,y+r*1.5);v++) for(let u=x;u<Math.min(640,x+r);u++) { const i=(v*640+u)*4,j=(Math.max(0,v-24)*640+u)*4; for(let c=0;c<3;c++) im[i+c]=im[j+c]*.6+45; } } }
  if(modo==='noche'||todo) for(let i=0;i<N;i+=4) { const v=(i>>2)/640|0, k=v>180?.12+.2*(v-180)/180:.08; for(let c=0;c<3;c++) im[i+c]=im[i+c]*k+rnd()*14; }
}
async function corre(ruta,conRed,tapa) {
  const G=JSON.parse(fs.readFileSync(ruta+'.json')), F=fs.openSync(ruta), px=Buffer.alloc(N), out=[];
  const P=new Piloto({del:{w:640,h:360,f:tan(42),pos:[0,1.262,.5]},tras:{w:640,h:360,f:tan(66),pos:[0,.6,-2.235]}});
  let n=0,usos=0;
  for(const m of G) {
    if(m.k==='gps') P.gps(m.d);
    else if(m.k==='tic') P.tic(m.t,m.mandos);
    else if(m.k==='activar') P.activar(m.si,m.motivo);
    else if(m.k==='interm') P.intermitente(m.d);
    else if(m.k==='fija') P.fijar(m.d);
    else if(m.k==='del') {
      if(fs.readSync(F,px,0,N,n*N)!==N) break;
      const im=new Uint8ClampedArray(px);
      if(tapa) castiga(im,tapa,n);
      P.imagenDel({t:m.t,px:im});
      out.push(P.L?.ok?[P.L.y0,P.L.psi,P.L.red?1:0]:null);
      if(conRed&&P.car.pide){usos++;P.car.sugerir(await red.detectar(im));}
      n++;
    }
  }
  return {out,usos};
}
for(const g of process.argv.slice(3)) {let ref; for(const tapa of (process.env.MODOS??',gastada,noche,contraluz,lluvia,todo80,todo90,todo95').split(',')) {
  const a=await corre(g,false,tapa), b=await corre(g,true,tapa);
  ref??=a.out; // sin tapar y sin red: lo más parecido a la verdad que hay en la grabación
  const err=r=>{let n=0,m=0;r.out.forEach((x,i)=>{if(x&&ref[i]){const d=Math.abs(x[0]-ref[i][0]);m=Math.max(m,d);if(d>.3)n++;}});return `${n} (máx ${m.toFixed(2)} m)`;};
  let iguales=0,dif=0,mas=0,menos=0,max=0;
  a.out.forEach((x,i)=>{const y=b.out[i];if(x&&y){const d=Math.abs(x[0]-y[0]);max=Math.max(max,d);d<.02?iguales++:dif++;}else if(y)mas++;else if(x)menos++;});
  console.log(path.basename(g),(tapa||'normal').padEnd(9),`imágenes ${a.out.length} | ve sin red ${a.out.filter(Boolean).length}, con red ${b.out.filter(Boolean).length} | consultas ${b.usos} | iguales ${iguales}, distintas ${dif} (máx ${max.toFixed(2)} m), ganadas ${mas}, perdidas ${menos} | a más de 0,3 m de la imagen sin tapar: sin red ${err(a)}, con red ${err(b)}`);
}}
