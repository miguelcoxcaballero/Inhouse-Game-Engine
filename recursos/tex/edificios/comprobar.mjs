// Desde la raíz del proyecto con Node 22.12 o posterior, sin dependencias externas.
// node recursos/tex/edificios/comprobar.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  edificios, datosEdificios, montarEdificios, transferibles, contieneEdificio
} from '../../../src/mundo/edificios-es.js';
import { ZONAS, recorrido } from './escena.js';

const prueba = [{
  planta: [[0, 0], [10, 0], [10, 5], [8, 5], [8, 10], [0, 10], [0, 0]],
  agujeros: [[[2, 2], [4, 2], [4, 4], [2, 4], [2, 2]]],
  altura: 12, plantas: 4, id: 'muestra'
}];
const bajo = edificios(prueba, { calidad: 'lejos' });
assert.equal(bajo.grupo.children.length, 1);
assert.deepEqual(bajo.cajas[0].max, [10, 12, 10]);
assert.ok(contieneEdificio(bajo.cajas[0], 5, 5));
assert.ok(!contieneEdificio(bajo.cajas[0], 3, 3));
assert.ok(!contieneEdificio(bajo.cajas[0], 9, 8));
assert.equal(prueba[0].planta.length, 7);
const g = bajo.geometrias.lejos, p = g.getAttribute('position');
let area = 0;
for (let i = 0; i < g.index.count; i += 3) {
  const [a, b, c] = g.index.array.subarray(i, i + 3);
  if (p.getY(a) !== 12 || p.getY(b) !== 12 || p.getY(c) !== 12) continue;
  area += ((p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) -
    (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))) * .5;
}
assert.equal(area, 86);
bajo.dispose();
const invalida = datosEdificios([{ planta: [] }, null, { planta: [[0, 0], [0, 1], [0, 2]] }]);
assert.equal(invalida.cajas.length, 0);
const a = datosEdificios(prueba, { semilla: 45 }), b = datosEdificios(prueba, { semilla: 45 });
assert.deepEqual(a, b);
assert.notDeepEqual(a, datosEdificios(prueba, { semilla: 7 }));
const copiado = structuredClone(a, { transfer: transferibles(a) });
assert.deepEqual(copiado, b);
assert.equal(a.lotes.obra.vertices.length, 0);
montarEdificios(copiado).dispose();
const guardado = copiado.lotes.obra.vertices.buffer;
const reciclado = datosEdificios(prueba, { semilla: 45 }, null, copiado.lotes);
assert.equal(reciclado.lotes.obra.vertices.buffer, guardado);
assert.deepEqual(reciclado, b);

for (const zona of Object.keys(ZONAS)) {
  const d = JSON.parse(await readFile(new URL('./' + zona + '.json', import.meta.url), 'utf8'));
  const r = recorrido(zona, d), cache = new WeakMap();
  const opciones = { zona, foco: r.punto(0), semilla: 17, calidad: 'alta' };
  const t = datosEdificios(d.lista, opciones, cache);
  assert.equal(t.cajas.length, d.lista.length);
  assert.ok(t.estadisticas.triangulos < 400000 && t.estadisticas.llamadas < 12);
  for (const { vertices, indices } of Object.values(t.lotes)) {
    assert.ok(vertices.every(Number.isFinite));
    assert.ok(indices.every(i => i * 13 < vertices.length));
  }
  for (let i = 0; i <= 100; i++) {
    const [x, z] = r.punto(i / 100);
    assert.ok(!t.cajas.some(c => contieneEdificio(c, x, z)), zona + ' cruza una planta en ' + i);
  }
  const repetida = datosEdificios(d.lista, opciones, cache);
  assert.deepEqual(t.estadisticas, repetida.estadisticas);
  for (const k in t.lotes) {
    assert.deepEqual(t.lotes[k].vertices, repetida.lotes[k].vertices);
    assert.deepEqual(t.lotes[k].indices, repetida.lotes[k].indices);
  }
  console.log(zona, t.estadisticas);
}
