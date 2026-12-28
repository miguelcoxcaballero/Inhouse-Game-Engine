import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, crc32 } from 'node:zlib';
import { leerPaquete, seleccionar } from '../navegador/paquete.mjs';
import { abrirWaze, instalar } from '../navegador/instalacion.mjs';
import { controles, teclas, lineaGPS, conectarGPS, diagnosticoGPS, compararGPS } from '../navegador/entrada.mjs';
import { reducir } from '../navegador/pantalla.mjs';

const apkm = ['base.apk', 'split_config.arm64_v8a.apk', 'split_config.xxxhdpi.apk', 'split_config.es.apk'];
const xapk = ['com.waze.apk', ...apkm.slice(1).map(n => n.replace('split_', ''))];
const original = Buffer.from('PK-bloque-de-prueba-sin-APK-real');

function zip(nombres, comprimir, cambiar = () => {}) {
  const partes = [], central = [];
  let pos = 0;
  for (const n of nombres) {
    const nombre = Buffer.from(n), datos = comprimir ? deflateRawSync(original) : original;
    const local = Buffer.alloc(30), indice = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(comprimir ? 8 : 0, 8);
    local.writeUInt32LE(crc32(original), 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(original.length, 22);
    local.writeUInt16LE(nombre.length, 26);
    indice.writeUInt32LE(0x02014b50);
    local.copy(indice, 6, 4);
    indice.writeUInt32LE(pos, 42);
    cambiar(n, local, indice);
    partes.push(local, nombre, datos);
    central.push(indice, nombre);
    pos += local.length + nombre.length + datos.length;
  }
  const fin = Buffer.alloc(22), tabla = Buffer.concat(central);
  fin.writeUInt32LE(0x06054b50);
  fin.writeUInt16LE(nombres.length, 8);
  fin.writeUInt16LE(nombres.length, 10);
  fin.writeUInt32LE(tabla.length, 12);
  fin.writeUInt32LE(pos, 16);
  return new Blob([...partes, tabla, fin]);
}

test('lee en el navegador el APKM y el XAPK, comprimidos o almacenados', async () => {
  for (const lista of [apkm, xapk]) {
    for (const modo of [true, false]) {
      const partes = await leerPaquete(zip([...lista, '../externo', 'config.fr.apk'], modo));
      assert.deepEqual(partes.map(p => p.nombre), lista);
      for (const p of partes) assert.deepEqual(Buffer.from(await p.leer()), original);
    }
  }
});

test('comprueba densidad, cifrado, longitudes, duplicados y cabeceras', async () => {
  assert.equal(seleccionar([...apkm, 'split_config.xhdpi.apk'], 315)[2], 'split_config.xhdpi.apk');
  for (const datos of [zip(apkm.slice(1)), zip([...apkm, apkm[0]]), zip(apkm, false, (n, l, i) => i.writeUInt16LE(1,8)),
    zip(apkm, false, (n, l, i) => i.writeUInt32LE(0xffffffff,24)), new Blob(['sin cabecera'])]) {
    await assert.rejects(() => leerPaquete(datos));
  }
  const partes = await leerPaquete(zip(xapk, true, (n, l) => l.writeUInt16LE(0,8)));
  await assert.rejects(() => partes[0].leer());
});

function maquina(omitir = false) {
  let canal;
  const comandos = [], bytes = [];
  const vm = { vsock: { listen(puerto, fn) {
    assert.equal(puerto, 7071);
    canal = fn;
    return { close() { canal = null; } };
  } } };
  const consola = async orden => {
    comandos.push(orden);
    if (orden.includes('install-create')) return 'Success: created install session [740]';
    if (orden.includes('install-write')) {
      if (!omitir) await canal({ writable: new WritableStream({ write(b) { bytes.push(...b); } }) });
      return 'Success: streamed';
    }
    if (orden.includes('install-commit')) return 'Success';
    if (orden.includes('resolve-activity')) return 'priority=0\ncom.waze/.FreeMapAppActivity';
    return '';
  };
  return { vm, consola, comandos, bytes };
}

test('instala cuatro partes sin root, sin conceder permisos y abre solo com.waze', async () => {
  const { vm, consola, comandos, bytes } = maquina();
  const partes = await leerPaquete(zip(apkm, true));
  const incrementos = [];
  await instalar(vm, consola, partes, f => incrementos.push(f));
  await abrirWaze(consola);
  assert.deepEqual(incrementos, [.25, .5, .75, 1]);
  assert.deepEqual(Buffer.from(bytes), Buffer.concat(Array(4).fill(original)));
  assert.match(comandos[0], /--pkg com\.waze /);
  assert.match(comandos.at(-1), /^am start -n com\.waze\/\.FreeMapAppActivity /);
  assert.doesNotMatch(comandos.join('\n'), /-g\b|\bgrant\b|\bsu\b|\broot\b/);
  await assert.rejects(() => abrirWaze(async () => 'com.waze/.Otra; id'));
  await assert.rejects(() => abrirWaze(async () => 'otro.paquete/.Otra'));
});

test('abandona la sesión si el tubo no entrega los bytes', async () => {
  const { vm, consola, comandos } = maquina(true);
  const partes = await leerPaquete(zip(apkm, false));
  await assert.rejects(() => instalar(vm, consola, partes, () => {}), /incompleta/);
  assert.equal(comandos.at(-1), 'cmd package install-abandon 740');
});

test('el GNSS de Android web usa m/s y conserva la posición al parar', async () => {
  let alta;
  const vm = { vsock: { listen(p, fn) { assert.equal(p, 7074); alta = fn; return { close() {} }; } } };
  const gps = conectarGPS(vm, () => {});
  const texto = [];
  const m = { lat: 39.47, lon: -.376, alt: 15, vel: 10, rumbo: 270 };
  gps.posicion(m);
  alta({ writable: new WritableStream({ write(b) { texto.push(new TextDecoder().decode(b)); } }) });
  gps.posicion({ ...m, lon: -.375 });
  gps.posicion({ ...m, lon: -.374 });
  await new Promise(ok => setTimeout(ok, 30));
  gps.detener();
  await new Promise(ok => setTimeout(ok, 10));
  assert.deepEqual(texto, ['39.47 -0.376 15 3 10 270\n', '39.47 -0.374 15 3 10 270\n', '39.47 -0.374 15 3 0 270\n']);
  assert.throws(() => lineaGPS({ ...m, vel: '1\nid' }));
  assert.throws(() => lineaGPS({ ...m, lon: Number.NaN }));
  gps.cerrar();
});

test('dos orígenes táctiles tienen dedos distintos y el texto solo genera teclas', () => {
  const eventos = [];
  const entrada = controles({ evdev: { touch(...datos) { eventos.push(datos); } } }, () => {});
  const m = { k: 'toque', id: 8, x: .6, y: .9, fase: 'baja' };
  entrada.entrada(m);
  entrada.entrada(m, 'local:');
  entrada.soltar('sim:');
  entrada.entrada({ ...m, fase: 'sube' }, 'local:');
  assert.deepEqual(eventos.map(([n,,,presion]) => [n,presion]), [[0,true],[1,true],[0,false],[1,false]]);
  assert.deepEqual(teclas('Calle Colón, Valencia').slice(8, 13), [[38], [40], [24], [49], [51]]);
  assert.deepEqual(teclas('ñÑçÇüà'), [[39], [39, 42], [43], [43, 42], [40, 42], [22], [26], [30]]);
  assert.deepEqual(teclas('A\u0301vila'), teclas('Ávila'));
  assert.deepEqual(teclas('1º-B/2'), [[2], [41], [53], [48, 42], [8, 42], [3]]);
  assert.equal(teclas('no\nse puede'), null);
  assert.ok(teclas('$(id);ñ').flat().every(Number.isInteger));
});

test('el vídeo pasa de XRGB a RGBA sin invertir las filas ni los canales', () => {
  const salida = new Uint32Array(2);
  const datos = new Uint32Array([0x00ff0000,0x00ff0000,0x00ff0000,0x00ff0000,
    0x0000ff00,0x000000ff,0x0000ff00,0x000000ff]);
  reducir(2, 4, salida, 1, 2)(datos);
  assert.deepEqual([...salida], [0xff0000ff, 0xff7f7f00]);
});

test('distingue la posición de Android de las entregas a Waze sin sumar proveedores', () => {
  const pos = '  last location=Location[gps 39.457352,-0.376721 hAcc=3.0 et=+35ms alt=10.0 vel=0.0 sAcc=0.5 bear=276.4 bAcc=5.0]';
  const cuenta = '      10090/com.waze: min/max interval = 0s/0s, total/active/foreground duration = +8m/+8m/+8m, locations = ';
  const gps = [39.457352, -.376721, 0, 276.4];
  assert.deepEqual(diagnosticoGPS(''), { gps: null, entregas: null });
  assert.deepEqual(diagnosticoGPS(pos), { gps, entregas: null });
  assert.deepEqual(diagnosticoGPS(cuenta + '0'), { gps: null, entregas: 0 });
  assert.deepEqual(diagnosticoGPS([pos, cuenta + '528', cuenta + '505',
    cuenta.replace('com.waze', 'com.waze.otra') + '920'].join('\n')), { gps, entregas: 528 });
});

test('el diagnóstico compara entregas sucesivas y solo conserva contador e instante', () => {
  const gps = [39.457352, -.376721, 0, 276.4];
  const coche = { lat: 39.457352, lon: -.376721, vel: 0 };
  const consulta = (entregas, previo, ahora) => compararGPS({ gps, entregas }, previo, coche, ahora);
  const inicial = consulta(26, null, 40);
  assert.deepEqual(inicial, { contador: { entregas: 26, instante: 40 },
    incremento: null, reinicio: false, segundos: null, metros: 0 });
  const avanza = consulta(89, inicial.contador, 12440);
  assert.equal(avanza.incremento, 63);
  assert.equal(avanza.segundos, 12.4);
  assert.equal(consulta(89, avanza.contador, 14440).incremento, 0);
  const reinicio = consulta(4, avanza.contador, 15900);
  assert.equal(reinicio.incremento, null);
  assert.equal(reinicio.reinicio, true);
  assert.equal(consulta(null, avanza.contador, 19900).contador, null);
  assert.equal(consulta(95, avanza.contador, 50).incremento, null);
  assert.equal(consulta(2, consulta(0, null, 0).contador, 900).incremento, 2);
});

test('la separación usa metros, respeta el antimeridiano y exige ambas posiciones', () => {
  const lectura = { gps: [0, 179.99999, 0, 90], entregas: null };
  const coche = { lat: 0, lon: -179.99999 };
  const medir = (v, c) => compararGPS(v, null, c, 0).metros;
  assert.ok(Math.abs(medir(lectura, coche) - 2.224) < .001);
  assert.ok(Math.abs(medir({gps:[60, 0]}, {lat:60, lon:.001}) - 55.5975) < .001);
  assert.equal(medir(lectura, null), null);
  assert.equal(medir({gps:null}, coche), null);
  assert.equal(medir({gps:[NaN, 0]}, coche), null);
});

test('pasar a modo privado corta un texto pendiente y suelta la tecla', async () => {
  const pulsadas = [];
  const t = controles({ evdev: { key(...accion) { pulsadas.push(accion); } } }, () => {});
  t.entrada({ k: 'texto', v: 'abcdefg' });
  t.soltar('sim:');
  await new Promise(ok => setTimeout(ok, 110));
  assert.deepEqual(pulsadas, [[30, true], [30, false]]);
});

test('un APK ARM64 universal llega intacto y base.apk sin arquitectura se rechaza', async () => {
  const { vm, consola, comandos, bytes } = maquina();
  const base = ['AndroidManifest.xml', 'classes.dex'];
  for (const nombres of [base, [...base, 'lib/x86_64/libalgo.so']]) {
    await assert.rejects(() => leerPaquete(zip(nombres, false)), /ARM64/);
  }
  const android = zip([...base, 'lib/arm64-v8a/libalgo.so'], true);
  const partes = await leerPaquete(android);
  assert.equal(partes.length, 1);
  await instalar(vm, consola, partes, () => {});
  assert.equal(comandos.filter(s => s.includes('install-write')).length, 1);
  assert.match(comandos[0], /--pkg com\.waze /);
  assert.deepEqual(Buffer.from(bytes), Buffer.from(await android.arrayBuffer()));
  await assert.rejects(() => instalar(vm, consola, [{...partes[0], id:'es'}], () => {}));
});
