import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {entradaWaze, PrimeraInstalacion} from '../directo/pendiente.mjs';

test('la portada distingue una versión confirmada, un paquete y un disco vacío', () => {
  assert.equal(entradaWaze(null,null,false).boton,'Cargar Waze');
  assert.equal(entradaWaze(null,null,true).boton,'Comprobar teléfono');
  for (const disco of [false,true]) assert.equal(entradaWaze(null,'copia',disco).boton,'Continuar instalación');
  assert.deepEqual(entradaWaze('1030763','copia',true),
    {boton:'Abrir Waze',detalle:'Waze guardado · Versión 1030763'});
});

test('la falta de reserva conserva el archivo solo para esta sesión', async () => {
  const copia = new PrimeraInstalacion(), a = new Blob(['archivo']);
  assert.equal(await copia.preparar(a,null,false),a);
  assert.equal(copia.reanudar,false);
  assert.equal(copia.id,null);
  assert.equal(await copia.preparar(null,null,false),null);
  assert.equal(await copia.preparar(a,'1030763',true),a);
  assert.equal(copia.id,null);
  copia.id = 'caducada';
  await assert.rejects(copia.preparar(null,null,true), /Elige el paquete otra vez/);
  assert.equal(copia.id,null);
});

test('el arranque verifica el paquete antes de reinstalar y espera al disco', {timeout:5000}, async t=>{
  // Prueba del contrato con el gestor de paquetes. Sin imagen de Android.
  const motor = new URL('../directo/motor.mjs',import.meta.url).href;
  const modulos = new Map([
    ['./assets/web.mjs', 'export const checkSupport=()=>({ok:true}),createKernel=op=>{op.onOutput("");return {stop(){}}},VirtualLeController=class{},FakeGattCentral=class{};'],
    ['../navegador/serie.mjs', 'export const serie=()=>({unir:()=>self.shell,salida(){}});'],
    ['../navegador/instalacion.mjs','export const instalar=()=>self.instalar(),abrirWaze=()=>self.abrir();'],
    ['../navegador/paquete.mjs','export const leerPaquete=()=>self.leer();'],
    ['../navegador/entrada.mjs','export const controles=()=>({despertar(){}}),conectarGPS=()=>({cerrar(){}}),diagnosticoGPS=()=>{},lineaGPS=()=>{};'],
    ['./cuadros.mjs','export const dibujar=()=>()=>{};'],
  ]);
  const registro = registerHooks({
    resolve(nombre,ctx,siguiente) {
      if (ctx.parentURL === motor && modulos.has(nombre))
        return {url:'data:text/javascript,'+encodeURIComponent(modulos.get(nombre)),shortCircuit:true};
      return siguiente(nombre,ctx);
    }
  });
  const pausa = globalThis.setTimeout;
  globalThis.setTimeout = (fn,ms,...a)=>pausa(fn,ms===4000?0:ms,...a);
  globalThis.location = {href:'https://example.test/prueba/'};
  t.after(()=>{
    globalThis.setTimeout = pausa;
    registro.deregister();
    delete globalThis.self;
    delete globalThis.location;
  });
  for (const caso of [
    {hay:true, archivo:true, reanudar:true, secuencia:['consulta','sync','confirmar','abrir']},
    {hay:false, archivo:true, reanudar:true, secuencia:['consulta','leer','instalar','consulta','sync','confirmar','abrir']},
    {hay:true, archivo:true, reanudar:false, secuencia:['leer','instalar','consulta','sync','confirmar','abrir']},
    {hay:true, archivo:false, reanudar:false, secuencia:['consulta','sync','confirmar','abrir']},
    {hay:false, archivo:false, reanudar:false, secuencia:['consulta','falta']},
  ]) {
    const historial=[];
    let hay=caso.hay;
    globalThis.self={
      async shell(orden) {
        if (orden.startsWith('id -u')) return '2000\n1\nRADIO_LISTA';
        if (orden.startsWith('getprop ro.build')) return '16\narm64-v8a';
        if (orden.startsWith('cmd package list')) {
          historial.push('consulta');
          return hay ? 'package:com.waze versionCode:1030763' : '';
        }
        if (orden==='sync') historial.push('sync');
        return '';
      },
      leer(){ historial.push('leer'); },
      instalar(){ hay=true; historial.push('instalar'); },
      abrir(){ historial.push('abrir'); },
      postMessage(m) {
        if (m.k==='falta') historial.push('falta');
        if (m.k==='fallo') historial.push('fallo');
        if (m.k==='instalado') {
          assert.equal(m.nueva,caso.secuencia.includes('instalar'));
          assert.equal(m.version,'1030763');
          assert.equal(m.guardado,true);
          historial.push('confirmar');
        }
      },
    };
    await import('../directo/terminal.mjs?pendiente='+JSON.stringify([caso.archivo,caso.hay,caso.reanudar]));
    const entrada = {k:'inicio', integrado:true,gpu:false,ancho:360,disco:'prueba',canvas:{},
       archivo:caso.archivo ? new Blob(['archivo']) : null, reanudar:caso.reanudar};
    await self.onmessage({data:entrada,ports:[]});
    try { assert.deepEqual(historial,caso.secuencia); }
    finally { await self.onmessage({data:{k:'apagar'},ports:[]}); }
  }
});
