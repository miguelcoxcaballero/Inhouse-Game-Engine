// Un grupo por familia. La textura de vértices se lee únicamente en la GPU.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Fn, attribute, dot, float, floor, fract, ivec2, mix, mod, normalLocal,
  normalize, positionGeometry, tangentLocal, texture, textureLoad, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

const RAIZ = new URL('../../recursos/modelos/calle/', import.meta.url);
const CAMPOS = ['pFila0','pFila1','pFila2','pPaso','pTono'];
const PASO = 4*CAMPOS.length;

function textura(ficha, buffer) {
  const {ancho, alto, bytes, vertices, fotogramas, quieto, rango, zancada} = ficha;
  if (bytes!==buffer.byteLength || bytes!==4*ancho*alto || !Number.isInteger(quieto) ||
      quieto!==fotogramas || !(fotogramas>1 && ancho>0 && alto>0 && vertices>0) ||
      !(rango>0 && zancada>0) || (quieto+1)*vertices*8>bytes) {
    throw new Error('Dimensiones incorrectas en la textura de marcha');
  }
  const mapa = new THREE.DataTexture(new Uint8Array(buffer), ancho, alto,
    THREE.RGBAFormat, THREE.UnsignedByteType);
  mapa.generateMipmaps = false;
  mapa.flipY = false;
  mapa.minFilter = mapa.magFilter = THREE.NearestFilter;
  mapa.colorSpace = THREE.NoColorSpace;
  mapa.needsUpdate = true;
  return mapa;
}

function movimiento(info, datos, reloj) {
  // Par de texeles consecutivos, ABCn y abcm. ABC y abc son los bytes
  // altos y bajos del desplazamiento. n y m contienen la normal octaédrica.
  const texel = i => textureLoad(datos, ivec2(mod(i, info.ancho), floor(i.div(info.ancho))));
  function leer(indice, muestra) {
    const base = muestra.mul(info.vertices).add(indice).mul(2).toVar();
    const a = texel(base).toVar(), b = texel(base.add(1)).toVar();
    const delta = a.rgb.mul(256).add(b.rgb).div(257).mul(2).sub(1).mul(info.rango);
    const v = vec2(a.a, b.a).mul(2).sub(1).toVar();
    const z = float(1).sub(v.x.abs()).sub(v.y.abs()).toVar();
    const signo = v.greaterThanEqual(0).select(vec2(1),vec2(-1));
    const xy = z.lessThan(0).select(vec2(1).sub(v.yx.abs()).mul(signo), v);
    return [delta, normalize(vec3(xy,z))];
  }
  return Fn(() => {
    const indice = attribute('_andar','vec2').x;
    const paso = attribute('pPaso','vec4'), quieto = paso.y.lessThanEqual(0);
    const f = fract(paso.x.add(reloj.mul(paso.y).div(info.zancada))).mul(info.fotogramas).toVar();
    const desde = quieto.select(float(info.quieto), floor(f));
    const hasta = quieto.select(float(info.quieto), mod(floor(f).add(1), info.fotogramas));
    const [a, u] = leer(indice, desde), [b, v] = leer(indice, hasta);
    const local = vec4(positionGeometry.add(mix(a, b, fract(f))), 1);
    const n = normalize(mix(u, v, fract(f)));
    const x = attribute('pFila0','vec4'), y = attribute('pFila1','vec4'), z = attribute('pFila2','vec4');
    const vector = d => vec3(dot(x.xyz,d), dot(y.xyz,d), dot(z.xyz,d));
    const normal = normalize(vector(n)).toVar();
    normalLocal.assign(normal);
    const t = vector(tangentLocal).toVar();
    tangentLocal.assign(normalize(t.sub(normal.mul(dot(t,normal)))));
    return vec3(dot(x,local), dot(y,local), dot(z,local));
  })();
}

function material(info, datos, reloj, atlas) {
  const m = new THREE.MeshStandardNodeMaterial();
  m.positionNode = movimiento(info, datos, reloj);
  const tinte = mix(vec3(1), attribute('pTono','vec4').rgb, attribute('_andar','vec2').y);
  const base = texture(atlas.map, uv()).rgb.mul(attribute('color','vec3'));
  m.colorNode = base.mul(tinte);
  m.normalMap = atlas.normalMap;
  m.roughnessMap = atlas.roughnessMap;
  m.roughness = 1;
  return m;
}

function lote(geo, mat, capacidad) {
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex(geo.index);
  for (const [k,v] of Object.entries(geo.attributes)) g.setAttribute(k,v);
  const datos = new THREE.InstancedInterleavedBuffer(new Float32Array(PASO*capacidad), PASO);
  CAMPOS.forEach((k,i)=>g.setAttribute(k, new THREE.InterleavedBufferAttribute(datos,4,i*4)));
  g.instanceCount = 0;
  const objeto = new THREE.Mesh(g, mat);
  objeto.frustumCulled = false;  // El motor elige instancias y nivel de detalle.
  objeto.castShadow = objeto.receiveShadow = true;
  objeto.visible = false;
  return {datos, objeto, cantidad:0};
}

export class Peatones {
  static async cargar(ficha, {base=RAIZ, loader=new GLTFLoader(), capacidad=64, atlas=null}={}) {
    if (!ficha?.andar) throw new Error('La familia no contiene peatones');
    const url = new URL(base, import.meta.url);
    const [glb, bytes] = await Promise.all([
      loader.loadAsync(new URL(ficha.archivo, url).href),
      fetch(new URL(ficha.andar.archivo, url)).then(r=>{
        if (!r.ok) throw new Error('Falta la animación de '+ficha.id+' ('+r.status+')');
        return r.arrayBuffer();
      })
    ]);
    return new Peatones(ficha, glb, bytes, capacidad, atlas);
  }

  constructor(ficha, glb, bytes, capacidad=64, atlas=null) {
    if (!Number.isInteger(capacidad) || capacidad<1) throw new RangeError('Capacidad incorrecta');
    this.ficha = ficha;
    this.capacidad = capacidad;
    this.grupo = new THREE.Group();
    this.grupo.name = ficha.id;
    this.reloj = uniform(0);
    this.textura = textura(ficha.andar,bytes);
    this.tono = new THREE.Color();
    const originales = [0,1,2].map(n=>glb.scene.getObjectByName(ficha.id+'_'+n));
    let total = 0;
    for (const o of originales) {
      const dato = o?.geometry?.getAttribute('_andar');
      if (!dato || dato.itemSize!==2 || dato.getX(0)!==total) throw new Error('Índices de marcha incompatibles');
      total += dato.count;
    }
    if (total!==ficha.andar.vertices) throw new Error('La animación pertenece a otro modelo');
    const fuente = originales[0].material;
    this.atlas = atlas || {map:fuente.map, normalMap:fuente.normalMap, roughnessMap:fuente.roughnessMap};
    if (atlas) {
      for (const k of ['map','normalMap','roughnessMap']) {
        if (fuente[k]!==atlas[k]) fuente[k]?.dispose();
      }
    }
    this.material = material(ficha.andar,this.textura,this.reloj,this.atlas);
    this.lotes = originales.map(({geometry},n)=>{
      const l = lote(geometry,this.material,capacidad);
      l.objeto.name = ficha.id+'_'+n;
      this.grupo.add(l.objeto);
      return l;
    });
    fuente.dispose();
  }

  iniciar() {
    for (const l of this.lotes) l.cantidad = 0;
  }

  // Matriz afín de escala uniforme, fase en ciclos y velocidad en m/s.
  // El tono es un multiplicador de color. En blanco se conserva el tejido original.
  agregar(matriz, fase=0, velocidad=1.3, tono=0xffffff, nivel=0) {
    const l = this.lotes[nivel];
    if (!l) throw new RangeError('Nivel de peatón incorrecto');
    if (l.cantidad>=this.capacidad) return false;
    if (!Number.isFinite(fase) || !Number.isFinite(velocidad) || velocidad<0 ||
        !matriz?.isMatrix4) throw new TypeError('Pose de peatón incorrecta');
    const m = matriz.elements, datos = l.datos.array;
    let j = PASO*l.cantidad;
    for (let k=0;k<3;k++) {
      datos[j++] = m[k]; datos[j++] = m[k+4]; datos[j++] = m[k+8]; datos[j++] = m[k+12];
    }
    datos[j++] = fase-Math.floor(fase); datos[j++] = velocidad;
    datos[j++] = 0; datos[j++] = 0;
    const c = this.tono.set(tono);
    datos[j++] = c.r; datos[j++] = c.g; datos[j++] = c.b; datos[j] = 1;
    l.cantidad++;
    return true;
  }

  confirmar(segundos) {
    this.tiempo(segundos);
    for (const {datos,objeto,cantidad} of this.lotes) {
      objeto.geometry.instanceCount = cantidad;
      objeto.visible = cantidad>0;
      if (!cantidad) continue;
      datos.clearUpdateRanges();
      datos.addUpdateRange(0,cantidad*PASO);
      datos.needsUpdate = true;
    }
  }

  tiempo(segundos) {
    if (!Number.isFinite(segundos)) throw new TypeError('Tiempo incorrecto');
    this.reloj.value = segundos;
  }

  liberar() {
    this.grupo.removeFromParent();
    for (const l of this.lotes) l.objeto.geometry.dispose();
    this.textura.dispose();
    this.material.dispose();
    // El atlas puede compartirse con el resto de la calle. Lo libera su dueño.
  }
}
