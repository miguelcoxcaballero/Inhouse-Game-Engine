// Sustituto de Fleet en trafico.js. El módulo deja los recursos listos antes de
// construir la primera instancia. Cada GLB contiene una escena por nivel.
import * as THREE from 'three';
import { attribute, float, floor, mix, mod, output, smoothstep, texture, uv, vec2, vec3, vec4, positionGeometry } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPECS } from './cars.js';

export { SPECS, randomPaint, PAINTS } from './cars.js';
export const TIPOS = ['utilitario', 'compacto', 'berlina', 'familiar', 'suv', 'furgoneta', 'autobus', 'camion'];
const raiz = new URL('../recursos/modelos/trafico/', import.meta.url);
const lector = new GLTFLoader().setPath(raiz.href);
const [atlas, ...recursos] = await Promise.all([
  new THREE.TextureLoader().setPath(raiz.href).loadAsync('atlas.png'),
  ...TIPOS.map(tipo => lector.loadAsync(tipo + '.glb')),
]);
atlas.flipY = false;
atlas.colorSpace = THREE.SRGBColorSpace;
atlas.anisotropy = 8;
const biblioteca = Object.fromEntries(TIPOS.map((tipo, i) => {
  const modelo = recursos[i], { extras } = modelo.parser.json;
  if (extras.tipo !== tipo || modelo.scenes.length !== 3) throw new Error('Modelo incorrecto de ' + tipo);
  const geometrias = modelo.scenes.map((escena, n) => {
    const geo = k => escena.getObjectByName(k)?.geometry;
    return {
      chapa: geo('chapa' + n), cristal: geo('cristal' + n),
      rueda: geo('rueda' + n + '_0'), remolque: geo('remolque' + n)
    };
  });
  return [tipo, { ...extras, geometrias }];
}));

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
  } else if (tipo === 'rueda') {
    m.colorNode = base.mul(texture(atlas, uv()).rgb).mul(ao);
  } else {
    const pintura = attribute('fPintura', 'vec4'), estado = attribute('fLuces', 'vec4');
    const placa = floor(pintura.w.add(.5));
    const offset = vec2(mod(placa, 8).mul(256 / 2048), floor(placa.div(8)).mul(60 / 2048));
    const superficie = texture(atlas, uv().add(offset.mul(es(5)))).rgb;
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

const materiales = [true, false].map(cerca => ({
  chapa: material('chapa', cerca), rueda: material('rueda', false), cristal: material('cristal', cerca)
}));
const dato = max => new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
const rot = new THREE.Euler(), aux = new THREE.Matrix4(), giroCaja = new THREE.Matrix4();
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
  if (longitud > 0) buffer.addUpdateRange(0, longitud * buffer.itemSize);
  buffer.needsUpdate = true;
}

class Lote {
  constructor(grupo, modelo, nivel, max) {
    const geo = modelo.geometrias[nivel], mats = materiales[Number(nivel !== 0)];
    this.paint = dato(max);
    this.state = dato(max);
    const crear = (plantilla, mat, capacidad, dinamico = false) => {
      // Comparte los buffers estáticos. Los atributos de instancia pertenecen a cada lote.
      const g = new THREE.BufferGeometry();
      g.setIndex(plantilla.index);
      for (const [k, attr] of Object.entries(plantilla.attributes)) g.setAttribute(k, attr);
      if (dinamico) {
        g.setAttribute('fPintura', this.paint);
        g.setAttribute('fLuces', this.state);
      }
      const mesh = new THREE.InstancedMesh(g, mat, capacidad);
      mesh.name = grupo.name + ' · LOD ' + nivel + ' · ' + (plantilla.name || 'pieza');
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.castShadow = mat !== mats.cristal;
      mesh.receiveShadow = mat !== mats.cristal;
      grupo.add(mesh);
      return mesh;
    };
    this.body = crear(geo.chapa, mats.chapa, max, true);
    this.glass = crear(geo.cristal, mats.cristal, max);
    this.wheels = crear(geo.rueda, mats.rueda, max * modelo.ejes.length * 2);
    this.trailer = geo.remolque && crear(geo.remolque, mats.chapa, max, true);
    this.partes = [this.body, this.glass, this.wheels];
    this.ligeras = nivel === 2 ? null : [['body', 'chapa'], ['wheels', 'rueda'], ['trailer', 'remolque']].filter(([k]) => this[k]).map(([k, p]) => {
      const m = this[k], b = modelo.geometrias[nivel + 1][p], g = new THREE.BufferGeometry(); // para sombras y espejos: el nivel siguiente
      g.setIndex(b.index);
      for (const [a, attr] of Object.entries(b.attributes)) g.setAttribute(a, attr);
      for (const a of ['fPintura', 'fLuces']) if (m.geometry.attributes[a]) g.setAttribute(a, m.geometry.attributes[a]);
      return [m, g];
    });
    this.m = 0; // cuántos hay puestos en este fotograma
    if (this.trailer) this.partes.push(this.trailer);
    this.n = 0;
    this.nr = 0;
  }
  poner(fila, flota, i) {
    const j = this.n++;
    this.body.setMatrixAt(j, fila.suspendida);
    this.glass.setMatrixAt(j, fila.suspendida);
    this.paint.copyAt(j, flota.paint, i);
    this.state.copyAt(j, flota.state, i);
    if (this.trailer) this.trailer.setMatrixAt(j, fila.caja);
    for (let a = 0; a < flota.axles.length; ++a) {
      const base = a >= 2 && this.trailer ? fila.caja : fila.base;
      for (let s = 1; s >= -1; s -= 2) {
        rot.set(s * fila.roll, (a === 0 ? fila.dir : 0) + (s > 0 ? 0 : Math.PI), 0, 'YXZ');
        aux.makeRotationFromEuler(rot).setPosition(s * flota.wx, flota.p.r, flota.axles[a]);
        this.wheels.setMatrixAt(this.nr++, aux.premultiply(base));
      }
    }
  }
  subir() {
    for (const mesh of this.partes) {
      mesh.count = mesh === this.wheels ? this.nr : this.n;
      mesh.visible = mesh.count > 0;
      if (mesh.visible) marcar(mesh.instanceMatrix, mesh.count);
    }
    if (this.n) {
      marcar(this.paint, this.n);
      marcar(this.state, this.n);
    }
    this.m = this.n;
    this.n = this.nr = 0;
  }
}

// El nivel se elige una vez por fotograma alrededor del coche propio. Si cada cámara, espejo y cascada
// repartiera por su cuenta, los datos de instancia volverían a subir a la gráfica en cada pasada.
export class Fleet {
  constructor(kind, max, { ego = false, size = 1024, bajo = null, nivel = null } = {}) {
    const modelo = biblioteca[kind];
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
    this.baseLOD = bajo ? 1 : 0;
    this.ego = ego;
    this.grupo = new THREE.Group();
    this.grupo.name = 'Flota · ' + kind;
    this.camara = null; // dónde se mira: lo pone trafico.js con la posición del coche propio
    // Un tipo lejano (bajo) nunca usa el nivel alto, así que no se reserva.
    this.niveles = [0, 1, 2].map(n => (nivel === null ? n >= this.baseLOD : n === nivel) ? new Lote(this.grupo, modelo, n, max) : null);
    this.lotes = this.niveles.filter(Boolean);
    const inicial = this.niveles[nivel ?? this.baseLOD];
    this.body = inicial.body;
    this.wheels = inicial.wheels;
    this.geo = this.body.geometry;
    this.paint = dato(max);
    this.state = dato(max);
    this.plate = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.filas = Array.from({ length: max }, () => ({
      base: new THREE.Matrix4(), suspendida: new THREE.Matrix4(), caja: new THREE.Matrix4(),
      roll: 0, dir: 0, steer: 0, angulo: undefined, id: null
    }));
    this.count(0);
  }
  count(n) {
    if (!Number.isInteger(n) || n < 0 || n > this.max) throw new RangeError('Capacidad de flota superada');
    this.n = n;
    this.grupo.visible = n > 0;
    if (!n) for (const lote of this.lotes) lote.subir();
  }
  addTo(escena) {
    escena.add(this.grupo);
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
        if (this.camara) {
          const d2 = local.setFromMatrixPosition(fila.base).distanceToSquared(this.camara);
          lod = Math.max(this.baseLOD, d2 < cerca * cerca ? 0 : d2 < lejos * lejos ? 1 : 2);
        } else {
          lod = this.baseLOD;
        }
      }
      this.niveles[lod].poner(fila, this, i);
    }
    for (const lote of this.lotes) lote.subir();
  }
  commit() {
    if (!this.n) return;
    for (let i = 0; i < this.n; ++i) this.movimiento(this.filas[i]);
    this.distribuir();
    this.state.needsUpdate = true;
  }
  dispose() {
    this.grupo.removeFromParent();
    for (const lote of this.lotes) {
      for (const mesh of lote.partes) {
        mesh.dispose();
        mesh.geometry.dispose();
      }
    }
  }
}
