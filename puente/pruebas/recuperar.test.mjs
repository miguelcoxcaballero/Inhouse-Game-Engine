import test from 'node:test';
import assert from 'node:assert/strict';
import { Plano } from '../directo/plano.mjs';
import { Publico } from '../directo/publico.mjs';

function entorno(t, datos) {
  for (const [k,v] of Object.entries(datos)) {
    const anterior = Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value:v});
    t.after(() => {
      if (anterior) Object.defineProperty(globalThis,k,anterior);
      else delete globalThis[k];
    });
  }
}
function banco(t) {
  const vivos = new Set(), planos = [], elementos = {};
  const lienzo = () => ({
    clientWidth:236, clientHeight:571, enviado:false,
    transferControlToOffscreen() {
      if (this.enviado) throw new Error('transferencia duplicada');
      this.enviado = true;
      return {};
    },
    cloneNode:()=>lienzo(),
    replaceWith(nuevo) { assert.notEqual(this,nuevo); },
  });
  const canvas = lienzo();
  class Dibujo {
    constructor(url) {
      this.url=String(url);
      this.envios=[];
      planos.push(this);
    }
    terminate(){ this.parado=true; }
    postMessage(m){ if (!m.lienzo) this.envios.push(m); }
  }
  class Observador {
    observe(n){ vivos.add(n); }
    unobserve(n){ vivos.delete(n); }
  }
  const raiz = {
    querySelector:()=>canvas,
    getElementById:n=>elementos[n]??={hidden:true,lastElementChild:{style:{}}},
  };
  const sim={coche:{x:1,z:0},t:42};
  entorno(t,{Worker:Dibujo,ResizeObserver:Observador,document:{hidden:false},
    sim,devicePixelRatio:1,setInterval:()=>1,clearInterval:()=>{}});
  const plano = new Plano(raiz,()=>({lat:39,lon:-1,rumbo:0,vel:5,alt:0}));
  plano.mostrar(true);
  return {plano,planos,elementos,vivos,sim};
}

test('un corte del GPS renueva un único lienzo y descarta las respuestas antiguas',t=>{
  const {plano,planos,vivos,sim}=banco(t);
  const primero=planos[0];
  primero.onerror({});
  assert.equal(primero.parado,true);
  assert.equal(planos.length,2);
  assert.notEqual(primero.url,planos[1].url);
  assert.deepEqual([...vivos],[plano.lienzo]);
  sim.coche.x=12;
  plano.actualizar(plano.ahora+30);
  assert.equal(planos[1].envios.at(-1).x,12);
  assert.ok(planos[1].envios.at(-1).base);
  primero.onmessage({data:{dibujado:true}});
  assert.equal(plano.pendiente,true);
  assert.equal(plano.cambios,0);
  planos[1].onmessage({data:{dibujado:true}});
  assert.equal(plano.pendiente,false);
  assert.equal(plano.cambios,1);
});

test('dos errores paran los intentos hasta que lo pida el conductor',t=>{
  const {plano,planos,elementos}=banco(t);
  planos[0].onmessageerror({});
  planos[1].onerror({});
  assert.equal(elementos.falloPlano.hidden,false);
  plano.mostrar(false);
  plano.mostrar(true);
  plano.actualizar(plano.ahora+200);
  assert.equal(elementos.vel.textContent,'18');
  assert.equal(planos.length,2);
  elementos.reponerPlano.onclick();
  elementos.reponerPlano.onclick();
  assert.equal(elementos.falloPlano.hidden,true);
  assert.equal(planos.length,3);
  assert.equal(new Set(planos.map(p=>p.url)).size,3);
});

test('si deja de contestar, el GPS espera 25 s y respeta el cierre del panel',t=>{
  const {plano,planos}=banco(t);
  plano.ahora=0;
  plano.actualizar(30);
  plano.actualizar(plano.ahora+24990);
  assert.equal(planos.length,1);
  plano.actualizar(plano.ahora+25001);
  assert.equal(planos.length,2);
  planos[1].onmessage({data:{dibujado:true}});
  plano.mostrar(false);
  planos[1].onerror({});
  assert.equal(planos.length,2);
  plano.mostrar(true);
  assert.equal(planos.length,3);
});

test('el aviso de un intento antiguo no tapa el móvil recuperado',t=>{
  const elementos={retry:{},aviso:{}};
  const panel=Object.assign(Object.create(Publico.prototype),{
    $:id=>elementos[id],informar:()=>{},
  });
  entorno(t,{setTimeout:(_,ms)=>{assert.equal(ms,25000);return 1;}});
  const a=panel.esperar();
  assert.equal(elementos.retry.hidden,true);
  a.fallo();
  assert.equal(elementos.retry.hidden,false);
  panel.esperar();
  a.fallo();
  assert.equal(elementos.retry.hidden,true);
  assert.equal(panel.estado[0],'Preparando');
});
