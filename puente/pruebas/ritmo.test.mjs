import test from 'node:test';
import assert from 'node:assert/strict';
import { ritmoDelMovil } from '../directo/ritmo.mjs';

function preparar(t,software=false) {
  const opcion = Object.assign(new EventTarget(), {checked:false, closest:()=>etiqueta});
  const etiqueta = {hidden:true}, texto = {};
  const controles = {ritmo:opcion,turno:texto};
  let tiempo = 0, hora = 0, anterior = 0, numero = 0, pausado = false;
  let dibujos = 0, tableros = 0, mapas = 0, posiciones = 0, marcas = 0;
  const doc = Object.assign(new EventTarget(),{hidden:false});
  const antes = [globalThis.document,globalThis.addEventListener,globalThis.removeEventListener];
  globalThis.document=doc;
  globalThis.addEventListener=doc.addEventListener.bind(doc);
  globalThis.removeEventListener=doc.removeEventListener.bind(doc);
  const tareas = new Map(), pulsos = new Map();
  t.mock.method(performance,'now',()=>hora);
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{tareas.set(++numero,{fn,hora:hora+ms});return numero;});
  t.mock.method(globalThis,'clearTimeout',n=>tareas.delete(n));
  t.mock.method(globalThis,'setInterval',fn=>{assert.equal(pulsos.size,0);pulsos.set(++numero,fn);return numero;});
  t.mock.method(globalThis,'clearInterval',n=>pulsos.delete(n));
  const gl={SYNC_GPU_COMMANDS_COMPLETE:2,TIMEOUT_EXPIRED:1,
    fenceSync(){marcas++;return 1;},flush(){},deleteSync(){marcas--;},
    clientWaitSync(){return 1;}};
  const panel={activo:true,gps:false,puerto:{},$:k=>controles[k],tick:()=>posiciones++,plano:{cuadro:()=>mapas++}};
  const sim={listo:true,auto:false,movil:{dir:panel,on:true},pue:{est:{activo:false}},
    mover(dt){tiempo+=dt;},ui:{estado:()=>tableros++},
    render:{backend:software?{gl}:{isWebGPUBackend:true}},grafica:{n:software?'Mesa llvmpipe':'GPU'}};
  const reiniciar=t=>{anterior=t;};
  const dibujar=()=>{
    if (pausado) return;
    reloj.mover(hora,Math.min(.1,(hora-anterior)/1000));
    dibujos++;anterior=hora;
  };
  const reloj=ritmoDelMovil(sim,dibujar,{reiniciar,enPausa:()=>pausado,resto:{leer:()=>0,vaciar(){}}});
  assert.equal(etiqueta.hidden,false);
  t.after(()=>{
    reloj.cerrar();
    for(const [i,n] of ['document','addEventListener','removeEventListener'].entries()){
      if(antes[i])globalThis[n]=antes[i];
      else delete globalThis[n];
    }
  });
  const pulsar=si=>{opcion.checked=si;opcion.dispatchEvent(new Event('change'));};
  const avanzar=(ms,cuadro=false)=>{
    hora=ms;
    if(cuadro) reloj.cuadro();
    for(const fn of pulsos.values())fn();
    for(const [id,p] of [...tareas]) if(ms>=p.hora){tareas.delete(id);p.fn();}
  };
  const pausa=si=>{pausado=si;reloj.pausa(hora);reiniciar(hora);};
  return {sim,panel,doc,reloj,pulsar,avanzar,pausa,etiqueta,texto,
    leer:()=>({tiempo,dibujos,posiciones,pulsos:pulsos.size,tareas:tareas.size,marcas,tableros,mapas})};
}

test('sin seleccionar la opción no toca el dibujo ni programa movimientos',t=>{
  for (const x of [undefined,{}]) assert.equal(ritmoDelMovil({movil:{dir:x}},()=>{},{}),null);
  const f=preparar(t,true);
  f.avanzar(40,true);f.avanzar(55);f.avanzar(80,true);
  assert.deepEqual(f.leer(),{tiempo:.08,dibujos:2,posiciones:0,pulsos:0,tareas:0,marcas:0,tableros:0,mapas:0});
});

test('la conducción manual reparte el mismo tiempo y el piloto anula el intervalo adicional',t=>{
  const f=preparar(t);
  f.pulsar(true);f.avanzar(0,true);
  for(let n=1;n<=10;n++){
    f.avanzar(80*n-60);f.avanzar(80*n-40);f.avanzar(80*n-20);f.avanzar(80*n,true);
  }
  assert.ok(Math.abs(f.leer().tiempo-.8)<1e-8);
  assert.equal(f.leer().posiciones,40);
  assert.equal(f.leer().dibujos,11);
  f.sim.pue.est.activo=true;
  f.avanzar(850);f.avanzar(900,true);
  assert.equal(f.leer().pulsos,0);
  assert.equal(f.leer().posiciones,40);
  f.sim.pue.est.activo=false;
  f.sim.auto=true; f.avanzar(950,true);
  assert.equal(f.leer().pulsos,0);
  f.sim.auto=false;f.panel.gps=true;f.avanzar(1000,true);f.avanzar(1020);
  assert.equal(f.leer().mapas,1);
  f.sim.movil.on=false;f.avanzar(1050);
  assert.equal(f.leer().pulsos,0);
});

test('pausar y ocultar cancelan el paso pendiente mientras espera una cámara',t=>{
  const f=preparar(t,true);
  f.pulsar(true);f.avanzar(10,true);f.avanzar(40);f.avanzar(295);
  assert.equal(f.leer().marcas,1);
  assert.equal(f.leer().tableros,1);
  f.pausa(true);
  const detenido=f.leer();
  assert.equal(detenido.marcas+detenido.tareas+detenido.pulsos,0);
  f.avanzar(310); f.avanzar(4000,true);
  assert.deepEqual(f.leer(),detenido);
  f.pausa(false);f.avanzar(4010,true); f.avanzar(4050);
  assert.ok(f.leer().tiempo-detenido.tiempo<=.041);
  f.doc.hidden=true;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.leer().marcas+f.leer().tareas+f.leer().pulsos,0);
  f.doc.hidden=false;f.avanzar(5100,true);
  f.pulsar(false);
  assert.equal(f.leer().marcas+f.leer().tareas+f.leer().pulsos,0);
  f.reloj.cerrar();
  assert.ok(f.etiqueta.hidden);
});

test('en la gráfica por software hay turnos para las dos cámaras salvo con el piloto o la vista 360',t=>{
  const f=preparar(t,true),s=f.sim;
  s.t=2;
  f.pulsar(true);
  assert.equal(f.reloj.frecuencia(3),3);
  s.t=2.15;
  assert.equal(f.reloj.frecuencia(3),4);
  s.t=2.35;
  assert.equal(f.reloj.frecuencia(3),5);
  s.pue.c360={on:true};
  assert.equal(f.reloj.frecuencia(3),3);
  s.pue.c360.on=false;s.auto=true;
  assert.equal(f.reloj.frecuencia(1),1);
  s.auto=false;s.pue.est.activo=true;
  assert.equal(f.reloj.frecuencia(1),1);
  s.pue.est.activo=false;f.pulsar(false);
  assert.equal(f.reloj.frecuencia(3),3);
});

test('la tasa distingue envíos y dibujos sin acumular los de una pausa',t=>{
  const f=preparar(t);
  f.panel.gpsEnviados=1;
  f.pulsar(true);f.avanzar(1,true);
  f.panel.gpsEnviados=33;f.avanzar(1000,true);
  assert.equal(f.texto.textContent,'Al móvil · 32 envíos/s');
  f.panel.gps=true;f.panel.plano.cambios=409;f.avanzar(1050,true);
  assert.equal(f.texto.textContent,'GPS prioritario');
  f.panel.plano.cambios=443;f.avanzar(2050,true);
  assert.equal(f.texto.textContent,'Mapa · 34 dibujos/s');
  f.pausa(true);f.avanzar(2120,true);
  assert.equal(f.texto.textContent,'GPS en pausa');
  f.pausa(false);f.avanzar(2180,true);
  assert.equal(f.texto.textContent,'GPS prioritario');
  f.panel.plano.cambios++;f.avanzar(3180,true);
  assert.equal(f.texto.textContent,'Mapa · 1 dibujo/s');
  f.pulsar(false);
  assert.equal(f.texto.textContent,'Priorizar el GPS');
});
