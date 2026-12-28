import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearGPS} from '../gps.mjs';

const inicio = {x: 1420, z: 50, v: 10, rumbo: 0, t: 1.42};
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' frente a ' + b);

test('convierte unidades y omite muestras repetidas del GPS a 10 Hz', () => {
  const convertir = crearGPS();
  const g = convertir(inicio);
  cerca(g.lat, 39.47);
  cerca(g.lon, -0.376);
  assert.deepEqual([g.k, g.t, g.vel, g.rumbo, g.alt], ['gps', 1420, 10, 90, 15]);
  assert.equal(convertir(inicio), null);
  const norte = convertir({...inicio, t:1.52, z:49, rumbo:-Math.PI / 2});
  assert.equal(norte.rumbo, 0);
  cerca(norte.lat, 39.470009);
  cerca(norte.lon, g.lon);
  const sur = convertir({...inicio, t:1.62, z:51, rumbo:Math.PI / 2});
  assert.equal(sur.rumbo, 180);
  assert.ok(sur.lat < g.lat);
});

test('giro del plano, parada y reinicio del reloj del simulador', () => {
  const convertir = crearGPS({giro:90});
  const g = convertir(inicio);
  const sig = convertir({...inicio, x:1421, t:1.52, rumbo:null, v:0});
  assert.equal(sig.rumbo,180);
  assert.ok(sig.lat < g.lat);
  cerca(sig.lon,g.lon);
  const nuevo = convertir({...inicio, x:100, z:100, t:0});
  cerca(nuevo.lat,g.lat);
  cerca(nuevo.lon,g.lon);
});
