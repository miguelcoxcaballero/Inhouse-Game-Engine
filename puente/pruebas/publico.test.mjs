import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { dibujar } from '../directo/cuadros.mjs';
import { recibirImagen, recibirNucleo, recibirCompacto, disponibilidad } from '../directo/recibir.mjs';
import { posicion, segmentos } from '../directo/plano.mjs';

const leer = n => readFileSync(new URL('../directo/'+n,import.meta.url),'utf8');
const sha = b => createHash('sha256').update(b).digest('hex');
const tiempo = ms => new Promise(ok => setTimeout(ok,ms));

test('el SDK sin nextFrame solo contabiliza las imágenes realmente presentadas',async()=>{
  let n=0, lecturas=0, error;
  const gpu = {scanout:{}, drawFrame() {return ++lecturas===2;}};
  const fin = dibujar({gl:{gpu}}, {getContext:()=>({})},true,()=>n++,e=>error=e);
  for (let i=0;i<60 && lecturas<3;i++) await tiempo(15);
  fin();
  assert.ok(lecturas>=3);
  assert.equal(error,undefined);
  assert.equal(n,1);
});

test('la posición del plano incorpora el origen desplazado, incluso al girar',()=>{
  const sim = {coche:{x:4,z:9},mapa:{red:{ox:500,oz:-700}}};
  assert.deepEqual(posicion(sim,{lat:40,lon:-3,rumbo:-2,vel:10,alt:658}),{
    x:504,z:-691,lat:40,lon:-3,rumbo:358,vel:10,alt:658,real:true,
  });
  assert.equal(posicion(sim,{lat:NaN}),null);
  const v={x:[492,530,900],z:[-698,-690,-500],n:3,cl:[7,4]};
  sim.mapa.red.sup={G:{caja:()=>[{v,i:0},{v,i:1}]}};
  assert.deepEqual(segmentos(sim,500,-700,20).map(g=>[...g]),[[],[],[-8,2,30,10]]);
});

test('un circuito cierra el último tramo y se distingue de las calles reales',()=>{
  const sim={coche:{x:4,z:1},road:{x:[0,1,1],z:[0,1,0],n:3}};
  assert.equal(posicion(sim,{lat:40,lon:-3,rumbo:15,vel:3,alt:0}).real,false);
  assert.deepEqual([...segmentos(sim,0,0,50)[1]],[0,0,1,1,1,1,1,0,1,0,0,0]);
});

test('el catálogo contiene solo tamaños y huellas de la base original',()=>{
  const i=runInNewContext(leer('catalogo.js')+'\nCATALOGO');
  assert.equal(i.largo,2**32);
  assert.equal(i.bloques.length*i.paso,i.largo);
  assert.equal(i.bloques.filter(Boolean).length,976);
  assert.equal(i.bloques.every(h=>h===null || /^[a-f0-9]{64}$/.test(h)),true);
  assert.deepEqual(Object.keys(i).sort(),['bloques','largo','nucleo','paso','sha']);
});

test('una base incompleta no figura como disponible y se puede reanudar sin subir nada',async t=>{
  const datos=new Map();
  const reemplazar=(obj,k,v)=>{
    const anterior=Object.getOwnPropertyDescriptor(obj,k);
    Object.defineProperty(obj,k,{configurable:true,value:v});
    t.after(()=>{if(anterior)Object.defineProperty(obj,k,anterior);else delete obj[k];});
  };
  reemplazar(globalThis,'caches',{open:async()=>({
    keys:async()=>[...datos.keys()].map(url=>({url})),
    match:async n=>datos.get(n)?.clone(),
    put:async(n,r)=>datos.set(n,r),
  })});
  reemplazar(globalThis,'navigator',{storage:{estimate:async()=>({quota:2**30,usage:0})}});
  reemplazar(globalThis,'fetch',()=>assert.fail('Envió datos a la red'));
  if (!globalThis.crypto) reemplazar(globalThis,'crypto',webcrypto);
  const i={paso:3,largo:9,sha:sha('abcdef'),nucleo:[3,sha('abc')],bloques:[sha('abc'),null,sha('def')]};
  await assert.rejects(recibirNucleo(new Blob(['bad']),i),/núcleo/);
  await recibirNucleo(new Blob(['abc']),i);
  await assert.rejects(recibirImagen(new Blob(['abc___bad']),i,()=>{}),/imagen/);
  assert.deepEqual(await disponibilidad(i),{imagen:false,nucleo:true});
  await recibirImagen(new Blob(['abc___def']),i,()=>{});
  assert.deepEqual(await disponibilidad(i),{imagen:true,nucleo:true});
  assert.equal(datos.size,3);
  await assert.rejects(recibirCompacto(new Blob(['base corrupta']),i,()=>{}));
});

test('el worker público aísla solo el documento y sus workers dentro del móvil', async()=>{
  const base='https://ejemplo.test/Inhouse-Game-Engine/puente/directo/';
  const eventos={};
  const ctx={
    self:{ location:new URL(base+'publica.js'), baseAndroid:{}, addEventListener:(k,fn)=>eventos[k]=fn },
    Headers,Response,URL,fetch:async()=>({ok:true,type:'basic',status:200,body:'hola',headers:new Headers()}),
  };
  runInNewContext(leer('aislar.js'),ctx);
  const pedir = (rel,destination) => {
    let resp;
    eventos.fetch({request:{url:new URL(rel,base).href,method:'GET',destination},respondWith:r=>{resp=r;}});
    return resp;
  };
  assert.equal(pedir('../../','document'),undefined);
  assert.equal(pedir('../../src/main.js','worker'),undefined);
  assert.equal(pedir('https://otro.test/web.mjs','worker'),undefined);
  const r=await pedir('movil.html','iframe');
  assert.equal(r.headers.get('Document-Isolation-Policy'),'isolate-and-require-corp');
  assert.equal(r.headers.get('Cross-Origin-Embedder-Policy'),'require-corp');
});
