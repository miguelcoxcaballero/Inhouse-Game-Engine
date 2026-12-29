// Sustituto de Fleet en trafico.js. El módulo deja los recursos listos antes de
// construir la primera instancia. Ambos perfiles comparten los vértices del GLB.
import * as THREE from 'three';
import { nivelEstable } from './mundo/detalle.js';
import { attribute, Fn, If, dot, normalGeometry, normalLocal, float, floor, mix, mod, output, smoothstep, texture, uv, vec2, vec3, vec4, positionGeometry } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPECS } from './cars.js';

export { SPECS, randomPaint, PAINTS } from './cars.js';
export const TIPOS = ['utilitario', 'compacto', 'berlina', 'familiar', 'suv', 'furgoneta', 'autobus', 'camion'];
const perfil = new URLSearchParams(globalThis.location?.search).get('flota');
export const enJuego = perfil === 'juego' || (perfil !== 'estudio' && !globalThis.location?.pathname.endsWith('/flota.html'));
const raiz = new URL('../recursos/modelos/trafico/', import.meta.url);
const lector = new GLTFLoader().setPath(raiz.href);
// Las pruebas de tráfico sin gráficos de Node solo usan SPECS y randomPaint.
const [atlas, ...recursos] = typeof document === 'undefined' ? [] : await Promise.all([
  new THREE.TextureLoader().setPath(raiz.href).loadAsync('atlas.png'),
  ...TIPOS.map(tipo => lector.loadAsync(tipo + '.glb')),
]);
if (atlas) {
  atlas.flipY = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
}
const biblioteca = Object.fromEntries(recursos.map((modelo, i) => {
  const tipo = TIPOS[i], { extras } = modelo.parser.json;
  if (extras.tipo !== tipo || modelo.scenes.length !== 6) throw new Error('Modelo incorrecto de ' + tipo);
  const perfiles = [];
  return [tipo, juego => {
    const inicio = juego ? 3 : 0;
    if (perfiles[inicio]) return perfiles[inicio];
    const geometrias = modelo.scenes.slice(inicio, inicio+3).map((escena, j) => {
      const n = inicio + j;
      const geo = k => escena.getObjectByName(k)?.geometry;
      const piezas = {
        chapa: geo('chapa' + n), cristal: geo('cristal' + n),
        rueda: geo('rueda' + n + '_0'), remolque: geo('remolque' + n)
      };
      piezas.unida = unir(piezas, extras, SPECS[tipo].r);
      return piezas;
    });
    return perfiles[inicio] = { ...extras, geometrias, triangulos: juego ? extras.juego : extras.triangulos };
  }];
}));

// Un único lote opaco por nivel. Cada vértice conserva el centro de su
// rueda y un identificador de articulación. Esta unión se hace una vez.
function unir(geo, modelo, radio) {
  const partes = [{ g: geo.chapa, tipo: 0 }];
  if (geo.remolque) partes.push({ g: geo.remolque, tipo: 1 });
  for (const [i, z] of modelo.ejes.entries()) {
    for (const signo of [1, -1]) {
      partes.push({ g: geo.rueda, tipo: i === 0 ? 2 : i === 1 ? 3 : 4,
        x: signo * modelo.via, y: radio, z, signo });
    }
  }
  const pos = [], nor = [], uv0 = [], col = [], fin = [], pieza = [], indices = [];
  for (const { g, tipo, x = 0, y = 0, z = 0, signo = 1 } of partes) {
    const { position: p, normal: n, uv, color, _acabado } = g.attributes;
    const mapa = new Int32Array(p.count).fill(-1);
    for (const i of g.index.array) {
      if (mapa[i] < 0) {
        mapa[i] = pos.length / 3;
        pos.push(x + signo*p.getX(i), y + p.getY(i), z + signo*p.getZ(i));
        nor.push(signo*n.getX(i), n.getY(i), signo*n.getZ(i));
        uv0.push(uv.array[2*i], uv.array[2*i+1]);
        for (let j = 0; j < 4; ++j) {
          col.push(color.array[4*i+j]);
          fin.push(_acabado.array[4*i+j]);
        }
        pieza.push(x, y, z, tipo);
      }
      indices.push(mapa[i]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Uint16BufferAttribute(uv0, 2, true));
  g.setAttribute('color', new THREE.Uint16BufferAttribute(col, 4, true));
  g.setAttribute('_acabado', new THREE.Uint8BufferAttribute(fin, 4, true));
  g.setAttribute('fPieza', new THREE.Float32BufferAttribute(pieza, 4));
  return g;
}

// Se evalúa en el sombreador de vértices tanto en color como en sombras.
// La rueda derecha ya está orientada al unir la geometría. Así ambos lados
// ruedan en el mismo sentido. El remolque pivota en el eje trasero.
const animacion = Fn(() => {
  const pivote = attribute('fPieza', 'vec4'), tipo = pivote.w;
  const ruedas = attribute('fGiro', 'vec4'), caja = attribute('fCaja', 'vec4');
  const p = positionGeometry.toVar(), n = normalGeometry.toVar();
  const girarX = (v, c, s) => vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c)));
  const girarY = (v, c, s) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  If(tipo.greaterThan(1.5), () => {
    p.assign(girarX(p.sub(pivote.xyz), ruedas.x, ruedas.y));
    n.assign(girarX(n, ruedas.x, ruedas.y));
    If(tipo.equal(2), () => {
      p.assign(girarY(p, ruedas.z, ruedas.w));
      n.assign(girarY(n, ruedas.z, ruedas.w));
    });
    p.addAssign(pivote.xyz);
  });
  If(tipo.equal(1).or(tipo.equal(4)), () => {
    const centro = vec3(0, 0, caja.z);
    p.assign(girarY(p.sub(centro), caja.x, caja.y).add(centro));
    n.assign(girarY(n, caja.x, caja.y));
  });
  const fila = i => tipo.equal(0).select(attribute('fChapa' + i, 'vec4'), attribute('fBase' + i, 'vec4'));
  const a = fila(0), b = fila(1), c = fila(2);
  normalLocal.assign(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)));
  const q = vec4(p, 1);
  return vec3(dot(a, q), dot(b, q), dot(c, q));
});

// _ACABADO contiene rugosidad, metalicidad, canal de pintura/luz y AO horneada.
// Los únicos mapas de la flota son los rectángulos de un atlas compartido.
function material(tipo, cerca) {
  const acabado = attribute('_acabado', 'vec4'), tag = acabado.z.mul(255).round();
  const base = attribute('color', 'vec4').rgb, ao = acabado.w;
  const es = i => tag.equal(i).select(float(1), float(0));
  const m = cerca ? new THREE.MeshPhysicalNodeMaterial() : new THREE.MeshStandardNodeMaterial();
  m.roughnessNode = acabado.x;
  m.metalnessNode = acabado.y;
  m.aoNode = ao;
  if (tipo === 'cristal') {
    m.transparent = true;
    m.depthWrite = false;
    m.forceSinglePass = true;
    m.side = THREE.DoubleSide;
    m.colorNode = base;
    const borde = uv().sub(.5).abs().mul(2);
    const sombra = float(.8).mul(float(1).sub(smoothstep(.67, 1, borde.x)))
      .mul(float(1).sub(smoothstep(.66, 1, borde.y)));
    // A media distancia la luna recoge más cielo y la cabina pierde detalle.
    const vidrio = tag.equal(8).select(float(cerca ? .73 : .88), float(cerca ? .51 : .75));
    m.opacityNode = tag.equal(10).select(sombra, tag.equal(9).select(float(.065), vidrio));
    // La sombra bajo el bastidor atenúa el color de la calzada. Si recibiese
    // el brillo del cristal podría aclarar el asfalto a contraluz.
    m.outputNode = tag.equal(10).select(vec4(0, 0, 0, output.a), output);
  } else {
    m.positionNode = animacion();
    const pintura = attribute('fPintura', 'vec4'), estado = attribute('fLuces', 'vec4');
    const placa = floor(pintura.w.add(.5));
    const offset = vec2(mod(placa, 8).mul(256 / 2048), floor(placa.div(8)).mul(60 / 2048));
    // La esquina blanca se usa como marcador en caras de color plano.
    // Con las tres UV iguales, un filtro anisotrópico puede recibir dos
    // derivadas nulas. No usar su resultado para estas superficies.
    const plana = uv().x.greaterThan(.9).and(uv().y.greaterThan(.97));
    const texel = texture(atlas, uv().add(offset.mul(es(5)))).rgb.toVar();
    const superficie = plana.select(vec3(1), texel);
    const albedo = mix(base, pintura.rgb, es(1)).mul(superficie);
    m.colorNode = albedo.mul(ao);
    if (cerca) {
      m.clearcoatNode = es(1).mul(.78);
      m.clearcoatRoughnessNode = float(.137);
    }
    const giro = positionGeometry.x.greaterThan(0).select(estado.y, estado.z);
    const potencia = estado.x.mul(base.r.mul(1.48).add(.11)).add(estado.w.mul(.21));
    const trasera = vec3(1, .003, .002).mul(es(2)).mul(potencia);
    const intermitente = vec3(1, .31, .012).mul(es(3)).mul(giro).mul(6.8);
    const faro = vec3(.96, .988, 1).mul(es(4).mul(5.1).add(es(6).mul(3))).mul(estado.w);
    m.emissiveNode = trasera.add(intermitente).add(faro).add(superficie.mul(es(7)).mul(.72));
  }
  return m;
}

const materiales = !atlas ? [] : [true, false].map(cerca => ({
  chapa: material('chapa', cerca), cristal: material('cristal', cerca)
}));
const dato = max => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
const giroCaja = new THREE.Matrix4();
const local = new THREE.Vector3();
const identidades = new WeakMap();
let contador = 0;

function identidad(clave) {
  if (typeof clave !== 'object' || clave === null) return null;
  let datos = identidades.get(clave);
  if (!datos) {
    datos = { placa: (contador++ * 67 + 13) % 128, anterior: false, articulacion: 0 };
    identidades.set(clave, datos);
  }
  return datos;
}

function marcar(buffer, longitud) {
  buffer.clearUpdateRanges();
  if (longitud > 0) buffer.addUpdateRange(0, longitud * (buffer.itemSize || buffer.stride));
  buffer.needsUpdate = true;
}

const campos = ['fChapa0', 'fChapa1', 'fChapa2', 'fBase0', 'fBase1', 'fBase2',
  'fPintura', 'fLuces', 'fGiro', 'fCaja'];

// Se omite la cuarta fila (0, 0, 0, 1) de las dos transformaciones afines.
function escribirMatriz(a, k, m) {
  const v = m.elements;
  for (let i = 0; i < 3; ++i) {
    a[k++] = v[i]; a[k++] = v[i+4]; a[k++] = v[i+8]; a[k++] = v[i+12];
  }
}

class Lote {
  constructor(grupo, modelo, nivel, max) {
    const geo = modelo.geometrias[nivel], mats = materiales[Number(nivel !== 0)];
    // Una sola transferencia por lote también en WebGPU. Los atributos
    // de las 10 columnas usan un mismo búfer intercalado de instancias.
    const stride = campos.length * 4;
    this.datos = new THREE.InstancedInterleavedBuffer(new Float32Array(stride * max), stride);
    this.fuentes = new Array(max);
    this.filas = new Uint32Array(max);
    const geometria = (original, opaca) => {
      const g = opaca ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
      g.setIndex(original.index);
      for (const [k, attr] of Object.entries(original.attributes)) g.setAttribute(k, attr);
      if (opaca) campos.forEach((k, i) =>
        g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.datos, 4, 4*i)));
      return g;
    };
    const g = geometria(geo.unida, true);
    this.paint = g.attributes.fPintura;
    this.state = g.attributes.fLuces;
    this.body = new THREE.Mesh(g, mats.chapa);
    this.body.castShadow = this.body.receiveShadow = true;
    this.glass = new THREE.InstancedMesh(geometria(geo.cristal, false), mats.cristal, max);
    // Recorte lee la matriz de carrocería. El vidrio ya tiene esa matriz en
    // el orden exacto del lote, incluida la suspensión.
    this.body.instanceMatrix = this.glass.instanceMatrix;
    this.partes = [this.body, this.glass];
    const baja = modelo.geometrias[nivel + 1];
    const simple = baja && geometria(baja.unida, true);
    this.ligeras = baja ? [[this.body, simple], [this.glass, geometria(baja.cristal, false)]] : null;
    // Una pasada puede cambiar count antes de intercambiar las geometrías.
    // Mantener ambos contadores evita enviar la cola recortada al espejo.
    Object.defineProperty(this.body, 'count', {
      get() { return g.instanceCount; },
      set(n) {
        g.instanceCount = n;
        if (simple) simple.instanceCount = n;
      }
    });
    for (const m of this.partes) {
      m.name = grupo.name + ' · LOD ' + nivel + (m === this.body ? ' · opaco' : ' · vidrio');
      m.count = 0;
      m.layers = grupo.capas;
      m.visible = false;
      m.frustumCulled = false;
      grupo.add(m);
    }
    this.n = this.m = 0;
  }
  poner(fila, flota, i) {
    const j = this.n++, a = this.datos.array, k = j * this.datos.stride;
    this.fuentes[j] = flota.body;
    this.filas[j] = i;
    escribirMatriz(a, k, fila.suspendida);
    escribirMatriz(a, k+12, fila.base);
    this.glass.setMatrixAt(j, fila.suspendida);
    for (let c = 0; c < 4; ++c) {
      a[k+24+c] = flota.paint.array[i*4+c];
      a[k+28+c] = flota.state.array[i*4+c];
    }
    a[k+32] = Math.cos(fila.roll); a[k+33] = Math.sin(fila.roll);
    a[k+34] = Math.cos(fila.dir); a[k+35] = Math.sin(fila.dir);
    a[k+36] = Math.cos(fila.giroCaja); a[k+37] = Math.sin(fila.giroCaja);
    a[k+38] = flota.zr;
  }
  subir() {
    if (this.n < this.m) this.fuentes.fill(null, this.n, this.m);
    this.m = this.n;
    this.recortar();
    if (this.n) {
      marcar(this.datos, this.n);
      marcar(this.glass.instanceMatrix, this.n);
    }
    this.n = 0;
  }
  recortar() {
    // Recorte reduce temporalmente la cola de cada flota. El lote puede
    // mezclar dos flotas. Mantener el prefijo hasta la última fila visible
    // evita tanto perder un coche como reenviar matrices en los espejos.
    let n = this.m;
    while (n && this.filas[n-1] >= this.fuentes[n-1].count) n--;
    for (const mesh of this.partes) {
      mesh.count = n;
      mesh.visible = n > 0;
    }
  }
  liberar() {
    if (this.ligeras) for (const [, g] of this.ligeras) g.dispose();
    for (const m of this.partes) {
      m.removeFromParent();
      m.dispose?.();
      m.geometry.dispose();
    }
  }
}

// Las dos Fleet a cada lado de 34 m se agrupan en tres lotes de dos piezas.
// Con camara se prepara todo en el último commit del modelo. La primera
// cámara de dibujo da la referencia en motores que solo cambian el import.
class Seleccion extends THREE.LOD {
  constructor(tipo) {
    super();
    this.flotas = new Set();
    this.name = 'Flota · ' + tipo;
    this.tipo = tipo;
    this.capas = new THREE.Layers();
    this.niveles = [];
    this.sucia = true;
    this.confirmadas = new Set();
    this.origen = new THREE.Vector3();
  }
  incorporar(f) {
    this.flotas.add(f);
    this.confirmadas.clear();
    const todas = Array.from(this.flotas);
    const max = todas.reduce((s, flota) => s + flota.max, 0);
    const cerca = todas.reduce((s, flota) => s + (flota.baseLOD ? 0 : flota.max), 0);
    for (const lote of this.niveles) lote.liberar();
    this.niveles = [0, 1, 2].map(n =>
      new Lote(this, biblioteca[this.tipo](f.juego), n, n ? max : cerca || max));
    for (const flota of this.flotas) {
      flota.grupo = this;
      flota.niveles = this.niveles;
      // Recorte visita todas las Fleet. El grupo se procesa una sola vez.
      flota.lotes = flota === todas[0] ? this.niveles : [];
      const inicial = this.niveles[flota.nivel ?? flota.baseLOD];
      flota.body.layers = flota.wheels.layers = this.capas;
      flota.geo = inicial.body.geometry;
    }
    this.marcar();
  }
  retirar(f) {
    this.flotas.delete(f);
    this.confirmadas.clear();
    if (!this.flotas.size) {
      this.removeFromParent();
      for (const lote of this.niveles) lote.liberar();
    } else {
      this.flotas.values().next().value.lotes = this.niveles;
      this.marcar();
    }
  }
  marcar() {
    this.sucia = true;
    this.visible = false;
    for (const f of this.flotas) if (f.n) this.visible = true;
    if (!this.visible) for (const lote of this.niveles) lote.subir();
  }
  confirmar(f) {
    this.sucia = true;
    this.confirmadas.add(f);
    if (f.camara) {
      this.origen.set(f.camara.x, f.camara.y ?? 0, f.camara.z);
      this.camara = this.origen;
    }
    if ((f.camara || f.nivel !== null) && this.confirmadas.size === this.flotas.size) this.distribuir();
  }
  update(camara) {
    if (!this.visible || !this.sucia) return;
    if (!camara.isOrthographicCamera) this.camara = this.origen.setFromMatrixPosition(camara.matrixWorld);
    this.distribuir();
  }
  distribuir() {
    for (const f of this.flotas) f.distribuir();
    for (const lote of this.niveles) lote.subir();
    this.sucia = false;
    this.confirmadas.clear();
  }
}

// recorte.js consulta las matrices en el orden de entrada antes de dibujar.
// Este almacenamiento solo vive en CPU y es independiente del nivel elegido.
class Carrocerias {
  constructor(flota) {
    this.flota = flota;
    this.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16 * flota.max), 16);
    this.n = 0;
  }
  get count() { return this.n; }
  set count(n) {
    if (this.n === n) return;
    this.n = n;
    for (const lote of this.flota.niveles) lote.recortar();
  }
  getMatrixAt(i, m) { m.fromArray(this.instanceMatrix.array, i * 16); }
}

export class Fleet {
  constructor(kind, max, { ego = false, size = 1024, bajo = null, nivel = null,
    juego = bajo?.juego ?? enJuego } = {}) {
    this.juego = Boolean(juego);
    const modelo = Object.hasOwn(biblioteca, kind) && biblioteca[kind](this.juego);
    if (!modelo || !Number.isInteger(max) || max < 1) throw new RangeError('Tipo o capacidad incorrectos');
    this.p = SPECS[kind];
    this.kind = kind;
    this.max = max;
    this.at = bajo?.at || { t: atlas, size };
    this.axles = modelo.ejes;
    [this.zf, this.zr] = this.axles;
    this.wx = modelo.via;
    this.triangulos = modelo.triangulos;
    this.nivel = nivel;
    this.camara = null;
    this.baseLOD = bajo ? 1 : 0;
    this.ego = ego;
    this.bajo = bajo?.kind === kind && bajo.juego === this.juego ? bajo : null;
    this.n = 0;
    this.body = new Carrocerias(this);
    this.wheels = { count: 0, visible: false };
    new Seleccion(kind).incorporar(this);
    this.paint = dato(max);
    this.state = dato(max);
    this.plate = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.filas = Array.from({ length: max }, () => ({
      base: new THREE.Matrix4(), suspendida: new THREE.Matrix4(), caja: new THREE.Matrix4(),
      roll: 0, dir: 0, steer: 0, giroCaja: 0, angulo: undefined, id: null
    }));
    this.count(0);
  }
  count(n) {
    if (!Number.isInteger(n) || n < 0 || n > this.max) throw new RangeError('Capacidad de flota superada');
    this.n = n;
    this.body.n = n;
    this.wheels.count = n * this.axles.length * 2;
    this.body.visible = this.wheels.visible = n > 0;
    this.grupo.marcar();
  }
  addTo(escena) {
    if (this.bajo?.grupo.parent === escena && this.grupo !== this.bajo.grupo) {
      this.grupo.retirar(this);
      this.bajo.grupo.incorporar(this);
    } else if (this.grupo.parent !== escena) {
      if (this.grupo.flotas.size > 1) {
        this.grupo.retirar(this);
        new Seleccion(this.kind).incorporar(this);
      }
      escena.add(this.grupo);
    }
    return this;
  }
  setColor(i, c, clave = c) {
    const fila = this.filas[i];
    fila.id = identidad(clave);
    const placa = fila.id?.placa ?? (i % 128);
    this.paint.setXYZW(i, c.r, c.g, c.b, placa);
    this.plate.setXY(i, placa % 8, Math.floor(placa / 8));
    this.paint.needsUpdate = this.plate.needsUpdate = true;
  }
  set(i, mat, roll = 0, steer = 0, brake = 0, l = 0, r = 0, head = 0, susp, angulo) {
    const fila = this.filas[i];
    fila.base.copy(mat);
    if (susp) fila.suspendida.multiplyMatrices(mat, susp);
    else fila.suspendida.copy(mat);
    fila.suspendida.toArray(this.body.instanceMatrix.array, 16 * i);
    fila.roll = roll;
    fila.steer = steer;
    fila.angulo = angulo;
    this.state.setXYZW(i, brake, l, r, head);
  }
  movimiento(fila) {
    // trafico.js aporta el giro de rodadura, pero pasa cero como dirección.
    // Si hay trayectoria, calculamos la dirección por curvatura sin leer datos del piloto.
    const id = fila.id, e = fila.base.elements;
    fila.dir = fila.steer;
    if (id) {
      const yaw = Math.atan2(e[8], e[10]);
      const ds = id.anterior ? (e[12] - id.x) * e[8] + (e[14] - id.z) * e[10] : 0;
      if (id.anterior && Math.abs(ds) > .001 && Math.abs(ds) < 8) {
        const dYaw = Math.atan2(Math.sin(yaw - id.yaw), Math.cos(yaw - id.yaw));
        if (!fila.steer && Math.abs(dYaw) < .24)
          fila.dir = THREE.MathUtils.clamp(Math.atan(this.p.wb * dYaw / ds), -.48, .48);
        id.articulacion = THREE.MathUtils.clamp(id.articulacion - dYaw - ds * Math.sin(id.articulacion) / 7.35, -.36, .36);
      } else if (Math.abs(ds) >= 8) id.articulacion = 0;
      id.x = e[12]; id.z = e[14]; id.yaw = yaw; id.anterior = true;
    }
    if (this.p.truck) {
      const a = fila.angulo ?? id?.articulacion ?? 0;
      fila.giroCaja = a;
      const z = this.zr;
      giroCaja.makeRotationY(a).setPosition(-Math.sin(a) * z, 0, z * (1 - Math.cos(a)));
      fila.caja.multiplyMatrices(fila.base, giroCaja);
    }
  }
  distribuir() {
    const cerca = this.p.cls === 2 ? 31 : 21;
    const lejos = this.p.cls === 2 ? 132 : 90;
    for (let i = 0; i < this.n; ++i) {
      const fila = this.filas[i];
      let lod = this.nivel;
      if (lod === null) {
        if (this.grupo.camara) {
          const d = local.setFromMatrixPosition(fila.base).distanceTo(this.grupo.camara);
          // La fila y la flota de destino pueden cambiar. La identidad acompaña al vehículo.
          lod = nivelEstable(d, cerca, lejos, fila.id?.detalle);
          if (fila.id) fila.id.detalle = lod;
        } else {
          lod = this.baseLOD;
        }
      }
      if (this.bajo && this.grupo.flotas.size > 1) lod = Math.max(this.baseLOD, lod);
      this.niveles[lod].poner(fila, this, i);
    }
  }
  commit() {
    for (let i = 0; i < this.n; ++i) this.movimiento(this.filas[i]);
    this.grupo.confirmar(this);
    if (this.n) this.state.needsUpdate = true;
  }
  dispose() {
    this.grupo.retirar(this);
  }
}
