// Contrato entre el generador de GLB y el material opaco de src/flota.js.
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const tipos = ['utilitario', 'compacto', 'berlina', 'familiar', 'suv', 'furgoneta', 'autobus', 'camion'];
const blanco = Math.round(.984375 * 65535);

function comprobar(glb, nombre) {
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  const fin = 20 + glb.readUInt32LE(12);
  const g = JSON.parse(glb.toString('utf8', 20, fin));
  assert.equal(g.extras.tipo, nombre);
  const bin = glb.subarray(fin + 8);
  function leer(indice, tipo, componente, n) {
    const a = g.accessors[indice], v = g.bufferViews[a.bufferView];
    assert.equal(a.type, tipo);
    assert.equal(a.componentType, componente);
    assert.equal(!!a.normalized, tipo !== 'SCALAR');
    const inicio = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const bytes = componente === 5121 ? 1 : 2;
    const paso = v.byteStride ?? n * bytes;
    return (i, j = 0) => {
      assert.ok(i < a.count);
      return bin.readUIntLE(inicio + paso*i + bytes*j, bytes);
    };
  }
  let opacos = 0, planos = 0, pintura = 0;
  const niveles = new Set();
  for (const m of g.meshes) {
    if (m.name.startsWith('cristal')) continue; // Otro material, no consulta el atlas.
    if (/^chapa[0-5]$/.test(m.name)) niveles.add(m.name);
    for (const p of m.primitives) {
      const n = g.accessors[p.indices].count;
      const vertice = leer(p.indices, 'SCALAR', 5123, 1);
      const uv = leer(p.attributes.TEXCOORD_0, 'VEC2', 5123, 2);
      const acabado = leer(p.attributes._ACABADO, 'VEC4', 5121, 4);
      assert.equal(n % 3, 0);
      for (let i=0; i<n; i+=3) {
        let uMax = 0, vMax = 0, blancos = 0, pintados = 0;
        for (let j=i; j<i+3; j++) {
          const k = vertice(j), u = uv(k,0), v = uv(k,1);
          uMax = Math.max(u, uMax);
          vMax = Math.max(v, vMax);
          blancos += Number(u===blanco && v===blanco);
          pintados += Number(acabado(k,2)===1);
        }
        // Excluir también un posible cruce por interpolación, no solo en los vértices.
        if (uMax > .9*65535 && vMax > .97*65535) assert.equal(blancos, 3, m.name);
        if (pintados) {
          assert.equal(pintados, 3, m.name);
          assert.equal(blancos, 3, m.name);
          pintura++;
        }
        if (blancos===3) planos++;
        opacos++;
      }
    }
  }
  assert.equal(niveles.size, 6);
  assert.ok(opacos > planos && planos >= pintura && pintura > 0);
  return { opacos, planos, pintura };
}

test('la marca blanca y las zonas con dibujo no se mezclan en la flota', async t => {
  const total = { opacos:0, planos:0, pintura:0 };
  for (const tipo of tipos) {
    const glb = await readFile(new URL('../recursos/modelos/trafico/' + tipo + '.glb', import.meta.url));
    const r = comprobar(glb, tipo);
    for (const clave in total) total[clave] += r[clave];
  }
  t.diagnostic(JSON.stringify(total));
});
