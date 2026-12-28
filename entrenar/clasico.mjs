// Adaptador de evaluación aislado. Solo recibe la imagen RGBA y la calibración.
import fs from 'node:fs';
import {Carril} from '../src/piloto/carril.js';
const rgb=new Uint8Array(640*360*4), config=Buffer.alloc(8);
function completa(buffer) {
  let n=0;
  while(n<buffer.length) {
    const m=fs.readSync(0,buffer,n,buffer.length-n);
    if(!m) return false;
    n+=m;
  }
  return true;
}
while(completa(config)&&completa(rgb)) {
  const f=config.readFloatLE(0), alt=config.readFloatLE(4);
  // Las imágenes de prueba están muy separadas. No arrastrar estado entre ellas.
  const c=new Carril({w:640,h:360,f,alt});
  const inicio=performance.now();
  const r=c.paso(rgb,.1,0,0);
  const ms=performance.now()-inicio;
  const lineas=[-1.5,-.5,.5,1.5].map(k=>Array.from({length:36},(_,i)=>{
    if(!r.ok)return [0,0];
    const d=c.X(170+i*5,r.cab,r.g,r.g1);
    const x=320+f*c.Y(c.x,k,d)/d;
    return d>0&&x>=0&&x<640?[x,1]:[0,0];
  }));
  process.stdout.write(JSON.stringify({ms,lineas})+'\n');
}
