import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';

const fuente = readFileSync(new URL('../directo/grupos.js',import.meta.url),'utf8');
const lector = runInNewContext(fuente + '\nlectorDeGrupos;', {
  Response, ReadableStream, DecompressionStream, TransformStream, Uint8Array,
});

function entorno(n, descarga) {
  const trozo = g => Buffer.alloc(512,g);
  const bytes = [0,1,2].map(g => gzipSync(trozo(g)));
  const llamadas=[], avisos=[], comprobados=[];
  const pedir = async nombre => {
    const g=Number(nombre.slice(0,3));
    llamadas.push(nombre);
    return descarga?.(llamadas.length,bytes[g]) ?? new Response(bytes[g]);
  };
  const grupos=bytes.map(p=>p.length);
  const leer = lector({grupos,paso:64},pedir,n*grupos[0]);
  const usar = (g,rechazar=false) => leer(g, async b => {
    comprobados.push(g);
    if (rechazar) throw new Error('Contenido no verificado');
    assert.deepEqual(Buffer.from(b),trozo(g));
    return b;
  },(red,tam) => avisos.push([red,tam]));
  return {usar,llamadas,avisos,comprobados};
}

test('reutiliza la parte comprimida y vuelve a comprobar cada lectura',async()=>{
  const {usar,llamadas,avisos,comprobados} = entorno(2);
  for (const n of [0,1,0,2,0,1]) await usar(n);
  assert.deepEqual(comprobados,[0,1,0,2,0,1]);
  assert.deepEqual(llamadas,['000.gz','001.gz','002.gz','001.gz']);
  assert.deepEqual(avisos.map(a=>a[0]),[true,true,false,true,false,true]);
  assert.ok(avisos.every(a=>a[1]===512));
});

test('dos lectores simultáneos no duplican la descarga aunque no quepa en memoria',async()=>{
  const {usar,llamadas} = entorno(0);
  const [a,b]=await Promise.all([usar(0),usar(0)]);
  assert.equal(a,b);
  assert.deepEqual(llamadas,['000.gz']);
  await usar(0);
  assert.deepEqual(llamadas,['000.gz','000.gz']);
});

test('descarta el contenido rechazado, las descargas truncadas y errores transitorios',async()=>{
  const {usar,llamadas} = entorno(2,(n,b) => {
    if (n===1) return new Response(null,{status:503});
    if (n===2) return new Response(b.slice(0,-1));
    if (n===3) return new Response(Buffer.alloc(b.length));
  });
  await assert.rejects(usar(0),/503/);
  await assert.rejects(usar(0),/incompleto/);
  await assert.rejects(usar(0));
  await assert.rejects(usar(0,true),/no verificado/);
  await usar(0);
  await assert.rejects(usar(0,true),/no verificado/);
  await usar(0);
  assert.equal(llamadas.length,6);
});

test('un índice ajeno al catálogo nunca produce una petición',async()=>{
  const {usar,llamadas}=entorno(2);
  for (const g of [-1,1.3,'0',3,NaN]) await assert.rejects(usar(g),/desconocido/);
  assert.deepEqual(llamadas,[]);
});

test('limita el tamaño descomprimido a ocho bloques por grupo', async()=>{
  const demasiado=gzipSync(Buffer.alloc(513,0));
  const leer=lector({grupos:[demasiado.length],paso:64},async()=>new Response(demasiado));
  await assert.rejects(leer(0,()=>assert.fail('se abrió un grupo excesivo'),()=>{}),/demasiado grande/);
});
