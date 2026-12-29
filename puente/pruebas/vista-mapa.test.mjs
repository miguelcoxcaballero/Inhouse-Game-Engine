import test from 'node:test';
import assert from 'node:assert/strict';
import { admiteMapa, admiteConjunto, vistaMapa } from '../directo/vista-mapa.mjs';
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

function banco(t,conTelefono=false,enPausa) {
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
  const juntos=el(), android=el(),conectado=el();
  android.classList=conectado.classList={toggle(){}};
  if (conTelefono) {
    p.$=k=>({mapa,juntos,android,conectado})[k];
    p.puerto={};p.marco={hidden:false};p.estado=['Waze sin red'];
    p.gps=false;
    p.modo=gps=>{p.gps=gps;android.hidden=gps&&!p.plano.conAndroid;};
    android.getBoundingClientRect=()=>({left:740,width:260,height:600});
    mapa.getBoundingClientRect=()=>({width:mapa.conAndroid?740:1000,right:mapa.conAndroid?740:1000,height:600});
  } else p.$=k=>{assert.equal(k,'mapa');return mapa;};
  let cambios=0;
  const visor=vistaMapa(s,()=>{cambios++;},enPausa);
  const [boton,pie]=mapa.lista;
  const tocar=()=>boton.dispatchEvent(new Event('click'));
  const tecla=(k)=>d.dispatchEvent(Object.assign(new Event('keydown'),{code:k,key:k}));
  return {visor,s,p,mapa,boton,pie,tocar,tecla,d,android,conectado,juntos,
    compartir:()=>juntos.dispatchEvent(new Event('click')),cambios:()=>cambios};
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

test('Waze y el GPS solo se ofrecen juntos en un escritorio con Android abierto o arrancando',t=>{
  const b=banco(t,true);
  assert.equal(admiteConjunto(b.s,920,500),true);
  assert.equal(admiteConjunto(b.s,919,500),false);
  assert.equal(admiteConjunto(b.s,920,499),false);
  for (const [o,k,v] of [[b.s,'listo',false],[b.s,'auto',true],[b.s.pue.est,'activo',true],
    [b.s.c360,'on',true],[b.p,'activo',false],[b.p,'puerto',null],[b.p,'marco',null],
    [b.p,'cargando',true],[b.p.marco,'hidden',true],[b.p.plano,'fallos',2],
    [b.p,'estado',['Guardado']],[b.p,'estado',['Sin cargar']]]) {
    const antes=o[k];
    o[k]=v;
    b.visor.revisar();
    assert.equal(b.juntos.hidden,true,k);
    assert.equal(admiteConjunto(b.s,1000,600),false,k);
    o[k]=antes;
  }
  b.visor.revisar();
  assert.equal(b.juntos.hidden,false);
});
test('la vista conjunta conserva el marco y el puerto y devuelve la pestaña que se estaba viendo',t=>{
  const b=banco(t,true),antes=b.p.marco, puerto=b.p.puerto;
  for (const gps of [false,true]) {
    b.p.modo(gps);
    b.compartir();
    assert.equal(b.visor.revisar(),true);
    assert.equal(b.p.plano.conAndroid,true);
    assert.equal(b.mapa.conAndroid,true);
    assert.equal(b.android.hidden,false);
    assert.equal(b.conectado.textContent,'Waze sin conexión');
    assert.equal(b.conectado.hidden,false);
    b.p.cerrarVista();
    assert.equal(b.visor.revisar(),false);
    assert.equal(b.conectado.hidden,true);
    assert.equal(b.p.plano.conAndroid,false);
    assert.equal(b.android.hidden,gps);
    assert.equal(b.p.gps,gps);
    assert.equal(b.p.marco,antes);
    assert.equal(b.p.puerto,puerto);
  }
  assert.equal(b.cambios(),4);
});
test('la carretera no se oculta hasta que el plano responda y vuelve al guardar o perder la sesión',t=>{
  const b=banco(t,true);
  b.p.plano.dibujada=null;
  b.p.plano.worker=null;
  b.compartir();
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.cambios(),0);
  assert.equal(b.juntos.disabled,true);
  b.p.plano.worker={};b.p.plano.dibujada={};
  assert.equal(b.visor.revisar(),true);
  b.p.estado=['Guardando'];
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.p.gps,false);
  assert.equal(b.android.hidden,false);
  b.p.estado=['Waze en marcha'];b.compartir();
  assert.equal(b.visor.revisar(),true);
  b.p.puerto={};
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.p.plano.conAndroid,false);
});
test('la vista conjunta no tapa el juego si falta el estilo o cambia el espacio',t=>{
  const b=banco(t,true);
  const tam=b.android.getBoundingClientRect;
  b.android.getBoundingClientRect=()=>({width:260,left:0,height:200});
  b.compartir();
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.p.gps,false);
  assert.equal(b.cambios(),0);
  b.android.getBoundingClientRect=tam;
  b.compartir();
  assert.equal(b.visor.revisar(),true);
  Object.defineProperty(globalThis,'innerWidth',{configurable:true,value:720});
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.mapa.conAndroid,false);
  assert.equal(b.p.gps,false);
  assert.equal(b.cambios(),2);
});

test('el conductor abre el GPS durante la descarga y mantiene la vista al arrancar Waze',t=>{
  const b=banco(t,true), marco=b.p.marco;
  b.p.puerto=null;
  b.p.estado=['Bajando Android'];
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.juntos.hidden,false);
  b.compartir();
  assert.ok(b.visor.revisar());
  assert.equal(b.conectado.textContent,'Descargando Android');
  assert.equal(b.android.hidden,false);
  assert.ok(b.p.gps && b.p.plano.conAndroid);
  b.p.puerto={};
  for (const [estado,titulo] of [
    ['Bajando Android','Descargando Android'],['Encendiendo Android'],
    ['Iniciando la aceleración gráfica','Preparando gráficos'],['Arrancando Android'],
    ['Preparando el teléfono'],['Instalando Waze'],['Verificando la firma en Android','Verificando Waze'],
    ['Abriendo Waze'],['Android sin red','Android sin conexión'],
    ['Waze sin red','Waze sin conexión'],['Volviendo a abrir Waze','Reabriendo Waze'],
    ['Waze en marcha']]) {
    b.p.estado=[estado];
    assert.ok(b.visor.revisar(),estado);
    assert.equal(b.p.marco,marco);
    assert.equal(b.conectado.textContent,titulo??estado);
    assert.ok(b.p.gps && b.p.plano.conAndroid);
    assert.equal(b.cambios(),1);
  }
  b.tecla('Escape');
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.p.gps,false);
  assert.equal(b.android.hidden,false);
  assert.equal(b.cambios(),2);
});

test('la vista se retira si falla la descarga, se pierde el receptor o se recarga Android',t=>{
  const b=banco(t,true);
  for (const estado of ['Error de Android','Guardando','Android no disponible','Guardado','Solo GPS']) {
    b.p.puerto=null;
    b.p.estado=['Iniciando'];
    b.compartir();
    assert.ok(b.visor.revisar());
    b.p.estado=[estado];
    assert.equal(b.visor.revisar(),false);
    assert.equal(b.p.gps,false);
    assert.equal(b.juntos.hidden,true);
    assert.equal(b.p.plano.conAndroid,false);
  }
  b.p.estado=['Arrancando Android'];
  assert.equal(admiteConjunto(b.s,1000,600),false);
  b.p.puerto={};
  b.compartir();
  assert.ok(b.visor.revisar());
  b.p.marco={hidden:false};
  assert.equal(b.visor.revisar(),false);
  b.compartir();
  assert.ok(b.visor.revisar());
  b.p.puerto=null;
  assert.equal(b.visor.revisar(),false);
  b.p.estado=['Bajando Android','mal'];
  assert.equal(admiteConjunto(b.s,1000,600),false);
});

test('una pausa elegida sigue en pie hasta que se pulsa Reanudar',t=>{
  let pausa=true;
  const b=banco(t,true,()=>pausa);
  b.p.estado=['Encendiendo Android'];
  b.visor.revisar();
  assert.equal(b.juntos.hidden,true);
  b.compartir();
  assert.equal(b.visor.revisar(),false);
  assert.equal(b.p.gps,false);
  assert.equal(b.cambios(),0);
  pausa=false;
  b.visor.revisar();
  assert.equal(b.juntos.hidden,false);
  b.compartir();
  assert.ok(b.visor.revisar());
  assert.equal(b.cambios(),1);
});
