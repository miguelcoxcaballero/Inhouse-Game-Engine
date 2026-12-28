// Entorno de la demostración. La API de edificios no depende de este fichero.
import * as T from '../../../lib/three.webgpu.js';
import { positionLocal, texture, vec2, vec3, mix, atan, asin, smoothstep, attribute, step, positionWorld } from '../../../lib/three.tsl.js';

export const ZONAS = {
  // Nombre, estilo, vía, tramo, fracción inicial, final, ángulo horizontal y vertical.
  madrid: ['Chamberí · Madrid', 'Ladrillo visto y toldos', 2, 4, .64, .88, .21, .19],
  barcelona: ['L’Eixample · Barcelona', 'Chaflanes y tribunas', 21, 0, .48, .86, -.34, .21],
  valencia: ['L’Eixample · València', 'Miradores y molduras', 9, 0, .61, .39, .33, .24],
  norte: ['A Mariña · A Coruña', 'Galerías acristaladas', 123, 1, .06, .94, -.7, .27],
  andalucia: ['Vejer de la Frontera', 'Cal blanca y rejería', 13, 4, .24, .73, .37, .1],
  castilla: ['Pedraza · Segovia', 'Piedra, adobe y teja', 8, 1, .21, .78, .35, .13],
  costa: ['Levante · Benidorm', 'Terrazas junto al mar', 16, 0, .09, .78, -.55, .28],
  industrial: ['Villaverde · Madrid', 'Naves industriales', 10, 0, .9, .20, -.62, .13],
  urbanizacion: ['Rivas-Vaciamadrid', 'Chalés y adosados', 5, 0, .88, .18, .68, .14]
};

export function recorrido(zona, datos) {
  const [, , via, i, ini, fin, giro, altura] = ZONAS[zona];
  const [nombre, , , puntos] = datos.vias[via];
  const [x0, z0] = puntos[i], [x1, z1] = puntos[i + 1];
  const dx = (x1 - x0) * (fin - ini), dz = (z1 - z0) * (fin - ini);
  return { nombre, giro, altura, angulo: Math.atan2(dz, dx), longitud: Math.hypot(dx, dz),
    punto: t => [x0 + (x1 - x0) * ini + dx * t, z0 + (z1 - z0) * ini + dz * t] };
}

const V = (x, y, z) => new T.Vector3(x, y, z), Y = V(0, 1, 0);
class Superficies {
  p = []; c = []; uv = []; ix = []; capas = []; capa = null;
  cara(o, a, b, tono, u = 1, v = 1, u0 = 0, v0 = 0) {
    const n = this.p.length / 3;
    const c = new T.Color(tono);
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      this.p.push(o.x + i * a.x + j * b.x, o.y + i * a.y + j * b.y, o.z + i * a.z + j * b.z);
      this.uv.push(u0 + i * u, v0 + j * v);
      if (this.capa !== null) this.capas.push(this.capa);
      this.c.push(c.r, c.g, c.b);
    }
    this.ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  tubo(o, fin, r0, r1, tono, segmentos = 7) {
    const d = fin.clone().sub(o).normalize();
    const u = d.clone().cross(Math.abs(d.y) < .96 ? Y : V(1, 0, 0)).normalize();
    const v = d.clone().cross(u);
    for (let j = 0; j < segmentos; j++) {
      const t = 2 * Math.PI * j / segmentos, a = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      const n = this.p.length / 3, c = new T.Color(tono);
      for (const [q, radio] of [[o, r0], [fin, r1]]) {
        this.p.push(q.x + a.x * radio, q.y + a.y * radio, q.z + a.z * radio);
        this.uv.push(0, 0); this.c.push(c.r, c.g, c.b);
      }
      const m = j === segmentos - 1 ? n - j * 2 : n + 2;
      this.ix.push(n, m, n + 1, n + 1, m, m + 1);
    }
  }
  montar(grupo, material, sombra = false) {
    if (!this.ix.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.capas.length) g.setAttribute('tipo', new T.Float32BufferAttribute(this.capas, 1));
    g.setIndex(this.ix); g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.receiveShadow = true; m.castShadow = sombra;
    grupo.add(m);
  }
}

function arbol(troncos, hojas, pos, r, palmera) {
  const h = (palmera ? 5.7 : 3.18) + r() * 1.2;
  const cima = pos.clone().add(V(r() * .28, h, r() * .2));
  troncos.tubo(pos, cima, .18, .107, 0x695748, 8);
  const a = r() * Math.PI;
  if (palmera) {
    for (let i = 0; i < 30; i++) {
      const t = a + i * 2.4, u = V(Math.cos(t), 0, Math.sin(t)), l = 1.92 + r() * .82;
      const eje = V(-u.z, 0, u.x).multiplyScalar(.88);
      const alto = r() * 1.92 - .59;
      const o = cima.clone().addScaledVector(eje, -.5);
      const d = u.clone().multiplyScalar(l * .55).addScaledVector(Y, .9 + alto * .5);
      hojas.cara(o, eje, d, 0xdad7bc, .244, .122, .003, .003);
      hojas.cara(o.clone().add(d), eje, u.multiplyScalar(l * .45).addScaledVector(Y, -.9 + alto * .5),
        0xdad7bc, .244, .122, .003, .125);
    }
    return;
  }
  for (let i = 0; i < 8; i++) {
    const t = a + i * 2.4, q = V(Math.cos(t), .5 + r(), Math.sin(t));
    const extremo = cima.clone().addScaledVector(q, 1.35);
    troncos.tubo(cima.clone().addScaledVector(Y, r() * -.64), extremo, .071, .024, 0x645344);
    for (let j = 0; j < 17; j++) {
      const theta = r() * Math.PI * 2;
      const eje = V(Math.cos(theta), r() - .5, Math.sin(theta)).multiplyScalar(1.48);
      const d = V(-Math.sin(theta), r() * 1.8 - .1, Math.cos(theta)).normalize().multiplyScalar(1.66);
      const o = extremo.clone().add(V(r() - .5, r() * 1.45 - .83, r() - .5)).addScaledVector(eje, -.5).addScaledVector(d, -.33);
      hojas.cara(o, eje, d, r() < .6 ? 0xbfc888 : 0xe7dcb3, .244, .244, r() < .5 ? .003 : .253, .253);
    }
  }
}

function calles(datos, zona, materiales, ruta, luces) {
  const grupo = new T.Group(), detalles = new Superficies(), hojas = new Superficies();
  const campo = new Superficies(), rural = zona === 'castilla' || zona === 'andalucia';
  const jardin = zona === 'urbanizacion', costa = zona === 'costa';
  const [fx, fz] = ruta.punto(.4), ancho = datos.lado;
  const g = luces.image.getContext('2d');
  g.clearRect(0, 0, luces.image.width, luces.image.height);
  function iluminar(x, z, radio, intensidad) {
    const escala = luces.image.width / 640, u = x * escala + luces.image.width / 2;
    const v = z * escala + luces.image.height / 2, t = radio * escala;
    const cono = g.createRadialGradient(u, v, 0, u, v, t);
    cono.addColorStop(0, 'rgba(255,255,255,' + intensidad + ')');
    cono.addColorStop(.4, 'rgba(255,255,255,' + intensidad * .53 + ')');
    cono.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cono; g.fillRect(u - t, v - t, 2 * t, 2 * t);
  }
  let estado = 513701;
  const r = () => (estado = Math.imul(1664525, estado) + 1013904223 >>> 0) / 4294967296;
  campo.capa = jardin ? 2 : 0;
  const inicio = costa ? 48 - ancho * .12 : ancho;
  campo.cara(V(-ancho, -.025, inicio), V(ancho * 2, 0, costa ? ancho * .24 : 0), V(0, 0, -ancho * 2),
    jardin ? 0xaeba8d : 0xf0eae4, ancho * .82, ancho * .82);
  if (costa) {
    // Franja orientativa de playa y agua al sur de la avenida del paseo.
    campo.capa = 3;
    campo.cara(V(-ancho, -.025, 124 + ancho * .88), V(2 * ancho, 0, ancho * .24), V(0, 0, -ancho), 0x4296ac);
    campo.cara(V(-ancho, -.025, 124 - ancho * .12), V(2 * ancho, 0, ancho * .24), V(0, 0, -76), 0xf1d8a5);
    campo.cara(V(-ancho, -.02, 126 - ancho * .12), V(2 * ancho, 0, ancho * .24), V(0, 0, -2.6), 0xe9f9ee);
  }
  campo.capa = rural ? 0 : 1;
  const tramos = [];
  for (const [nombre, w, tipo, puntos] of datos.vias) {
    if (['steps', 'footway', 'pedestrian'].includes(tipo)) continue;
    for (let i = 0; i < puntos.length - 1; i++) {
      const [x, z] = puntos[i], [x1, z1] = puntos[i + 1], l = Math.hypot(x1 - x, z1 - z);
      const dx = (x1 - x) / l, dz = (z1 - z) / l, a = V(dx, 0, dz), b = V(-dz, 0, dx);
      const radio = rural ? Math.min(1.7, w * .5) : w * .5;
      const punto = (u, y, v) => V(x + dx * u - dz * v, y, z + dz * u + dx * v);
      const largo = t => a.clone().multiplyScalar(t), lateral = t => b.clone().multiplyScalar(t);
      tramos.push({ x, z, l, dx, dz, radio, punto, largo, lateral, nombre });
    }
  }
  const cruce = (p, propio, margen = 0) => tramos.some(t => {
    if (t === propio) return false;
    const u = Math.min(t.l, Math.max(0, (p.x - t.x) * t.dx + (p.z - t.z) * t.dz));
    return Math.hypot(t.x + t.dx * u - p.x, t.z + t.dz * u - p.z) < t.radio + margen;
  });
  const ajeno = p => datos.lista.some(({ planta }) => {
    let si = false;
    for (let i = 0, j = planta.length - 1; i < planta.length; j = i++) {
      const [x0, z0] = planta[j], [x1, z1] = planta[i];
      if ((z0 > p.z) !== (z1 > p.z) && p.x < (x1 - x0) * (p.z - z0) / (z1 - z0) + x0) si = !si;
    }
    return si;
  });
  for (const t of tramos) {
    const { l, radio: a, punto, largo, lateral, nombre } = t;
    if (l < .05) continue;
    const principal = ruta.nombre === nombre, tinta = rural ? 0xc3b7a3 : 0xece9e7;
    const y = principal ? -.012 : -.019;
    campo.cara(punto(-.13, y, a), largo(l + .26), lateral(-2 * a), tinta, l / 4.2, a / 2.1);
    if (!rural && a >= 2.85) {
      for (let u = .6; u < l - 2; u += 5.72) {
        if (!cruce(punto(u + 1, 0, 0), t, .85)) detalles.cara(punto(u, -.004, .062), largo(2), lateral(-.124), 0xd6d2c1);
      }
    }
    if (l < 4) continue;
    for (const signo of [-1, 1]) {
      for (let i = 0; i < l; i += 1.3) {
        const pos = punto(i, .026, a * signo);
        if (Math.hypot(pos.x - fx, pos.z - fz) > 160 || cruce(pos, t, .35)) continue;
        const w = Math.min(1.287, l - i);
        const borde = punto(i, .025, a * signo + .105);
        detalles.cara(borde, largo(w), lateral(-.21), 0xbab5a8);
        detalles.cara(punto(i, -.024, a * signo - .103), largo(w), V(0, .049, 0), 0x88877b);
        if (!rural && a >= 2.9) detalles.cara(punto(i, -.005, (a - .27) * signo + .054), largo(w), lateral(-.108), 0xd6d2c1);
      }
      if (principal && rural) {
        for (let i = 3 + r() * 5; i < l; i += 13 + r() * 5) {
          const p = punto(i, 0, signo * (a + .75));
          iluminar(p.x, p.z, 4.9, .62);
        }
      }
      if (!principal || rural || zona === 'industrial') continue;
      for (let i = 4 + r() * 9; i < l; i += 10.1 + r() * 4) {
        const p = punto(i, -.024, (a + 1.04) * signo);
        const [x0, z0] = ruta.punto(0);
        if (Math.hypot(p.x - x0, p.z - z0) < 6.2) continue;
        if (Math.hypot(p.x - fx, p.z - fz) > 112 || cruce(p, t, 1.75) || ajeno(p)) continue;
        if (r() < .73) {
          detalles.cara(punto(i - .59, .007, (a + 1.04) * signo + .59), largo(1.18), lateral(-1.18), 0x685c48);
          arbol(detalles, hojas, p, r, costa);
        } else {
          const cabeza = p.clone().addScaledVector(Y, 5.7), brazo = cabeza.clone().add(lateral(-signo * .95));
          iluminar(brazo.x, brazo.z, 8.3, .92);
          detalles.tubo(p, cabeza, .084, .048, 0x454947);
          detalles.tubo(cabeza, brazo, .061, .043, 0x454947);
          detalles.tubo(brazo, brazo.clone().addScaledVector(Y, -.116), .266, .192, 0x605e58);
          detalles.cara(brazo.clone().add(largo(-.134)).add(lateral(.14)).addScaledVector(Y, -.105),
            largo(.268), lateral(-.28), 0xfff1b6);
        }
      }
    }
  }
  luces.needsUpdate = true;
  campo.montar(grupo, materiales.suelo);
  detalles.montar(grupo, materiales.detalles, true);
  hojas.montar(grupo, materiales.hojas, true);
  return grupo;
}

export async function entorno(escena, noche) {
  const loader = new T.TextureLoader().setPath(new URL('../', import.meta.url).href);
  const [asfalto, baldosa, hierba, follaje, cielo] = await Promise.all(
    ['asfalto_c.webp', 'baldosa_c.webp', 'hierba_c.webp', 'follaje.webp', 'cielo.jpg'].map(f => loader.loadAsync(f))
  );
  for (const t of [asfalto, baldosa, hierba, follaje, cielo]) {
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
  }
  cielo.generateMipmaps = false; cielo.minFilter = T.LinearFilter; cielo.anisotropy = 1;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 1024;
  const luces = new T.CanvasTexture(lienzo);
  const terreno = new T.MeshStandardNodeMaterial({ roughness: .88, vertexColors: true });
  const tipo = attribute('tipo', 'float');
  const pavimento = mix(texture(baldosa).rgb, texture(asfalto).rgb, step(.5, tipo));
  terreno.colorNode = mix(mix(pavimento, texture(hierba).rgb, step(1.5, tipo)), vec3(1), step(2.5, tipo));
  const huella = texture(luces, positionWorld.xz.mul(vec2(1 / 640, -1 / 640)).add(.5)).a;
  terreno.emissiveNode = vec3(.23, .144, .057).mul(huella).mul(noche);
  const materiales = {
    suelo: terreno,
    hojas: new T.MeshLambertNodeMaterial({ map: follaje, side: T.DoubleSide, alphaTest: .39, vertexColors: true }),
    detalles: new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })
  };
  materiales.detalles.emissiveNode = vec3(2, 1.35, .59).mul(step(.995, attribute('color', 'vec3').r)).mul(noche);
  materiales.hojas.color.setRGB(1.7, 1.86, 1.18);
  const esfera = new T.MeshBasicNodeMaterial({ fog: false, side: T.BackSide, depthWrite: false });
  const d = positionLocal.normalize();
  const tex = texture(cielo, vec2(atan(d.z, d.x).div(2 * Math.PI).add(.5),
    asin(d.y.clamp(-1, 1)).mul(.615).add(.034).clamp(.004, .996))).rgb;
  const horizonte = mix(vec3(.76, .81, .86), vec3(.034, .047, .081), noche);
  const alto = mix(tex.mul(4.1).add(vec3(.037, .127, .217)).min(1), tex.mul(vec3(.024, .044, .094)), noche);
  esfera.colorNode = mix(horizonte, alto, smoothstep(-.02, .16, d.y));
  const cupula = new T.Mesh(new T.SphereGeometry(1100, 40, 24), esfera);
  cupula.renderOrder = -10; cupula.frustumCulled = false;
  const ambiente = new T.HemisphereLight(0xfffcf7, 0xc2b09a, 1.64);
  const sol = new T.DirectionalLight(0xffedd7, 2.58);
  sol.castShadow = true; sol.shadow.autoUpdate = false;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -66, right: 66, bottom: -66, top: 66, near: 1, far: 410 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.bias = -.000035; sol.shadow.normalBias = .018; sol.shadow.radius = 1.6;
  escena.fog = new T.FogExp2(0xd6e0e5, .006);
  escena.add(cupula, ambiente, sol, sol.target);
  let suelo;
  return {
    cargar(datos, zona, ruta) {
      if (suelo) {
        suelo.removeFromParent();
        suelo.children.forEach(m => m.geometry.dispose());
      }
      suelo = calles(datos, zona, materiales, ruta, luces);
      escena.add(suelo);
      const [x, z] = ruta.punto(.36);
      sol.target.position.set(x, 0, z);
      sol.position.set(x + 54, 136, z - 72);
      escena.fog.density = 1.72 / datos.lado;
    },
    sombras() { sol.shadow.needsUpdate = true; },
    iluminar(oscuro) {
      noche.value = oscuro ? 1 : 0;
      sol.color.setHex(oscuro ? 0xb9ccf9 : 0xffedd7); sol.intensity = oscuro ? .24 : 2.57;
      ambiente.color.setHex(oscuro ? 0xacc5f3 : 0xfffcf7);
      ambiente.groundColor.setHex(oscuro ? 0x80776d : 0xc2b09a);
      ambiente.intensity = oscuro ? .38 : 1.64;
      escena.fog.color.setHex(oscuro ? 0x212f47 : 0xe2e8ec);
    }
  };
}
