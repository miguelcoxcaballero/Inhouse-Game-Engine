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
