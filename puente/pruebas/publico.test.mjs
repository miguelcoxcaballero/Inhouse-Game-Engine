import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { dibujar } from '../directo/cuadros.mjs';
import { recibirImagen, recibirNucleo, recibirCompacto, disponibilidad, bajarAndroid, hacerSitio, grupos } from '../directo/recibir.mjs';
import { apartar } from '../directo/almacen.mjs';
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

async function baseFalsa(cuantos=40) {
  const {gzipSync}=await import('node:zlib'), paso=1024, trozos=Array.from({length:cuantos},(_,n)=>new Uint8Array(paso).fill(n+1)), nucleo=new Uint8Array(500).fill(7);
  const bloques=trozos.flatMap((b,n)=>n%5===2?[null,sha(b)]:[sha(b)]);
  const i={sha:'c'.repeat(64),paso,largo:bloques.length*paso,bloques,nucleo:[500,sha(nucleo)]}, archivos={'nucleo.gz':gzipSync(nucleo)};
  grupos(i).forEach((l,n)=>archivos[String(n).padStart(3,'0')+'.gz']=gzipSync(Buffer.concat(l.map(h=>trozos.find(b=>sha(b)===h)))));
  i.grupos=grupos(i).map((_,n)=>archivos[String(n).padStart(3,'0')+'.gz'].length);
  const m=new Map(), url=k=>typeof k==='string'?k:k.url;
  const cache={keys:async()=>[...m.keys()].map(url=>({url})),match:async k=>m.has(url(k))?new Response(m.get(url(k))):undefined,
    put:async(k,r)=>{ if (cache.lleno) throw Object.assign(new Error('x'),{name:'QuotaExceededError'}); m.set(k,await r.arrayBuffer()); },delete:async k=>m.delete(url(k))};
  return {i,archivos,m,cache,trozos,cuantos:()=>[...m.keys()].filter(k=>k.includes('/grupo/')).length};
}
const sitio = libre => ({onLine:true,storage:{estimate:async()=>({usage:0,quota:libre})}});
const nombreDe = u => String(u).split('/').pop();

test('la descarga aparta un trozo que da 503, sigue con los demás y se rinde solo si no entra nada',async t=>{
  const {i,archivos,m,cache,cuantos}=await baseFalsa(); let red;
  simular(t,{caches:{open:async()=>cache},navigator:sitio(1e12),fetch:(...a)=>red(...a)});
  let malos=7, ultimo; const orden=[];
  red=async(u,o)=>{ assert.equal(o.cache,'no-store'); const n=nombreDe(u); if (n==='001.gz' && malos-->0) return new Response('',{status:503}); orden.push(n); return new Response(archivos[n]); };
  assert.equal(await bajarAndroid(i,(h,t)=>ultimo=[h,t],{pausas:[5,20],limite:5000}),true);
  assert.equal(cuantos(),5); assert.equal(orden.at(-1),'001.gz'); assert.equal(ultimo[0],ultimo[1]);
  assert.deepEqual(await disponibilidad(i),{imagen:true,nucleo:true});
  m.clear(); let pide=0;
  red=async u=>{ pide++; return nombreDe(u)==='nucleo.gz'?new Response(archivos['nucleo.gz']):new Response('',{status:503}); };
  await assert.rejects(bajarAndroid(i,()=>{},{pausas:[5],limite:150}),/sigue por donde iba/);
  assert.equal(m.size,1); assert.ok(pide>6);
  red=async u=>new Response(archivos[nombreDe(u)]);
  assert.equal(await bajarAndroid(i,()=>{},{pausas:[5],limite:5000}),true); assert.equal(m.size,6);
  m.clear(); const bueno=archivos['002.gz']; archivos['002.gz']=(await import('node:zlib')).gzipSync(Buffer.alloc(8*i.paso));
  await assert.rejects(bajarAndroid(i,()=>{},{pausas:[5],limite:5000}),/dañada/); archivos['002.gz']=bueno;
});

test('la falta de espacio nunca impide arrancar: guarda lo que cabe y no da error',async t=>{
  const {i,archivos,m,cache,cuantos}=await baseFalsa(); let nav=sitio(0), pedidos=0;
  simular(t,{caches:{open:async()=>cache},fetch:async u=>{ pedidos++; return new Response(archivos[nombreDe(u)]); }});
  Object.defineProperty(globalThis,'navigator',{configurable:true,get:()=>nav});
  assert.equal(await bajarAndroid(i,()=>{}),false); assert.equal(pedidos,0);
  nav=sitio(1000+500+i.grupos[0]+i.grupos[1]+1);
  assert.equal(await bajarAndroid(i,()=>{},{reserva:1000}),false); assert.equal(cuantos(),2);
  m.clear(); cache.lleno=true; nav=sitio(1e12);
  assert.equal(await bajarAndroid(i,()=>{}),false); assert.equal(m.size,0);
  assert.equal(await apartar(1000,100),null);
});

test('el worker sirve el disco igual desde la caché, a medias o solo con la red, e insiste ante un 503',async()=>{
  const {i,archivos,m,cache,trozos}=await baseFalsa(), base='https://ejemplo.test/puente/directo/';
  const real=Buffer.concat(i.bloques.map(h=>h?trozos.find(b=>sha(b)===h):new Uint8Array(i.paso)));
  const codigo=leer('aislar.js').replace(/i\.sha !== raiz[\s\S]*?test\(h\)\)/,'false');
  assert.notEqual(codigo,leer('aislar.js'));
  let malos=0, red=0;
  const nuevo=c=>{ const ev={}; runInNewContext(codigo,{URL,Headers,Response,Request,Map,Uint8Array,DecompressionStream,crypto,Date,setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,3)),
    self:{location:new URL(base+'publica.js'),clients:{matchAll:async()=>[]},addEventListener:(k,f)=>ev[k]=f,
      baseAndroid:{indice:i,bajar:async n=>{ if (malos-->0) throw new Error('HTTP 503'); red++; return new Blob([archivos[n]]); }}},
    caches:{open:async()=>{ if (!c) throw new Error('sin caché'); return c; }}});
    return async(a,b)=>{ let r; ev.fetch({request:{url:base+'image/android-bl-30fe613b.ext4',method:'GET',headers:new Headers({Range:`bytes=${a}-${b}`})},respondWith:x=>r=x}); r=await r; assert.equal(r.status,206); return Buffer.from(await r.arrayBuffer()); }; };
  const trozo=async(lee)=>{ for (const [a,b] of [[0,i.largo-1],[1500,9000],[20000,20001],[i.largo-10,i.largo-1]]) assert.deepEqual(await lee(a,b),real.subarray(a,b+1)); };
  malos=3; const sinNada=nuevo(null); await trozo(sinNada); assert.equal(red,5); await trozo(sinNada); assert.equal(red,5);
  for (const n of [1,3]) await cache.put(base+'sistema/grupo/00'+n,new Response(archivos[`00${n}.gz`]));
  red=0; await trozo(nuevo(cache)); assert.equal(red,3);
  await cache.put(base+'sistema/grupo/001',new Response('roto')); red=0; await trozo(nuevo(cache)); assert.equal(red,4);
  m.clear(); for (const [n,h] of i.bloques.entries()) if (h) await cache.put(base+'sistema/cache/'+h,new Response(trozos.find(b=>sha(b)===h)));
  await cache.put(base+'sistema/importado/'+i.sha,new Response('1')); red=0; await trozo(nuevo(cache)); assert.equal(red,0);
});

test('sin sitio para guardar, cada trozo se baja una sola vez aunque Android lo relea mucho',async()=>{
  const {i,archivos}=await baseFalsa(120), base='https://ejemplo.test/puente/directo/', ev={}; let red=0;
  runInNewContext(leer('aislar.js').replace(/i\.sha !== raiz[\s\S]*?test\(h\)\)/,'false'),{URL,Headers,Response,Request,Map,Uint8Array,DecompressionStream,crypto,Date,setTimeout,
    self:{location:new URL(base+'publica.js'),clients:{matchAll:async()=>[]},addEventListener:(k,f)=>ev[k]=f,baseAndroid:{indice:i,bajar:async n=>{ red++; return new Blob([archivos[n]]); }}},
    caches:{open:async()=>{ throw new Error('sin caché'); }}});
  for (let v=0;v<4;v++) for (let a=0;a<i.largo;a+=4096) { let r; ev.fetch({request:{url:base+'image/android-bl-30fe613b.ext4',method:'GET',headers:new Headers({Range:`bytes=${a}-${a+4095}`})},respondWith:x=>r=x}); assert.equal((await r).status,206); }
  assert.equal(red,15);
});

test('el hueco del teléfono se aparta antes que Android base, aunque el navegador mienta sobre el espacio',async t=>{
  const {i,archivos}=await baseFalsa(120), cajas=new Map(), PARTE=1000; let real=0;
  const usado=()=>[...cajas.values()].reduce((a,m)=>a+[...m.values()].reduce((x,y)=>x+y.size,0),0), url=k=>typeof k==='string'?k:k.url;
  simular(t,{localStorage:{setItem(){},removeItem(){}},fetch:async u=>new Response(archivos[nombreDe(u)]),caches:{
    open:async n=>{ if (!cajas.has(n)) cajas.set(n,new Map()); const m=cajas.get(n); return {keys:async()=>[...m.keys()].map(url=>({url})),delete:async k=>m.delete(url(k)),match:async k=>m.has(url(k))?new Response(m.get(url(k))):undefined,
      put:async(k,r)=>{ const b=await r.blob(); if (usado()+b.size>real) throw Object.assign(new Error('x'),{name:'QuotaExceededError'}); m.set(k,b); }}; },
    delete:async n=>{ assert.equal(cajas.get(n)?.size ?? 0,0,'hay que borrar las claves antes que la caché'); return cajas.delete(n); }}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,get:()=>sitio(1e10)}); // siempre dice 10 GB
  const grupo=i.grupos[0]; real=4*PARTE+500+grupo*3;
  let hueco=await hacerSitio(i,()=>apartar(4*PARTE,PARTE)); assert.ok(hueco);
  assert.equal(await bajarAndroid(i,()=>{}),false); await hueco();
  assert.ok(real-usado()>=4*PARTE,'queda el sitio apartado'); assert.ok(usado()>0,'y algo de Android guardado');
  hueco=await hacerSitio(i,()=>apartar(4*PARTE,PARTE)); assert.ok(hueco); await hueco();
  real=usado()+10; hueco=await hacerSitio(i,()=>apartar(100,100)); assert.ok(hueco,'borra Android base para hacer sitio'); await hueco();
  real=50; assert.equal(await hacerSitio(i,()=>apartar(4*PARTE,PARTE)),null); assert.equal([...cajas].some(([n])=>n.endsWith('-prueba')),false);
});

test('la dirección del relevo solo puede ser de workers.dev', async () => {
  const {direccion}=await import('../directo/rele.mjs');
  for (const t of ['https://internet-waze.pepe.workers.dev','internet-waze.pepe.workers.dev/',' wss://Internet-Waze.pepe.workers.dev/ '])
    assert.equal(direccion(t),'wss://internet-waze.pepe.workers.dev/');
  for (const t of ['','https://dash.cloudflare.com/x','workers.dev','pepe.workers.dev','a.b.workers.dev.malo.es','a.b.workers.dev/x','ws://127.0.0.1:1'])
    assert.equal(direccion(t),null);
});

// Con el SDK real bajado: SDK_ANDROID=carpeta node --test. Sin él solo se comprueba la negativa.
test('el SDK recibe la pantalla táctil y se niega si el texto cambia', async () => {
  const ctx={self:{},TextDecoder,TextEncoder,Error};
  runInNewContext(leer('tactil.js'),ctx);
  const otro=new TextEncoder().encode('x');
  assert.equal(ctx.self.conTactil('virgl.mjs',otro),otro);
  for (const n of ['web.mjs','_chunks/core.mjs']) assert.throws(()=>ctx.self.conTactil(n,otro),/ha cambiado/);
  const carpeta=process.env.SDK_ANDROID;
  if (!carpeta) return;
  const web=new TextDecoder().decode(ctx.self.conTactil('web.mjs',readFileSync(carpeta+'/web.mjs')));
  assert.match(web,/e\.touch\?8:0/); ctx.self.conTactil('_chunks/core.mjs',readFileSync(carpeta+'/core.mjs'));
  // La clase de entrada del hilo del núcleo, suelta: bajar, mover y levantar un dedo.
  const i=web.indexOf('const Co=32767,wo=4096;var To=class'), j=web.indexOf('return i.splice(0,n*4)',i), k=web.indexOf('}}}};',j);
  const avisos=[], To=runInNewContext(web.slice(i,k+4)+';To');
  const h=new To({enabled:true,memory:()=>m,raise(){},onChange:e=>avisos.push(e)}), m={buffer:new ArrayBuffer(4096)}, im=h.imports();
  im.wasm_driver_input_state(0); h.touchPos(.5,.5); assert.equal(h.touchSlot(0,true),false);
  im.wasm_driver_input_state(15); assert.equal(avisos.at(-1).touch,true);
  h.touchPos(.5,.25); h.touchSlot(0,true); h.touchPos(.6,.25); h.touchSlot(0,true); h.touchSlot(0,false);
  const n=Number(im.wasm_driver_input_read(0n,300n)), d=new DataView(m.buffer), L=[];
  for (let q=0;q<n;q++) L.push([d.getUint16(q*12,true),d.getUint16(q*12+2,true),d.getUint16(q*12+4,true),d.getInt32(q*12+8,true)].join());
  assert.deepEqual(L,['3,3,47,0','3,3,57,0','3,3,53,16384','3,3,54,8192','3,1,330,1','3,0,0,0',
    '3,3,47,0','3,3,53,19660','3,3,54,8192','3,0,0,0', '3,3,47,0','3,3,57,-1','3,1,330,0','3,0,0,0']);
});

test('Android se une al wifi simulado y avisa si no puede', async () => {
  const {conectarWifi}=await import('../directo/motor.mjs');
  const simular = tras => { const o=[]; return [o, async c => { o.push(c); return c==='cmd wifi status' && o.filter(x=>x.includes('connect-network')).length>=tras ? 'Wifi is connected to "Home-WiFi-5G"' : ''; }]; };
  const nada=async()=>{};
  let [o,sh]=simular(0); await conectarWifi(sh,nada); assert.deepEqual(o,['cmd wifi status']);
  [o,sh]=simular(2); await conectarWifi(sh,nada); assert.equal(o.filter(x=>x.includes('connect-network')).length,2); assert.ok(o.includes('cmd wifi set-wifi-enabled enabled'));
  [o,sh]=simular(99); await assert.rejects(conectarWifi(sh,nada),/Sin wifi/);
});

test('Android sale en español y con la hora de Madrid, aunque la lectura parta los textos', () => {
  const s={location:{href:'https://x.test/directo/publica.js',origin:'https://x.test'},addEventListener(){}};
  s.self=s; runInNewContext(leer('aislar.js'),Object.assign(s,{URL,Map,Uint8Array,Math}));
  const pos=1945808986, texto='ru-RU\npersist.sys.timezone=Europe/Bucharest\n';
  const bien='es-ES\npersist.sys.timezone=Europe/Madrid\n\n\n\n';
  const b=Buffer.from('persist.sys.locale='+texto), a=pos-19;
  for (const corte of [0,b.length,...Array.from({length:b.length},(_,i)=>i)]) {
    const partes=[b.subarray(0,corte),b.subarray(corte)].map(x=>new Uint8Array(x));
    s.enEspanol(partes[0],a); s.enEspanol(partes[1],a+corte);
    assert.equal(Buffer.concat(partes).toString(),'persist.sys.locale='+bien);
  }
  const otro=new Uint8Array(Buffer.from('xx-XX')); s.enEspanol(otro,pos);
  assert.equal(Buffer.from(otro).toString(),'xx-XX');
});

test('una caída queda apuntada y un cierre normal no', async t => {
  const m=new Map(), antes=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});
  t.after(()=>antes?Object.defineProperty(globalThis,'localStorage',antes):delete globalThis.localStorage);
  const d=await import('../directo/diario.mjs');
  assert.equal(d.ultimaCaida(false),null);
  d.empezarDiario('gpu',1000); d.apuntar('Arrancando Android',3000); d.apuntar('',4000); d.apuntar('',134000);
  assert.deepEqual(d.ultimaCaida(false),{gpu:true,fase:'Arrancando Android'});
  assert.equal(d.ultimaCaida(true),null);
  d.cerrarDiario(); d.apuntar('tarde'); assert.equal(d.ultimaCaida(false),null);
  m.set('diarioWaze','{'); assert.equal(d.ultimaCaida(false),null);
});
