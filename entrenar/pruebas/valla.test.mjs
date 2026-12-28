// Una raya clara más allá del asfalto (quitamiedos, bordillo) no es una línea de carril; la misma raya sobre el asfalto, sí.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Carril} from '../../src/piloto/carril.js';
const f=470,alt=1.262;
function vía(rayas,firme) {
  const px=new Uint8ClampedArray(640*360*4);
  for(let v=0;v<360;v++) for(let u=0;u<640;u++) {
    const o=(v*640+u)*4, X=v>182?alt*f/(v+.5-180):0, Y=(u+.5-320)/f*X, ru=((u*73+v*151)%7)-3;
    let c=v<=182?[130,160,200]:Y<firme[0]||Y>firme[1]?[150,122,88]:[95,95,95];
    if(X&&X<90&&rayas.some(y=>Math.abs(Y-y)<.075+X/f/2)) c=[205,205,200];
    for(let i=0;i<3;i++) px[o+i]=c[i]+ru; px[o+3]=255;
  }
  return px;
}
function mira(px) {const c=new Carril({w:640,h:360,f,alt});let r;for(let i=0;i<20;i++)r=c.paso(px,.1,20,0);return r;}
test('valla a la derecha: el carril se ve, la línea vecina no',()=>{
  const r=mira(vía([-5.25,-1.75,1.75,5.25],[-6,4]));
  assert.ok(r.ok);assert.ok(Math.abs(r.y0)<.1);assert.equal(r.der2.clase,'nada');assert.equal(r.izq2.clase,'continua');
});
test('valla a la izquierda',()=>{const r=mira(vía([-5.25,-1.75,1.75,5.25],[-4,6]));assert.equal(r.izq2.clase,'nada');assert.equal(r.der2.clase,'continua');});
test('las dos vecinas pintadas sobre el asfalto se conservan',()=>{const r=mira(vía([-5.25,-1.75,1.75,5.25],[-7,7]));assert.equal(r.izq2.clase,'continua');assert.equal(r.der2.clase,'continua');});
