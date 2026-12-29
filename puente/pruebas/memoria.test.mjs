import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const codigo = readFileSync(new URL('../directo/aislar.js',import.meta.url),'utf8');
const URL_BASE = 'https://ejemplo.test/puente/directo/';
const AMPLIO = 16;

function preparar(memoria, opciones={}) {
  const paso=53;
  // El último grupo solo tiene tres partes.
  const bloques=Array.from({ length: 8*(AMPLIO+3)+3 },(_,n)=>
    Buffer.from(Array.from({length:paso},(_,j)=>(n*79+j)%256)));
  const indice={paso,bloques:bloques.map(b=>createHash('sha256').update(b).digest('hex'))};
  const comprimido=(g,fallar=false)=>{
    const datos=Buffer.concat(bloques.slice(8*g,8*g+8));
    if (fallar) datos[datos.length-1]^=1;
    return gzipSync(datos);
  };
  const disco=[],red=[],borrados=[],avisos=[];
  const baseAndroid={
    indice,
    async bajar(n) {
      red.push(n);
      const g=Number(n.slice(0,3));
      return new Blob([comprimido(g)]);
    }
  };
  const cache={
    async match(url) {
      const g=Number(url.slice(-3));
      disco.push(g);
      await opciones.esperar?.(g);
      return new Response(comprimido(g, opciones.fallo===g));
    },
    async delete(url) { borrados.push(Number(url.slice(-3))); }
  };
  const self={baseAndroid,location:new URL('publica.js',URL_BASE),addEventListener(){}};
  if (memoria!==undefined) self.navigator={deviceMemory:memoria};
  const { deGrupo, grupos, abriendoGrupos }=runInNewContext(codigo+'\n({deGrupo, grupos, abriendoGrupos})',
    {self,URL,Headers,Response,Blob,Uint8Array,DecompressionStream,crypto:webcrypto,
     caches:{open:async()=>cache},setTimeout,clearTimeout});
  async function leer(grupo,parte=0) {
    const n=grupo*8+parte;
    const dato=await deGrupo(n,indice,(descargado,bytes)=>avisos.push([descargado,bytes]));
    assert.deepEqual(Buffer.from(dato),bloques[n]);
  }
  return {leer,disco,red,grupos,abriendoGrupos,borrados,avisos,paso};
}

test('la lista crece solo en el perfil con memoria suficiente y expulsa la lectura menos reciente',async()=>{
  for (const [ram,n] of [[undefined,6],[4,6],[8,6],[16,AMPLIO],[32,AMPLIO]]) {
    const {leer,disco,grupos,red,abriendoGrupos}=preparar(ram);
    for(let i=0;i<n;++i) await leer(i);
    await leer(0,7);
    await leer(n);
    assert.equal(grupos.size,n);
    assert.ok(grupos.has(0));
    assert.ok(!grupos.has(1));
    assert.equal(disco.length,n+1);
    await leer(1,2);
    assert.equal(disco.length,n+2);
    assert.equal(abriendoGrupos.size,0);
    assert.deepEqual(red,[]);
  }
});

test('comprobar la primera parte detecta daños en la última del grupo y recupera una sola copia',async()=>{
  const {leer,red,borrados,avisos,paso}=preparar(16,{fallo:2});
  await Promise.all([leer(2),leer(2,7),leer(2,1)]);
  await leer(2,3);
  assert.deepEqual(borrados,[2]);
  assert.deepEqual(red,['002.gz']);
  assert.deepEqual(avisos,[[true,8*paso]]);
});

test('el último grupo parcial respeta el límite real de sus datos',async()=>{
  const {leer,red,avisos,paso}=preparar(16);
  await Promise.all([leer(AMPLIO+3,0),leer(AMPLIO+3,1),leer(AMPLIO+3,2)]);
  assert.deepEqual(avisos,[[false,3*paso]]);
  assert.deepEqual(red,[]);
});

test('una lectura aún en marcha se comparte incluso al salir de la lista de recientes',async()=>{
  for (const ram of [4,16]) {
    const puerta=Promise.withResolvers();
    const {leer,disco,red,abriendoGrupos}=preparar(ram,{esperar:g=>g===0?puerta.promise:null});
    const primera=leer(0);
    for (let i=1;i<=AMPLIO+1;++i) await leer(i);
    assert.equal(abriendoGrupos.size,1);
    const segunda=leer(0,6);
    puerta.resolve();
    await Promise.all([primera,segunda]);
    assert.equal(abriendoGrupos.size,0);
    assert.equal(disco.filter(n=>n===0).length,1);
    assert.deepEqual(red,[]);
  }
});
