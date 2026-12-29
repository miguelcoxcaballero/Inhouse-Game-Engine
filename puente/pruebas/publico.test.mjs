import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash, webcrypto } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { dibujar } from '../directo/cuadros.mjs';
import { lineaGPS } from '../navegador/entrada.mjs';
import { recibirImagen, recibirNucleo, recibirCompacto, disponibilidad } from '../directo/recibir.mjs';
import { Plano, posicion, segmentos, entorno } from '../directo/plano.mjs';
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

test('el GPS recorta los usos del suelo en la unión de zonas sin transferir el original',()=>{
  const P={lado:256,tesela:(x,z)=>[Math.floor(x/256),Math.floor(z/256)],
    esquina:(i,j)=>[i*256,j*256]};
  const a=new Uint8Array(256*256), b=new Uint8Array(256*256);
  a.set([2,5],40*256+254);b.set([10,1],40*256);
  const zonas=new Map([['-1_0',{uso:a}],['0_0',{uso:b}]]);
  const {suelo,muros}=entorno({mapa:{base:{P},zonas}},0,40,2,.8);
  assert.deepEqual(suelo.map(m=>[m.x,m.z,m.w,m.h,m.paso]),[[-2,-2,2,5,1],[0,-2,3,5,1]]);
  assert.deepEqual([...suelo[0].pixeles.slice(4,6)],[2,5]);
  assert.deepEqual([...suelo[1].pixeles.slice(6,8)],[10,1]);
  const buffers=[...suelo.map(t=>t.pixeles.buffer),muros.buffer];
  structuredClone({suelo,muros},{transfer:buffers});
  assert.equal(a.byteLength,65536);
  assert.equal(b[40*256],10);
  assert.deepEqual(entorno({},0,0,500,2.1).suelo,[]);
});

test('en ciudad se eliminan defensas y postes cortos, y a distancia se omiten los contornos',()=>{
  const cara=[486,-690,524,-676,4,19], celda=[cara];
  const vecina=[cara,[467,-712,462,-720,7,8],[507,-699,507.7,-699,5,23]];
  const M={c:24,en:(x,z)=>z===-684 ? x===492 ? vecina : x===516 ? celda : [] : []};
  const sim={mapa:{red:{sup:{M}}}};
  assert.deepEqual([...entorno(sim,500,-700,80,1.3).muros],[-14,10,24,24]);
  celda.push([524,-676,524,-674,4,19]);
  assert.deepEqual([...entorno(sim,501,-700,80,1.3).muros],[-15,10,23,24,23,24,23,26]);
  M.en=()=>assert.fail('se consultaron los edificios a distancia');
  assert.equal(entorno(sim,500,-700,900,2.1).muros.length,0);
});

test('los contornos llegan a la siguiente ventana del mapa al girar en una pantalla alta',()=>{
  const borde=[[628,0,636,4,0,15]], vacio=[];
  const M={c:24,en:(x,z)=>x===636&&z===12?borde:vacio};
  const sim={mapa:{red:{sup:{M}}}};
  assert.deepEqual([...entorno(sim,0,0,800,1.3).muros],[628,0,636,4]);
  assert.deepEqual([...entorno(sim,130,0,800,1.3).muros],[498,0,506,4]);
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

test('el coche detenido evita posiciones idénticas y reanuda en el primer cambio', t=>{
  let reloj=100;
  simular(t,{performance:{timeOrigin:200,now:()=>reloj}});
  const envios=[], g={lat:39,lon:-1,vel:0,rumbo:150,alt:7};
  const movil=Object.create(Publico.prototype);
  Object.assign(movil,{activo:true,gpsEnviados:0,puerto:{postMessage:q=>envios.push(q),close(){}},donde:()=>g});
  for (let i=0;i<50;i++,reloj+=20) {
    movil.pendiente=false;
    movil.tick();
  }
  assert.deepEqual(envios.map(m=>m.t),[300,800]);
  for (const cambios of [{rumbo:151},{lat:39.1},{vel:10},{vel:10,lon:-1.002},{vel:0}]) {
    movil.pendiente=false;
    Object.assign(g,cambios);
    movil.tick();
    reloj+=20;
  }
  assert.deepEqual(envios.slice(-5).map(m=>m.vel),[0,0,10,10,0]);
  assert.equal(envios.length,7);
  movil.cerrarPuerto();
  assert.equal(movil.ultima,null);
});

test('un mismo fotograma en marcha no infla la tasa y el reloj reanuda en el siguiente paso', t=>{
  let reloj=0;
  const sim={t:1}, g={lat:39,lon:-1,vel:10,rumbo:150,alt:7}, envios=[];
  simular(t,{sim,performance:{timeOrigin:200,now:()=>reloj}});
  const movil=Object.create(Publico.prototype);
  Object.assign(movil,{activo:true,gpsEnviados:0,puerto:{postMessage:q=>envios.push(q)},donde:()=>g});
  function tick() {
    movil.pendiente=false;
    movil.tick();
    reloj+=20;
  }
  for(let i=0;i<60;i++) tick();
  assert.deepEqual(envios.map(m=>[m.t,m.vel,m.enPausa]),
    [[200,10,false],[700,10,false],[1200,10,false],[1220,0,true]]);
  for(let i=0;i<50;i++) {
    sim.t+=.02;
    g.lon+=.000001;
    tick();
  }
  assert.equal(envios.length,54);
  assert.ok(envios.slice(4).every(m=>m.vel===10&&!m.enPausa));
  assert.equal(new Set(envios.slice(4).map(m=>m.lon)).size,50);
  sim.t=0;
  g.vel=0;
  tick();
  assert.equal(envios.at(-1).enPausa,false);
  assert.equal(envios.at(-1).vel,0);
});

test('el receptor distingue un semáforo, una pausa, un mensaje atrasado y la reconexión',async()=>{
  let reloj=0, medir;
  const puerto={postMessage:()=>{},close(){}}, mensajes=[], escrituras=[];
  const self={postMessage:m=>mensajes.push(m)};
  const ctx={
    self,lineaGPS,performance:{timeOrigin:1000,now:()=>reloj},
    setInterval:f=>{medir=f;},
    arrancar:async()=>({gps:{posicion:g=>escrituras.push(g)},paquete:async()=>{}}),
  };
  runInNewContext(leer('terminal.mjs').replace(/^import .*$/gm,''),ctx);
  await self.onmessage({data:{k:'coche'},ports:[puerto]});
  await self.onmessage({data:{k:'inicio'}});
  const recibir=(vel,enPausa=false,edad=0)=>puerto.onmessage({data:{
    lat:39,lon:-1,vel,rumbo:90,alt:7,t:1000+reloj-edad,enPausa}});
  function leerPie() {
    medir();
    const m=mensajes.at(-1);
    assert.equal(m.k,'medida');
    return [m.coche.vel,m.enPausa];
  }
  recibir(0);
  reloj=1000;
  assert.deepEqual(leerPie(),[0,false]);
  recibir(8);
  reloj=2150;
  assert.deepEqual(leerPie(),[0,true]);
  recibir(9,true);
  reloj=3150;
  assert.deepEqual(leerPie(),[0,true]);
  recibir(10);
  reloj=4150;
  assert.deepEqual(leerPie(),[10,false]);
  recibir(11,false,1001);
  reloj=5150;
  assert.deepEqual(leerPie(),[0,true]);
  assert.deepEqual(escrituras.map(g=>g.vel),[0,8,0,0,10,0]);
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
