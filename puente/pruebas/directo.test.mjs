import test from 'node:test';
import assert from 'node:assert/strict';
import { convertir, dibujar } from '../directo/cuadros.mjs';
import { valencia } from '../directo/ruta.mjs';
import { lineaGPS } from '../navegador/entrada.mjs';
import { guardarFicha, leerFicha, DISCO, BASE } from '../directo/almacen.mjs';

test('la frecuencia de pantalla no aumenta por leer repetidas veces la misma imagen', () => {
  const dst = new Uint32Array(2);
  assert.equal(convertir(new Uint32Array([0x6688bb, 0x112233]), dst), true);
  assert.equal(dst[0], 0xffbb8866);
  assert.equal(dst[1], 0xff332211);
  assert.equal(convertir(new Uint32Array([0xaa6688bb, 0xee112233]), dst), false);
  assert.equal(convertir(new Uint32Array([0x6788bb, 0x112233]), dst), true);
});

test('la pantalla acelerada sigue las presentaciones de Android sin el reloj del juego', async () => {
  let n = 0, indice = 0, siguiente;
  const gpu = {
    scanout: {},
    drawFrame() { return [true, false, true][indice++]; },
    nextFrame() { return new Promise(ok => { siguiente = ok; }); },
  };
  const detener = dibujar({ gl: { gpu } }, { getContext: () => ({}) }, true, () => n++, assert.fail);
  assert.equal(n, 1);
  siguiente();
  await Promise.resolve();
  assert.equal(n, 1);
  siguiente();
  await Promise.resolve();
  assert.equal(n, 2);
  detener();
  siguiente();
  await Promise.resolve();
  assert.equal(indice, 3);
});

test('el tramo de prueba entrega posiciones a 36 km/h y termina parado', () => {
  const inicio = valencia(0);
  assert.deepEqual([inicio.lat, inicio.lon], [39.464655, -0.370201]);
  const final = valencia(300);
  assert.deepEqual([final.lat, final.lon, final.vel], [39.468352, -0.365253, 0]);
  for (let i = 0; i < 1800; i++) {
    const pos = valencia(i / 30);
    assert.equal(pos.vel, 10);
    assert.ok(lineaGPS(pos).endsWith('\n'));
  }
});

test('la ficha guarda únicamente la versión, el motor y la fecha', () => {
  const datos = new Map();
  const previo = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: nombre => datos.get(nombre), setItem: (nombre, valor) => datos.set(nombre, valor),
  } });
  try {
    assert.equal(leerFicha(), null);
    const guardado = guardarFicha('1030763', 'WebGL 2');
    assert.deepEqual(Object.keys(guardado).sort(), ['fecha', 'motor', 'version']);
    assert.deepEqual(leerFicha(), guardado);
    assert.equal(BASE, 'kwdisk:' + DISCO);
    datos.set(DISCO + '-instalacion', 'incompleta');
    assert.equal(leerFicha(), null);
  } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: previo }); }
});
