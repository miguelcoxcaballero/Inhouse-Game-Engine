import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { dibujar } from '../directo/cuadros.mjs';
import { recibirImagen, recibirNucleo, recibirCompacto, disponibilidad, bajarAndroid, grupos } from '../directo/recibir.mjs';
import { Plano, posicion, segmentos } from '../directo/plano.mjs';
import { Publico, disponible, puedeAndroid } from '../directo/publico.mjs';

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
  assert.deepEqual(Object.keys(i).sort(),['bloques','grupos','largo','nucleo','paso','sha']);
  assert.equal(i.grupos.length,Math.ceil(976/8));
  assert.equal(i.grupos.every(t=>Number.isInteger(t) && t>0),true);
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

function simular(t,objetos) {
  for (const [k,v] of Object.entries(objetos)) {
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value:v});
    t.after(()=>{
      if (descriptor) Object.defineProperty(globalThis,k,descriptor);
      else delete globalThis[k];
    });
  }
}

test('el mapa del juego puede usarse aunque no se pueda ejecutar Android',t=>{
  class Lienzo {transferControlToOffscreen() {}}
  simular(t,{Worker:class{},ResizeObserver:class{},OffscreenCanvas:class{},
    HTMLCanvasElement:Lienzo,isSecureContext:false});
  assert.equal(disponible(),true);
  assert.equal(puedeAndroid(),false);
});

test('el plano procesa solo la posición más reciente sin esperar al render 3D',t=>{
  let reloj, trabajo;
  const mensajes=[];
  const sim={coche:{x:1,z:0},road:{x:[0,1,1],z:[0,1,0],n:3}};
  class Trabajador {
    constructor() {trabajo=this;}
    postMessage(m) {if (!m.lienzo) mensajes.push(m);}
  }
  simular(t,{sim,Worker:Trabajador,ResizeObserver:class{observe(){}},
    setInterval:fn=>{reloj=fn;return 5;},clearInterval:id=>{assert.equal(id,5);reloj=null;},
    document:{hidden:false},devicePixelRatio:1,
    requestAnimationFrame:()=>assert.fail('El plano se quedó a la espera de la escena 3D')});
  const lienzo={clientWidth:320,clientHeight:720,transferControlToOffscreen:()=>({})};
  const raiz={getElementById:()=>({lastElementChild:{style:{}}}),querySelector:()=>lienzo};
  const plano=new Plano(raiz,()=>({lat:39,lon:-1,rumbo:15,vel:3,alt:0}));
  plano.mostrar(true);
  assert.equal(mensajes.length,1);
  assert.equal(mensajes[0].x,1);
  // Mientras el dibujo está pendiente, no se acumula la posición intermedia.
  plano.ahora=0;
  sim.coche.x=2;
  reloj();
  assert.equal(mensajes.length,1);
  trabajo.onmessage({data:{dibujado:true}});
  sim.coche.x=3;
  reloj();
  assert.equal(mensajes.length,2);
  assert.equal(mensajes[1].x,3);
  assert.equal(mensajes[1].base,undefined);
  trabajo.onmessage({data:{dibujado:true}});
  plano.ahora=0;
  reloj();
  assert.equal(mensajes.length,2,'no cuenta imágenes repetidas en reposo');
  assert.equal(plano.cambios,2);
  sim.coche.x=4;
  document.hidden=true;
  plano.ahora=0;
  reloj();
  assert.equal(mensajes.length,2);
  plano.mostrar(false);
  assert.equal(reloj,null);
});

test('no se encolan muestras al bloquearse el receptor de Android',()=>{
  let rumbo=90;
  const envios=[];
  const movil=Object.create(Publico.prototype);
  Object.assign(movil,{activo:true,gpsEnviados:0,puerto:{postMessage:g=>envios.push(g)},
    donde:()=>({lat:39,lon:0,vel:9,alt:8,rumbo})});
  movil.tick();
  rumbo=91;movil.tick();
  rumbo=92;movil.tick();
  assert.deepEqual(envios.map(g=>g.rumbo),[90]);
  movil.pendiente=false;
  movil.tick();
  assert.deepEqual(envios.map(g=>g.rumbo),[90,92]);
  movil.activo=movil.pendiente=false;
  movil.tick();
  assert.equal(movil.gpsEnviados,2);
});

test('el teléfono vuelve a pedir el núcleo si falla su validación',async()=>{
  let eliminado;
  const ctx={
    self:{location:new URL('https://ejemplo.test/puente/directo/publica.js')},
    URL,Response, CATALOGO:{sha:'a'.repeat(64),nucleo:[4,'c'.repeat(64)]},
    caches:{open:async()=>({match:async()=>new Response('otro'),delete:async k=>{eliminado=k;}})},
    importScripts:()=>{},fetch:()=>assert.fail('No se debe buscar el núcleo privado en una CDN'),
  };
  runInNewContext(leer('publica.js'),ctx);
  const r=await ctx.self.baseAndroid.archivo('assets/unkernel.wasm',{},()=>false);
  assert.equal(r.status,409);
  assert.equal(eliminado,'https://ejemplo.test/puente/directo/sistema/cache/'+'c'.repeat(64));
});

test('un reloj parado se indica como pausa y un coche detenido sigue marcando cero', t => {
  const sim = { t:7, coche:{ x:4, z:5 } };
  simular(t,{sim, devicePixelRatio:1, ResizeObserver:class {observe(){}}});
  const elementos = {};
  const raiz = {
    querySelector:()=>({}),
    getElementById:id=>elementos[id] ??= {lastElementChild:{style:{}}},
  };
  let vel=0;
  const plano = new Plano(raiz,()=>({ lat:39,lon:-1,rumbo:90,vel,alt:12 }));
  Object.assign(plano,{w:320,h:720,worker:{postMessage() {}}});
  plano.actualizar(2000);
  assert.equal(elementos.vel.textContent,'0');
  plano.pendiente=false;
  plano.actualizar(2800);
  assert.equal(elementos.curso.textContent,'Este · 90°');
  plano.actualizar(3010);
  assert.equal(elementos.curso.textContent,'GPS en pausa');
  assert.equal(elementos.vel.textContent,'—');
  sim.t+=.016;
  plano.actualizar(3030);
  assert.equal(elementos.vel.textContent,'0');
  assert.equal(elementos.curso.textContent,'Este · 90°');
  sim.t+=.016;
  vel=10;
  plano.actualizar(3300);
  assert.equal(elementos.vel.textContent,'36');
});

test('la descarga aparta un trozo que da 503, sigue con los demás y se rinde solo si no entra nada',async()=>{
  const paso=1024, trozos=Array.from({length:40},(_,n)=>new Uint8Array(paso).fill(n+1)), nucleo=new Uint8Array(500).fill(7);
  const i={sha:'c'.repeat(64),paso,largo:40*paso,bloques:trozos.map(sha),nucleo:['n',sha(nucleo)]};
  const {gzipSync}=await import('node:zlib'), archivos={'nucleo.gz':gzipSync(nucleo)};
  grupos(i).forEach((l,n)=>archivos[String(n).padStart(3,'0')+'.gz']=gzipSync(Buffer.concat(l.map(h=>trozos[i.bloques.indexOf(h)]))));
  i.grupos=grupos(i).map((_,n)=>archivos[String(n).padStart(3,'0')+'.gz'].length);
  const antes={caches:Object.getOwnPropertyDescriptor(globalThis,'caches'),navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator'),fetch:Object.getOwnPropertyDescriptor(globalThis,'fetch')};
  const pon=(k,value)=>Object.defineProperty(globalThis,k,{value,configurable:true,writable:true});
  const nueva=()=>{ const m=new Map(); pon('caches',{open:async()=>({keys:async()=>[...m.keys()].map(url=>({url})),put:async(k,r)=>void m.set(k,await r.arrayBuffer()),match:async k=>m.has(k)?new Response(m.get(k)):undefined})}); return m; };
  try {
    pon('navigator',{onLine:true,storage:{estimate:async()=>({usage:0,quota:1e12})}});
    let malos=7; const orden=[];
    pon('fetch',async (u,o)=>{ assert.equal(o.cache,'no-store'); const n=String(u).split('/').pop(); if (n==='001.gz' && malos-->0) return new Response('',{status:503}); orden.push(n); return new Response(archivos[n]); });
    let m=nueva(), ultimo;
    await bajarAndroid(i,(h,t)=>ultimo=[h,t],{pausas:[5,20],limite:5000});
    assert.equal(m.size,42); assert.equal(orden.at(-1),'001.gz'); assert.equal(ultimo[0],ultimo[1]);
    m=nueva(); let pide=0;
    pon('fetch',async u=>{ pide++; return String(u).endsWith('nucleo.gz')?new Response(archivos['nucleo.gz']):new Response('',{status:503}); });
    await assert.rejects(bajarAndroid(i,()=>{},{pausas:[5],limite:150}),/sigue por donde iba/);
    assert.equal(m.size,1); assert.ok(pide>6);
    pon('fetch',async u=>new Response(archivos[String(u).split('/').pop()]));
    await bajarAndroid(i,()=>{},{pausas:[5],limite:5000}); assert.equal(m.size,42);
    m=nueva(); archivos['002.gz']=gzipSync(Buffer.alloc(8*paso));
    await assert.rejects(bajarAndroid(i,()=>{},{pausas:[5],limite:5000}),/dañada/);
  } finally { for (const [k,d] of Object.entries(antes)) if (d) Object.defineProperty(globalThis,k,d); else delete globalThis[k]; }
});
