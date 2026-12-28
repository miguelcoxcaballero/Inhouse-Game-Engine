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
