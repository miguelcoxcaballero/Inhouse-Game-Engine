import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nivelEstable } from '../src/mundo/detalle.js';

const traza = (distancias, [cerca, lejos, limite]) => {
  let n;
  return distancias.map(d => n = nivelEstable(d, cerca, lejos, n, limite));
};

test('la primera foto conserva el reparto de turismos y vehículos pesados', () => {
  for (const [a, b] of [[21, 90], [31, 132]]) {
    for (let d = 0; d < 180; d++) assert.equal(nivelEstable(d, a, b), d < a ? 0 : d < b ? 1 : 2);
    assert.deepEqual(traza([b + 10, 4, 800, 0, (a + b) / 2], [a, b]), [2, 0, 2, 0, 1]);
  }
});

test('en una retención las oscilaciones del coche no cambian la carrocería', () => {
  for (const ab of [[21, 90], [31, 132]]) {
    for (const [i, d] of ab.entries()) {
      const cola = Array.from({ length: 200 }, (_, j) => d * (j % 2 ? .97 : 1.03));
      for (const [inicio, nivel] of [[.9, i], [1.1, i + 1]])
        assert.ok(traza([d * inicio, ...cola], ab).every(n => n === nivel));
    }
  }
});

test('al acercarse y alejarse cada frontera se cruza una vez por sentido', () => {
  const camino = Array.from({ length: 2001 }, (_, i) => i * .1);
  const niveles = traza([...camino, ...camino.reverse()], [13, 42, 175]);
  assert.deepEqual(niveles.filter((n, i) => n !== niveles[i - 1]), [0, 1, 2, 3, 2, 1, 0]);
});
