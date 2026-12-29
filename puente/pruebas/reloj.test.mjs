import test from 'node:test';
import assert from 'node:assert/strict';
import { crearReloj, conectarReloj } from '../directo/reloj.mjs';

function control() {
  let pasos=0, acumulado=0, tiempo=0;
  const dt=1/120;
  return {
    mover(t) {
      tiempo+=t;
      acumulado=Math.min(acumulado+t,.1);
      while (acumulado>=dt-1e-9) {
        acumulado-=dt;
        pasos++;
      }
    },
    leer:()=>acumulado,
    vaciar:()=>{acumulado=0;},
    medir:()=>({pasos,acumulado,tiempo})
  };
}

test('reparte la física respetando el tope de 100 ms y el paso de 120 Hz',()=>{
  let semilla=71241;
  const irregular=()=>((semilla=(Math.imul(1664525,semilla)+1013904223)>>>0)/2**32);
  for (const hz of [1,3,5,8,10,15,20,30,40,59.94,60,90,120,165,0]) {
    const juego=control(), telefono=control();
    const reloj=crearReloj(0,telefono.mover,()=>{},telefono);
    let anterior=0, siguiente=9;
    for (let k=0;k<2000;k++) {
      const t=anterior+(hz?1000/hz:5+irregular()*155);
      while (siguiente<t) {
        reloj.pulso(siguiente);
        siguiente+=9;
      }
      juego.mover(Math.min(.1,(t-anterior)/1000));
      reloj.imagen(t);
      const a=juego.medir(),b=telefono.medir();
      assert.equal(a.pasos,b.pasos);
      assert.ok(Math.abs(a.acumulado-b.acumulado)<1e-8);
      assert.ok(Math.abs(a.tiempo-b.tiempo)<1e-7);
      anterior=t;
    }
  }
});

test('la física no sigue conduciendo si no se presenta la carretera',()=>{
  const pasos=control();
  const reloj=crearReloj(0,pasos.mover,()=>{},pasos);
  for (let t=9;t<5200;t+=9) reloj.pulso(t);
  assert.equal(pasos.medir().pasos,12);
  reloj.imagen(5200);
  assert.equal(pasos.medir().pasos,12);
  reloj.pulso(5220);
  assert.equal(pasos.medir().pasos,14);
});

test('no reparte pasos con la pestaña oculta, el piloto activo o el móvil cerrado',t=>{
  let pulso, ahora=0, envios=0;
  const tareas=new Set();
  const doc=new EventTarget();
  doc.hidden=false;
  const registrar=globalThis.addEventListener, retirar=globalThis.removeEventListener;
  globalThis.document=doc;
  globalThis.addEventListener=doc.addEventListener.bind(doc);
  globalThis.removeEventListener=doc.removeEventListener.bind(doc);
  t.mock.method(globalThis,'setInterval',fn=>{
    assert.equal(tareas.size,0);
    pulso=fn;
    tareas.add(fn);
    return fn;
  });
  t.mock.method(globalThis,'clearInterval',fn=>tareas.delete(fn));
  t.mock.method(performance,'now',()=>ahora);
  t.after(()=>{
    delete globalThis.document;
    if (registrar) globalThis.addEventListener=registrar; else delete globalThis.addEventListener;
    if (retirar) globalThis.removeEventListener=retirar; else delete globalThis.removeEventListener;
  });
  const cambios=control();
  const sim={
    listo:true, auto:false, pue:{est:{activo:false}}, mover:cambios.mover,
    movil:{on:false,dir:{activo:true,puerto:{},tick(){envios++;}}}
  };
  const avanzar=conectarReloj(sim,0,cambios);
  avanzar(ahora=25);
  assert.equal(tareas.size,0);
  sim.movil.on=true;
  avanzar(ahora=50);
  assert.equal(tareas.size,1);
  ahora=78;
  pulso();
  assert.equal(envios,2);
  sim.auto=true;
  ahora=103;
  pulso();
  assert.equal(tareas.size,0);
  avanzar(ahora=115);
  assert.equal(tareas.size,0);
  sim.auto=false;sim.pue.est.activo=true;
  avanzar(ahora=130);
  assert.equal(tareas.size,0);
  sim.pue.est.activo=false;
  avanzar(ahora=148);
  assert.equal(tareas.size,1);
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(tareas.size,0);
  const a=cambios.medir();
  avanzar(ahora=800);
  ahora=50000;
  doc.hidden=false;
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(cambios.medir(),a);
  avanzar(ahora=50010);
  assert.ok(Math.abs(cambios.medir().tiempo-a.tiempo-.01)<1e-8);
  assert.equal(tareas.size,1);
  avanzar(ahora=50050,true);
  assert.equal(tareas.size,0);
  avanzar.cerrar();
  assert.equal(tareas.size,0);
});

test('un cuadro lento reparte sus doce pasos sin cambiar la física acumulada', () => {
  for (const limite of [100,242,335]) {
    const esperada=control(), real=control();
    const reloj=crearReloj(0,real.mover,()=>{},real,limite);
    let tiempo=0, pulso=9, semilla=81017;
    const azar=()=>((semilla=(Math.imul(1664525,semilla)+1013904223)>>>0)/2**32);
    for(let i=0;i<32000;i++) {
      const dt=i%241===0 ? 2050 : i%187<74 ? azar()*35+6 : 21+azar()*600;
      const t=tiempo+dt;
      while(pulso<t) {
        reloj.pulso(pulso);
        assert.ok(real.medir().tiempo<=esperada.medir().tiempo+Math.min(.1,(pulso-tiempo)/1000)+1e-7);
        pulso+=6+azar()*10;
      }
      reloj.imagen(t);
      esperada.mover(Math.min(.1,dt/1000));
      const a=esperada.medir(), b=real.medir();
      assert.equal(a.pasos,b.pasos);
      assert.ok(Math.abs(a.tiempo-b.tiempo)<1e-7);
      assert.ok(Math.abs(a.acumulado-b.acumulado)<1e-8);
      tiempo=t;
    }
  }
});

test('la recuperación de la cadencia y una pausa descartan los intervalos largos', () => {
  for (const ms of [NaN,99,336,null,Infinity]) assert.throws(()=>crearReloj(0,null,null,null,ms), RangeError);
  const c=control(), reloj=crearReloj(0,c.mover,()=>{},c,335);
  reloj.imagen(350);reloj.imagen(700);
  let base=c.medir().pasos;
  for(let t=709;t<=811;t+=9)reloj.pulso(t);
  assert.equal(c.medir().pasos-base,3);
  reloj.imagen(1050);
  assert.equal(c.medir().pasos-base,12);
  for(const t of [1065,1080,1095])reloj.imagen(t);
  base=c.medir().pasos;
  reloj.pulso(1115);
  assert.equal(c.medir().pasos-base,2);
  reloj.imagen(1450);reloj.imagen(1800);
  reloj.reiniciar(9000);
  base=c.medir().pasos;
  reloj.pulso(9020);
  assert.equal(c.medir().pasos-base,2);
});
