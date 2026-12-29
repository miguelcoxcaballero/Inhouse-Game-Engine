import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { setImmediate } from 'node:timers/promises';

let numero = 0;

// Usa las entradas y los mensajes del trabajador de la web. El teléfono
// solo expone las operaciones que ya tiene el motor del simulador.
async function sesion(t, archivo, reanudar = false) {
  const terminal = new URL('../directo/terminal.mjs', import.meta.url).href;
  const inicio = Promise.withResolvers(), cierre = Promise.withResolvers();
  const mensajes = [], llamadas = [];
  let paquete;
  const movil = {
    apagar() { llamadas.push('apagar'); return cierre.promise; },
    paquete(entrada) {
      llamadas.push(entrada ? 'instalar' : 'consultar');
      paquete = Promise.withResolvers();
      return paquete.promise;
    }
  };
  const registro = registerHooks({
    resolve(nombre,ctx,siguiente) {
      if (ctx.parentURL?.startsWith(terminal+'?') && nombre==='./motor.mjs') {
        const motor = 'export function arrancar(m,e){self.eventos=e;return self.inicio.promise}';
        return {url:'data:text/javascript,'+encodeURIComponent(motor),shortCircuit:true};
      }
      return siguiente(nombre,ctx);
    }
  });
  const antes = globalThis.self;
  globalThis.self = { inicio, postMessage:m=>mensajes.push(m.k) };
  t.after(() => {
    registro.deregister();
    if (antes===undefined) delete globalThis.self;
    else globalThis.self=antes;
  });
  await import(terminal+'?cierre='+ ++numero);
  const enviar = k=>self.onmessage({data:{k,archivo,reanudar},ports:[]});
  const carga = enviar('inicio');
  const arrancar = async()=>{ inicio.resolve(movil); await setImmediate(); };
  return { arrancar, enviar, llamadas, mensajes, cierre, carga, paquete:()=>paquete };
}

test('la petición de cierre durante el arranque deja sin instalar el paquete y espera al disco',async t=>{
  const f=await sesion(t,true);
  const fin=f.enviar('apagar');
  await f.enviar('apagar');
  assert.deepEqual(f.mensajes,['esperando']);
  await f.arrancar();
  assert.deepEqual(f.llamadas,['apagar']);
  assert.deepEqual(f.mensajes,['esperando','apagando']);
  f.cierre.resolve();
  await Promise.all([f.carga,fin]);
  assert.deepEqual(f.mensajes,['esperando','apagando','apagado']);
});

test('pedir el cierre en la comprobación evita reinstalar si todavía no se escribió el paquete',async t=>{
  const f=await sesion(t,true,true);
  await f.arrancar();
  const fin=f.enviar('apagar');
  self.eventos.falta();
  f.paquete().resolve();
  await setImmediate();
  assert.deepEqual(f.llamadas,['consultar','apagar']);
  assert.deepEqual(f.mensajes,['esperando','apagando']);
  f.cierre.resolve();
  await Promise.all([f.carga,fin]);
  assert.equal(f.mensajes.at(-1),'apagado');
});

test('la escritura de un paquete en curso termina antes de pedir apagar',async t=>{
  const f=await sesion(t,true);
  await f.arrancar();
  const fin=f.enviar('apagar');
  await setImmediate();
  assert.deepEqual(f.llamadas,['instalar']);
  self.eventos.instalado('1030763',true);
  f.paquete().resolve();
  await setImmediate();
  assert.deepEqual(f.llamadas,['instalar','apagar']);
  assert.deepEqual(f.mensajes,['esperando','instalado','apagando']);
  f.cierre.resolve();
  await Promise.all([f.carga,fin]);
  assert.equal(f.mensajes.at(-1),'apagado');
});

test('el fallo de cierre no se presenta como un disco guardado',async t=>{
  const f=await sesion(t,false);
  await f.arrancar();
  f.paquete().resolve();
  await f.carga;
  const fin=f.enviar('apagar');
  f.cierre.reject(new Error('Disco sin confirmar'));
  await fin;
  assert.deepEqual(f.llamadas,['consultar','apagar']);
  assert.deepEqual(f.mensajes,['apagando','fallo']);
});
