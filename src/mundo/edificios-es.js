// Plantas locales de OpenStreetMap. Metros, Y vertical, anillos en el plano XZ.
// Las rutas relativas también funcionan en un worker de módulos sin importmap.
import * as THREE from '../../lib/three.webgpu.js';
import { CAPA as C, materialesEdificios } from '../../recursos/tex/edificios/materiales.js';
export { materialesEdificios, cargarMaterialesEdificios } from '../../recursos/tex/edificios/materiales.js';

const ESTILOS = {
  // plantas mín./máx., crujía, altura de planta baja, alzada típica, paredes
  madrid:       [5, 8, 3.45, 4.05, 2.98, [0xd48b68, 0xb87559, 0xc98e72, 0xb85d45, 0xe9b789]],
  barcelona:    [5, 7, 3.18, 4.45, 3.35, [0xe3b67e, 0xeecf9e, 0xc99073, 0xe4c49e, 0xdecfba, 0xc4c5ac]],
  valencia:     [5, 8, 3.32, 4.35, 3.23, [0xf8e8cb, 0xf1dcb3, 0xd8bc97, 0xf5ebd7, 0xe9b495, 0xc8d4cd]],
  norte:        [4, 6, 2.82, 4.10, 3.07, [0xcebead, 0xc8c3b4, 0xdfddcf, 0xb0a59a, 0xc0ad9c]],
  andalucia:    [2, 3, 3.04, 3.24, 2.85, [0xfffdf7, 0xfffcf4, 0xf8f8f3, 0xfbf9f5]],
  castilla:     [2, 3, 3.48, 3.13, 2.86, [0xc0a37c, 0xd1ac82, 0xd4b494, 0xe6ccaa, 0xbd9e84]],
  costa:        [7, 15, 3.6, 4.05, 2.91, [0xf2eeea, 0xe5d5ba, 0xf7ebdb, 0xf2d092, 0xeee9da]],
  industrial:   [1, 1, 7.00, 8.00, 4.00, [0xcccecd, 0xa2b4bb, 0xccc6be, 0xb8bdc6]],
  urbanizacion: [2, 2, 3.66, 3.12, 2.86, [0xe7d4be, 0xd49d7d, 0xefdab0, 0xb97658, 0xf5ebe1]]
};
const ALIAS = {
  ensanche: 'barcelona', eixample: 'barcelona', andaluz: 'andalucia', blanco: 'andalucia',
  castellano: 'castilla', poligono: 'industrial', chalets: 'urbanizacion', adosados: 'urbanizacion'
};
const marca = (k, semilla = 2166136261) => {
  k = String(k);
  for (let i = 0; i < k.length; i++) semilla = Math.imul(semilla ^ k.charCodeAt(i), 16777619);
  return semilla >>> 0;
};
function azar(semilla) {
  return () => {
    semilla = semilla + 0x6d2b79f5 | 0;
    let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const elegir = (a, r) => a[Math.floor(r() * a.length)];
const limitar = (a, b, x) => Math.min(b, Math.max(a, x));
const colores = new Map();
function color(c) {
  if (!colores.has(c)) colores.set(c, new THREE.Color(c).toArray());
  return colores.get(c);
}
const BLANCO = 0xfffcf4, HIERRO = 0x323234, MADERA = 0x815439;
const PASO = 13;
class Lote {
  constructor(n) {
    this.v = new Float32Array(PASO * n);
    this.i = new Uint32Array(2 * n);
    this.n = this.usados = 0;
  }
  reservar(cuenta, indices) {
    if ((this.n + cuenta) * PASO > this.v.length) {
      const v = new Float32Array(this.v.length * 2);
      v.set(this.v); this.v = v;
    }
    if (this.usados + indices > this.i.length) {
      const i = new Uint32Array(this.i.length * 2);
      i.set(this.i); this.i = i;
    }
  }
  vertice(x, y, z, nx, ny, nz, u, v, tinte, capa, luz, ao) {
    const d = this.v, k = this.n++ * PASO;
    d[k] = x; d[k + 1] = y; d[k + 2] = z;
    d[k + 3] = nx; d[k + 4] = ny; d[k + 5] = nz;
    d[k + 6] = u; d[k + 7] = v;
    d[k + 8] = tinte[0] * ao; d[k + 9] = tinte[1] * ao; d[k + 10] = tinte[2] * ao;
    d[k + 11] = capa; d[k + 12] = luz;
  }
  indices(cuatro = true) {
    const i = this.i, p = this.usados, n = this.n;
    i[p] = n; i[p + 1] = n + 1; i[p + 2] = n + 2;
    if (cuatro) { i[p + 3] = n; i[p + 4] = n + 2; i[p + 5] = n + 3; }
    this.usados += cuatro ? 6 : 3;
  }
  // Cuadrilátero por esquina y dos vectores. La orientación del producto
  // vectorial fija la cara exterior, también para toldos y faldones.
  plano(x, y, z, ax, ay, az, bx, by, bz, c, capa, u, v, luz = 0, ao = 1, arriba = ao) {
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const k = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (!Number.isFinite(k)) return;
    this.reservar(4, 6); this.indices();
    const t = color(c), a = nx * k, b = ny * k, d = nz * k;
    this.vertice(x, y, z, a, b, d, 0, 0, t, capa, luz, ao);
    this.vertice(x + ax, y + ay, z + az, a, b, d, u, 0, t, capa, luz, ao);
    this.vertice(x + ax + bx, y + ay + by, z + az + bz, a, b, d, u, v, t, capa, luz, arriba);
    this.vertice(x + bx, y + by, z + bz, a, b, d, 0, v, t, capa, luz, arriba);
  }
  empaquetar() {
    return { vertices: this.v.subarray(0, this.n * PASO), indices: this.i.subarray(0, this.usados) };
  }
}

// Coordenadas de fachada (u horizontal, y vertical, p hacia la calle).
class Fachada {
  constructor(lote, a, b) {
    this.lote = lote; this.x = a[0]; this.z = a[1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    this.ancho = Math.hypot(dx, dz);
    this.dx = dx / this.ancho; this.dz = dz / this.ancho;
  }
  paño(u, y, p, w, h, c, capa = C.lisa, su = 1, sv = 1, luz = 0, ao = 1, arriba = ao) {
    const { x, z, dx, dz } = this;
    this.lote.plano(x + dx * u - dz * p, y, z + dz * u + dx * p,
      dx * w, 0, dz * w, 0, h, 0, c, capa, su, sv, luz, ao, arriba);
  }
  // Superficie desde el borde exterior al interior.
  alero(u, y, p, w, fondo, subida, c, capa = C.lisa, su = 1, sv = 1) {
    const { x, z, dx, dz } = this;
    this.lote.plano(x + dx * u - dz * p, y, z + dz * u + dx * p,
      dx * w, 0, dz * w, dz * fondo, subida, -dx * fondo, c, capa, su, sv);
  }
  lado(u, y, p, f, h, c, capa = C.lisa) {
    const { x, z, dx, dz } = this;
    this.lote.plano(x + dx * u - dz * p, y, z + dz * u + dx * p,
      -dz * f, 0, dx * f, 0, h, 0, c, capa, 1, 1);
  }
  caja(u, y, p, w, h, f, c, capa = C.lisa, trasera = false) {
    // Dejar abierta la cara encastrada en el muro.
    this.paño(u, y, p + f, w, h, c, capa);
    this.alero(u, y + h, p + f, w, f, 0, c);
    this.alero(u, y, p, w, -f, 0, c);
    this.lado(u, y, p, f, h, c);
    this.lado(u + w, y, p + f, -f, h, c);
    if (trasera) this.paño(u + w, y, p, -w, h, c);
  }
}

function anillo(puntos, patio) {
  const a = [];
  if (!Array.isArray(puntos)) return null;
  let p;
  for (const q of puntos) {
    if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) return null;
    if (!p || q[0] !== p[0] || q[1] !== p[1]) { a.push(q); p = q; }
  }
  if (a.length < 3) return null;
  if (p[0] === a[0][0] && p[1] === a[0][1]) a.pop();
  let area = 0;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    area += a[j][0] * a[i][1] - a[i][0] * a[j][1];
  }
  if (Math.abs(area) < .02) return null;
  if ((area > 0) !== patio) a.reverse();
  return a;
}
function dentro(x, z, puntos) {
  let si = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const [x0, z0] = puntos[j], [x1, z1] = puntos[i];
    if ((z0 > z) !== (z1 > z) && x < (x1 - x0) * (z - z0) / (z1 - z0) + x0) si = !si;
  }
  return si;
}

// Prueba fina después de la caja de descarte, para poder entrar en los patios.
export function contieneEdificio(caja, x, z) {
  return x >= caja.min[0] && x <= caja.max[0] && z >= caja.min[2] && z <= caja.max[2] &&
    dentro(x, z, caja.planta) && !caja.agujeros.some(h => dentro(x, z, h));
}

function preparar(d, zona, semilla, foco) {
  const planta = anillo(d.planta, false);
  if (!planta) return null;
  const agujeros = (d.agujeros || []).map(h => anillo(h, true)).filter(Boolean);
  if (d.uso === 'industrial' || d.uso === 'warehouse' || d.uso === 'nave') zona = 'industrial';
  const [min, max, modulo, bajo, piso, tonos] = ESTILOS[zona];
  const id = d.id ?? planta[0].join(','), llave = marca(id, semilla), r = azar(llave);
  const nave = zona === 'industrial', casa = zona === 'urbanizacion' || zona === 'castilla' || zona === 'andalucia';
  const alto = Number.isFinite(+d.altura) && +d.altura > 0 ? +d.altura : 0;
  const pisos = limitar(1, 150, Math.round(+d.plantas || (alto ? (alto - bajo) / piso + 1 : min + Math.floor(r() * (max - min + 1)))));
  const altura = alto || bajo + piso * (pisos - 1) + r() * (nave ? 3 : .41);
  const pb = pisos === 1 ? altura : Math.min(bajo, altura / pisos * 1.24);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of planta) {
    x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
  }
  const caja = { id, min: [x0, 0, z0], max: [x1, altura, z1], planta, agujeros };
  const distancia = Math.hypot(Math.max(0, x0 - foco[0], foco[0] - x1), Math.max(0, z0 - foco[1], foco[1] - z1));
  const capa = nave ? C.chapa : zona === 'madrid' || (zona === 'urbanizacion' && r() < .54) ? C.ladrillo :
    zona === 'norte' || (zona === 'castilla' && r() < .68) ? C.piedra : C.cal;
  const tono = elegir(tonos, r), moldura = elegir([0xfff3d9, 0xe4ddca, 0xdacdb9, 0xf7efe1], r);
  const contraste = elegir([0x2a5451, 0x345570, 0x894435, 0x4c4946], r);
  const comercio = d.uso === 'retail' || d.uso === 'commercial' || d.uso === 'comercial';
  return { zona, llave, caja, distancia, modulo, pisos, altura, pb, nave, casa, capa, tono, moldura, contraste, comercio };
}

function cubierta(e, lote, detalle) {
  const { caja, zona, nave } = e;
  const anillos = [caja.planta, ...caja.agujeros].map(a => a.map(([x, z]) => new THREE.Vector2(x, z)));
  const triangulos = THREE.ShapeUtils.triangulateShape(anillos[0], anillos.slice(1));
  const puntos = anillos.flat();
  const teja = zona === 'castilla' || zona === 'urbanizacion' && e.pisos <= 3;
  const inclinada = (nave || teja) && detalle;
  let dx = 1, dz = 0, medio = 0, pendiente = 0;
  if (inclinada) {
    // Cumbrera paralela al lado largo. Partir cada triángulo por el caballete
    // conserva huecos y entrantes incluso en plantas cóncavas.
    let largo = 0, min = Infinity, max = -Infinity;
    for (let i = 0, p = anillos[0].at(-1); i < anillos[0].length; i++) {
      const q = anillos[0][i], l = p.distanceTo(q);
      if (l > largo) { largo = l; dx = (q.x - p.x) / l; dz = (q.y - p.y) / l; }
      p = q;
    }
    for (const p of anillos[0]) {
      const v = dx * p.y - dz * p.x;
      min = Math.min(min, v); max = Math.max(max, v);
    }
    medio = (min + max) / 2;
    e.flecha = Math.min(nave ? 1.9 : 2.45, (max - min) * (nave ? .052 : .17), e.altura * .23);
    pendiente = 2 * e.flecha / (max - min);
    e.altura -= e.flecha;
    if (e.pisos === 1) e.pb = e.altura;
    else e.pb = Math.min(e.pb, e.altura / e.pisos * 1.14);
  }
  const fila = p => dx * p.y - dz * p.x - medio;
  const y = p => caja.max[1] - Math.abs(fila(p)) * pendiente;
  const escala = teja ? .46 : .25;
  const t = color(teja ? 0xce7750 : nave ? 0xb5b7b2 : 0xb29e8c);
  const capa = teja ? C.teja : nave ? C.chapa : C.granito;
  function cara(a, b, c) {
    const den = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(den) < 1e-8) return;
    if (den > 0) { const aux = b; b = c; c = aux; }
    lote.reservar(3, 3); lote.indices(false);
    const sentido = Math.sign(fila(a) + fila(b) + fila(c)), v = 1 / Math.sqrt(1 + pendiente * pendiente);
    const u = pendiente * sentido * v;
    for (const p of [a, b, c]) {
      lote.vertice(p.x, y(p), p.y, -u * dz, v, u * dx,
        (p.x * dx + p.y * dz) * escala, Math.abs(fila(p)) * escala, t, capa, 0, .96);
    }
  }
  for (const [ia, ib, ic] of triangulos) {
    const a = puntos[ia], b = puntos[ib], c = puntos[ic];
    if (!inclinada || Math.min(fila(a), fila(b), fila(c)) >= 0 || Math.max(fila(a), fila(b), fila(c)) <= 0) {
      cara(a, b, c); continue;
    }
    for (const s of [-1, 1]) {
      const p = [];
      let antes = c;
      for (const ahora of [a, b, c]) {
        const d = fila(antes) * s, f = fila(ahora) * s;
        if (d * f < 0) p.push(antes.clone().lerp(ahora, d / (d - f)));
        if (f >= 0) p.push(ahora);
        antes = ahora;
      }
      for (let j = 1; j < p.length - 1; j++) cara(p[0], p[j], p[j + 1]);
    }
  }
  if (!inclinada) return;
  for (const anillo of anillos) {
    let a = anillo.at(-1);
    for (const b of anillo) {
      const da = fila(a), db = fila(b);
      if (da * db < 0) {
        const m = a.clone().lerp(b, da / (da - db));
        hastial(a, m); hastial(m, b);
      } else hastial(a, b);
      a = b;
    }
  }
  function hastial(a, b) {
    const h = e.altura, largo = a.distanceTo(b);
    if (Math.max(y(a), y(b)) < h + .001) return;
    const nx = (a.y - b.y) / largo, nz = (b.x - a.x) / largo, t = color(e.tono);
    lote.reservar(4, 6); lote.indices();
    for (const [p, alt, u] of [[a, h, 0], [b, h, largo], [b, y(b), largo], [a, y(a), 0]]) {
      lote.vertice(p.x, alt, p.y, nx, 0, nz, u / 2, alt / 2, t, e.capa, 0, .87);
    }
  }
}

// Ocultar ventanas y balcones entre medianeras. Índice local a la tesela.
function medianeras(cajas) {
  const celdas = new Map(), celda = n => Math.floor(n / 24);
  for (const c of cajas) {
    for (let i = celda(c.min[0]); i <= celda(c.max[0]); i++) {
      for (let j = celda(c.min[2]); j <= celda(c.max[2]); j++) {
        const k = i * 65536 + j;
        if (!celdas.has(k)) celdas.set(k, []);
        celdas.get(k).push(c);
      }
    }
  }
  return (x, z, propia) => {
    const vecinas = celdas.get(celda(x) * 65536 + celda(z));
    return vecinas?.some(c => c !== propia && contieneEdificio(c, x, z));
  };
}
function pared(e, f, lejos, patio) {
  const w = f.ancho, adorna = lejos && !patio && w > e.modulo * .7 && !e.nave;
  const tipo = e.zona === 'norte' ? 2 : e.zona === 'costa' ? 3 : e.zona === 'madrid' || e.casa ? 0 : 1;
  const capa = adorna ? C.lejos + tipo : e.capa;
  const esc = e.capa === C.ladrillo ? 1.3 : e.capa === C.chapa ? 1.75 : 2.5;
  const su = adorna ? Math.max(1, Math.round(w / e.modulo)) / 4 : w / esc;
  const sv = adorna ? e.pisos / 4 : e.altura / esc;
  f.paño(0, 0, 0, w, e.altura, e.tono, capa, su, sv, 0, patio ? .44 : .72, patio ? .74 : 1.08);
}

// Parte transferible. Sin escena, materiales, imágenes ni dependencias del DOM.
export function datosEdificios(lista, opciones = {}) {
  const z = String(opciones.zona ?? 'madrid').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const zona = ESTILOS[z] ? z : ALIAS[z] ?? 'madrid';
  const semilla = marca(opciones.semilla ?? 17), foco = opciones.foco ?? [0, 0];
  const calidad = opciones.calidad ?? 'alta';
  const k = typeof calidad === 'number' ? limitar(0, 1.5, calidad) :
    ({ lejos: 0, baja: .5, media: .75, alta: 1, ultra: 1.25 })[calidad] ?? 1;
  const bloques = [], cajas = [];
  for (const edificio of lista) {
    if (!edificio) continue;
    const e = preparar(edificio, zona, semilla, foco);
    if (e) { bloques.push(e); cajas.push(e.caja); }
  }
  const ocupado = medianeras(cajas), cercanas = [];
  const lotes = {
    lejos: new Lote(Math.max(32, bloques.length * 72)),
    obra: new Lote(k > 0 ? 32768 : 32), vidrio: new Lote(k > 0 ? 4096 : 32)
  };
  for (const e of bloques) {
    const local = e.distancia < 86 * k;
    cubierta(e, local ? lotes.obra : lotes.lejos, local);
    for (const a of [e.caja.planta, ...e.caja.agujeros]) {
      for (let i = 0; i < a.length; i++) {
        const f = new Fachada(lotes.obra, a[i], a[(i + 1) % a.length]);
        const { dx, dz, x, z, ancho } = f, patio = a !== e.caja.planta;
        if (ancho < .001) continue;
        const u = limitar(0, ancho, (foco[0] - x) * dx + (foco[1] - z) * dz);
        const distancia = Math.hypot(x + dx * u - foco[0], z + dz * u - foco[1]);
        const lejos = !local || distancia >= 83 * k;
        if (lejos) f.lote = lotes.lejos;
        const tapada = !lejos && ocupado(x + dx * ancho * .5 - dz * .32, z + dz * ancho * .5 + dx * .32, e.caja);
        pared(e, f, lejos, patio);
        if (!lejos && !tapada && ancho > 1.1) cercanas.push({ f, e, patio, distancia, llave: marca(i, e.llave) });
      }
    }
  }
  cercanas.sort((a, b) => a.distancia - b.distancia);
  for (const frente of cercanas) {
    if (lotes.obra.usados + lotes.vidrio.usados + lotes.lejos.usados > 3 * 320000) break;
    fachada(frente, lotes.vidrio, k);
  }
  let triangulos = 0, llamadas = 0;
  for (const nombre of Object.keys(lotes)) {
    const lote = lotes[nombre];
    if (lote.usados) {
      triangulos += lote.usados / 3; llamadas++;
      lotes[nombre] = lote.empaquetar();
    } else delete lotes[nombre];
  }
  return { lotes, cajas, estadisticas: { edificios: cajas.length, triangulos, llamadas } };
}

export function transferibles(datos) {
  return Object.values(datos.lotes).flatMap(l => [l.vertices.buffer, l.indices.buffer]);
}

export function montarEdificios(datos, materiales = materialesEdificios()) {
  const grupo = new THREE.Group(), geometrias = {};
  grupo.name = 'Edificios ES';
  for (const [nombre, lote] of Object.entries(datos.lotes)) {
    const g = new THREE.BufferGeometry(), v = new THREE.InterleavedBuffer(lote.vertices, PASO);
    const atributo = (k, n, p) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(v, n, p));
    atributo('position', 3, 0); atributo('normal', 3, 3); atributo('uv', 2, 6);
    atributo('tinte', 3, 8); atributo('rasgo', 2, 11);
    g.setIndex(new THREE.BufferAttribute(lote.indices, 1));
    geometrias[nombre] = g;
    const malla = new THREE.Mesh(g, materiales[nombre]);
    malla.name = nombre;
    malla.castShadow = malla.receiveShadow = nombre !== 'vidrio';
    grupo.add(malla);
  }
  return { grupo, geometrias, cajas: datos.cajas, estadisticas: datos.estadisticas, materiales,
    dispose() {
      grupo.removeFromParent();
      for (const g of Object.values(geometrias)) g.dispose();
    }
  };
}

export function edificios(lista, opciones = {}) {
  return montarEdificios(datosEdificios(lista, opciones), opciones.materiales);
}

function ventana(f, vidrio, u, y, w, h, p, marco, r, detalle, hojas = 2, filas = 1) {
  const k = Math.min(.067, w / 20);
  f.paño(u - k, y - k, p, w + k * 2, h + k * 2, marco);
  const fondo = f.lote;
  f.lote = vidrio;
  const luz = r() < .32 ? .47 + r() * .52 : 0;
  f.paño(u, y, p + .012, w, h, elegir([0xc3d1d6, 0xd5dfe0, 0xe7e5df, 0xc3ccc7], r),
    C.habitacion + Math.floor(r() * 4), 1, 1, luz);
  f.lote = fondo;
  if (!detalle) return;
  for (let j = 1; j < hojas; j++) f.paño(u + w * j / hojas - k / 2, y, p + .028, k, h, marco);
  for (let j = 1; j < filas; j++) f.paño(u, y + h * j / filas - k / 2, p + .031, w, k, marco);
  f.caja(u - .1, y - .12, p - .02, w + .2, .095, .15, marco);
}

function fachada({ f, e, patio, distancia, llave }, vidrio, k) {
  const r = azar(llave), w = f.ancho, n = Math.max(1, Math.round(w / e.modulo)), paso = w / n;
  const cerca = distancia < 36 * k && !patio;
  const { altura, pb, moldura, pisos, nave } = e;
  const h = (altura - pb) / Math.max(1, pisos - 1);
  const frente = elegir([moldura, BLANCO, HIERRO, MADERA], r);
  f.paño(0, 0, .018, w, pb, moldura, C.granito, w / 2, pb / 2, 0, .56, .91);
  f.caja(0, altura - .19, 0, w, .19, .23, moldura);
  if (pisos > 1) f.caja(0, pb - .1, 0, w, .17, .17, moldura);
  for (let i = 0; i < n; i++) {
    const centro = paso * (i + .5);
    for (let j = 1; j < pisos; j++) {
      const detalle = cerca && j < 6;
      const ancho = paso * .48, y = pb + (j - 1) * h + .22 * h;
      ventana(f, vidrio, centro - ancho / 2, y, ancho, h * .57, .058, frente, r, detalle);
    }
    const a = paso * .78, u = centro - a / 2;
    if (nave) f.paño(u, 0, .045, a, pb * .68, 0xb5b7b2, C.persiana, 1, pb * .25);
    else ventana(f, vidrio, u, .18, a, pb * .67, .079, HIERRO, r, cerca, 3);
  }
}
