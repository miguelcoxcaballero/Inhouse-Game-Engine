import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { setImmediate } from 'node:timers/promises';
import { medirEspera } from '../directo/espera.mjs';

const graficos = { k:'fase', texto:'Iniciando la aceleración gráfica' };
const encendiendo = { k:'fase', texto:'Encendiendo Android' };
const pulso = { k:'medida' };

test('ofrece volver tras 90 s sin contador y retira el aviso si responde', () => {
  const leer = medirEspera(0);
  assert.equal(leer(0,graficos),false);
  for (let t=1000;t<90000;t+=1000) assert.equal(leer(t),false);
  assert.equal(leer(90000),true);
  assert.equal(leer(92000,pulso),false);
  assert.equal(leer(93000,{k:'fase',texto:'Arrancando Android'}),false);
  for (let i=94;i<700;i++) assert.equal(leer(i*1000, pulso),false);
  assert.equal(leer(700000,{k:'fase',texto:'Preparando el teléfono'}),false);
  for (let i=701;i<900;i++) assert.equal(leer(i*1000),false);
});

test('solo limita el tiempo total de la fase de gráficos, no la carga normal', () => {
  const leer = medirEspera(0);
  leer(0,encendiendo);
  for (let i=1;i<200;i++) assert.equal(leer(i*1000,pulso),false);
  leer(200000,graficos);
  for (let i=201;i<380;i++) assert.equal(leer(i*1000,pulso),false);
  assert.equal(leer(380000,pulso),true);
  for (const k of ['fallo','apagado','instalado','actividad']) {
    const medir = medirEspera(0);
    medir(0,graficos);
    medir(1000,{k});
    for (let i=2;i<200;i++) assert.equal(medir(i*1000),false);
  }
});

test('detecta el contador detenido al arrancar incluso tras presentar una imagen', () => {
  const leer = medirEspera(0);
  leer(0, {k:'fase',texto:'Arrancando Android'});
  for (let i=1;i<=88;i++) assert.equal(leer(i*1000),false);
  assert.equal(leer(89000,{k:'pantalla'}),false);
  for (let i=90;i<179;i++) assert.equal(leer(i*1000),false);
  assert.equal(leer(179000),true);
  assert.equal(leer(180000,pulso),false);
  for (let i=181;i<270;i++) assert.equal(leer(i*1000),false);
  assert.equal(leer(270000),true);
  assert.equal(leer(271000,{k:'fase',texto:'Instalando Waze'}),false);
  for (let i=272;i<480;i++) assert.equal(leer(i*1000),false);
});

test('no contabiliza el tiempo congelado ni el que se pasa en otra pestaña', () => {
  const leer = medirEspera(0);
  leer(0,encendiendo);
  assert.equal(leer(310000),false);
  for (let i=311;i<650;i++) assert.equal(leer(i*1000,null,true),false);
  leer(650000);
  for (let i=651;i<740;i++) assert.equal(leer(i*1000),false);
  assert.equal(leer(740000),true);
  assert.equal(leer(741000,graficos),false);
});

// Se ejercitan los módulos reales en Node. Solo se sustituye el SDK de
// Android para poder bloquear o rechazar cada promesa de forma determinista.
let n = 0;
async function telefono(t) {
  const ruta = new URL('../directo/motor.mjs',import.meta.url).href;
  const sdk = 'export const checkSupport=()=>({ok:true}),createKernel=()=>self.kernel.promise,' +
      'VirtualLeController=class{},FakeGattCentral=class{};';
  const registro = registerHooks({
    resolve(nombre,ctx,siguiente) {
      if (ctx.parentURL === ruta && nombre === './assets/web.mjs')
        return {url:'data:text/javascript,'+encodeURIComponent(sdk),shortCircuit:true};
      return siguiente(nombre,ctx);
    }
  });
  const mensajes = [], kernel = Promise.withResolvers(), gpu = Promise.withResolvers();
  const cierre = Promise.withResolvers();
  let paradas = 0, gps = 0;
  const vm = {
    gl:{load:()=>gpu.promise},
    vsock:{listen:()=>({close(){gps++;}})},
    stop(){paradas++;return cierre.promise;}
  };
  globalThis.self = {kernel,postMessage:m=>mensajes.push(m)};
  globalThis.location = { href:'https://example.test/telefono/' };
  t.after(() => {
    registro.deregister();
    delete globalThis.location;
    delete globalThis.self;
  });
  await import('../directo/terminal.mjs?prueba='+ ++n);
  const enviar = (k,m={})=>self.onmessage({data:{k,...m},ports:[]});
  const inicio = enviar('inicio',{canvas:{},gpu:true,ancho:360,integrado:true,disco:'prueba'});
  await setImmediate();
  return {mensajes, kernel, gpu, cierre, vm, inicio, enviar, cuentas:()=>[paradas,gps]};
}

for (const fase of ['creación','gráficos','error de cierre']) {
  test('el móvil espera al kernel antes de confirmar el apagado durante '+fase, {timeout:3000}, async t=>{
    const f = await telefono(t);
    const finales = () => f.mensajes.filter(m=>['apagado','fallo'].includes(m.k));
    if (fase !== 'creación') {
      f.kernel.resolve(f.vm);
      await setImmediate();
      assert.ok(f.mensajes.some(m=>m.texto===graficos.texto));
    }
    const apagando = f.enviar('apagar');
    await setImmediate();
    assert.deepEqual(finales(),[]);
    if (fase === 'creación') f.kernel.resolve(f.vm);
    await setImmediate();
    assert.deepEqual(f.cuentas(),[0,0]);
    assert.ok(f.mensajes.some(m=>m.k==='esperando'));
    // Una excepción simultánea no debe adelantar la notificación de cierre.
    f.gpu.reject(new Error('WebGL no responde'));
    await setImmediate();
    assert.deepEqual(finales(),[]);
    if (fase === 'error de cierre') f.cierre.reject(new Error('No se pudo cerrar el disco'));
    else f.cierre.resolve();
    await Promise.all([f.inicio,apagando,f.enviar('apagar')]);
    assert.deepEqual(f.cuentas(),[1,1]);
    assert.deepEqual(finales(),
      [{k:'fallo',texto:'Android no pudo terminar de arrancar. Vuelve a preparar el teléfono.'}]);
  });
}
