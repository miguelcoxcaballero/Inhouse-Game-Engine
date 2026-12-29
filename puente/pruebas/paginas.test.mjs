import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const codigo = readFileSync(new URL('../directo/aislar.js',import.meta.url),'utf8');

function prueba(ram, bajar) {
  const self = { location:new URL('https://ejemplo.test/puente/directo/publica.js'),
    navigator:{deviceMemory:ram}, addEventListener(){} };
  const exposicion = '\nif (lectura) leerGrupo = lectura;\n' +
    '({ reservaPaginas, primeraLectura, paginas, deGrupo, raiz, limiteGrupos, abriendoGrupos, grupos })';
  return runInNewContext(codigo + exposicion, { self, URL, Uint8Array, lectura:bajar });
}

const lleno = 'f'.repeat(16);
const ceros = '0'.repeat(16);
const pagina = 256 * 1024;
const datos = k => Uint8Array.from({ length:64*8 },(_,j) => (k*151+j*17)%256);

test('solo guarda las páginas señaladas y aún pendientes, sin retener el grupo de origen',()=>{
  const {reservaPaginas} = prueba(4);
  const c = reservaPaginas(['b'+ceros.slice(1),lleno],64,8);
  const t = datos(0);
  assert.equal(c.consultar(0,0,8),null);
  c.retirar(0,t.buffer);
  assert.equal(c.cantidad,2);
  assert.equal(c.consultar(0,0,8),null);
  assert.equal(c.consultar(0,16,24),null);
  assert.equal(c.consultar(0,8,32),null);
  assert.equal(c.cantidad,2);
  const esperado=t.slice(8,16);
  t.fill(0);
  const parte=c.consultar(0,8,16);
  assert.deepEqual(parte,esperado);
  assert.equal(parte.buffer.byteLength,8);
  assert.equal(c.cantidad,1);
  c.soltar(0); c.soltar(0);
  assert.equal(c.cantidad,0);
});

test('una consulta parcial no suelta las páginas de los extremos ni altera sus bytes',()=>{
  const {reservaPaginas}=prueba();
  const c=reservaPaginas([lleno,lleno],128,8), t=datos(1);
  c.retirar(1,t.buffer);
  assert.deepEqual(c.consultar(1,1,25),t.slice(1,25));
  assert.equal(c.cantidad,62);
  assert.deepEqual(c.consultar(1,3,7),t.slice(3,7));
  assert.deepEqual(c.consultar(1,24,32),t.slice(24,32));
  assert.equal(c.consultar(1,23,26),null);
  assert.equal(c.cantidad,61);
  c.retirar(1,t.buffer);
  assert.equal(c.cantidad,61);
  assert.deepEqual(c.consultar(1,0,8),t.slice(0,8));
  assert.deepEqual(c.consultar(1,32,512),t.slice(32));
  assert.equal(c.cantidad,0);
});

test('al superar el tope sale la reserva menos reciente y un fallo siempre permite releer',()=>{
  const {reservaPaginas}=prueba(16);
  const c=reservaPaginas([lleno,lleno,lleno,ceros],128,8);
  for (const g of [0,1]) c.retirar(g,datos(g).buffer);
  assert.equal(c.cantidad,128);
  assert.deepEqual(c.consultar(0,48,56),datos(0).slice(48,56));
  c.retirar(2,datos(2).buffer);
  assert.equal(c.cantidad,127);
  assert.equal(c.consultar(1,0,8),null);
  assert.deepEqual(c.consultar(0,120,128),datos(0).slice(120,128));
  assert.equal(c.cantidad,126);
  c.retirar(3,datos(3).buffer);
  c.retirar(4,datos(4).buffer);
  c.retirar(1,datos(1).buffer.slice(0,32));
  assert.equal(c.cantidad,126);
});

test('un nuevo arranque vuelve a reservar páginas que ya se entregaron en la visita anterior',()=>{
  const {reservaPaginas}=prueba(4);
  const c=reservaPaginas([lleno,lleno],128,8);
  for (const g of [0,1]) c.consultar(g,0,512);
  c.retirar(1,datos(1).buffer);
  assert.equal(c.cantidad,0);
  c.consultar(0,0,8);
  c.retirar(1,datos(1).buffer);
  assert.equal(c.cantidad,64);
});

test('las dos capacidades cubren páginas del sistema sin contar Android ni el APK dos veces',()=>{
  for (const [ram,n] of [[undefined,6],[4,6],[8,6],[16,16]]) {
    const {primeraLectura,limiteGrupos,paginas}=prueba(ram);
    assert.equal(limiteGrupos,n);
    assert.equal(primeraLectura.length,122);
    assert.ok(primeraLectura.every(c=>/^[a-f0-9]{16}$/.test(c)));
    assert.equal(paginas.cantidad,0);
  }
});

test('comparación de 10.000 accesos aleatorios con lecturas directas, incluidas las ausencias',()=>{
  const {reservaPaginas}=prueba(4);
  let estado=625710;
  const azar=n=>{estado=(Math.imul(1664525,estado)+1013904223)>>>0;return Math.floor(estado/4294967296*n);};
  const máscaras=Array.from({length:24},()=>Array.from({length:16},()=>azar(16).toString(16)).join(''));
  const r=reservaPaginas(máscaras,172,8);
  const base=máscaras.map((_,g)=>datos(g));
  let aciertos=0,ausentes=0;
  for(let k=0;k<10000;k++) {
    const g=azar(24);
    if(k%67===0) r.consultar(0,0,8);
    if(k%7===0)r.soltar(g);
    if(k%4===0)r.retirar(g,base[g].buffer);
    const a=azar(512), b=Math.min(512,a+1+azar(25));
    const dato=r.consultar(g,a,b);
    if(dato) {
      assert.deepEqual(dato,base[g].slice(a,b));
      aciertos++;
    } else {
      r.retirar(g,base[g].buffer);
      ausentes++;
    }
    assert.ok(r.cantidad>=0 && r.cantidad<=172);
  }
  assert.ok(aciertos>100 && ausentes>100);
});

test('al fallar una lectura pendiente, el siguiente intento verifica y comparte de nuevo', async()=>{
  const contadores=new Map();
  const lector=async g=>{
    const n=(contadores.get(g)||0)+1;
    contadores.set(g,n);
    if(g===1 && n===1)throw Error('Fallo de prueba');
    const b=new Uint8Array(64*pagina);
    for(let i=0;i<64;i++)b.fill(64*g+i,i*pagina,(i+1)*pagina);
    return b.buffer;
  };
  const {deGrupo,raiz,abriendoGrupos,grupos,paginas,primeraLectura}=prueba(4,lector);
  const indice={sha:raiz, paso:8*pagina, bloques:Array(80).fill('con datos')};
  const parte=(g,k,offset=0,hasta=pagina)=>deGrupo(g*8+(k>>3),indice,()=>{},(k%8)*pagina+offset,(k%8)*pagina+hasta);
  const fallos=await Promise.allSettled([parte(1,0),parte(1,6)]);
  assert.ok(fallos.every(r=>r.status==='rejected' && r.reason.message==='Fallo de prueba'));
  assert.equal(contadores.get(1),1);
  assert.equal(abriendoGrupos.size,0);
  assert.equal(grupos.size,0);
  const [a,b]=await Promise.all([parte(1,0),parte(1,6,9,110)]);
  assert.equal(a.length,pagina);
  assert.ok(a.every(x=>x===64));
  assert.equal(b.length,101);
  assert.ok(b.every(x=>x===70));
  for (let g of [2,3])await parte(g,5);
  assert.equal(grupos.size,2);
  assert.equal(grupos.has(1),false);
  assert.ok(paginas.cantidad>0 && paginas.cantidad<=256);
  const k=Array.from({length:63},(_,i)=>i+1).find(p=>parseInt(primeraLectura[1][p>>2],16)&(1<<(p&3)));
  assert.ok(k!==undefined);
  assert.ok((await parte(1,k)).every(x=>x===64+k));
  assert.equal(contadores.get(1),2);
  assert.ok((await parte(1,k)).every(x=>x===64+k));
  assert.equal(contadores.get(1),3);
});
