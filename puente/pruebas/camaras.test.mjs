import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinarCamaras,graficaPorSoftware} from '../directo/camaras.mjs';

function banco(t,{panel=true}={}) {
  const antes = [globalThis.document,globalThis.addEventListener,globalThis.removeEventListener];
  const doc = new EventTarget();
  doc.hidden = false;
  globalThis.document=doc;
  globalThis.addEventListener=doc.addEventListener.bind(doc);
  globalThis.removeEventListener=doc.removeEventListener.bind(doc);
  t.after(() => {
    turno.cerrar();
    for(const [i,n] of ['document','addEventListener','removeEventListener'].entries()){
      if(antes[i])globalThis[n]=antes[i];
      else delete globalThis[n];
    }
  });
  const tareas=new Map(),registradas=new Set();
  let n=0,id=0,hora=0,dibujos=0,esperas=0,lavados=0;
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{
    assert.ok(ms>=0 && ms<=285);assert.equal(tareas.size,0);
    tareas.set(id,{fn,cuando:hora+ms});
    return id++;
  });
  t.mock.method(globalThis,'clearTimeout',i=>{tareas.delete(i);});
  t.mock.method(performance,'now',()=>hora);
  const gl={
    SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,WAIT_FAILED:3,CONDITION_SATISFIED:4,
    estado:2,
    fenceSync(tipo,flags) {
      assert.equal(registradas.size,0);assert.equal(tipo,1);assert.equal(flags,0);
      registradas.add(++n);
      return n;
    },
    clientWaitSync(marca,flags,tiempo) {
      assert.equal(flags,0);assert.equal(tiempo,0);assert.ok(registradas.has(marca));
      return gl.estado;
    },
    deleteSync(marca){assert.ok(registradas.delete(marca));},
    flush(){lavados++;}
  };
  const s={grafica:{n:'ANGLE Mesa llvmpipe'},render:{backend:{gl}},listo:true,auto:false,
    movil:{on:true,dir:{activo:true,puerto:{}}},pue:{est:{activo:false}}};
  const actualizar=()=>dibujos++, tablero=()=>esperas++;
  const turno=coordinarCamaras(s,actualizar,panel?{tablero}:{});
  const llamar=t=>{hora=t;turno();};
  const entregar=()=>{
    for(const [n,{fn,cuando}] of [...tareas]){
      if (cuando>hora) continue;
      tareas.delete(n);
      fn();
    }
  };
  const ver=()=>[dibujos,esperas,tareas.size,registradas.size,lavados];
  return {s,doc,turno,llamar,entregar,ver,gl};
}

test('la prueba solo afecta a los motores WebGL de software',()=>{
  const s={render:{backend:{gl:{}}},grafica:{n:'NVIDIA GeForce RTX 3070'}};
  assert.equal(graficaPorSoftware(s),false);
  assert.equal(coordinarCamaras(s,()=>{}),null);
  s.grafica.n='ANGLE (SwiftShader Device)';
  assert.equal(graficaPorSoftware(s),true);
  assert.equal(coordinarCamaras(s,()=>{}),null);
  s.render.backend.isWebGPUBackend=true;
  assert.equal(graficaPorSoftware(s),false);
  assert.equal(graficaPorSoftware({}),false);
});

test('la marca no bloquea la lectura y solo admite una tarea y un refresco del tablero',t=>{
  const {llamar,entregar,ver,gl,turno}=banco(t);
  llamar(1); llamar(2);
  assert.deepEqual(ver(),[0,0,1,0,0]);
  entregar();llamar(70);llamar(150);
  assert.deepEqual(ver(),[1,0,1,1,1]);
  llamar(168);entregar();llamar(210);entregar();llamar(315);entregar();
  assert.deepEqual(ver(),[1,1,0,1,1]);
  gl.estado=gl.CONDITION_SATISFIED;
  llamar(454);
  assert.deepEqual(ver(),[1,1,1,0,1]);
  entregar();
  assert.deepEqual(ver(),[2,1,1,1,2]);
  turno.cerrar();turno.cerrar();llamar(610);
  assert.deepEqual(ver(),[2,1,0,0,2]);
});

test('una marca perdida caduca y el error de WebGL devuelve el control al juego',t=>{
  const {llamar,entregar,ver,gl}=banco(t,{panel:false});
  llamar(0);entregar();llamar(175);llamar(1199);
  assert.deepEqual(ver(),[1,0,0,1,1]);
  llamar(1200);entregar();
  assert.deepEqual(ver(),[2,0,0,1,2]);
  gl.estado=gl.WAIT_FAILED;
  llamar(1220);entregar();llamar(1250);
  assert.deepEqual(ver(),[4,0,0,0,2]);
});

test('piloto, móvil cerrado, pestaña oculta y descarga cancelan los pendientes',t=>{
  const {s,doc,llamar,entregar,ver,turno}=banco(t);
  llamar(0);
  s.auto=true;llamar(45);entregar();
  assert.deepEqual(ver(),[1,0,0,0,0]);
  s.auto=false;s.pue.est.activo=true;llamar(50);
  s.pue.est.activo=false;s.movil.on=false;llamar(58);
  s.movil.on=true;s.movil.dir.puerto=null;llamar(62);
  assert.deepEqual(ver(),[4,0,0,0,0]);
  s.movil.dir.gps=true;llamar(70);entregar();
  assert.deepEqual(ver(),[5,0,1,1,1]);
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(ver(),[5,0,0,0,1]);
  doc.hidden=false;
  llamar(90);doc.dispatchEvent(new Event('pagehide'));
  entregar();
  assert.deepEqual(ver(),[5,0,0,0,1]);
  llamar(100);turno.cerrar();entregar();
  assert.deepEqual(ver(),[5,0,0,0,1]);
});

test('sin lecturas pendientes dibuja ya y con una lectura le deja terminar primero',t=>{
  const {s,llamar,entregar,ver,gl}=banco(t,{panel:false});
  s.pue.ocup={del:false,tras:false};
  llamar(11);
  assert.deepEqual(ver(),[1,0,0,1,1]);
  gl.estado=gl.CONDITION_SATISFIED;
  s.pue.ocup.tras=true;
  llamar(80);llamar(81);
  assert.deepEqual(ver(),[1,0,1,0,1]);
  entregar();
  assert.deepEqual(ver(),[2,0,0,1,2]);
  s.pue.ocup.del=true;s.pue.ocup.tras=false;
  llamar(136);
  assert.deepEqual(ver(),[2,0,1,0,2]);
});
