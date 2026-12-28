// La red no opina durante un cambio o salto de carril ni hasta que el detector confirme por sí solo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Carril} from '../../src/piloto/carril.js';
import {Piloto} from '../../src/piloto/piloto.js';
const vacia=()=>new Uint8ClampedArray(640*360*4).fill(80);
const nuevo=()=>{const c=new Carril({w:640,h:360,f:470,alt:1.262});c.preguntas=0;c.deRed=()=>{c.preguntas++;return null;};return c;};
const paso=c=>{c.sugerir([[],[],[],[]]);c.paso(vacia(),.1,20,0);};
test('sin carril y sin veto se consulta',()=>{const c=nuevo();paso(c);assert.equal(c.preguntas,1);assert.equal(c.pide,true);});
test('tras un cambio de carril no se consulta mientras el detector no confirme',()=>{
  const c=nuevo();c.cambiar(1);for(let i=0;i<40;i++)paso(c);
  assert.equal(c.preguntas,0);assert.equal(c.pide,false);
});
test('diez imágenes con las dos líneas levantan el veto; una mala lo reinicia',()=>{
  const c=nuevo(),s={x:[0,0,0,0,3.5,0,0,0],n:[20,20],e:[30,30]};c.x=s.x.slice();c.vetar();
  for(let i=0;i<9;i++)c.vigilar(s,2);assert.equal(c.veto,1);
  c.vigilar(null,2);assert.equal(c.veto,10);
  for(let i=0;i<10;i++)c.vigilar(s,2);assert.equal(c.veto,0);
});
test('el carril que empezó por la red se suelta si una línea se queda sin pintura',()=>{
  const c=nuevo(),s={x:[0,0,0,0,3.5,0,0,0],n:[30,0],e:[60,60]};c.x=s.x.slice();c.tutela=3;c.falta=[0,0];
  let r;for(let i=0;i<4;i++)r=c.vigilar(s,2.5);assert.ok(r);
  assert.equal(c.vigilar(s,2.5),null);assert.equal(c.x,null);assert.ok(c.veto>0);
});
test('mientras el piloto cambia de carril, la red está vetada',()=>{
  const cam=p=>({w:640,h:360,f:470,pos:p}),P=new Piloto({del:cam([0,1.262,.5]),tras:cam([0,.6,-2.2])});
  P.cam={d:1,fase:'cambiando',p:.2};P.imagenDel({t:.1,px:vacia()});assert.ok(P.car.veto>0);assert.equal(P.car.pide,false);
});
