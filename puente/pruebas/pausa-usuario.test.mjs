import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPausa } from '../directo/pausa-usuario.mjs';

function caso() {
  const panel={activo:true, gps:false, estado:['Encendiendo Android']};
  const sim={movil:{dir:panel},pue:{est:{activo:false}}};
  const cambios=[];
  const estado=crearPausa(sim, (v,t)=>cambios.push([v,t]));
  return {panel,sim,cambios,estado};
}

test('la carga nunca detiene la conducción sin pulsar Pausar juego',()=>{
  const {panel,cambios,estado}=caso();
  for (const [i,f] of ['Encendiendo Android','Iniciando la aceleración gráfica',
    'Arrancando Android','Preparando el teléfono','Instalando Waze · 0 %',
    'Instalando Waze · 96 %','Verificando la firma en Android · 100 %','Abriendo Waze'].entries()) {
    panel.estado[0]=f;
    assert.equal(estado(i*100000),false);
  }
  panel.estado[0]='Waze en marcha';
  assert.equal(estado(900000),false);
  assert.deepEqual(cambios,[['oferta',0],['',900000]]);
});

test('la apertura, la desconexión de la red y un fallo no aceleran por sorpresa',()=>{
  for (const fase of ['Waze sin red','Waze en marcha','Error de Android','Guardando']) {
    const {panel,cambios,estado}=caso();
    assert.equal(estado(100),false);
    assert.equal(estado.parar(200),true);
    panel.estado[0]=fase;
    assert.equal(estado(320000),true);
    assert.equal(estado.continuar(320001),false);
    assert.deepEqual(cambios,[['oferta',100],['pausa',200],['',320001]]);
  }
});

test('móvil cerrado, GPS y piloto quedan fuera de esta opción',()=>{
  for (const operar of [x=>x.panel.activo=false,x=>x.panel.gps=true,x=>x.sim.auto=true,
    x=>x.sim.pue.est.activo=true,x=>x.sim.movil.dir=null]) {
    const r=caso();
    operar(r);
    assert.equal(r.estado(0),false);
    assert.equal(r.estado.parar(10),false);
    assert.deepEqual(r.cambios,[]);
    const otro=caso();
    otro.estado.parar(0);
    operar(otro);
    assert.equal(otro.estado(11),false);
    assert.deepEqual(otro.cambios.at(-1),['',11]);
  }
});

test('no insiste si se rechaza la oferta hasta el próximo arranque',()=>{
  const {panel,cambios,estado}=caso();
  estado(0);
  estado.continuar(10);
  assert.equal(estado.parar(13),false);
  panel.estado[0]='Arrancando Android';
  assert.equal(estado(1000),false);
  panel.estado[0]='Instalando Waze · 21 %';
  assert.equal(estado.parar(1200),false);
  panel.estado[0]='Verificando la firma en Android · 100 %';
  assert.equal(estado.parar(1450),false);
  panel.estado[0]='Abriendo Waze';
  assert.equal(estado.parar(1499),false);
  panel.estado[0]='Guardando';
  estado(2000);
  panel.estado[0]='Encendiendo Android';
  estado(2001);
  assert.deepEqual(cambios,[['oferta',0],['',10],['oferta',2001]]);
});

function conPreferencia(fase='Iniciando') {
  const panel={activo:true,gps:false,estado:[fase]};
  const sim={movil:{dir:panel},pue:{est:{activo:false}},coche:{vx:0,vy:0,gas:0}};
  const cambios=[];
  let lecturas=0, guardada=true;
  const estado=crearPausa(sim,(v,t)=>cambios.push([v,t]),()=>{ lecturas++; return guardada; });
  return {sim,panel,cambios,estado,leidas:()=>lecturas,quitar:()=>{ guardada=false; }};
}

test('la preferencia se consulta una vez a coche quieto al empezar y se puede desactivar',()=>{
  for (const inicial of ['Bajando Android','Iniciando','Encendiendo Android',
    'Iniciando la aceleración gráfica','Arrancando Android']) {
    const {estado,panel,cambios,leidas,quitar}=conPreferencia(inicial);
    assert.equal(estado(100),true);
    assert.equal(estado(200),true);
    assert.equal(estado.continuar(250),false);
    panel.estado[0]='Preparando el teléfono';
    assert.equal(estado(300),false);
    assert.equal(leidas(),1);
    panel.estado[0]='Waze sin red';
    estado(400);
    quitar();
    panel.estado[0]='Iniciando';
    assert.equal(estado(500),false);
    assert.equal(leidas(),2);
    assert.deepEqual(cambios,[['pausa',100],['',250],['oferta',500]]);
  }
});

test('la preferencia no interrumpe una maniobra ni actúa al detenerse más tarde',()=>{
  for (const datos of [{vx:8},{vx:-2},{vx:.6},{vy:.61},{vx:.5,vy:.4},{gas:.01},{vx:NaN}]) {
    const {sim,estado,leidas,panel}=conPreferencia();
    Object.assign(sim.coche,datos);
    assert.equal(estado(123),false);
    Object.assign(sim.coche,{vx:0,vy:0,gas:0});
    panel.estado[0]='Arrancando Android';
    assert.equal(estado(234),false);
    assert.equal(leidas(),0);
    assert.equal(estado.parar(235),true);
  }
  for (const key of ['KeyW','KeyS','KeyA','KeyD','Space']) {
    const {sim,estado,leidas}=conPreferencia();
    sim.ent={k:k=>k===key};
    assert.equal(estado(1),false);
    sim.ent=null;
    assert.equal(estado(2),false);
    assert.equal(leidas(),0);
  }
});

test('no interviene al tomar el volante del piloto, volver al móvil o recuperar solo la app',()=>{
  for (const cambiar of [(s,x)=>s.auto=x,(s,x)=>s.pue.est.activo=x,
    (s,x)=>s.movil.dir.activo=!x,(s,x)=>s.movil.dir.gps=x]) {
    const {sim,estado,leidas}=conPreferencia();
    cambiar(sim,true);
    assert.equal(estado(11),false);
    cambiar(sim,false);
    assert.equal(estado(12),false);
    assert.equal(leidas(),0);
  }
  for (const fase of ['Guardado','En el navegador','Abriendo Waze','Volviendo a abrir Waze',
    'Waze en marcha','Waze sin red','Android sin red','Error de Android','Guardando']) {
    const {estado,leidas}=conPreferencia(fase);
    assert.equal(estado(1),false);
    assert.equal(leidas(),0);
  }
});

test('si se eligió la pausa, un error o la llegada de Waze no reanudan la marcha',()=>{
  const {sim,panel,estado,leidas}=conPreferencia();
  sim.coche.vx=.32;
  assert.equal(estado(66),true);
  panel.estado[0]='Error de Android';
  assert.equal(estado(99),true);
  panel.estado[0]='Waze sin red';
  assert.equal(estado(100),true);
  assert.equal(estado.continuar(105),false);
  assert.equal(leidas(),1);
});
