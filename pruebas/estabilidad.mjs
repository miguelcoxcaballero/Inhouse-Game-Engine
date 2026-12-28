import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/util.js';
import { register } from 'node:module';
const lib = new URL('../lib/', import.meta.url).href, mapa = { three: 'three.webgpu.js', 'three/webgpu': 'three.webgpu.js', 'three/tsl': 'three.tsl.js' };
register('data:text/javascript,' + encodeURIComponent(`const M=${JSON.stringify(mapa)},B=${JSON.stringify(lib)};export const resolve=(s,c,n)=>{const u=M[s]?B+M[s]:s.startsWith('three/addons/')?B+'addons/'+s.slice(13):null;return u?{url:u,shortCircuit:true}:n(s,c)};`));

const { mallasPlanta } = await import('../src/mundo/plantas.js');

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
