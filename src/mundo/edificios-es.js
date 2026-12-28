// Plantas locales de OpenStreetMap. Metros, Y vertical, anillos en el plano XZ.
// Las rutas relativas también funcionan en un worker de módulos sin importmap.
import * as THREE from '../../lib/three.webgpu.js';
import { MURO, METROS, TIPO, hueco, conBalcon, ficha, azarN } from './fachada.js';
import { CAPA as C, materialesEdificios } from '../../recursos/tex/edificios/materiales.js';
export { materialesEdificios, cargarMaterialesEdificios } from '../../recursos/tex/edificios/materiales.js';

const ESTILOS = {
  // plantas mín./máx., crujía, altura de planta baja, alzada típica, paredes
  madrid:       [5, 8, 3.45, 4.05, 2.98, [0xe6d9c0, 0xd9c6a3, 0xe9e2d4, 0xcfb595, 0xd8d3c8, 0xe3cfa9]],
  barcelona:    [5, 7, 3.18, 4.45, 3.35, [0xe2cfa8, 0xe9dcc2, 0xcfa98a, 0xdcc7a5, 0xd9cfbd, 0xb9bba6, 0xd6b48c, 0xc9c4b8]],
  valencia:     [5, 8, 3.32, 4.35, 3.23, [0xeee0c6, 0xe8d3aa, 0xd3b892, 0xefe6d4, 0xdba98a, 0xc0cbc4, 0xe2c79a]],
  norte:        [4, 6, 2.82, 4.10, 3.07, [0xe3ddcf, 0xd9d3c2, 0xece9df, 0xcdbf9f, 0xc7cdc9, 0xd9c3a0]],
  andalucia:    [2, 3, 3.04, 3.24, 2.85, [0xfffdf7, 0xfffcf4, 0xf8f8f3, 0xfbf9f5]],
  castilla:     [2, 3, 3.48, 3.13, 2.86, [0xd8c19a, 0xe0cfae, 0xd4b48a, 0xe9dfc9, 0xcdb596]],
  costa:        [7, 15, 3.6, 4.05, 2.91, [0xf2eeea, 0xe5d5ba, 0xf7ebdb, 0xf2d092, 0xeee9da]],
  industrial:   [1, 1, 7.00, 8.00, 4.00, [0xcccecd, 0xa2b4bb, 0xccc6be, 0xb8bdc6]],
  urbanizacion: [2, 2, 3.66, 3.12, 2.86, [0xe7d4be, 0xd49d7d, 0xefdab0, 0xb97658, 0xf5ebe1]]
};
// Con qué se levanta cada fachada según la zona: capa de muro y peso
const OBRA = {
  madrid: [[MURO.ladrillo, .58], [MURO.revoco, .3], [MURO.granito, .06], [MURO.hormigon, .06]],
  barcelona: [[MURO.revoco, .42], [MURO.revocoViejo, .3], [MURO.granito, .12], [MURO.ladrillo, .16]],
  valencia: [[MURO.revoco, .4], [MURO.revocoViejo, .18], [MURO.ladrillo, .3], [MURO.azulejo, .12]],
  norte: [[MURO.revoco, .36], [MURO.granito, .26], [MURO.ladrillo, .2], [MURO.azulejo, .18]],
  andalucia: [[MURO.cal, .86], [MURO.revocoViejo, .14]],
  castilla: [[MURO.revocoViejo, .34], [MURO.mampuesto, .34], [MURO.ladrillo, .24], [MURO.silleria, .08]],
  costa: [[MURO.revoco, .8], [MURO.azulejo, .2]],
  industrial: [[MURO.chapa, .72], [MURO.hormigon, .28]],
  urbanizacion: [[MURO.ladrillo, .46], [MURO.revoco, .4], [MURO.cal, .14]]
};
const LADRILLOS = [0xa5664f, 0xad775c, 0x95604e, 0xb98462, 0xc4a27e, 0x875a4b, 0xcbb091, 0xa96f56], PIEDRAS = [0xc4b79e, 0xb3aca0, 0xd0c09c, 0xa8a297], AZULEJOS = [0xe6e6e0, 0x8fa79a, 0xc9b48b, 0x9fb3bf, 0xb98f6a, 0xd9d2c0];
const DE_ATLAS = { [MURO.ladrillo]: C.ladrillo, [MURO.silleria]: C.piedra, [MURO.granito]: C.piedra, [MURO.mampuesto]: C.mampuesto, [MURO.hormigon]: C.granito, [MURO.chapa]: C.chapa };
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
const LONAS = [0x2c5a3a, 0x3f6b46, 0x2f5f3d, 0xb7793a, 0x7a3b30, 0xcdbb93], LONAS_MAR = [0x2f6a8f, 0xd9c69a, 0x3a7f86, 0xe4e0d4], elegirN = (L, x) => L[Math.min(L.length - 1, Math.floor(x * L.length))];
const BLANCO = 0xfffcf4, HIERRO = 0x323234, MADERA = 0x815439;
const PASO = 13;
class Lote {
  constructor(n, anterior) {
    this.v = new Float32Array(anterior?.vertices.buffer ?? PASO * n);
    this.i = new Uint32Array(anterior?.indices.buffer ?? 2 * n);
    this.n = this.usados = 0;
    this.suelo = 0; // cota del suelo del edificio que se está escribiendo (mapa real: cada uno en su sitio)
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
    d[k] = x; d[k + 1] = y + this.suelo; d[k + 2] = z;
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
  muro(w, y0, y1, n, v0, v1, c, [ra, rb], ao, arriba) {
    const { x, z, dx, dz, lote } = this, t = color(c); lote.reservar(4, 6); lote.indices();
    for (const [u, k] of [[0, 0], [1, 0], [1, 1], [0, 1]]) lote.vertice(x + dx * w * u, k ? y1 : y0, z + dz * w * u, -dz, 0, dx, n * u, k ? v1 : v0, t, ra, rb, k ? arriba : ao);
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

function formaEdificio(d) {
  const planta = anillo(d.planta, false);
  if (!planta) return null;
  const agujeros = (d.agujeros || []).map(h => anillo(h, true)).filter(Boolean);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of planta) {
    x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
  }
  const anillos = [planta, ...agujeros].map(a => a.map(([x, z]) => new THREE.Vector2(x, z)));
  const triangulos = THREE.ShapeUtils.triangulateShape(anillos[0], anillos.slice(1));
  return { planta, agujeros, x0, z0, x1, z1, anillos, triangulos, puntos: anillos.flat() };
}
function preparar(d, zona, semilla, foco, cache) {
  // El worker conserva las plantas y su triangulación mientras se recorre una
  // misma tesela. En llamadas directas se vuelve a leer cada lista, aunque mute.
  const forma = cache?.get(d) ?? formaEdificio(d);
  if (!forma) return null;
  if (cache) cache.set(d, forma);
  const { planta, agujeros, x0, z0, x1, z1 } = forma;
  if (d.zona && Object.hasOwn(ESTILOS, d.zona)) zona = d.zona;
  if (d.uso === 'industrial' || d.uso === 'warehouse' || d.uso === 'nave') zona = 'industrial';
  const [min, max, modulo, bajo, piso, tonos] = ESTILOS[zona];
  const id = d.id ?? planta[0].join(','), llave = marca(id, semilla), r = azar(llave);
  const nave = zona === 'industrial', casa = zona === 'urbanizacion' || zona === 'castilla' || zona === 'andalucia';
  const alto = Number.isFinite(+d.altura) && +d.altura > 0 ? +d.altura : 0;
  const pisos = limitar(1, 150, Math.round(+d.plantas || (alto ? (alto - bajo) / piso + 1 : min + Math.floor(r() * (max - min + 1)))));
  const altura = alto || bajo + piso * (pisos - 1) + r() * (nave ? 3 : .41);
  const pb = pisos === 1 ? altura : Math.min(bajo, altura / pisos * 1.24);
  const caja = { id, uso: d.uso, plantas: pisos, min: [x0, 0, z0], max: [x1, altura, z1], planta, agujeros };
  const distancia = Math.hypot(Math.max(0, x0 - foco[0], foco[0] - x1), Math.max(0, z0 - foco[1], foco[1] - z1));
  let suerte = r(), muro = 0; for (const [m, p] of OBRA[zona]) { muro = m; if ((suerte -= p) < 0) break; }
  const capa = DE_ATLAS[muro] ?? C.cal, tono = elegir(muro === MURO.ladrillo ? LADRILLOS : muro === MURO.azulejo ? AZULEJOS : capa === C.piedra || muro === MURO.mampuesto ? PIEDRAS : tonos, r), moldura = elegir([0xe9e2d2, 0xd8d0c0, 0xf0ebdf, 0xcfc6b4], r);
  const contraste = elegir([0x2a5451, 0x345570, 0x894435, 0x4c4946], r);
  const comercio = d.uso === 'retail' || d.uso === 'commercial' || d.uso === 'comercial';
  const tipo = TIPO[zona]; let suerteS = llave >>> 3 & 1023; if (comercio) while (azarN(suerteS, 3) > .72) suerteS = suerteS + 1 & 1023; // con ese número la baja lleva tiendas
  const mb = r(), modo = zona === 'costa' ? 3 : zona === 'andalucia' ? (mb < .4 ? 0 : mb < .75 ? 1 : 2) : casa || nave ? (casa && mb < .3 ? 1 : 0) : zona === 'norte' ? (mb < .55 ? 0 : mb < .8 ? 3 : 1) : mb < (zona === 'barcelona' ? .5 : .22) ? 3 : mb < .55 ? 1 : mb < .8 ? 2 : 0;
  return { tipo, semilla: suerteS, modo, muro, suelo: d.suelo ?? 0, zocalo: d.zocalo ?? 0, zona, llave, caja, forma, distancia, modulo, pisos, altura, pb, nave, casa, capa, tono, moldura, contraste, comercio };
}

function cubierta(e, lote, obra) {
  const { caja, zona, nave } = e;
  const { anillos, triangulos, puntos } = e.forma;
  const teja = zona === 'castilla' || zona === 'urbanizacion' && e.pisos <= 3;
  const inclinada = nave && obra || teja;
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
    e.caballete = { dx, dz, medio, pendiente };
    e.altura -= e.flecha;
    if (e.pisos === 1) e.pb = e.altura;
    else e.pb = Math.min(e.pb, e.altura / e.pisos * 1.14);
  }
  const fila = p => dx * p.y - dz * p.x - medio;
  const y = p => caja.max[1] - Math.abs(fila(p)) * pendiente;
  // Ya no pasa por el atlas: en los tejados, uv va en metros y el muro se elige por región.
  const cubre = teja || zona === 'andalucia' && e.semilla % 3 > 0 || zona === 'madrid' && e.semilla % 5 > 1 && e.pisos < 8 || zona === 'norte' && e.semilla % 4 > 0 ? MURO.teja : nave ? MURO.chapa : zona === 'barcelona' || zona === 'valencia' || zona === 'andalucia' ? MURO.rasilla : MURO.hormigon;
  const t = color(cubre === MURO.teja ? [0xb5653f, 0xa95c3c, 0xbd7450, 0x9f5a40][e.semilla & 3] : cubre === MURO.rasilla ? [0xb06a4c, 0xa8644a, 0xb9826a][e.semilla % 3] : nave ? 0xb5b7b2 : 0xa29a8f), capa = teja ? C.teja : nave ? C.chapa : C.granito, escala = 1;
  function cara(a, b, c) {
    const den = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (Math.abs(den) < 1e-8) return;
    if (den > 0) { const aux = b; b = c; c = aux; }
    lote.reservar(3, 3); lote.indices(false);
    const sentido = Math.sign(fila(a) + fila(b) + fila(c)), v = 1 / Math.sqrt(1 + pendiente * pendiente);
    const u = pendiente * sentido * v;
    for (const p of [a, b, c]) {
      lote.vertice(p.x, y(p), p.y, -u * dz, v, u * dx,
        (p.x * dx + p.y * dz) * escala, Math.abs(fila(p)) * escala, t, cubre, 0, .96);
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
    const colorBorde = nave ? e.contraste : 0x965036;
    const alero = nave ? .13 : .28;
    lote.reservar(4, 6); lote.indices();
    for (const [p, alt, u] of [[a, h, 0], [b, h, largo], [b, y(b), largo], [a, y(a), 0]]) lote.vertice(p.x, alt, p.y, nx, 0, nz, u, alt, t, e.muro, 0, .87);
    if (!obra) return;
    const startX = a.x + nx * alero, startZ = a.y + nz * alero;
    obra.plano(startX, y(a) - .093, startZ, b.x - a.x, y(b) - y(a), b.y - a.y,
      0, .143, 0, colorBorde, C.lisa, 1, 1);
    obra.plano(startX, y(a) + .05, startZ, b.x - a.x, y(b) - y(a), b.y - a.y,
      -nx * alero, 0, -nz * alero, colorBorde, capa, largo / 2, .14);
    obra.plano(a.x, y(a) - .093, a.y, b.x - a.x, y(b) - y(a), b.y - a.y,
      nx * alero, 0, nz * alero, colorBorde, C.lisa, 1, 1);
  }
}

// Ocultar ventanas y balcones entre medianeras. Índice local a la tesela.
function medianeras(cajas) {
  if (cajas.length < 90) return (x, z, propia) => { // pocas casas: sale más barato mirarlas todas que montar el índice
    let altura = 0; for (const c of cajas) if (c !== propia && c.max[1] > altura && contieneEdificio(c, x, z)) altura = c.max[1]; return altura;
  };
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
    let altura = 0;
    if (vecinas) for (const c of vecinas) {
      if (c !== propia && contieneEdificio(c, x, z)) altura = Math.max(altura, c.max[1]);
    }
    return altura;
  };
}
// Un cuadrilátero por muro. Las ventanas, el material y el desgaste los pone src/mundo/fachada.js
function pared(e, f, lejos, patio, tapada) {
  const w = f.ancho, ciega = tapada || w < Math.min(2.4, e.modulo * .62), tipo = ciega ? TIPO.ciega : e.tipo, n = Math.max(1, Math.round(w / e.modulo)), h = e.pisos > 1 ? (e.altura - e.pb) / (e.pisos - 1) : 3;
  const muro = !ciega || e.nave || e.zona === 'andalucia' ? e.muro : [MURO.revocoViejo, MURO.ladrillo, MURO.revoco, MURO.hormigon][e.semilla & 3], tono = muro === e.muro ? e.tono : muro === MURO.ladrillo ? 0xb07a5c : 0xcfc3ae;
  f.muro(w, -e.zocalo, e.altura, n, -(e.pb + e.zocalo) / h, (e.altura - e.pb) / h, tono, ficha({ muro, tipo, semilla: e.semilla, modo: patio || ciega ? 0 : e.modo, paso: w / n, h, bajo: e.pb, pisos: e.pisos, cerca: !lejos }), patio ? .5 : .8, patio ? .78 : 1.04);
}

// Los frentes de una calle no cambian de golpe al cruzar el mismo plano.
// Al retroceder se conservan unos metros los detalles ya generados.
const CERCA = 72;
const nivelesPorForma = new WeakMap();
function nivelFrente(distancia, k, llave, previo) {
  const margen = (llave >>> 10 & 255) / 42.5 - 3;
  const entra = (n, metros) => distancia < k * (metros + margen + (previo >= n ? 5 : 0));
  return entra(3, 27) ? 3 : entra(2, 46) ? 2 : entra(1, 63) ? 1 : 0;
}
// Parte transferible. Sin escena, materiales, imágenes ni dependencias del DOM.
export function datosEdificios(lista, opciones = {}, cache, reutilizar) {
  const z = String(opciones.zona ?? 'madrid').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const zona = Object.hasOwn(ESTILOS, z) ? z : Object.hasOwn(ALIAS, z) ? ALIAS[z] : 'madrid';
  const semilla = marca(opciones.semilla ?? 17), foco = opciones.foco ?? [0, 0];
  const calidad = opciones.calidad ?? 'alta';
  const k = typeof calidad === 'number' ? limitar(0, 1.5, calidad) :
    ({ lejos: 0, baja: .5, media: .75, alta: 1, ultra: 1.25 })[calidad] ?? 1;
  const bloques = [], cajas = [];
  for (const edificio of lista) {
    if (!edificio) continue;
    const e = preparar(edificio, zona, semilla, foco, cache);
    if (e) {
      if (k > 0 && (opciones.historial || cache)) {
        const historial = opciones.historial || nivelesPorForma;
        const clave = opciones.historial ? edificio : e.forma;
        e.niveles = historial.get(clave);
        if (!e.niveles) {
          e.niveles = new Uint8Array(e.caja.planta.length);
          historial.set(clave, e.niveles);
        }
      }
      bloques.push(e);
      cajas.push(e.caja);
    }
  }
  const ocupado = medianeras(cajas), cercanas = [];
  const lotes = {
    lejos: new Lote(Math.max(32, bloques.length * 114), reutilizar?.lejos),
    obra: new Lote(k > 0 ? Math.min(196608, 8192 + bloques.length * 320) : 32, reutilizar?.obra),
    vidrio: new Lote(k > 0 ? Math.min(12288, 512 + bloques.length * 64) : 32, reutilizar?.vidrio)
  };
  for (const e of bloques) {
    const local = e.distancia < CERCA * k;
    lotes.lejos.suelo = lotes.obra.suelo = e.suelo;
    cubierta(e, lotes.lejos, local ? lotes.obra : null);
    if (e.distancia < 62 * k) azotea(e, lotes.obra);
    for (const a of [e.caja.planta, ...e.caja.agujeros]) {
      for (let i = 0; i < a.length; i++) {
        const f = new Fachada(lotes.obra, a[i], a[(i + 1) % a.length]);
        const { dx, dz, x, z, ancho } = f, patio = a !== e.caja.planta;
        if (ancho < .001) continue;
        const u = limitar(0, ancho, (foco[0] - x) * dx + (foco[1] - z) * dz);
        const distancia = Math.hypot(x + dx * u - foco[0], z + dz * u - foco[1]);
        // Las traseras y las fachadas detrás de la primera manzana apenas
        // proyectan detalle en la calle. Mantener el volumen y el atlas barato.
        const frente = dx * (foco[1] - z) - dz * (foco[0] - x);
        const llave = marca(i, e.llave), previo = e.niveles?.[i] || 0;
        const nivel = local && !patio ? nivelFrente(distancia, k, llave, previo) : 0;
        let lejos = !nivel || (frente < -2 && distancia > 27 * k);
        if (!lejos && distancia > (previo ? 37 : 32) * k) {
          const cx = x + ancho * .5 * dx, cz = z + ancho * .5 * dz;
          lejos = ocupado((cx + foco[0]) * .5, (cz + foco[1]) * .5, e.caja) &&
            ocupado(cx * .72 + foco[0] * .28, cz * .72 + foco[1] * .28, e.caja);
        }
        const tapada = ocupado(x + dx * ancho * .5 - dz * .32, z + dz * ancho * .5 + dx * .32, e.caja);
        const ciega = tapada > e.altura * .3 && tapada > 2.5;
        if (e.niveles && !patio) e.niveles[i] = lejos || ciega ? 0 : nivel;
        // Todos los muros conservan el relieve dibujado hasta que de verdad
        // se genera su geometría, incluso si se llega al límite de triángulos.
        const inicio = lotes.lejos.n;
        f.lote = lotes.lejos;
        pared(e, f, true, patio, ciega);
        f.lote = lotes.obra;
        // El portal permanece en el mismo frente al mover la cámara.
        if (local && !tapada && !patio && ancho > (e.acceso?.ancho ?? 0)) e.acceso = f;
        if (!lejos && !ciega && !patio && ancho >= Math.min(2.4, e.modulo * .62)) {
          cercanas.push({ f, e, patio, distancia, tapada, llave, nivel, inicio });
        }
      }
    }
  }
  cercanas.sort((a, b) => a.distancia - b.distancia);
  for (const frente of cercanas) {
    if (lotes.obra.usados + lotes.vidrio.usados + lotes.lejos.usados > 3 * 320000) break;
    lotes.obra.suelo = lotes.vidrio.suelo = frente.e.suelo;
    fachada(frente, lotes.vidrio);
    // El signo de la segunda componente de «rasgo» indica relieve modelado.
    const { v } = lotes.lejos;
    for (let j = 0; j < 4; ++j) v[(frente.inicio + j) * PASO + 12] *= -1;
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

function ventana(f, vidrio, u, y, w, h, p, marco, r, detalle, hojas = 2, filas = 1, tienda = 1) {
  const k = Math.min(.067, w / 20);
  f.paño(u - k, y - k, p, w + k * 2, h + k * 2, marco);
  const fondo = f.lote;
  f.lote = vidrio;
  const luz = r() < .32 || tienda < 0 ? .47 + r() * .52 : -.05 - r() * .9; // en negativo, un número al azar para la cortina
  f.paño(u, y, p + .012, w, h, BLANCO, tienda * (Math.round(Math.min(w, 50) * 20) + 1024 * Math.round(Math.min(h, 50) * 20)), 1, 1, luz);
  f.lote = fondo;
  if (!detalle) return;
  for (let j = 1; j < hojas; j++) f.paño(u + w * j / hojas - k / 2, y, p + .028, k, h, marco);
  for (let j = 1; j < filas; j++) f.paño(u, y + h * j / filas - k / 2, p + .031, w, k, marco);
  f.caja(u - .1, y - .12, p - .02, w + .2, .095, .15, marco);
}

function toldo(f, u, y, w, p, color, abierto, detalle = true) {
  const salida = abierto ? .82 : .22, caida = abierto ? .86 : .34;
  const p1 = p + salida, y1 = y - caida;
  f.alero(u, y1, p1, w, salida, caida, color, C.lona, w / .84);
  f.alero(u + w, y1, p1, -w, salida, caida, color, C.lona, w / .84);
  f.paño(u, y1 - .16, p1, w, .16, color, C.lona, w / .84);
  f.paño(u + w, y1 - .16, p1, -w, .16, color, C.lona, w / .84);
  if (!detalle) return;
  f.caja(u, y1 - .018, p1 - .045, w, .036, .05, BLANCO);
  for (const pos of [u + .05, u + w - .05]) {
    f.alero(pos, y1 - .05, p1, .035, salida, .025, 0xababab);
    f.alero(pos + .035, y1 - .06, p1, -.035, salida, .025, 0xababab);
  }
}

function baranda(f, u, y, w, p, c, costa, cerca) {
  const h = costa ? 1.06 : .96;
  if (costa) {
    f.paño(u, y + .09, p, w, h - .18, 0x6694a3, C.lisa, 1, 1, 0, .66, 1.2);
    f.caja(u, y, p - .13, w, .21, .14, BLANCO);
  }
  if (cerca) {
    f.caja(u, y + h - .06, p - .03, w, .06, .066, c, C.lisa, true);
    for (const l of [u, u + w - .04]) {
      f.caja(l, y + h - .06, .035, .04, .06, p, c);
      for (let d = .13; d < p; d += .17) {
        f.lado(l, y, d, .025, h, c);
        f.lado(l + .024, y, d + .025, -.025, h, c);
      }
    }
  } else f.paño(u, y + h - .06, p + .028, w, .064, c);
  f.paño(u, y + .12, p + .025, w, .04, c);
  const barras = Math.max(2, Math.round(w / (costa ? 1.17 : .156)));
  for (let j = 0; j <= barras; j++) {
    const grosor = j === 0 || j === barras || costa ? .047 : .025;
    const pos = u + (w - grosor) * j / barras;
    f.paño(pos, y, p + .014, grosor, h, c);
    if (cerca) {
      f.lado(pos, y, p - .005, .021, h, c);
      f.lado(pos + grosor, y, p + .016, -.021, h, c);
    }
  }
}

function galeria(f, vidrio, u, y, w, h, fondo, marco, r, detalle, norte) {
  // Mirador con laterales de vidrio. Arranca en una ménsula de piedra.
  const borde = norte ? .12 : .24;
  f.caja(u - .045, y, .025, w + .09, borde, fondo + .09, marco);
  f.caja(u - .025, y + h - .18, .025, w + .05, .18, fondo + .05, marco);
  const alto = h - borde - .18;
  ventana(f, vidrio, u + .08, y + borde + .055, w - .16, alto - .11, fondo, marco, r, detalle,
    norte ? 4 : 3, norte ? 3 : 2);
  if (!detalle) {
    f.lado(u, y + borde, 0, fondo, alto, 0x767f82);
    f.lado(u + w, y + borde, fondo, -fondo, alto, 0x767f82);
    return;
  }
  for (const izq of [true, false]) {
    const { x, z, dx, dz } = f, j = izq ? u : u + w;
    const p = [x + dx * j, z + dz * j], q = [p[0] - dz * fondo, p[1] + dx * fondo];
    const lateral = new Fachada(f.lote, izq ? p : q, izq ? q : p);
    ventana(lateral, vidrio, .07, y + borde + .05, fondo - .14, alto - .1, 0, marco, r, true, 1, norte ? 3 : 2);
    f.caja(j - .04, y + borde, fondo - .05, .08, alto, .1, marco);
  }
}

function aire(f, u, y, p) {
  f.caja(u, y, p + .04, .75, .48, .34, 0xe7e5df, C.ventilador, true);
  for (const x of [u + .08, u + .64]) f.caja(x, y - .052, p, .045, .05, .36, 0x707575);
  f.paño(u + .75, y + .21, p + .041, .16, .035, BLANCO);
  f.paño(u + .88, y - .57, p + .042, .03, .81, BLANCO);
}

function plantaAlta(f, e, vidrio, i, j, paso, h, r, estilo, nivel) {
  const { zona, moldura, pb } = e;
  const costa = zona === 'costa', norte = zona === 'norte';
  const andaluz = zona === 'andalucia', castellano = zona === 'castilla';
  const detalle = nivel > 0, cerca = nivel === 2;
  const base = pb + (j - 1) * h, centro = paso * (i + .5);
  const marco = estilo.marco, bal = estilo.balcon, fondo = costa ? 1.35 : andaluz ? .4 : .72;
  if (estilo.mirador && paso > 1.76 && h > 1.5) {
    const w = norte ? paso - .11 : paso * .88;
    galeria(f, vidrio, centro - w / 2, base, w, h, norte ? .55 : .86, BLANCO, r, detalle, norte);
    return;
  }
  // El hueco lo dibuja el muro; aquí solo se busca dónde cae.
  const q = hueco(e.tipo, e.semilla, bal), alto = q.alto * h, y = base + q.y * h, ancho = paso * q.ancho, u = centro - ancho / 2;
  if (castellano && cerca) { f.caja(u - .22, y + alto + .02, .01, ancho + .44, .17, .1, MADERA); }
  if (detalle && (castellano || andaluz) && !bal) baranda(f, u - .05, y, ancho + .1, .235, HIERRO, false, cerca);
  if (bal) {
    const w = paso * (costa ? 1 : .79), b = centro - w / 2;
    f.caja(b, base - .04, .012, w, .17, fondo, costa ? BLANCO : moldura);
    if (detalle) {
      baranda(f, b + .018, base + .13, w - .036, fondo - .023, costa ? BLANCO : HIERRO, costa, cerca);
      if (cerca && r() < (andaluz ? .75 : .22)) {
        const a = b + .072 + r() * Math.max(.02, w - .93);
        f.caja(a, base + .71, fondo, .72, .18, .21, andaluz ? 0x305684 : 0x9b523c);
        f.caja(a - .026, base + .89, fondo - .025, .78, .135, .245, BLANCO, C.flor);
      }
    } else {
      // Los balcones de forja siguen siendo calados a media distancia.
      if (costa) f.paño(b, base + .22, fondo, w, .88, 0x8db4bf, C.lisa, 1, 1, 0, .6, .9);
      else {
        f.paño(b, base + 1.03, fondo, w, .064, HIERRO);
        f.paño(b, base + .25, fondo, w, .048, HIERRO);
        const n = Math.max(2, Math.round(w / .315));
        for (let k = 0; k <= n; k++) f.paño(b + (w - .042) * k / n, base + .13, fondo - .012, .042, .94, HIERRO);
      }
    }
  }
  if (azarN(i + 23, j - 1, e.semilla) < estilo.toldos) {
    // Abrir el toldo no depende de si se modelaron antes las macetas.
    toldo(f, u - .16, y + alto + .12, ancho + .32, .03, estilo.lona, azarN(i + 89, j, e.semilla) > .25, detalle);
  } else if (detalle && !costa && (paso - ancho) / 2 + .35 > 1.25 && azarN(i + 61, j - 1, e.semilla) < .13) aire(f, centro + paso / 2 - .8, base + h * .42 - .24, .02);
}
function portal(f, vidrio, centro, paso, altura, e, r, detalle) {
  const { zona, moldura } = e;
  const clasico = e.casa || zona === 'barcelona' || zona === 'norte';
  const marco = clasico ? MADERA : HIERRO, u = Math.min(1.86, paso * .63);
  const a = centro - u / 2, h = Math.min(2.98, altura * .8);
  const piedra = zona === 'castilla' ? 0xb49b7c : moldura;
  f.paño(a - .11, .012, .067, u + .22, h + .14, 0x343233);
  if (clasico) f.paño(a + .03, .04, .081, u - .06, h - .09, 0x89593c, C.porton);
  else ventana(f, vidrio, a + .063, .095, u - .126, h - .18, .092, marco, r, detalle, 2, 1);
  if (!detalle) return;
  for (const pos of [a - .17, a + u]) f.caja(pos, 0, .036, .17, h + .045, .18, piedra);
  f.caja(a - .216, h + .045, .041, u + .432, .2, .19, piedra);
  f.caja(a - .18, 0, .035, u + .36, .073, .33, piedra);
  for (const l of [-1, 1]) f.caja(centro + l * .084 - .018, .89, .115, .036, .33, .044, 0xcda569);
  // Portero automático, timbre y aplique encendido al anochecer.
  f.caja(a + u + .026, 1.21, .22, .116, .276, .031, 0x736d63);
  for (let j = 0; j < 5; j++) f.paño(a + u + .043, 1.23 + j * .043, .253, .075, .019, 0xdccdb6);
  f.caja(centro - .16, h + .13, .22, .32, .15, .12, HIERRO);
  f.paño(centro - .12, h + .149, .343, .24, .099, 0xffe6bd, C.lisa, 1, 1, 2.4);
}

function rotulo(f, u, y, p, w, h, marca) {
  f.caja(u, y, p, w, h, .145, 0x3e3933);
  f.paño(u + .026, y + .026, p + .15, w - .052, h - .052, BLANCO, C.rotulo + marca, 1, 1, .83);
}
function local(f, e, vidrio, i, paso, r, marca, detalle) {
  const u = paso * (i + .06), w = paso * .88, h = e.pb * .706;
  f.paño(u - .086, 0, .055, w + .172, h + .08, HIERRO);
  if (r() < .24) {
    f.paño(u, .018, .097, w, h, elegir([0xbbb7ad, 0x848786, 0xb9c0c6], r), C.persiana, 1, h);
    if (detalle) f.caja(u, .025, .097, w, .127, .05, 0x615e56);
  } else {
    ventana(f, vidrio, u + .055, .185, w - .11, h - .252, .081, 0x49443c, r, detalle, 3, 1, -1);
    if (detalle) {
      f.caja(u, .014, .093, w, .18, .112, 0x4c4947);
      f.caja(u, h * .84, .09, w, .056, .04, HIERRO);
      f.caja(u + w * .3, .92, .125, .04, .33, .06, 0xb0a895);
    }
  }
  rotulo(f, u - .07, h + .1, .074, w + .14, Math.min(.61, e.pb * .146), marca);
  if (r() < .32) toldo(f, u - .031, h + .047, w + .062, .12, e.contraste, true, detalle);
}

function porton(f, e, vidrio, i, paso, r, detalle) {
  const y = e.pb, x = paso * i;
  const w = Math.min(5.18, paso * .76), u = x + (paso - w) / 2, h = Math.min(y * .64, 5);
  f.caja(x, 0, .01, .19, y, .21, 0xa2a298);
  if (r() < .69) {
    f.paño(u - .12, 0, .064, w + .24, h + .11, HIERRO);
    f.paño(u, .12, .077, w, h - .12, 0xc4c6c5, C.persiana, 1, h * .65);
    f.caja(u - .2, h, .055, w + .4, .27, .33, e.contraste);
    if (detalle) {
      for (const pos of [u + .135, u + w - .28]) {
        f.caja(pos, 0, .46, .14, 1.04, .14, 0xffbf20, C.lisa, true);
        for (const altura of [.62, .83]) f.caja(pos - .01, altura, .45, .16, .087, .16, HIERRO, C.lisa, true);
      }
    }
  } else {
    ventana(f, vidrio, u, 1.33, w, h * .36, .066, 0x82949c, r, detalle, 4, 2);
    rotulo(f, u, h * .89, .095, w, .94, 6 + Math.floor(r() * 4));
  }
  if (y - h > 1.83) ventana(f, vidrio, u, y - 1.75, w, 1, .055, 0xdfe4df, r, detalle, 6);
}

function fachada({ f, e, patio, nivel, llave, tapada }, vidrio) {
  const r = azar(llave), w = f.ancho, n = Math.max(1, Math.round(w / e.modulo)), paso = w / n;
  const cerca = nivel === 3, media = nivel >= 2;
  const { zona, altura, pb, moldura, pisos, nave } = e;
  const h = (altura - pb) / Math.max(1, pisos - 1);
  const ensanche = zona === 'barcelona' || zona === 'valencia';
  const andaluz = zona === 'andalucia', rural = e.casa && pisos <= 3;
  const castellano = zona === 'castilla';
  const zocalo = rural || andaluz ? e.tono : nave ? 0xb0aeac : moldura;
  const bajo = castellano ? C.mampuesto : andaluz ? C.cal : rural ? e.capa : [C.piedra, C.piedra, C.granito, C.cal][e.semilla & 3];
  if (!nave) f.paño(0, 0, .018, w, pb, zocalo, bajo, w / 2, pb / 2, 0, .72, 1);
  f.paño(0, 0, .038, w, andaluz ? .34 : .46, andaluz ? 0xcac6b8 : 0x969187, C.granito, w / 2);
  if (e.flecha && !nave && !patio) aleroDeTeja(e, f, cerca);
  if (!e.flecha) {
    f.caja(0, altura - .19, 0, w, .19, .23, moldura);
    if (media) f.caja(0, altura - .36, 0, w, .12, .149, moldura);
  }
  if (pisos > 1 && !rural && !nave) f.caja(0, pb - .1, 0, w, .17, .17, moldura);
  if (nave) {
    f.caja(0, altura - .59, 0, w, .53, .24, e.contraste);
    for (let i = 0; i < n; i++) porton(f, e, vidrio, i, paso, azar(marca(i, llave)), media);
    return;
  }
  const marco = rural ? elegir([MADERA, e.contraste, 0x44332a], r) : elegir([moldura, BLANCO, HIERRO, 0x554539], r);
  const persiana = elegir([0xc3b5a3, 0xe9e9df, 0xe3d3bb, 0x977659], r);
  const comercio = !patio && !rural && ![4, 5, 7].includes(e.tipo) && azarN(e.semilla, 3) < .72, puerta = Math.floor(azarN(e.semilla, 11) * 4.9);
  const comercios = zona === 'costa' ? [10, 11, 12, 13, 0, 3] : [0, 1, 2, 3, 4, 5, 12, 13, 14, 15];
  const rotacion = Math.floor(r() * comercios.length);
  const balcones = r(), mirador = r(), principal = r() < .5 ? 0 : n - 1;
  const lona = elegirN(zona === 'costa' ? LONAS_MAR : LONAS, azarN(e.semilla, 5));
  if (ensanche && media) {
    for (let j = 1; j < pisos; j++) f.caja(0, pb + (j - 1) * h - .18, .021, w, .12, .089, moldura);
    for (const extremo of [0, w - .25]) f.caja(extremo, .02, 0, .25, altura - .25, .102, moldura);
  }
  for (let i = 0; i < n; i++) {
    const centro = paso * (i + .5), tramo = marca(i + 1, llave);
    const estilo = {
      marco, persiana,
      balcon: !patio && conBalcon(e.modo, i),
      mirador: !patio && (zona === 'norte' && conBalcon(e.modo, i) || (ensanche && i === principal && mirador < (zona === 'valencia' ? .86 : .43))),
toldos: [0, 6].includes(e.tipo) ? .37 : e.tipo === 7 ? .13 : .03, lona
    };
    for (let j = 1; j < pisos && h > .66; j++) {
      if (pb + (j - 1) * h < tapada - .08) continue;
      const nivel = cerca && j < 6 ? 2 : media && j < 10 ? 1 : 0;
      plantaAlta(f, e, vidrio, i, j, paso, h, azar(marca(j, tramo)), estilo, nivel);
    }
    if (tapada) continue;
    // Un flujo aleatorio por local. Las molduras opcionales de un comercio
    // no cambian la persiana, las cortinas ni el escaparate de su vecino.
    const bajoR = azar(marca('bajo', tramo));
    if (i % 5 === puerta % Math.min(5, n) && !patio && pb > 1.85) {
      portal(f, vidrio, centro, paso, pb, e, bajoR, media);
      if (rural && media && paso > 2.45) farol(f, centro - paso * .426, pb - .52);
    }
    else if (comercio && pb > 2.45) local(f, e, vidrio, i, paso, bajoR, comercios[(rotacion + i * (zona === 'costa' ? 5 : 3)) % comercios.length], media);
    else if (zona === 'urbanizacion' && i === 0 && paso > 2.64) {
      f.paño(centro - paso * .415, 0, .064, paso * .83, pb * .78, moldura, C.persiana, 1, .89);
    } else {
      const a = paso * .45, u = centro - a / 2;
      ventana(f, vidrio, u, pb * .26, a, pb * .49, .08, marco, bajoR, media, 2, 2);
      if (castellano && cerca) {
        f.caja(u - .15, pb * .756, .087, a + .3, .185, .19, MADERA);
        for (const lado of [u - .16, u + a + .055]) f.caja(lado, pb * .21, .051, .112, pb * .55, .091, 0xc3ac8f);
      }
      if (media && rural) baranda(f, u - .07, pb * .26, a + .14, .26, HIERRO, false, cerca);
    }
  }
}

function aleroDeTeja(e, f, cerca) {
  const { dx, dz, ancho, x, z, lote } = f;
  if (Math.abs(dx * e.caballete.dz - dz * e.caballete.dx) > .1) return;
  const h = e.altura;
  f.caja(0, h - .18, 0, ancho, .14, .3, MADERA);
  if (!cerca) {
    f.alero(0, h - .063, .36, ancho, .44, .1, 0xc36a4c, C.teja, ancho / 2, .22);
    return;
  }
  // Canales y cobijas semicilíndricas a lo largo de la boca del alero.
  const n = Math.ceil(ancho / .205), radio = ancho / n * .5;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 5; j++) {
      const t = j * Math.PI / 5, v = t + Math.PI / 5;
      const a = radio * (2 * i + 1 - Math.cos(t));
      const b = radio * (2 * i + 1 - Math.cos(v));
      const c = i % 4 === 1 ? 0xb45f45 : i % 3 === 0 ? 0xd88762 : 0xc1714c;
      lote.plano(x + dx * a - dz * .38, h + Math.sin(t) * radio - .042, z + dz * a + dx * .38,
        dx * (b - a), (Math.sin(v) - Math.sin(t)) * radio, dz * (b - a),
        dz * .48, .09, -dx * .48, c, C.lisa, 1, 1);
    }
  }
}

function azotea(e, lote) {
  const { caja, caballete, nave, altura } = e;
  const r = azar(e.llave ^ 0x918123);
  const x = caja.min[0], z = caja.min[2], w = caja.max[0] - x, d = caja.max[2] - z;
  const ascensor = e.pisos >= 4 && !nave;
  const a = ascensor ? 2.85 : nave ? 2.1 : .54, b = ascensor ? 2.42 : nave ? 1.48 : .45;
  if (w < a + .6 || d < b + .6) return;
  const f = new Fachada(lote, [x, z], [x + w, z]);
  for (let j = 0; j < 9; j++) {
    const u = .3 + (w - a - .6) * r(), p = .3 + (d - b - .6) * r();
    if (!contieneEdificio(caja, x + u, z + p) || !contieneEdificio(caja, x + u + a, z + p + b)
        || !contieneEdificio(caja, x + u, z + p + b) || !contieneEdificio(caja, x + u + a, z + p)) continue;
    const h = ascensor ? 2.73 : nave ? 1.07 : 1.31;
    const y = caballete ? caja.max[1] - Math.abs((z + p) * caballete.dx - (x + u) * caballete.dz - caballete.medio) * caballete.pendiente : altura;
    const base = y - (caballete ? .37 : .04);
    f.caja(u, base, p, a, h + y - base, b, ascensor ? e.moldura : nave ? 0x999ba1 : 0xb16d53, C.lisa, true);
    f.caja(u - .093, y + h, p - .093, a + .186, .14, b + .186, 0x777977, C.lisa, true);
    if (ascensor || nave) f.paño(u + .28, y + h * .53, p + b + .018, a * .54, h * .28, 0x697176, C.rejilla);
    if (!nave && r() < .72) {
      f.caja(u + .14, y + h, p + .128, .039, 2.21, .039, 0x626260, C.lisa, true);
      f.caja(u - .38, y + h + 2.12, p + .136, 1.58, .032, .032, 0x565654, C.lisa, true);
      for (let k = 0; k < 5; k++) f.caja(u - .33 + k * .35, y + h + 2.15, p - .18, .023, .023, .68, 0x666766, C.lisa, true);
    }
    return;
  }
}

function farol(f, u, y) {
  f.caja(u - .04, y + .41, .06, .08, .055, .39, HIERRO);
  f.caja(u - .11, y + .34, .27, .22, .066, .22, HIERRO, C.lisa, true);
  f.caja(u - .085, y, .30, .17, .34, .16, 0xf4ddaa, C.lisa, true);
  f.paño(u - .074, y + .004, .462, .148, .31, 0xffe6af, C.lisa, 1, 1, 2.3);
  f.caja(u - .1, y - .044, .28, .2, .055, .2, HIERRO, C.lisa, true);
  for (const a of [u - .094, u + .071]) f.caja(a, y, .293, .023, .34, .177, HIERRO);
}
