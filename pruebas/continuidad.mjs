// node pruebas/continuidad.mjs. Comprueba los vértices que recibirá la GPU.
import assert from 'node:assert/strict';
import test from 'node:test';
import { datosEdificios } from '../src/mundo/edificios-es.js';
import { CAPA } from '../recursos/tex/edificios/materiales.js';

const local = id => ({ id, zona: 'valencia', uso: 'retail', altura: 17,
  planta: [[-18, 0], [18, 0], [18, -14], [-18, -14]] });
const lote = (edificio, z, cache, calidad = 'alta') =>
  datosEdificios([edificio], { foco: [0, z], calidad }, cache);

function comparar({ lotes }) {
  // Se conservan las coordenadas del bajo, la cortina y la lona. Omitir las
  // molduras, pernos y otros adornos que solo tienen sentido a corta distancia.
  const vidrio = [], persiana = [], toldo = [];
  for (const [k, l] of Object.entries(lotes)) {
    const a = l.vertices;
    for (let i = 0; i < a.length; i += 13) {
      const x = a[i], y = a[i + 1], p = a[i + 2], cara = a[i + 11];
      if (p < .03 || Math.abs(x) > 18.3) continue; // solo el frente: los laterales miran a otro lado y desde aquí no se ven
      if (k === 'vidrio' && y < 3.12) vidrio.push(x, y, p, cara, a[i + 12]);
      if (k !== 'obra') continue;
      if (cara === CAPA.persiana && y < 3.12) persiana.push(x, y, p);
      if (cara === CAPA.lona && y > 4) toldo.push(x, y, p);
    }
  }
  return { vidrio, persiana, toldo };
}

test('la tienda y sus toldos son los mismos en tres niveles de relieve', () => {
  let abiertos = 0, bajados = 0, lonas = 0;
  for (let id = 1; id <= 100; ++id) {
    const e = local(id), base = comparar(lote(e, 18));
    abiertos += Number(base.vidrio.length > 0);
    bajados += Number(base.persiana.length > 0);
    lonas += Number(base.toldo.length > 0);
    for (const z of [34, 46]) assert.deepEqual(comparar(lote(e, z)), base, 'frente ' + id + ' a ' + z + ' m');
  }
  assert.equal(abiertos, 100);
  assert.ok(bajados > 60 && lonas > 50);
});

test('la calle se prepara por tramos y no alterna al maniobrar sobre el cambio de nivel', () => {
  const escalones = new Set();
  for (let id = 1; id <= 20; ++id) {
    const e = local(id), cache = new WeakMap();
    let z = 58;
    const cerca = x => comparar(lote(e, x, cache)).vidrio.length > 0;
    while (z > 46 && !cerca(z)) z -= .5;
    assert.ok(z > 46 && z < 58);
    escalones.add(z);
    for (const paso of [1, -.4, 2, -.8, 3.5]) assert.ok(cerca(z + paso));
    assert.equal(cerca(z + 7), false);
    assert.ok(!lote(e, z, cache, 'lejos').lotes.vidrio);
  }
  assert.ok(escalones.size >= 4);
});

test('la malla lejana se conserva también al evocar el mismo edificio desde otra vista', () => {
  const e = local(12), cache = new WeakMap();
  const a = lote(e, 120, cache);
  lote(e, 4, cache);
  const b = lote(e, 120, cache);
  assert.deepEqual(a.lotes, b.lotes);
});
