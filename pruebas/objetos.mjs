import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { escalaObjetos, nivelCompleto } from '../src/mundo/detalle.js';

const lib = new URL('../lib/', import.meta.url).href;
const mapa = { three: 'three.webgpu.js', 'three/webgpu': 'three.webgpu.js', 'three/tsl': 'three.tsl.js' };
register('data:text/javascript,' + encodeURIComponent(`
  const M = ${JSON.stringify(mapa)}, B = ${JSON.stringify(lib)};
  export const resolve = (s,c,n) => {
    const u = M[s] ? B+M[s] : s.startsWith('three/addons/') ? B+'addons/'+s.slice(13) : null;
    return u ? {url:u,shortCircuit:true} : n(s,c);
  };`));

const { Objetos } = await import('../src/mundo/objetos.js');
const T = await import('three');
const origen = { x: 0, y: 0, z: 0 };
const pon = (o,k,v) => { o[k] = v; };
const modelos = [[[0, 4], [4, 2]], [[8, 2]], [[10, 1]]];
function calle() {
  const o = new Objetos(new T.Scene(), { lod: 1 });
  o.listo = true;
  o.mS = o.mH = new T.MeshBasicNodeMaterial();
  o.piezas.poste = { n: modelos, k: 1, r: 1, cy: .5, alto: 1, ancho: 1, hoja: false, ch: .4 };
  return o;
}

test('la escala cambia al avanzar y se mantiene con pequeñas variaciones de carga', () => {
  let k = .8;
  for (let i = 0; i < 80; i++) k = escalaObjetos(k, i % 2 ? 850000 : 400000, 620000, 0);
  assert.equal(k, .8);
  assert.equal(escalaObjetos(k, 615000, 620000, 3), k);
  assert.equal(escalaObjetos(k, 640000, 620000, 3), k);
  for (let i = 0; i < 50; i++) k = escalaObjetos(k, 850000, 620000, 3);
  assert.equal(k, .45);
  for (let i = 0; i < 50; i++) k = escalaObjetos(k, 350000, 620000, 3);
  assert.equal(k, 1);
});

test('la llegada de cien zonas distantes no cambia de malla ni altera los obstáculos cercanos', () => {
  const o = calle();
  const L = Array.from({ length: 210 }, (_,i) => ({ p: 'poste', x: .25+i, y: 0, z: 0 }));
  o.siembra('base', L);
  o.actualizar(origen);
  const g = o.malla('vista'), antes = [...o.gr[0]], n = o.n;
  for (let i = 0; i < 100; i++) {
    g[0].geometry.instanceCount = i % 8 < 3 ? 24000 : 8500;
    g[1].geometry.instanceCount = i % 8 < 3 ? 8000 : 4700;
    o.siembra('lejana'+i, [{ x: 800+i, y: 0, z: 0, p: 'poste' }]);
    o.actualizar(origen);
    assert.deepEqual(o.gr[0], antes);
    assert.equal(o.n, n);
    assert.equal(o.duros.length, 14);
    assert.ok(o.duros.every((p,i) => p === L[i]));
    assert.equal(o.kd, 1);
  }
  o.actualizar({ x: -250, y: 0, z: 100 }, 250, -100);
  assert.equal(o.kd, 1);
  assert.equal(o.O.image.data[0], -249.75);
  assert.equal(o.O.image.data[2], 100);
  g[0].geometry.instanceCount = 24000;
  for (let i = 1; i <= 5; i++) {
    o.siembra('otro', []);
    o.actualizar({x:i/2,y:0,z:0});
    assert.equal(o.kd, i === 5 ? .94 : 1);
  }
});

test('con pocos huecos se elige el nivel más detallado que cabe entero', () => {
  assert.deepEqual([0,1,2,3,4,5,6].map(n => nivelCompleto(modelos,0,n)), [3,2,1,1,1,1,0]);
  assert.equal(nivelCompleto(modelos,1,6),1);
  assert.equal(nivelCompleto(modelos,2,8),2);
  const o = calle();
  o.siembra('base', [{p:'poste',x:0,y:0,z:1},{p:'poste',x:0,y:0,z:3}]);
  o.actualizar(origen);
  const m = o.malla('vista')[0], a = m.geometry.attributes.aO;
  a.array = new Float32Array(2*9);
  a.count = 9;
  o.pasada('vista',()=>true,0,pon);
  const ids = [...a.array].filter((q,i) => i%2 && i<m.geometry.instanceCount*2);
  assert.deepEqual(ids, [0,1,2,3,4,5,8,9]);
  assert.equal(m.geometry.instanceCount,8);
});

test('los cambios pequeños de posición no hacen saltar el nivel en el borde de una pieza', () => {
  const o = calle();
  o.siembra('base', [{p:'poste',x:12.9,y:0,z:0}]);
  o.actualizar(origen);
  assert.equal(o.gr[0][2],0);
  for (let i = 0; i < 60; i++) {
    o.siembra('carga', []);
    o.actualizar({x:i%2 ? -.4 : .4, y:0, z:0});
    assert.equal(o.gr[0][2],0);
  }
  o.actualizar({x:-60,y:0,z:0});
  assert.equal(o.gr[0][2],2);
  o.actualizar({x:-300,y:0,z:0});
  assert.equal(o.n,0);
  o.actualizar({x:-210,y:0,z:0});
  assert.equal(o.n,0);
  o.actualizar({x:-162,y:0,z:0});
  assert.equal(o.n,1);
  assert.equal(o.gr[0][2],2);
  o.actualizar({x:-29,y:0,z:0});
  assert.equal(o.gr[0][2],1);
  o.actualizar(origen);
  assert.equal(o.n,1);
  assert.equal(o.gr[0][2],0);
});

const { Siembra, sitioMapa } = await import('../src/mundo/siembra.js');

function borde(o, tesela = (x, z) => [x >= 0 ? 0 : -1, 0]) {
  const suelo = { puesto: true, falta: 0 };
  const espera = { puesto: false, falta: 2, obj: [['poste', -12, 0, 0, 0]] };
  const zonas = new Map([['0_0', suelo], ['-1_0', espera]]);
  const P = { aLL: () => [39.47, -.37], tesela };
  const base = { P, L: 1900 };
  const red = { sup: { dibujo: () => 0, G: { en: () => [] } } };
  const sitio = sitioMapa({ zonas, base, red }, o);
  const s = new Siembra(o, sitio, () => .5);
  const visitas = new Map(), casilla = s.casilla;
  s.casilla = function(i,j) {
    const k = i+'_'+j;
    visitas.set(k, (visitas.get(k)||0)+1);
    return casilla.call(this,i,j);
  };
  return { s, espera, visitas, zonas };
}

test('la calle se completa al llegar el suelo, incluso si el coche está parado', () => {
  const o = calle(), { s, espera, visitas } = borde(o);
  s.paso(0,0,0,200);
  assert.equal(s.cola.length,0);
  assert.equal(s.H.size,82);
  assert.equal(visitas.size,149);
  assert.equal(o.zonas.size,0);
  for (let k=0; k<50; k++) s.paso(0,0,0,200);
  assert.ok([...visitas.values()].every(n=>n===1));
  espera.puesto = true;
  espera.falta = 1;
  for (let k=0; k<60; k++) s.paso(0,0,0,200);
  assert.equal(o.zonas.size,0);
  assert.equal(s.H.size,82);
  espera.falta = 0;
  s.paso(0,0,0,1);
  assert.equal(o.zonas.size,1);
  assert.equal(s.H.size,83);
  assert.ok(s.H.has('c-1_0'));
  assert.equal(s.cola.length,66);
  s.paso(0,0,0,200);
  assert.equal(s.H.size,149);
  assert.equal(s.cola.length,0);
  for (const [k,v] of visitas) assert.equal(v,k.startsWith('-')?2:1);
  for (let k=0; k<60; k++) s.paso(0,0,0,200);
  assert.equal(o.zonas.size,1);
  assert.equal([...visitas.values()].reduce((a,b)=>a+b),216);
});

test('la llegada de una tesela que quedó atrás no repite la zona actual', () => {
  const o = calle(), { s, espera, visitas } = borde(o);
  s.paso(0,0,0,200);
  s.paso(600,0,0,200);
  assert.equal(s.H.size,149);
  assert.equal(visitas.size,298);
  espera.puesto = true;
  espera.falta = 0;
  s.paso(600,0,0,200);
  assert.ok([...visitas.values()].every(n=>n===1));
  s.paso(0,0,0,200);
  assert.equal(s.H.size,149);
  assert.ok([...s.H.keys()].every(k=>visitas.get(k.slice(1))===2));
  s.olvida();
  assert.equal(s.H.size,0);
  s.paso(0,0,0,200);
  assert.equal(s.H.size,149);
});

test('una casilla que atraviesa cuatro teselas se completa al llegar la última', () => {
  const o = calle();
  const { s, zonas, visitas, espera } = borde(o, (x,z) => [x >= 3 ? 0 : -1, z >= 8 ? 0 : -1]);
  // El centro (12,12) está en el suelo ya montado. Falta su esquina.
  s.paso(0,0,0,200);
  assert.equal(s.H.has('c0_0'),false);
  assert.equal(s.H.has('c1_1'),true);
  assert.equal(visitas.get('0_0'),1);
  espera.puesto = true;
  espera.falta = 0;
  zonas.set('0_-1', { puesto: true, falta: 0 });
  s.paso(0,0,0,200);
  assert.equal(s.H.has('c0_0'),false);
  assert.equal(visitas.get('0_0'),2);
  zonas.set('-1_-1', { puesto: true, falta: 1 });
  for (let i=0; i<10; i++) s.paso(0,0,0,200);
  assert.equal(visitas.get('0_0'),2);
  zonas.get('-1_-1').falta = 0;
  s.paso(0,0,0,200);
  assert.equal(s.H.has('c0_0'),true);
  assert.equal(s.H.size,149);
  assert.equal(visitas.get('0_0'),3);
  assert.equal(visitas.get('1_1'),1);
  assert.equal(o.zonas.size,1);
});

test('los objetos se pueden preparar antes de añadir el grupo a la escena', () => {
  const preparados = new Objetos(null, { lod: 1 });
  const escena = new T.Scene();
  const suelo = new T.Group(), antes = preparados.grupo;
  assert.equal(antes.parent, null);
  escena.add(suelo);
  assert.equal(preparados.montar(escena), preparados);
  assert.equal(preparados.escena, escena);
  assert.equal(preparados.grupo, antes);
  assert.equal(escena.children.length, 2);
  assert.equal(escena.children[0], suelo);
  assert.equal(escena.children[1], antes);
});

test('la cola inicial se puede terminar sin rehacer lo que ya se colocó', () => {
  const { s, espera, visitas } = borde(calle());
  espera.puesto = true;
  espera.falta = 0;
  s.paso(0,0,0,7);
  assert.equal(s.cola.length,142);
  s.paso(0,0,0,Infinity);
  assert.equal(s.cola.length,0);
  assert.equal(s.H.size,149);
  assert.ok([...visitas.values()].every(n=>n===1));
  s.paso(24,0,0,1);
  assert.ok(s.cola.length > 0);
});

test('un encuadre sin coordenadas no entra en la cola del circuito', () => {
  const { s, visitas } = borde(calle());
  for (const [x,z] of [[NaN,NaN],[1,Infinity],[NaN,0],[-Infinity,0]]) s.paso(x,z,0,Infinity);
  assert.equal(visitas.size,0);
  assert.equal(s.cola.length,0);
  assert.equal(s.H.size,0);
  s.paso(0,0,0,Infinity);
  assert.equal(visitas.size,149);
  assert.equal(s.H.size,82);
});

test('la ubicación del coche en el circuito sirve antes del primer paso de física', async () => {
  const { Road } = await import('../src/road.js');
  const { Coche } = await import('../src/fisica.js');
  const { sitioCircuito } = await import('../src/mundo/siembra.js');
  const carretera = new Road(7);
  for (const inicio of [.009, .0865, .21, .76]) {
    const coche = new Coche(carretera,carretera.L*inicio,2);
    const o = calle(), sitio = sitioCircuito(carretera,o);
    const s = new Siembra(o,sitio,carretera.noise);
    assert.ok([coche.x,coche.y,coche.z].every(Number.isFinite));
    s.paso(coche.x,coche.z,0,Infinity);
    assert.equal(s.H.size,149);
    assert.equal(s.cola.length,0);
    for (const [x,z] of s.H.values()) assert.ok(Number.isInteger(x)&&Number.isInteger(z));
  }
});
