import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPrioridad } from '../directo/prioridad.mjs';

function caso(n='ANGLE Vulkan SwiftShader Device (Subzero)') {
  const m={activo:true,puerto:{},estado:['Encendiendo Android']};
  const sim={movil:{dir:m},grafica:{n},pue:{est:{activo:false}}};
  const veces=[];
  const pausa=crearPrioridad(sim,si=>veces.push(si));
  return {sim,m,veces,pausa};
}

test('la prueba de gráficos no interrumpe a una GPU física',()=>{
  for (const n of ['NVIDIA GeForce RTX 3070','Intel UHD Graphics 630','AMD Radeon Graphics','']) {
    const {pausa,veces}=caso(n);
    assert.ok(!pausa(0) && !pausa(21000));
    assert.deepEqual(veces,[]);
  }
});

test('en software termina al iniciar Android y no se repite al cambiar el foco',()=>{
  const {m,veces,pausa}=caso();
  assert.ok(pausa(17));
  m.estado[0]='Iniciando la aceleración gráfica';
  assert.ok(pausa(3512));
  m.estado[0]='Arrancando Android';
  assert.ok(!pausa(6903));
  m.estado[0]='Preparando el teléfono';
  assert.ok(!pausa(7800));
  m.estado[0]='Iniciando';
  assert.ok(!pausa(8640));
  m.puerto={};
  assert.ok(pausa(8720));
  pausa.continuar();
  assert.ok(!pausa(8730));
  assert.deepEqual(veces,[true,false,true,false]);
});

test('se limita a veinte segundos y nunca arranca durante el piloto',()=>{
  const {sim,m,veces,pausa}=caso('llvmpipe');
  sim.pue.est.activo=true;
  assert.ok(!pausa(0));
  sim.pue.est.activo=false;
  assert.ok(!pausa(1000));
  sim.auto=true;
  m.puerto={};
  assert.ok(!pausa(2000));
  sim.auto=false;
  assert.ok(!pausa(3000));
  m.puerto={};
  assert.ok(pausa(4000));
  assert.ok(pausa(23999));
  assert.ok(!pausa(24000));
  assert.ok(!pausa(64540));
  assert.deepEqual(veces,[true,false]);
});

test('el mapa, cerrar el móvil o un error cancelan la pausa inmediatamente',()=>{
  for (const cambio of [({m})=>m.gps=true,({m})=>m.activo=false,
    ({m})=>m.puerto=null,({m})=>m.estado=['Error de Android'],({sim})=>sim.auto=true,
    ({sim})=>sim.movil.dir=null]) {
    const q=caso();
    assert.ok(q.pausa(500));
    cambio(q);
    assert.ok(!q.pausa(600));
    assert.deepEqual(q.veces,[true,false]);
  }
});
