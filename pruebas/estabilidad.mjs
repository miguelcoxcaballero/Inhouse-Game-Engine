import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/util.js';
import { register } from 'node:module';
const lib = new URL('../lib/', import.meta.url).href, mapa = { three: 'three.webgpu.js', 'three/webgpu': 'three.webgpu.js', 'three/tsl': 'three.tsl.js' };
register('data:text/javascript,' + encodeURIComponent(`const M=${JSON.stringify(mapa)},B=${JSON.stringify(lib)};export const resolve=(s,c,n)=>{const u=M[s]?B+M[s]:s.startsWith('three/addons/')?B+'addons/'+s.slice(13):null;return u?{url:u,shortCircuit:true}:n(s,c)};`));

const { mallasPlanta, Vegetacion } = await import('../src/mundo/plantas.js');

test('la malla sencilla de la palmera conserva los ejes de las 25 pencas que muestra', () => {
  for (const semilla of [7, 23, 45, 98]) {
    const { a, b } = mallasPlanta('palmera', rng(semilla));
    const p = a.h.attributes.position, q = b.h.attributes.position;
    assert.equal(p.count, 46 * 21);
    assert.equal(q.count, 25 * 12);
    for (let i = 0; i < 25; i++) {
      const u = Math.round(i * 45 / 24);
      for (let j = 0; j < 4; j++) {
        const fino = 21 * u + 6 * j + 1, medio = 12 * i + 3 * j + 1;
        for (const k of ['getX', 'getY', 'getZ']) assert.equal(q[k](medio), p[k](fino));
      }
    }
  }
});


test('una misma línea de corteza comparte normal en ambos lados del atlas UV', () => {
  for (const k of ['olivo', 'pino', 'platano', 'palmera']) {
    const { a, b } = mallasPlanta(k, rng(37));
    for (const { t } of [a, b]) {
      const { position: p, normal: n, uv } = t.attributes;
      const vistos = new Map();
      let uniones = 0;
      for (let i = 0; i < p.count; i++) {
        const xyz = [p.getX(i), p.getY(i), p.getZ(i)];
        const normal = [n.getX(i), n.getY(i), n.getZ(i)];
        assert.ok(xyz.every(Number.isFinite));
        assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-5);
        // En las tapas de la palmera se quiere una arista dura.
        if (k === 'palmera' && Math.abs(normal[1]) > .99) continue;
        const clave = xyz.map(v => Math.round(v * 1e5)).join(',');
        const anterior = vistos.get(clave);
        if (!anterior) vistos.set(clave, { normal, u: uv.getX(i) });
        else if (Math.abs(uv.getX(i) - anterior.u) > .4) {
          uniones++;
          assert.deepEqual(normal, anterior.normal);
        }
      }
      assert.ok(uniones > 5);
    }
    assert.ok(a.t.attributes.position.count > b.t.attributes.position.count);
  }
});


const veg = Object.create(Vegetacion.prototype);
const especie = () => ({ tope: [2, 4], d: [38, 130, 2600], b: [], n: [], P: new Float32Array(20) });

test('la memoria de cada árbol sigue su tesela aunque se invierta el orden', () => {
  const uno = { P: new Float32Array(7) }, dos = { P: new Float32Array(7) };
  const t = especie(), K = (a, b) => [[a * a, 0, uno], [b * b, 0, dos]];
  const estado = (a, b) => {
    const niveles = new Map();
    veg.niveles(t, K(a, b), 38 * 38, (_, l, z) => niveles.set(z, l));
    return [niveles.get(uno), niveles.get(dos)];
  };
  assert.deepEqual(estado(36, 40), [0, 1]);
  for (let i = 0; i < 80; i++) {
    const oscila = i % 2 ? .5 : -.5;
    assert.deepEqual(estado(38 + oscila, 38 - oscila), [0, 1]);
  }
  assert.deepEqual(estado(45, 28), [1, 0]);
});

test('la transición de copa conserva los límites y solapa la placa antes de soltar la rama', () => {
  const t = especie(), distancias = [9, 15, 25, 30, 75, 96, 110, 124];
  const K = distancias.map((d, i) => [d * d, i]), niveles = [[], [], []];
  veg.niveles(t, K, 38 * 38, (i, l) => niveles[l].push(i));
  assert.deepEqual(niveles[0], [0, 1]);
  assert.deepEqual(niveles[1], [2, 3, 4, 5]);
  assert.deepEqual(niveles[2], [5, 6, 7]);
  assert.equal(new Set(niveles.flat()).size, distancias.length);
});

test('un lote de placas lleno nunca deja huecos en primer plano', () => {
  const t = especie(), posiciones = [300, 450, 600, 114, 118];
  t.P = new Float32Array(posiciones.flatMap(x => [x, 0]));
  t.M = new Float32Array(16 * posiciones.length);
  t.C = new Float32Array(3 * posiciones.length);
  posiciones.forEach((x, i) => t.M[i * 16 + 12] = x);
  t.b = [2, 4, 2].map(max => ({ max, A: new Float32Array(16 * max), B: new Float32Array(3 * max), S: [] }));
  const v = Object.assign(Object.create(veg), {
    tipos: { olivo: t }, cal: { hierba: 0 }, hie: [], road: { L: 5000 },
    ult: { set() {} }, reparte() {},
  });
  v.actualizar({ x: 0, z: 0 }, 0, true);
  assert.deepEqual([t.b[2].A[12], t.b[2].A[28]], [114, 118]);
});
