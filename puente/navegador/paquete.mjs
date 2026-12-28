// Se lee el APK completo o los componentes elegidos en la pestaña. Los nombres
// que vengan en el ZIP nunca se pasan a una orden ni se usan para crear rutas.
const DPI = { ldpi: 120, mdpi: 160, tvdpi: 213, hdpi: 240, xhdpi: 320, xxhdpi: 480, xxxhdpi: 640 };
const MIB = 1024 ** 2;

function validar(ok, motivo = 'El paquete ZIP está incompleto o tiene un formato incompatible.') {
  if (!ok) throw new Error(motivo);
}

async function tramo(fichero, inicio, largo) {
  validar(inicio >= 0 && inicio + largo <= fichero.size);
  const bytes = await fichero.slice(inicio, inicio + largo).arrayBuffer();
  validar(bytes.byteLength === largo);
  return new DataView(bytes);
}

export function seleccionar(nombres, densidad) {
  const [base, prefijo] = nombres.includes('base.apk')
    ? ['base.apk', 'split_config'] : ['com.waze.apk', 'config'];
  const buscar = id => prefijo + '.' + id + '.apk';
  const distancia = id => Math.abs(DPI[id] - densidad);
  const dpi = Object.keys(DPI).filter(id => nombres.includes(buscar(id)))
    .sort((a, b) => distancia(a) - distancia(b))[0];
  validar(dpi, 'Falta el APK de pantalla.');
  const elegidos = [base, buscar('arm64_v8a'), buscar(dpi), buscar('es')];
  for (const nombre of elegidos) {
    validar(nombres.filter(n => n === nombre).length === 1, 'Falta ' + nombre + ' o está repetido.');
  }
  return elegidos;
}

<<<<<<< HEAD
async function directorio(archivo, maximo = 4096) {
=======
export async function directorio(archivo, maximo = 4096) {
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  validar(archivo.size > 22 && archivo.size < 2 ** 32);
  const inicio = Math.max(0, archivo.size - 65557);
  const fin = await tramo(archivo, inicio, archivo.size - inicio);
  let p = fin.byteLength - 22;
  while (p >= 0) {
    if (fin.getUint32(p, true) === 0x06054b50 && p + 22 + fin.getUint16(p + 20, true) === fin.byteLength) break;
    p--;
  }
  validar(p >= 0 && fin.getUint32(p + 4, true) === 0, 'Selecciona el APK, APKM o XAPK completo de Waze.');
  const entradas = fin.getUint16(p + 10, true);
  const largo = fin.getUint32(p + 12, true);
  const pos = fin.getUint32(p + 16, true);
  validar(entradas === fin.getUint16(p + 8, true) && entradas <= maximo && largo <= 12 * MIB && pos + largo <= inicio + p);
  const tabla = await tramo(archivo, pos, largo);
  const filas = [];
  const decodificar = new TextDecoder();
  let i = 0;
  for (let n = 0; n < entradas; n++) {
    validar(i + 46 <= largo && tabla.getUint32(i, true) === 0x02014b50);
    const u16 = d => tabla.getUint16(i + d, true);
    const u32 = d => tabla.getUint32(i + d, true);
    const salto = 46 + u16(28) + u16(30) + u16(32);
    validar(i + salto <= largo);
    const nombre = decodificar.decode(new Uint8Array(tabla.buffer, i + 46, u16(28)));
    filas.push({ nombre, cifrado: u16(8) & 1, metodo: u16(10), longitud: u32(20),
      tam: u32(24), cabecera: u32(42), limite: pos });
    i += salto;
  }
  return filas;
}

<<<<<<< HEAD
async function contenido(archivo, entrada) {
=======
export async function contenido(archivo, entrada, esAPK = true) {
  validar(!entrada.cifrado && [0,8].includes(entrada.metodo));
  const maximo = esAPK ? 512 * MIB : 16 * MIB;
  validar(entrada.tam > 0 && entrada.tam <= maximo && entrada.longitud > 0 && entrada.longitud <= maximo + MIB);
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  const { cabecera, nombre, tam, metodo, longitud, limite } = entrada;
  const local = await tramo(archivo, cabecera, 30);
  validar(local.getUint32(0, true) === 0x04034b50 && !(local.getUint16(6, true) & 1)
    && local.getUint16(8, true) === metodo);
  const n = local.getUint16(26, true);
  const titular = await tramo(archivo, cabecera + 30, n);
  validar(new TextDecoder().decode(titular) === nombre);
  const pos = cabecera + 30 + n + local.getUint16(28, true);
  validar(pos + longitud <= limite && (metodo === 8 || longitud === tam));
  let flujo = archivo.slice(pos, pos + longitud).stream();
  if (metodo === 8) flujo = flujo.pipeThrough(new DecompressionStream('deflate-raw'));
  const salida = new Uint8Array(tam);
  let cursor = 0;
  for await (const parte of flujo) {
    validar(cursor + parte.length <= tam);
    salida.set(parte, cursor);
    cursor += parte.length;
  }
<<<<<<< HEAD
  validar(cursor === tam && salida[0] === 80 && salida[1] === 75, 'APK incompleto o dañado.');
=======
  validar(cursor === tam);
  if (esAPK) validar(salida[0] === 80 && salida[1] === 75, 'APK incompleto o dañado.');
>>>>>>> b32a754465d0ffaabfa02c99d9929b8daa503ef4
  return salida;
}

export async function leerPaquete(archivo, densidad = 600) {
  const filas = await directorio(archivo, 65534);
  const nombres = filas.map(f => f.nombre);
  // Un APK universal ya es el archivo firmado. Pasarlo tal cual al gestor
  // de paquetes mantiene intactas su firma, compresión y alineación.
  if (nombres.includes('AndroidManifest.xml')) {
    validar(archivo.size <= 512 * MIB, 'El APK ocupa más de 512 MiB.');
    validar(nombres.filter(n => n === 'AndroidManifest.xml').length === 1 &&
      nombres.includes('classes.dex') && filas.every(f => !f.cifrado && [0, 8].includes(f.metodo)),
      'Selecciona un APK completo de Waze, sin cifrar.');
    validar(nombres.some(n => /^lib\/arm64-v8a\/[^/]+\.so$/.test(n)),
      'Falta el código ARM64. Si tienes base.apk, usa el APKM o XAPK completo.');
    return [{ nombre: 'base.apk', id: 'base', tam: archivo.size,
      leer: async () => new Uint8Array(await archivo.arrayBuffer()) }];
  }
  validar(filas.length <= 4096);
  const elegidos = seleccionar(nombres, densidad);
  return elegidos.map((nombre, i) => {
    const fila = filas.find(f => f.nombre === nombre);
    validar(!fila.cifrado && [0, 8].includes(fila.metodo), 'Se necesita un ZIP sin cifrar, con compresión estándar.');
    validar(fila.tam > 0 && fila.tam <= 512 * MIB && fila.longitud > 0 && fila.longitud <= 513 * MIB);
    return { nombre, id: ['base', 'arm64', 'pantalla', 'es'][i], tam: fila.tam,
      leer: () => contenido(archivo, fila) };
  });
}
