// MODOS=lado:parte[:espejo],... repite borrando parte (0 a 1) de la línea «izq» o «der» del carril propio, tomando como verdad la pasada limpia; espejo da la vuelta a la imagen
// ¿Qué líneas acepta el piloto en una grabación, y cuáles no existen? node quitamiedos.mjs modelo.onnx|- salida.json grabación...
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const {Piloto}=await import(pathToFileURL(path.resolve(process.env.PILOTO??import.meta.dirname+'/../src/piloto/piloto.js')).href);
let red=null;
if(process.argv[2]!=='-'){const {cargar}=await import('./leer.js'), base=path.resolve(import.meta.dirname,'../lib/ort'), ort=await import(pathToFileURL(base+'/ort.wasm.min.mjs').href);
  ort.env.wasm.wasmBinary=fs.readFileSync(base+'/ort-wasm-simd-threaded.wasm');ort.env.wasm.wasmPaths=pathToFileURL(base+'/').href;const crear=ort.InferenceSession.create.bind(ort.InferenceSession);
  red=await cargar({ort:{env:ort.env,Tensor:ort.Tensor,InferenceSession:{create:(_,o)=>crear(fs.readFileSync(process.argv[2]),o)}},modelo:'x'});}
const N=640*360*4, tan=g=>180/Math.tan(g*Math.PI/360), todo={}, A=Math.tan(21*Math.PI/180), FO=180/A;
function espeja(im){const D=new Uint32Array(im.buffer);for(let v=0;v<360;v++)D.subarray(v*640,v*640+640).reverse();}
function borra(im,x,lado,parte){if(!x)return;const s=lado==='izq'?-1:1;for(let v=184;v<360;v++){const q=(v-180)/FO+x[5],d=q*q+2*x[6]*1.262;if(q<=.004||d<=0)continue;const X=2*1.262/(q+Math.sqrt(d));if(X>70)continue;const y=x[0]+s*.5*x[4]+X*(x[1]+X*(x[2]/2+X*x[3]/6)),k=FO/X,u=320+k*y,a=Math.max(2,.2*k),sal=Math.max(a+1,.45*k);
  for(let i=Math.max(0,Math.round(u-a));i<=Math.min(639,Math.round(u+a));i++){const j=Math.max(0,Math.min(639,Math.round(i-s*sal))),o=(v*640+i)*4,p=(v*640+j)*4;for(let c=0;c<3;c++)im[o+c]=im[o+c]*(1-parte)+im[p+c]*parte;}}}
for(const g of process.argv.slice(4)) {let limpia=null;for(const modo of ['',...(process.env.MODOS??'').split(',').filter(Boolean)]) {const [lado,parte,esp]=modo.split(':');
  const G=JSON.parse(fs.readFileSync(g+'.json')), F=fs.openSync(g), nd=G.filter(m=>m.k==='del').length, T=Math.round(fs.statSync(g).size/nd), px=Buffer.alloc(N), out=[]; let n=0;
  const P=new Piloto({del:{w:640,h:360,f:tan(42),pos:[0,1.262,.5]},tras:{w:640,h:360,f:tan(66),pos:[0,.6,-2.235]}});
  for(const m of G) {
    if(m.k==='gps')P.gps(m.d); else if(m.k==='tic')P.tic(m.t,esp?{...m.mandos,dir:-(m.mandos.dir||0)}:m.mandos); else if(m.k==='activar')P.activar(m.si,m.motivo); else if(m.k==='interm')P.intermitente(m.d);
    else if(m.k==='del'){if(fs.readSync(F,px,0,N,n*T)!==N)break;const im=new Uint8ClampedArray(px);if(modo){if(limpia[n]?.ok)borra(im,limpia[n].x,lado,+parte);if(esp)espeja(im);}P.imagenDel({t:m.t,px:im});const L=P.L;
      if(process.env.DBG&&modo&&n>=+process.env.DBG.split('-')[0]&&n<=+process.env.DBG.split('-')[1]){const c=P.car,i=c.inf;console.log(n,'ok',!!L?.ok,'conf',L?.conf?.toFixed(2),'x',c.x?.slice(0,6).map(z=>z.toFixed(3)).join(' '),'perd',c.perdido.toFixed(2),'una',(c.unaM||0).toFixed(0),'n',i?.n.join('/'),'e',i?.e.join('/'),'pt',c.pt?.map(z=>z.toFixed(1)).join('/'),'apoyo',c.apoyo.toFixed(1),'tut',c.tutela,'v',P.mov.v.toFixed(0));}out.push({n,t:m.t,m:m.m,s:m.s,u:m.u,ok:!!L?.ok,conf:L?.conf,x:P.car.x&&[...P.car.x],cl:L?.izq&&[L.izq2,L.izq,L.der,L.der2].map(q=>q.clase),p:L?.izq&&[L.izq2,L.izq,L.der,L.der2].map(q=>+q.p.toFixed(2)),per:L?.izq&&[L.izq2,L.izq,L.der,L.der2].map(q=>q.per||0),alc:L?.alcance||0});
      if(red&&(P.car.pide||process.env.SIEMPRE)){const r=await red.detectar(im);out.at(-1).red=r.map(l=>l.map(q=>[+q.x.toFixed(1),+q.p.toFixed(2),q.fila]));if(P.car.pide)P.car.sugerir(r);}n++;}
  }
  todo[g+(modo&&'|'+modo)]=out; if(!modo)limpia=out; const v=out.filter(o=>o.ok), c=k=>v.filter(o=>o.cl[k]!=='nada').length, sg=esp?-1:1, e=v.filter(o=>limpia[o.n].ok).map(o=>Math.abs(o.x[0]-sg*limpia[o.n].x[0]));
  console.log((path.basename(g)+' '+(modo||'limpia')).padEnd(22),`${out.length} imágenes, ve ${v.length} | izq2 ${c(0)} izq ${c(1)} der ${c(2)} der2 ${c(3)} | der2: ${['continua','discontinua'].map(k=>k+' '+v.filter(o=>o.cl[3]===k).length).join(', ')}`,e.length?`| carril propio a más de 0,5 m de la pasada limpia: ${e.filter(z=>z>.5).length}, máx ${Math.max(...e).toFixed(2)}`:'');
}}
fs.writeFileSync(process.argv[3],JSON.stringify(todo));
