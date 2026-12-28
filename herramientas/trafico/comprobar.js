// Pruebas independientes de los datos de las instancias y del pase de color.
import * as T from 'three';
import { Fleet, TIPOS } from '../../src/flota.js';
import { Trafico } from '../../src/trafico.js';
import { Road } from '../../src/road.js';
import { Coche } from '../../src/fisica.js';
import { Recorte } from '../../src/recorte.js';

function exigir(ok, texto) {
  if (!ok) throw new Error(texto);
}
const cerca = (a, b) => Math.abs(a - b) < 1e-5;

function probarModelo(tipo) {
  const escena = new T.Scene(), camara = new T.PerspectiveCamera();
  const claves = [{}, {}, {}], distancias = [12, 45, 170];
  const colores = [0xa91918, 0x123456, 0x718954].map(color => new T.Color(color));
  const f = new Fleet(tipo, 3).addTo(escena);
  const otro = new Fleet(tipo, 3, { bajo: f }).addTo(escena);
  const m = new T.Matrix4(), suspension = new T.Matrix4().makeTranslation(0, .03, 0);
  const comprobar = (ok, texto) => exigir(ok, tipo + ' · ' + texto);
  for (let i = 0; i < 3; ++i) {
    f.set(i, m.makeTranslation(0, 0, distancias[i]), .17, .2,
      +(i === 2), +(i === 0), +(i === 1), +(i === 0), suspension, .21);
    f.setColor(i, colores[i], claves[i]);
  }
  f.count(3);
  f.commit();
  f.grupo.update(camara);
  comprobar(f.grupo === otro.grupo, 'compartir lotes entre las dos flotas');
  const piezas = f.niveles.flatMap(l => l.partes);
  comprobar(piezas.length === 6 && new Set(piezas.map(m => m.material)).size === 4,
    'presupuesto de mallas y materiales');
  for (const [i, lote] of f.niveles.entries()) {
    comprobar(lote.body.count === 1 && lote.glass.count === 1 && lote.body.geometry.instanceCount === 1,
      'instancias por nivel');
    comprobar(lote.partes.every(p => p.visible && p.count > 0), 'visibilidad');
    comprobar(cerca(lote.paint.getX(0), colores[i].r) && cerca(lote.paint.getY(0), colores[i].g) &&
      cerca(lote.paint.getZ(0), colores[i].b), 'pintura');
    const lu = lote.state;
    comprobar(lu.getX(0) === +(i === 2) && lu.getY(0) === +(i === 0) &&
      lu.getZ(0) === +(i === 1) && lu.getW(0) === +(i === 0), 'luces por instancia');
    const tri = lote.partes.reduce((s, pieza) => s + pieza.geometry.index.count * pieza.count / 3, 0);
    comprobar(tri === f.triangulos[i], 'recuento de triángulos');
    lote.glass.getMatrixAt(0, m);
    const {datos, body} = lote;
    const pos = body.geometry.attributes.fPieza;
    const rueda = new Set();
    for (let k = 0; k < pos.count; ++k) {
      if (pos.getW(k) >= 2) {
        rueda.add(pos.getX(k) + '/' + pos.getZ(k));
        comprobar(cerca(Math.abs(pos.getX(k)), f.wx) && cerca(pos.getY(k), f.p.r), 'centro de rueda');
        comprobar(pos.getW(k) === 2 ? cerca(pos.getZ(k), f.zf) : !cerca(pos.getZ(k), f.zf), 'eje delantero');
      }
    }
    comprobar(rueda.size === f.axles.length * 2, 'número de ruedas');
    const e = datos.array;
    comprobar(cerca(m.elements[13], .03) && cerca(e[7], .03) && cerca(e[19], 0), 'suspensión');
    comprobar(cerca(e[11], distancias[i]) && cerca(e[23], distancias[i]), 'posición');
    comprobar(cerca(e[32], Math.cos(.17)) && cerca(e[33], Math.sin(.17)), 'rodadura');
    comprobar(cerca(e[34], Math.cos(.2)) && cerca(e[35], Math.sin(.2)), 'dirección');
    comprobar(datos.updateRanges.length === 1 && datos.updateRanges[0].count === datos.stride,
      'transferencia por lote');
    if (f.p.truck) {
      const pivote = new T.Vector3(0, 0, f.zr).applyMatrix4(f.filas[i].caja);
      comprobar(cerca(e[37], Math.sin(.21)) && cerca(e[38], f.zr) &&
        cerca(pivote.x, 0) && cerca(pivote.z, distancias[i] + f.zr), 'articulación en la quinta rueda');
    }
  }
  otro.setColor(0, colores[2], claves[2]);
  comprobar(otro.paint.getW(0) === f.paint.getW(2), 'matrícula al cambiar de lote');
  otro.set(0, m.makeTranslation(0, 0, 47));
  otro.count(1);
  otro.commit();
  f.grupo.update(camara);
  comprobar(f.niveles[1].body.count === 2, 'un solo lote medio para ambas distancias');
  // El recorte del motor trabaja en el orden de entrada y restaura los
  // contadores tras cada pase. Probarlo sin alterar las matrices de la GPU.
  const cambios = [];
  const pon = (o,k,v) => { cambios.push([o,k,o[k]]); o[k] = v; };
  const porLote = Recorte.prototype.flota.length >= 4;
  const recortar = q => Recorte.prototype.flota(q, (_x,_y,z) => z < 46, pon, true);
  const antes = f.niveles.map(l => l.datos.version);
  recortar(f);
  recortar(otro);
  if (porLote) {
    comprobar(f.lotes.length === 3 && !otro.lotes.length, 'cada lote se procesa una vez');
    comprobar(f.lotes[0].body.geometry === f.lotes[0].ligeras[0][1] &&
      f.lotes[1].glass.geometry === f.lotes[1].ligeras[1][1], 'geometría para sombras y espejos');
  } else {
    comprobar(f.body.count === 2 && otro.body.count === 0, 'recorte de dos grupos del mismo tipo');
  }
  comprobar(f.niveles.every((l,j) => l.body.count === +(j < 2) && l.glass.count === l.body.count &&
    l.body.geometry.instanceCount === l.body.count), 'recorte de chapa y cristal');
  for (const [o,k,v] of cambios.reverse()) o[k] = v;
  comprobar(f.niveles.every((l,j) => l.body.count === (j === 1 ? 2 : 1) &&
    l.datos.version === antes[j]), 'restauración sin reenvíos');
  const yo = { x: 0, y: 0, z: 0 };
  f.camara = otro.camara = yo;
  f.count(3);
  f.commit();
  otro.count(1);
  otro.commit();
  const espejo = new T.PerspectiveCamera();
  espejo.position.set(0, 0, 174);
  espejo.updateMatrixWorld();
  for (let i = 0; i < 10; ++i) f.grupo.update(i % 2 ? camara : espejo);
  comprobar(f.niveles.every((l,j) => l.m === (j === 1 ? 2 : 1) &&
    l.body.count === l.m && l.datos.version === antes[j] + 1), 'un envío en diez vistas');
  comprobar(f.niveles[0].glass.instanceMatrix.count === 3, 'capacidad del nivel cercano');
  comprobar(f.niveles[1].body.instanceMatrix.array[30] === 47, 'posición para el recorte');
  f.body.layers.mask = 0;
  comprobar(piezas.every(p => p.layers.mask === 0), 'ocultar la flota al medir el juego');
  f.body.layers.mask = 1;
  f.count(0);
  otro.grupo.update(camara);
  comprobar(otro.grupo.visible && otro.niveles[1].body.count === 1, 'lote lejano independiente');
  otro.count(0);
  comprobar(!f.grupo.visible && f.niveles.every(l => l.partes.every(p => !p.count)), 'vaciado');
  f.dispose();
  otro.dispose();
  comprobar(!escena.children.length, 'retirada de la escena');
}

export function comprobar() {
  TIPOS.forEach(probarModelo);
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(), road = new Road(2026);
  // Prueba aislada de tráfico, sin construir el mundo ni dibujar pasos de peatones.
  road.cebras = [];
  const yo = new Coche(road, road.L * .034);
  const tra = new Trafico(road, escena, { n: 46, semilla: 2026 });
  const flotas = Object.values(tra.flotas);
  const nueva = flotas.every(f => f instanceof Fleet);
  const grupos = nueva ? [...new Set(flotas.map(f => f.grupo))] : [];
  const tiempos = [];
  let coches = 0;
  for (let i = 0; i < 1080; ++i) {
    yo.colocar(road.L * .034 + i * 26 / 60);
    yo.vx = 26;
    camara.position.set(yo.x, yo.y + 1.262, yo.z);
    camara.updateMatrixWorld();
    tra.paso(1 / 60, yo);
    const inicio = performance.now();
    tra.dibujar(yo, i % 150 < 75 ? 1 : 0, i / 60);
    for (const grupo of grupos) grupo.update(camara);
    const dt = performance.now() - inicio;
    if (i >= 80) tiempos.push(dt);
    for (const f of flotas) coches += f.n;
    for (const g of grupos) {
      let esperados = 0;
      for (const f of g.flotas) esperados += f.n;
      exigir(esperados === g.niveles.reduce((s, l) => s + l.body.count, 0), 'Faltan instancias de ' + g.tipo);
      if (i % 60 === 0) for (const lote of g.niveles) {
        const {datos, glass} = lote;
        const valores = datos.array.subarray(0, glass.count * datos.stride);
        exigir(valores.every(Number.isFinite) &&
          glass.instanceMatrix.array.subarray(0, glass.count * 16).every(Number.isFinite),
          'Transformación inválida en ' + g.tipo);
      }
    }
  }
  exigir(coches > 0, 'El simulador no generó tráfico durante la prueba');
  tiempos.sort((a, b) => a - b);
  return {
    tipos: TIPOS.length, flota: nueva ? 'Nueva' : 'Original', muestras: tiempos.length,
    vehiculosMedios: coches / 1080, mediaMs: tiempos.reduce((s, t) => s + t, 0) / tiempos.length,
    p50ms: tiempos[499], p95ms: tiempos[949]
  };
}

// Aísla el pase de color de la flota del suelo, el cielo y los pases de sombra.
// Se dibujan dos grupos a la vez. Ambos contienen vehículos del nivel medio.
export async function comprobarDibujo(webgl = false) {
  const renderer = new T.WebGPURenderer({ forceWebGL: webgl });
  const resultados = [];
  try {
    await renderer.init();
    renderer.setSize(640, 360, false);
    const camara = new T.PerspectiveCamera(42, 640 / 360, .1, 260);
    camara.position.y = 1.262;
    const escena = new T.Scene();
    escena.add(new T.HemisphereLight(0xfffcf4, 0x7d8184, 1.7));
    // Three puede añadir un pase de salida para convertir el color del
    // lienzo. Medirlo en la misma escena vacía y conservar ambos contadores.
    renderer.info.reset();
    renderer.render(escena, camara);
    const fondo = { llamadas: renderer.info.render.drawCalls, triangulos: renderer.info.render.triangles };
    const motores = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    const materiales = new Set();
    for (const tipo of TIPOS) {
      const a = new Fleet(tipo, 2).addTo(escena);
      const b = new Fleet(tipo, 2, { bajo: a }).addTo(escena);
      for (const [f, z, x] of [[a, [13, 33], -1.6], [b, [65, 155], 1.6]]) {
        for (let i = 0; i < 2; ++i) {
          f.set(i, new T.Matrix4().makeTranslation(x, 0, -z[i]), .8, -.2, i, 1-i, 0, 1);
          f.setColor(i, new T.Color(i ? '#ac1a1c' : '#1a358a'));
        }
        f.count(2);
        f.commit();
      }
      renderer.info.reset();
      renderer.render(escena, camara);
      const { drawCalls: totales, triangles: caras } = renderer.info.render;
      const llamadas = totales - fondo.llamadas, triangulos = caras - fondo.triangulos;
      const lotes = a.niveles;
      for (const l of lotes) for (const m of l.partes) materiales.add(m.material);
      const previsto = a.triangulos[0] + a.triangulos[1] * 2 + a.triangulos[2];
      exigir(llamadas === 6, tipo + ' · se midieron ' + llamadas + ' llamadas');
      exigir(triangulos === previsto, tipo + ' · se midieron ' + triangulos + ' triángulos, se esperaban ' + previsto);
      resultados.push({ tipo, totales, llamadas, triangulos, niveles: lotes.map(l => l.body.count) });
      a.dispose();
      b.dispose();
    }
    exigir(materiales.size === 4, 'Se esperaban cuatro materiales compartidos');
    return { motor: motores, fondo, materiales: materiales.size, resultados };
  } finally { renderer.dispose(); }
}
