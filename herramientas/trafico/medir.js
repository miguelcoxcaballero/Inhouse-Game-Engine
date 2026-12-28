// Comparación A/B por pares con el detector y los sensores reales, sin modificar el piloto.
import * as THREE from 'three';
import { Fleet as Antes } from '../../src/cars.js';
import { Fleet as Despues, SPECS, TIPOS, enJuego } from '../../src/flota.js';
import { Road } from '../../src/road.js';
import { crearRender } from '../../src/render.js';
import { cargarTexturas } from '../../src/mundo/base.js';
import { crearCielo, SOL } from '../../src/mundo/cielo.js';
import { equipar } from '../../src/mundo/via.js';
import { calzada, terreno } from '../../src/mundo/suelo.js';
import { Sensores, CAMARAS } from '../../src/sensores.js';

const q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const semilla = 2026;
const casos = [
  // posición en la autovía, carril de la cámara, carril del objetivo, color, desplazamiento lateral
  [.034, 2, 2, '#c6cfd1', -.13],
  [.079, 1, 2, '#922126', .14],
  [.112, 2, 1, '#282b32', .11],
  [.158, 1, 1, '#ededef', -.17],
  [.187, 2, 2, '#2b4265', .03],
  [.238, 1, 2, '#989995', -.04],
  [.289, 2, 1, '#52686c', .19],
  [.358, 1, 1, '#dad1b9', -.17]
];
const n = Math.min(casos.length, Math.max(1, Math.trunc(Number(q.get('casos'))) || casos.length));
const distancias = [15, 30, 60], vistas = ['frontal', 'trasera'];
const datos = { semilla, casos: casos.slice(0, n), umbralIoU: .5, camara: CAMARAS.del, pares: [] };
datos.perfil = enJuego ? 'juego' : 'estudio';
$('despues').nextElementSibling.querySelector('small').textContent = enJuego ? 'Juego' : 'Estudio';
const modelo = new URL('../../recursos/modelos/vehiculos.onnx', import.meta.url);

function llamada(worker, m, transfer = []) {
  return new Promise((ok, error) => {
    worker.onerror = e => error(new Error(e.message));
    worker.onmessage = ({ data }) => data.k === 'error' ? error(new Error(data.e)) : ok(data);
    worker.postMessage(m, transfer);
  });
}

function pose(p, d) {
  const ang = Math.PI / 2 - Math.atan2(p.tz * d, p.tx * d);
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-Math.atan(p.grade) * d, ang, 0, 'YXZ'))
    .setPosition(p.x, p.y, p.z);
}

function volumen(camara, matriz, largo, ancho, alto) {
  const caja = new THREE.Box2();
  for (const x of [-ancho / 2, ancho / 2]) for (const y of [0, alto]) for (const z of [-largo / 2, largo / 2]) {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(matriz).project(camara);
    caja.expandByPoint(new THREE.Vector2((p.x + 1) * 320, (1 - p.y) * 180));
  }
  return { x0:caja.min.x, x1:caja.max.x, y0:caja.min.y, y1:caja.max.y };
}

function iou(a, b) {
  const area = q => (q.x1 - q.x0) * (q.y1 - q.y0);
  const x = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
  const y = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  return x * y / (area(a) + area(b) - x * y);
}

function evaluar({ px, R, ms }, ref, canvas) {
  const ctx = canvas.getContext('2d');
  ctx.putImageData(new ImageData(px, 640, 360), 0, 0);
  function marcar(c, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
  }
  marcar(ref, '#2370ff');
  let mejor = 0, detectado = null;
  for (const r of R) {
    if (r.cl === 'moto') continue;
    const t = iou(ref, r);
    if (t > mejor) { mejor = t; detectado = r; }
  }
  if (detectado) marcar(detectado, '#2aff7b');
  return { acierto: mejor >= datos.umbralIoU, iou: mejor, ms, detectado };
}

function resumir() {
  $('resumen').replaceChildren();
  const resumen = [];
  for (const vista of vistas) for (const d of distancias) {
    const v = datos.pares.filter(p => p.vista === vista && p.d === d);
    if (!v.length) continue;
    const antes = v.filter(p => p.antes.acierto).length;
    const despues = v.filter(p => p.despues.acierto).length;
    const por = x => (x * 100 / v.length).toFixed(1).replace('.', ',');
    const porcentaje = x => por(x) + ' % (' + x + '/' + v.length + ')';
    const tr = document.createElement('tr');
    for (const valor of [vista, d + ' m', porcentaje(antes), porcentaje(despues), por(despues - antes) + ' pp']) {
      const td = document.createElement('td');
      td.textContent = valor;
      tr.append(td);
    }
    $('resumen').append(tr);
    resumen.push({ vista, d, antes, despues, total: v.length });
  }
  datos.resumen = resumen;
}

async function medir() {
  $('iniciar').disabled = true;
  $('estado').textContent = 'Cargando cámara, terreno y detector…';
  const detector = new Worker(new URL('../../src/piloto/detector.js', import.meta.url), { type: 'module' });
  try {
    const [r] = await Promise.all([crearRender(q), llamada(detector, { k:'ini', url:modelo.href }),
                                    cargarTexturas(() => {}, false, 4)]);
    r.setSize(640, 360);
    datos.motor = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    $('motor').textContent = datos.motor;
    const escena = new THREE.Scene(), road = new Road(semilla);
    const cielo = crearCielo(r, escena, { sombras: 0 });
    terreno(road, escena, true, 2048);
    calzada(road, escena);
    equipar(road, escena);
    const sensores = new Sensores(r, escena, cielo, { muestras: 4, semilla });
    // Encerrar el coche en una única sombra local evita variar el contraste entre pares.
    const { sol } = cielo;
    sol.castShadow = true;
    sol.shadow.mapSize.set(768, 768);
    Object.assign(sol.shadow.camera, { near:.1, far:125, left:-16, right:16, top:16, bottom:-16 });
    sol.shadow.camera.updateProjectionMatrix();
    sol.shadow.normalBias = .018;
    sol.shadow.bias = -.00012;
    const total = TIPOS.length * n * 2 * distancias.length;
    $('barra').max = total;
    for (const tipo of TIPOS) {
      const p = SPECS[tipo], largo = p.truck ? 15.3 : p.L;
      const viejo = new Antes(tipo, 1, {size:1024}).addTo(escena);
      const lejano = new Antes(tipo, 1, {bajo:viejo}).addTo(escena);
      const nuevo = new Despues(tipo, 1).addTo(escena);
      for (let caso = 0; caso < n; ++caso) {
        const [fraccion, ca, cb, color, u] = casos[caso], s = road.L * fraccion;
        const cam = pose(road.at(s, road.laneU(s, ca)), 1);
        const pintura = new THREE.Color(color);
        for (const vista of vistas) for (const d of distancias) {
          const s1 = s + .5 + d + largo / 2;
          const punto = road.at(s1, road.laneU(s1, cb) + u);
          const base = pose(punto, vista === 'frontal' ? -1 : 1);
          // La caja de choque está centrada. En cars.js el origen del camión está en la tractora.
          const antigua = p.truck ? base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 4.7)) : base;
          sol.target.position.set(punto.x, punto.y, punto.z);
          sol.position.copy(sol.target.position).addScaledVector(SOL, 60);
          const par = { tipo, caso, vista, d }, fotos = {};
          const t = .333 * datos.pares.length;
          const colorReal = pintura.clone();
          for (const [clave, f, mat] of [['antes', d + largo / 2 > 34 ? lejano : viejo, antigua],
                                         ['despues', nuevo, base]]) {
            f.set(0, mat, .8, 0, 0, 0, 0, 0);
            // cars.js puede sustituir la pintura solicitada por otro color de cabina.
            // Reutilizar su color efectivo garantiza que ambos camiones coincidan.
            f.setColor(0, colorReal, pintura);
            if (clave === 'antes') {
              colorReal.fromBufferAttribute(f.paint, 0);
              par.color = '#' + colorReal.getHexString();
            }
            f.count(1);
            f.commit();
            const foto = await sensores.imagen('del', cam, t, false);
            const ref = volumen(sensores.del.cam, base, largo, p.W, p.truck ? 3.84 : p.H);
            const result = await llamada(detector, { ...foto, k:'det', cual:'del' }, [foto.px.buffer]);
            par.ref = ref;
            fotos[clave] = result;
            f.count(0);
          }
          // Presentar las dos fotos a la vez evita mezclar distancias durante la siguiente inferencia.
          for (const k of ['antes', 'despues']) par[k] = evaluar(fotos[k], par.ref, $(k));
          datos.pares.push(par);
          $('barra').value = datos.pares.length;
          $('porcentaje').textContent = Math.floor(datos.pares.length * 100 / total) + ' %';
          $('estado').textContent = datos.pares.length + ' / ' + total + ' · ' + tipo + ' · ' + vista + ' · ' + d + ' m · escenario ' + (caso + 1);
          resumir();
          window.dispatchEvent(new CustomEvent('medicion', {detail:par}));
        }
      }
      nuevo.dispose();
      for (const f of [viejo, lejano]) for (const obj of [f.body, f.wheels]) {
        escena.remove(obj);
        obj.dispose();
        obj.geometry.dispose();
        obj.material.dispose();
      }
      viejo.at.t.dispose();
      viejo.at.te.dispose();
    }
    $('estado').textContent = total + ' pares medidos con el detector del piloto.';
    $('descargar').disabled = false;
    window.resultado = datos;
  } finally { detector.terminate(); }
}

function iniciar() {
  medir().catch(e => {
    $('estado').textContent = 'No se pudo completar la medición. ' + e.message;
    window.fallo = e.stack || String(e);
    console.error(e);
  });
}
$('iniciar').onclick = iniciar;
$('descargar').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(datos)], {type:'application/json'}));
  link.download = 'comparacion-' + datos.perfil + '-' + datos.motor + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
$('escenarios').textContent = n + (n === 1 ? ' escenario por vehículo' : ' escenarios por vehículo');
const vuelta = new URLSearchParams({ flota: datos.perfil });
for (const clave of ['gl', 'tipo', 'nivel']) if (q.has(clave)) vuelta.set(clave, q.get(clave));
document.querySelector('nav a').search = vuelta;
if (q.has('auto')) iniciar();
