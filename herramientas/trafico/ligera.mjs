// Ejecutar con Node después de generar los tres niveles en Blender.
// Cada nivel nuevo comparte posiciones, UV, normales y AO con el original.
// Se escriben únicamente sus índices en el mismo GLB.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { MeshoptSimplifier as simplificar } from 'meshoptimizer';

const carpeta = fileURLToPath(new URL('../../recursos/modelos/trafico/', import.meta.url));
const limites = [24500, 3910, 396];
const pesos = [.0015, .0015, .0015, .008, .008, .004, .004, .004, .008];
const normalizar = v => v / 65535;
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };

function leer(archivo) {
  const b = readFileSync(archivo), n = b.readUInt32LE(12);
  assert.equal(b.toString('utf8', 0, 4), 'glTF');
  assert.equal(b.readUInt32LE(8), b.length);
  const g = JSON.parse(b.toString('utf8', 20, 20 + n));
  let bin = b.subarray(28 + n);
  // Poder regenerar una o varias piezas sin acumular las versiones anteriores.
  const original = g.extras.original;
  if (original) {
    for (const k of ['scenes', 'nodes', 'meshes', 'bufferViews', 'accessors']) g[k].length = original[k];
    bin = bin.subarray(0, original.bytes);
  } else {
    g.extras.original = { bytes: bin.length };
    for (const k of ['scenes', 'nodes', 'meshes', 'bufferViews', 'accessors']) g.extras.original[k] = g[k].length;
  }
  assert.equal(g.scenes.length, 3);
  const datos = i => {
    const a = g.accessors[i], vista = g.bufferViews[a.bufferView];
    const T = ({ 5126: Float32Array, 5123: Uint16Array, 5121: Uint8Array })[a.componentType];
    return new T(bin.buffer, bin.byteOffset + vista.byteOffset, vista.byteLength / T.BYTES_PER_ELEMENT);
  };
  return { g, bin, datos };
}

function indices(m, datos, objetivo, nivel) {
  const p = m.primitives[0], a = p.attributes;
  const ii = datos(p.indices);
  if (ii.length <= objetivo * 3) return ii;
  const pos = datos(a.POSITION), normales = datos(a.NORMAL), uv = datos(a.TEXCOORD_0);
  const color = datos(a.COLOR_0), acabado = datos(a._ACABADO);
  const atributo = new Float32Array(pos.length / 3 * pesos.length);
  const fijar = new Uint8Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; ++i) {
    // Conservar los dos pliegues que separan la lona de los perfiles
    // sombreados del semirremolque en el nivel intermedio.
    if (m.name === 'remolque1' && uv[i*2] >= 1031*32 && uv[i*2] <= 2033*32 &&
        uv[i*2+1] >= 969*32 && uv[i*2+1] <= 1289*32) fijar[i] = 1;
    atributo.set([normales[i*3], normales[i*3+1], normales[i*3+2],
      normalizar(uv[i*2]), normalizar(uv[i*2+1]), normalizar(color[i*4]),
      normalizar(color[i*4+1]), normalizar(color[i*4+2]), acabado[i*4+3]/255], i * pesos.length);
  }
  // Las luces no se pueden fusionar con la chapa. Se conserva cada lado,
  // incluso cuando solo se ve un píxel. Tampoco se colapsa una matrícula.
  const grupos = new Map(), lado = i => pos[i*3];
  for (let i = 0; i < ii.length; i += 3) {
    const tag = acabado[ii[i]*4+2];
    const x = lado(ii[i]) + lado(ii[i+1]) + lado(ii[i+2]);
    const k = [2,3,4,6].includes(tag) ? tag * Math.sign(x || 1) : tag;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(ii[i], ii[i+1], ii[i+2]);
  }
  const reducir = (tri, tope, proteger) => {
    if (tri.length <= tope * 3) return tri;
    const opciones = proteger ? ['RegularizeLight', 'Sparse'] : ['RegularizeLight', 'Sparse', 'Prune'];
    const [out] = simplificar.simplifyWithAttributes(Uint32Array.from(tri), pos, 3, atributo,
      pesos.length, pesos, fijar, 3 * tope, 1, opciones);
    assert.ok(out.length > 0, m.name + ' sin geometría');
    return out;
  };
  const out = [];
  for (const [k, t] of grupos) {
    if (k === 0 || k === 1) continue;
    const conservacion = [5,7].includes(k) ? 1 : [1,.55,.27][nivel];
    out.push(...reducir(t, Math.max(4, Math.floor(conservacion*t.length/3)), true));
  }
  const pintado = grupos.get(1) || [], resto = grupos.get(0) || [];
  const presupuesto = objetivo - out.length/3;
  const preferencia = nivel === 0 ? 1.22 : 1.32;
  const proporcion = pintado.length * preferencia / (pintado.length * preferencia + resto.length);
  if (pintado.length) out.push(...reducir(pintado, Math.max(8, Math.floor(presupuesto*proporcion)), false));
  if (resto.length) out.push(...reducir(resto, Math.max(8, objetivo - out.length/3), false));
  return Uint16Array.from(out);
}

function juego(archivo) {
  const { g, bin, datos } = leer(archivo);
  const trozos = [bin];
  let bytes = bin.length;
  const guardar = ii => {
    const bufferView = g.bufferViews.length;
    g.bufferViews.push({ buffer: 0, byteLength: ii.byteLength, byteOffset: bytes, target: 34963 });
    const accessor = g.accessors.length;
    g.accessors.push({ bufferView, count: ii.length, type: 'SCALAR', componentType: 5123 });
    const resto = -ii.byteLength & 3;
    trozos.push(Buffer.from(ii.buffer, ii.byteOffset, ii.byteLength), Buffer.alloc(resto));
    bytes += ii.byteLength + resto;
    return accessor;
  };
  const suma = [];
  for (const [n, limite] of limites.entries()) {
    const originales = g.scenes[n].nodes.map(i => g.nodes[i]);
    const piezas = [...new Set(originales.map(o => g.meshes[o.mesh]))];
    const pieza = nombre => piezas.find(m => m.name === nombre + n);
    const caras = m => g.accessors[m.primitives[0].indices].count / 3;
    const ruedas = 2*g.extras.ejes.length, largos = ruedas === 10;
    const nr = largos ? [425, 76, 16][n] : [1060, 142, 24][n];
    const rueda = indices(pieza('rueda'), datos, nr, n);
    const resto = limite - rueda.length/3*ruedas - caras(pieza('cristal'));
    const carroceria = caras(pieza('chapa')) + (largos ? caras(pieza('remolque')) : 0);
    const nuevos = new Map();
    for (const m of piezas) {
      const cupo = Math.floor(resto * caras(m) / carroceria);
      const clonar = m === pieza('cristal');
      const p = m.primitives[0], q = { ...p };
      if (!clonar) q.indices = guardar(m === pieza('rueda') ? rueda : indices(m, datos, cupo, n));
      const nombre = m.name.slice(0, -1) + (n + 3);
      nuevos.set(m, g.meshes.length);
      g.meshes.push({ name: nombre, primitives: [q] });
    }
    const escena = { name: 'Juego' + n, nodes: [] };
    let total = 0;
    for (const o of originales) {
      const mesh = nuevos.get(g.meshes[o.mesh]);
      total += caras(g.meshes[mesh]);
      escena.nodes.push(g.nodes.length);
      const name = o.name.replace(String(n), String(n+3));
      g.nodes.push({ ...o, mesh, name });
    }
    suma.push(total);
    g.scenes.push(escena);
  }
  g.extras.juego = suma;
  g.buffers[0].byteLength = bytes;
  const json = Buffer.from(JSON.stringify(g)), extra = -json.length & 3;
  const tam = json.length + extra;
  const resultado = Buffer.concat([Buffer.from('glTF'), u32(2), u32(28+tam+bytes), u32(tam), Buffer.from('JSON'),
    json, Buffer.alloc(extra, 32), u32(bytes), Buffer.from('BIN\0'), ...trozos]);
  console.log(g.extras.tipo.padEnd(12), ...suma, resultado.length, 'bytes');
  assert.ok(suma.every((t,i) => t < [25000,4000,400][i]), 'Fuera del presupuesto de juego');
  writeFileSync(archivo+'.tmp', resultado);
  renameSync(archivo+'.tmp', archivo);
}
await simplificar.ready;
for (const nombre of readdirSync(carpeta).filter(s => s.endsWith('.glb')).sort()) juego(join(carpeta, nombre));
