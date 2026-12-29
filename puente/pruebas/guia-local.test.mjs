import test from 'node:test';
import assert from 'node:assert/strict';
import { Carriles } from '../../src/mapa/carriles.js';
import { Road } from '../../src/road.js';
import { desdePantalla, calcularRuta, seguirRuta, distancia } from '../directo/guia-local.mjs';

function via(id,xy,nu=[],unica=false,altura=0) {
  return {id,n:xy.length,nu,x:xy.map(p=>p[0]),z:xy.map(p=>p[1]),y:xy.map(()=>altura),
    pr:4,car:xy.flatMap(()=>[1,unica?0:1])};
}
function calles(...tramos) {
  const trozos=[];
  const sup = {vias:new Map(),G:{caja:()=>trozos}};
  const red={sup};
  red.carriles=new Carriles(red);
  for(const v of tramos) {
    sup.vias.set(v.id,v);
    red.carriles.mete(v);
    for(let i=0;i<v.n-1;i++)trozos.push({v,i});
  }
  return {mapa:{red}};
}
const cerca = (a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps, a+' y '+b);
const este={x:20,z:0,rumbo:90,vel:10,alt:0};
const principal=()=>via(1,[[0,0],[100,0],[190,0]],[1,1]);
test('el toque deshace el giro y la escala de la imagen dibujada',()=>{
  const pose={x:50,z:-51,angulo:Math.PI/2,w:240,h:600,mpp:.5};
  const p=desdePantalla(120,600*.57-100,pose);
  cerca(p.x,100);cerca(p.z,-51);
  const q=desdePantalla(140,600*.57,{...pose,angulo:0});
  cerca(q.x,60);cerca(q.z,-51);
});
test('giro a la derecha y distancia hasta el punto elegido en mitad del tramo',async()=>{
  const cruce=via(2,[[100,-65],[100,0],[100,100]],[1,1]);
  const s=calles(principal(),cruce);
  const r=await calcularRuta(s,este,{x:99,z:63});
  assert.equal(r.tipo,'calles');
  cerca(r.longitud,143);
  assert.equal(r.giros.length,1);
  cerca(r.giros[0].s,80);
  const a=seguirRuta(r,este);
  assert.equal(a.titulo,'Gira a la derecha');
  assert.match(a.detalle,/80 m/);
  const b=seguirRuta(r,{x:99,z:20,rumbo:180,vel:5},83);
  cerca(b.resta,43);
  assert.equal(seguirRuta(r,{x:99,z:60,rumbo:180},131).fin,true);
  const izq=await calcularRuta(s,este,{x:100,z:-42});
  assert.equal(seguirRuta(izq,este).titulo,'Gira a la izquierda');
});
test('una vía de sentido único no se atraviesa al revés ni se dibuja un atajo',async()=>{
  const s=calles(principal(),via(2,[[100,65],[100,0]],[1,1],true));
  assert.match((await calcularRuta(s,este,{x:100,z:47})).error,/No hay ruta/);
  const recto=await calcularRuta(s,este,{x:139,z:2});
  cerca(recto.longitud,119);
  assert.equal(recto.giros.length,0);
});
test('el puente usa su altura de origen y no se une a la calle inferior',async()=>{
  const s=calles(principal(),via(3,[[0,0],[60,0],[60,95]],[],false,7));
  const bajo=await calcularRuta(s,este,{x:60,z:65});
  assert.match(bajo.error,/No hay ruta/);
  const alto=await calcularRuta(s,{...este,alt:7},{x:60,z:65});
  cerca(alto.longitud,105);
});
test('carga incompleta, toque lejos y recorrido cancelado',async()=>{
  const s=calles(principal());
  assert.match((await calcularRuta(s,este,{x:104,z:195})).error,/calle visible/);
  assert.match((await calcularRuta({mapa:{red:{}}},este,este)).error,/cargando/);
  assert.equal((await calcularRuta(s,este,este,{vigente:()=>false})).cancelada,true);
  assert.match((await calcularRuta(s,este,{x:24,z:0})).error,/junto al destino/);
  const a=await calcularRuta(s,este,{x:159,z:0});
  assert.equal(seguirRuta(a,{...este,z:35}).fuera,true);
  assert.equal(seguirRuta(a,{...este,rumbo:270}).fuera,true);
});
test('el circuito admite ambos sentidos y respeta el cierre del anillo',async()=>{
  const road={x:[0,80,80,0],z:[0,0,60,60],n:4};
  const a=await calcularRuta({road},{x:0,z:30,rumbo:0},este);
  cerca(a.longitud,50);
  const b=await calcularRuta({road},{...este,rumbo:270},{x:0,z:30});
  cerca(b.longitud,50);
  assert.equal(b.tipo,'pista');
  assert.match((await calcularRuta({road},este,{x:220,z:4})).error,/circuito/);
});
test('en la pista del juego, el marcador sigue el sentido del coche',async()=>{
  const v=new Road(7),i=20;
  const rumbo=90+Math.atan2(v.z[i+1]-v.z[i],v.x[i+1]-v.x[i])*180/Math.PI;
  const r=await calcularRuta({road:v},{x:v.x[i],z:v.z[i],rumbo},{x:v.x[i+100],z:v.z[i+100]});
  cerca(r.longitud,200,4);
  assert.equal(r.giros.length,0);
  assert.equal(distancia(1234),'1,2 km');
  assert.equal(distancia(12),'10 m');
});

test('un destino a la espalda no permite invertir una calle de sentido único',async()=>{
  const s=calles(via(7,[[0,0],[150,0],[320,0]],[],true));
  const sin=await calcularRuta(s,{...este,x:122},este);
  assert.match(sin.error,/No hay ruta/);
  const a=await calcularRuta(s,este,{x:121,z:0});
  cerca(a.longitud,101);
});
test('se puede dejar el mismo tramo y regresar por el cruce permitido',async()=>{
  const v=via(7,[[0,0],[150,0]],[0,9,1,1],true);
  const vuelta=via(8,[[150,0],[150,100],[0,100],[0,0]],[0,1,3,9],true);
  const s=calles(v,vuelta);
  const a=await calcularRuta(s,{...este,x:122},este);
  cerca(a.longitud,398);
  assert.equal(a.giros.length,2);
  assert.equal(seguirRuta(a,{...este,x:119}).fin,undefined);
  assert.match((await calcularRuta(s,{...este,x:122},{x:120,z:0})).error,/junto al destino/);
});
test('agotado el presupuesto, un itinerario parcial nunca se muestra como completo',async()=>{
  const v=via(5,Array.from({length:90},(_,i)=>[i*4,0]),[],true);
  const r=calles(v);
  const hasta={x:296,z:0};
  const sin=await calcularRuta(r,este,hasta,{limite:10});
  assert.match(sin.error,/No hay ruta/);
  const ruta=await calcularRuta(r,este,hasta);
  cerca(ruta.longitud,276);
});
