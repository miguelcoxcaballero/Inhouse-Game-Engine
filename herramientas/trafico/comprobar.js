// Comprobaciones de los datos enviados al renderer. No dibuja ni mide FPS.
import * as T from 'three';
import { Fleet, TIPOS } from '../../src/flota.js';
import { Trafico } from '../../src/trafico.js';
import { Road } from '../../src/road.js';
import { Coche } from '../../src/fisica.js';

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
  for (const [i, lote] of f.niveles.entries()) {
    comprobar(lote.body.count === 1 && lote.glass.count === 1 && lote.wheels.count === f.axles.length * 2,
      'instancias por nivel');
    comprobar(lote.partes.every(p => p.visible && p.count > 0), 'visibilidad');
    comprobar(cerca(lote.paint.getX(0), colores[i].r) && cerca(lote.paint.getY(0), colores[i].g) &&
      cerca(lote.paint.getZ(0), colores[i].b), 'pintura');
    const lu = lote.state;
    comprobar(lu.getX(0) === +(i === 2) && lu.getY(0) === +(i === 0) &&
      lu.getZ(0) === +(i === 1) && lu.getW(0) === +(i === 0), 'luces por instancia');
    const tri = lote.partes.reduce((s, pieza) => s + pieza.geometry.index.count * pieza.count / 3, 0);
    comprobar(tri === f.triangulos[i], 'recuento de triángulos');
    lote.body.getMatrixAt(0, m);
    comprobar(cerca(m.elements[13], .03), 'suspensión de la carrocería');
    lote.wheels.getMatrixAt(0, m);
    comprobar(cerca(m.elements[12], f.wx) && cerca(m.elements[13], f.p.r), 'rueda izquierda');
    comprobar(cerca(m.elements[2], -Math.sin(.2)), 'dirección');
    comprobar(cerca(m.elements[9], -Math.sin(.17)), 'rodadura');
    lote.wheels.getMatrixAt(1, m);
    comprobar(cerca(m.elements[12], -f.wx) && cerca(m.elements[13], f.p.r), 'rueda derecha');
    lote.wheels.getMatrixAt(2, m);
    comprobar(cerca(m.elements[2], 0), 'eje trasero');
    if (f.p.truck) {
      lote.trailer.getMatrixAt(0, m);
      const pivote = new T.Vector3(0, 0, f.zr).applyMatrix4(m);
      comprobar(cerca(m.elements[8], Math.sin(.21)) && cerca(pivote.x, 0) &&
        cerca(pivote.z, distancias[i] + f.zr), 'articulación en la quinta rueda');
    }
  }
  otro.setColor(0, colores[2], claves[2]);
  comprobar(otro.paint.getW(0) === f.paint.getW(2), 'matrícula al cambiar de lote');
  f.count(0);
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
    if (nueva) for (const f of flotas) f.grupo.update(camara);
    const dt = performance.now() - inicio;
    if (i >= 80) tiempos.push(dt);
    for (const f of flotas) {
      coches += f.n;
      if (!nueva) continue;
      exigir(f.n === f.niveles.reduce((s, l) => s + l.body.count, 0), 'Faltan instancias de ' + f.kind);
      if (i % 60 === 0) for (const lote of f.niveles) for (const pieza of lote.partes) {
        const valores = pieza.instanceMatrix.array.subarray(0, pieza.count * 16);
        exigir(valores.every(Number.isFinite), 'Transformación inválida en ' + f.kind);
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
