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

test('el modo guest del SDK npm mantiene los colores de WebGL sin repetir ni reservar otra imagen', {timeout: 3000}, async () => {
  const fotos = [];
  let secuencia = 0, previo, terminar;
  const listo = new Promise(ok => { terminar = ok; });
  const vm = {
    get frameSeq() { return secuencia; },
    async readFrame(salida) {
      assert.equal(salida, previo);
      const data = salida ?? new Uint8ClampedArray(4);
      previo = data;
      // Píxeles medidos en los dos modos del mismo teléfono, con el
      // botón de continuar y el icono de ubicación visibles en Waze.
      data.set(++secuencia > 2 ? [50,214,253,255] : [255,153,0,255]);
      return { data, width:1, height:1 };
    },
  };
  const ctx = {
    createImageData: (width,height) => ({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData(imagen) { fotos.push([...imagen.data]); },
  };
  const cerrar = dibujar(vm, {getContext:()=>ctx}, false, () => {
    if (fotos.length === 2) terminar();
  }, assert.fail);
  try { await listo; } finally { cerrar(); }
  assert.equal(secuencia,3);
  assert.deepEqual(fotos,[[0,153,255,255],[253,214,50,255]]);
});

test('la lectura XRGB se interrumpe al cerrar antes de recibir otro fotograma', async () => {
  let entregar;
  const vm = { readRawFrame() { return new Promise(ok => { entregar=ok; }); } };
  const cerrar = dibujar(vm, {getContext:()=>({})}, false, assert.fail, assert.fail);
  cerrar();
  entregar({ width:1,height:1,data:new Uint8ClampedArray(4) });
  await Promise.resolve();
});

test('onFrame despierta el lienzo al llegar la imagen y agrupa señales en la misma tarea', async () => {
  let seq=0, presentado=0, lecturas=0, cambios=0;
  const gpu = {
    onFrame: undefined,
    drawFrame() {
      lecturas++;
      if (seq === presentado) return false;
      presentado = seq;
      return true;
    },
  };
  const cerrar = dibujar({gl:{gpu}}, {getContext:()=>({})}, true, ()=>cambios++, assert.fail);
  await Promise.resolve();
  assert.equal(lecturas,1);
  assert.equal(cambios,0);
  seq++;
  gpu.onFrame();
  gpu.onFrame();
  await Promise.resolve();
  assert.equal(lecturas,2);
  assert.equal(cambios,1);
  gpu.onFrame();
  await Promise.resolve();
  assert.equal(cambios,1);
  assert.equal(lecturas,3);
  await new Promise(ok=>setTimeout(ok,35));
  assert.equal(lecturas,3);
  seq++;
  gpu.onFrame();
  cerrar();
  await Promise.resolve();
  assert.equal(gpu.onFrame,undefined);
  assert.equal(cambios,1);
  assert.equal(lecturas,3);
});

test('una pérdida del lienzo desconecta el aviso de la GPU y se comunica una vez',async()=>{
  const errores = [];
  const gpu = {onFrame: null,drawFrame() { throw new Error('sin lienzo'); }};
  const cerrar = dibujar({gl:{gpu}},{getContext:()=>({})},true,assert.fail,e=>errores.push(e));
  await Promise.resolve();
  assert.equal(gpu.onFrame,null);
  assert.equal(errores.length,1);
  cerrar();
});

test('un controlador con su propio aviso conserva el control sobre la pantalla', async () => {
  for (const conEspera of [false,true]) {
    const previo = () => {};
    let dibujos = 0, esperas = 0;
    const gpu = {
      onFrame: previo,
      scanout: {},
      drawFrame() { dibujos++; return true; },
      nextFrame: conEspera ? () => { esperas++; return new Promise(() => {}); } : undefined,
    };
    let cuadros = 0;
    const cerrar = dibujar({gl:{gpu}}, {getContext:()=>({})}, true, ()=>cuadros++, assert.fail);
    cerrar();
    await new Promise(ok=>setTimeout(ok,35));
    assert.equal(gpu.onFrame,previo);
    assert.deepEqual([dibujos,esperas,cuadros],[1,Number(conEspera),1]);
  }
});

test('otro consumidor puede ocupar el aviso de imagen antes de apagar',async()=>{
  const gpu = {onFrame: undefined,drawFrame:()=>false};
  const cerrar = dibujar({gl:{gpu}},{getContext:()=>({})},true,assert.fail,assert.fail);
  const nuevo = () => {};
  gpu.onFrame = nuevo;
  cerrar();
  await Promise.resolve();
  assert.equal(gpu.onFrame,nuevo);
});
