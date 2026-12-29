import test from 'node:test';
import assert from 'node:assert/strict';
import { sondeoDeArranque } from '../directo/motor.mjs';

test('la radio virtual se prepara al aparecer ajustes y luego deja de consultarse', async () => {
  const consultas = [];
  const respuestas = [new Error('sin consola'), '2000\n', '2000\nRADIO_LISTA\n', '2000\n1'];
  const leer = sondeoDeArranque(async (cmd, espera) => {
    assert.equal(espera, 25000);
    consultas.push(cmd);
    const r = respuestas.shift();
    if (r instanceof Error) throw r;
    return r;
  }, true);
  assert.equal(await leer(), '');
  assert.equal(await leer(), '2000\n');
  assert.doesNotMatch(await leer(), /^1$/m);
  assert.match(await leer(), /^1$/m);
  for (const cmd of consultas.slice(0, 3)) {
    assert.match(cmd, /service check settings/);
    assert.match(cmd, /settings put global bluetooth_on 0/);
  }
  assert.equal(consultas[3], 'id -u; getprop sys.boot_completed');
});

test('la versión local conserva el sondeo sin cambios de ajustes de la radio', async () => {
  const leer = sondeoDeArranque(async cmd => cmd, false);
  assert.equal(await leer(), 'id -u; getprop sys.boot_completed');
});
