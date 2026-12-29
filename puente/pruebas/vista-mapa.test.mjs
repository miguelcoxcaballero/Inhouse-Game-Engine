import test from 'node:test';
import assert from 'node:assert/strict';
import { admiteMapa, vistaMapa } from '../directo/vista-mapa.mjs';
import { vehiculos } from '../directo/plano.mjs';

function caso() {
  const panel={activo:true,gps:true,plano:{worker:{},dibujada:{},redimensionar(){}}};
  const sim={listo:true,c360:{on:false},auto:false,pue:{est:{activo:false}},
    movil:{on:true,dir:panel}};
  return {sim,panel};
}
test('solo ofrece ampliar si el mapa responde, el piloto está apagado y no se usan las cámaras 360',()=>{
  const {sim:s,panel:p}=caso();
  assert.ok(admiteMapa(s));
  for (const [o,k,v] of [[s,'listo',false],[s,'auto',true],[s.pue.est,'activo',true],[s.movil,'on',false],
    [s.c360,'on',true],[p,'gps',false],[p,'activo',false],[p.plano,'worker',null],
    [p.plano,'dibujada',null],[p.plano,'fallos',1]]) {
    const anterior=o[k];
    o[k]=v;
    assert.equal(admiteMapa(s),false,k);
    o[k]=anterior;
  }
  assert.equal(admiteMapa(s),true);
});

test('la posición relativa del tráfico usa los coches visibles y descarta otras alturas al cruzarse',()=>{
  const a={x:312,y:7,z:-490,yaw:1.5,L:5,W:2,a:-2,v:3};
  const b={x:306,y:7,z:-473,yaw:0,L:4,W:2,a:1,v:6};
  const sim={coche:{x:300,y:6,z:-480},
    tra:{pose:c=>c,v:[a,b,{...a,s:null},{...a,fuera:true},{...a,y:14},{...a,x:809},{...a,yaw:NaN}]}};
  const previo=structuredClone(sim.tra.v);
  assert.deepEqual([...vehiculos(sim,80)],[12,-10,1.5,5,2,1,6,7,0,4,2,0]);
  assert.deepEqual(previo,sim.tra.v);
  assert.equal(vehiculos({},100).length,0);
});

function banco(t) {
  const d=Object.assign(new EventTarget(),{hidden:false});
  const el=()=>Object.assign(new EventTarget(),{hidden:false,setAttribute(k,v){this[k]=v;}});
  d.createElement=el;
  const inicial=new Map();
  for(const [k,v] of Object.entries({document:d,innerWidth:1000,innerHeight:600,addEventListener:d.addEventListener.bind(d)})){
    inicial.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
    Object.defineProperty(globalThis,k,{configurable:true,value:v});
  }
  t.after(()=>{for(const [k,v] of inicial)if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];});
  const {sim:s,panel:p}=caso();
  const mapa={lista:[],total:true,append(...n){this.lista.push(...n);},
    classList:{toggle:(nombre,v)=>{mapa[nombre]=v;}},
    getBoundingClientRect:()=>({width:mapa.total?1000:240,height:600})};
  p.$=k=>{assert.equal(k,'mapa');return mapa;};
  let cambios=0;
  const visor=vistaMapa(s,()=>{cambios++;});
  const [boton,pie]=mapa.lista;
  const tocar=()=>boton.dispatchEvent(new Event('click'));
  const tecla=(k)=>d.dispatchEvent(Object.assign(new Event('keydown'),{code:k,key:k}));
  return {visor,s,p,mapa,boton,pie,tocar,tecla,d,cambios:()=>cambios};
}

test('al fallar el estilo se conserva la carretera y no se reinicia el reloj',t=>{
  const b=banco(t);
  b.mapa.total=false;
  b.tocar();
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.mapa.grande,false);
  assert.equal(b.cambios(),0);
  assert.equal(b.pie.hidden,true);
});
test('la misma vista se cierra con Escape, el piloto, M, la cámara, la pestaña oculta o un fallo de mapa',t=>{
  const b=banco(t);
  const cerrar=[
    ()=>b.tecla('Escape'),()=>b.tecla('ArrowDown'),()=>b.tecla('KeyM'),()=>b.tecla('Digit3'),
    ()=>b.d.dispatchEvent(new Event('visibilitychange')),()=>b.d.dispatchEvent(new Event('pagehide')),
    ()=>{b.s.auto=true;},()=>{b.p.plano.fallos=1;},()=>{b.p.gps=false;},()=>{b.s.movil.on=false;}];
  for(const f of cerrar) {
    b.tocar();
    assert.equal(b.visor.revisar(),true);
    assert.equal(b.p.plano.grande,true);
    assert.equal(b.pie.hidden,false);
    f();
    assert.equal(b.visor.revisar(),false);
    assert.equal(b.p.plano.grande,false);
    assert.equal(b.boton['aria-expanded'],'false');
    b.s.auto=false;b.p.plano.fallos=0;b.p.gps=b.s.movil.on=true;
    b.visor.revisar();
  }
  assert.equal(b.cambios(),cerrar.length*2);
  assert.equal(b.mapa.lista.length,2);
});
test('con un destino pendiente Escape cancela la selección antes de salir del mapa',t=>{
  const b=banco(t);
  b.tocar();
  b.p.plano.guia={eligiendo:true,quitar(){this.eligiendo=false;}};
  b.tecla('Escape');
  assert.equal(b.visor.revisar(),true);
  assert.ok(!b.p.plano.guia.eligiendo);
  b.tecla('Escape');
  assert.equal(b.visor.revisar(),false);
});
