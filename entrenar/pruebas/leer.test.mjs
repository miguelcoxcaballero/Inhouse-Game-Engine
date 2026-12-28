import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leer, cargar } from '../leer.js';

const clases = ['continua', 'discontinua', 'doble', 'borde'];

test('los 144 puntos conservan línea, fila, píxel, confianza y tipo', () => {
  const salida = new Float32Array(4 * 36 * 6);
  for (let i = 0; i < 144; i++) {
    salida.set([i * 4 + .25, (i % 5) / 4, -.4, -.4, -.4, -.4], i * 6);
    salida[i * 6 + 2 + i % 4] = -.1;
  }
  const lineas = leer({data: salida});
  assert.equal(lineas.length, 4);
  for (const [l, linea] of lineas.entries()) {
    assert.equal(linea.length, 36);
    for (const [j, punto] of linea.entries()) {
      const i = 36 * l + j;
      assert.deepEqual(punto, {fila: 170 + j * 5, x: i * 4 + .25, p: (i % 5) / 4, tipo: clases[i % 4]});
    }
  }
  assert.deepEqual(leer(salida), lineas);
  for (const x of [undefined, new Float32Array(863), new Float32Array(865)])
    assert.throws(() => leer(x), RangeError);
});

for (const proveedor of ['wasm', 'webgpu']) {
  test(proveedor + ' convierte RGBA a RGB planar y libera cada resultado', async () => {
    let usos = 0, liberados = 0, cerrado = false;
    const sesion = {
      async run({imagen}) {
        usos++;
        const plano = 320 * 180;
        // Cuatro píxeles distintos, uno por esquina del bloque 2×2.
        assert.equal(imagen.data[0], Math.fround(64/255));
        assert.equal(imagen.data[plano], Math.fround(128/255));
        assert.equal(imagen.data[2 * plano], Math.fround(191/255));
        assert.equal(imagen.data[1], 0);
        assert.equal(imagen.data[3 * plano - 1], Math.fround(64/255));
        const data = new Float32Array(usos === 1 ? 864 : 0);
        return {lineas: {data, dispose() { liberados++; }}};
      },
      release() { cerrado = true; }
    };
    const ort = {
      env: {wasm: {}},
      InferenceSession: {create(modelo, opciones) {
        assert.equal(modelo, 'prueba.onnx');
        assert.deepEqual(opciones.executionProviders, [proveedor]);
        return sesion;
      }},
      Tensor: class {
        constructor(tipo, datos, forma) {
          assert.equal(tipo, 'float32');
          assert.deepEqual(forma, [1, 3, 180, 320]);
          this.data = datos;
        }
      }
    };
    const red = await cargar({ort, proveedor, modelo: 'prueba.onnx'});
    const rgba = new Uint8ClampedArray(640 * 360 * 4);
    rgba.set([255, 255, 255, 0, 0, 255, 255, 255], 0);
    rgba.set([0, 0, 255, 255, 0, 0, 0, 255], 640 * 4);
    rgba[rgba.length - 2] = 255;
    await assert.rejects(red.detectar(rgba.subarray(4)), RangeError);
    const primero = red.detectar(rgba);
    await assert.rejects(red.detectar(rgba), /anterior/);
    const lineas = await primero;
    assert.deepEqual(lineas[3][35], {fila: 345, x: 0, p: 0, tipo: 'continua'});
    await assert.rejects(red.detectar(rgba), RangeError);
    assert.equal(usos, 2);
    assert.equal(liberados, 2);
    await red.cerrar();
    assert.ok(cerrado);
    await assert.rejects(red.detectar(rgba), /cerrada/);
  });
}
