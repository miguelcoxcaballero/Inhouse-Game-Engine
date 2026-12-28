// Un solo atlas de capas. La tesela geométrica no decodifica imágenes ni toca el DOM.
// Todas las caras de una misma capa comparten mipmaps sin sangrado entre teselas.
import * as THREE from '../../../lib/three.webgpu.js';
import {
  attribute, uv, float, vec2, vec3, mix, cameraPosition, positionWorld,
  normalWorldGeometry, dot, min, max, abs, sign, texture, uniform, step, smoothstep
} from '../../../lib/three.tsl.js';

import { MURO, METROS, muros as juegoMuros, materialVidrio, materialFachada, detalleObra } from '../../../src/mundo/fachada.js';

export const CAPA = Object.freeze({
  lisa: 0, cal: 1, ladrillo: 2, piedra: 3, teja: 4, madera: 5, persiana: 6, chapa: 7,
  lona: 8, ventilador: 9, porton: 10, rejilla: 11, granito: 12, flor: 13,
  habitacion: 14, reflejo: 18, lejos: 19, mampuesto: 23, rotulo: 24
});

export const COMERCIOS = [
  ['Horno de Aliso', '#954d2c', 'serif'], ['ÓPTICA NÁCAR', '#28484f', 'sans-serif'],
  ['Librería Olmo', '#344b34', 'serif'], ['CAFÉ TRECE', '#6f2833', 'sans-serif'],
  ['Azafrán y Miga', '#7c5228', 'serif'], ['LIMA MODA', '#4b4a57', 'sans-serif'],
  ['Hierros Cierzo', '#255573', 'sans-serif'], ['TALLERES BREZO', '#943e33', 'sans-serif'],
  ['Cargas Estela', '#234358', 'sans-serif'], ['RUTA NORTE', '#424c51', 'sans-serif'],
  ['Bruma y Sal', '#165663', 'serif'], ['HOTEL ALBAZUL', '#354c66', 'sans-serif'],
  ['Casa Enebro', '#563e36', 'serif'], ['BAR NISPERO', '#49552b', 'sans-serif'],
  ['Mercería Dalia', '#794253', 'serif'], ['FLORES NUBE', '#306052', 'sans-serif']
];

const cantidad = CAPA.rotulo + COMERCIOS.length;
const mapas = { cal: 'estuco', ladrillo: 'ladrillo', granito: 'hormigon', teja: 'teja' };
function dibujar(g, i, r) {
  const b = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const circulo = (x, y, rad, color) => {
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fillStyle = color; g.fill();
  };
  const gris = k => 'rgb(' + k + ',' + k + ',' + k + ')';
  const C = CAPA;
  b(0, 0, 256, 256, '#ffffff');
  if (i === C.cal || i === C.granito) {
    b(0, 0, 256, 256, i === C.cal ? '#fafafa' : '#e3e3e3');
    for (let j = 0; j < 14000; j++) b(r() * 256, r() * 256, 1 + r(), 1, gris(165 + r() * 90));
  } else if (i === C.mampuesto) {
    b(0, 0, 256, 256, '#a59782');
    for (let fila = 0; fila < 12; fila++) {
      const h = 256 / 12, y = fila * h;
      for (let x = -r() * 40; x < 256;) {
        const w = 17 + r() * 41, a = r() * 5 + 2;
        g.beginPath(); g.moveTo(x + a, y + 1);
        g.lineTo(x + w - a * .72, y + .5); g.lineTo(x + w, y + a);
        g.lineTo(x + w - 1, y + h - a); g.lineTo(x + w - a, y + h - .6);
        g.lineTo(x + a, y + h - 1); g.lineTo(x + 1, y + h - a); g.lineTo(x, y + a);
        g.closePath(); g.fillStyle = gris(154 + r() * 100); g.fill();
        g.strokeStyle = '#47362b77'; g.lineWidth = 1; g.stroke();
        x += w;
      }
    }
    for (let j = 0; j < 4200; j++) b(r() * 256, r() * 256, r() * 4, r() * 2, '#47372a34');
  } else if (i === C.ladrillo || i === C.piedra) {
    const piedra = i === C.piedra, h = piedra ? 32 : 16;
    b(0, 0, 256, 256, piedra ? '#8b867e' : '#bbb0a5');
    for (let y = 0; y < 256; y += h) {
      for (let x = (y / h % 2) * 32 - 64; x < 256; x += 64) {
        const c = 191 + Math.floor(r() * 63);
        b(x, y, 62, h - 2, gris(c)); b(x, y, 62, 1.4, '#ffffff90');
        b(x, y + h - 3.8, 62, 2, '#4f413349'); b(x, y, 1.5, h - 2, '#45332351');
      }
    }
    for (let j = 0; j < 2800; j++) b(r() * 256, r() * 256, r() * 4, r() * 2, '#22170516');
  } else if (i === C.teja) {
    for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 16) {
      const t = 150 + r() * 100;
      for (let k = 0; k < 16; k++) b(x + k, y, 1, 32, gris(t * (.78 + Math.sin(k * .39) * .22)));
      b(x, y + 29, 16, 3, '#4a332686');
    }
  } else if (i === C.madera || i === C.porton) {
    for (let x = 0; x < 256; x++) b(x, 0, 1, 256, gris(x % 32 < 2 ? 80 : 172 + r() * 83));
    if (i === C.porton) for (const x of [5, 132]) {
      for (const y of [6, 74, 184]) {
        const h = y === 74 ? 103 : 61;
        b(x, y, 119, h, '#252321be'); b(x + 2, y + 3, 115, h - 4, '#f4ebe0c2');
        b(x + 7, y + 8, 105, h - 15, '#483a30aa'); b(x + 9, y + 11, 102, h - 19, '#bda88d91');
      }
      for (let y = 3; y < 256; y += 18) circulo(x + 8, y, 1.8, '#493624');
    }
    if (i === C.porton) b(127, 0, 3, 256, '#1b1815');
  } else if (i === C.persiana || i === C.chapa || i === C.rejilla) {
    if (i === C.chapa) { g.rotate(Math.PI / 2); g.translate(0, -256); }
    for (let y = 0; y < 256; y += 16) {
      b(0, y, 256, 16, '#dddddd'); b(0, y, 256, 2, '#858585'); b(0, y + 2, 256, 2, '#fefefe');
      b(0, y + 12, 256, 4, i === C.rejilla ? '#222222' : '#b4b4b4');
    }
  } else if (i === C.lona) {
    for (let x = 0; x < 256; x += 64) {
      b(x + 5, 0, 2, 256, '#727272'); b(x + 11, 0, 29, 256, '#c2c2c2');
    }
  } else if (i === C.ventilador) {
    b(0, 0, 256, 256, '#e6e5df'); circulo(96, 128, 87, '#484f4f');
    for (let j = 0; j < 16; j++) {
      g.strokeStyle = '#9b9e93'; g.lineWidth = 2.4; g.beginPath();
      g.arc(96, 128, 6 + j * 5, 0, Math.PI * 2); g.stroke();
    }
    circulo(96, 128, 17, '#c4c6bc');
    for (let y = 65; y < 177; y += 8) b(197, y, 42, 3, '#62686a');
    b(197, 36, 42, 12, '#5d788e');
  } else if (i === C.flor) {
    b(0, 0, 256, 256, '#394b25');
    for (let j = 0; j < 180; j++) circulo(r() * 256, r() * 256, 5 + r() * 19, r() < .18 ? '#bc3540' : r() < .45 ? '#607d37' : '#304e24');
  } else if (i >= C.habitacion && i < C.reflejo) {
    const k = i - C.habitacion;
    b(0, 0, 256, 256, ['#a39175', '#857d67', '#988777', '#81918e'][k]);
    b(0, 183, 256, 73, '#69533e'); b(0, 181, 256, 5, '#d4c098');
    const x = k % 2 ? 35 : 120;
    b(x, 44, 80, 56, '#403b33'); b(x + 4, 48, 72, 48, '#e1d7bc'); b(x + 10, 54, 60, 36, '#71644c');
    b(x, 142, 106, 52, '#503e35'); b(x + 8, 131, 43, 26, '#756a5c'); b(x + 55, 131, 43, 26, '#6d6654');
    const a = k % 2 ? 202 : 39;
    b(a, 95, 4, 98, '#433622'); b(a - 20, 84, 44, 26, '#ffeabc');
    if (k > 0) for (let y = 30; y < 184; y += 25) b(k === 1 ? 158 : 0, y, 44, 5, '#493624');
    b(122, 0, 3, 28, '#332517'); circulo(123, 32, 13, '#ffeeb8');
  } else if (i === C.reflejo) {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#658db0'); grad.addColorStop(.52, '#e5eceb'); grad.addColorStop(.54, '#857e72'); grad.addColorStop(1, '#4c4a48');
    b(0, 0, 256, 256, grad);
    for (let j = 0; j < 8; j++) {
      const y = 72 + r() * 52;
      b(j * 32, y, 32, 167 - y, gris(100 + r() * 85));
      for (let v = y + 6; v < 160; v += 11) for (let u = 4; u < 29; u += 10) b(j * 32 + u, v, 5, 7, '#3c4957');
    }
  } else if (i >= C.lejos && i < C.rotulo) {
    // Cuatro paños de fachada, cuatro vanos por cuatro plantas. Una lectura por fragmento.
    const k = i - C.lejos, w = [33, 25, 55, 49][k];
    b(0, 0, 256, 256, '#f1f0ee');
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) {
      const a = x + 32 - w / 2;
      b(a - 2, y + 9, w + 4, 43, '#a3998e'); b(a, y + 11, w, 39, '#475362');
      b(x + 31, y + 11, 2, 39, '#dfdbd1');
      b(a, y + 11, w, r() ** 2 * 36, '#d0cfc5');
      b(a - 4, y + 50, w + 8, 4, '#ffffff'); b(a - 4, y + 54, w + 8, 3, '#8e8881');
      if (k === 1 || k === 3) b(a - 4, y + 36, w + 8, 14, '#323c4899');
      if (k === 2) for (let v = y + 11; v < y + 50; v += 13) b(a, v, w, 2, '#eeeace');
    }
  } else if (i >= C.rotulo) {
    const [texto, color, tipo] = COMERCIOS[i - C.rotulo];
    b(0, 0, 256, 256, color); b(4, 17, 248, 4, '#e6dac0'); b(4, 235, 248, 4, '#e6dac0');
    g.translate(128, 133); g.scale(1, 5.3); g.fillStyle = '#fff7df';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 23px ' + tipo;
    g.fillText(texto, 0, 0, 226);
  }
}

// Los mapas CC0 del simulador son opcionales. También funciona en un worker sin
// canvas (colores básicos) y con OffscreenCanvas sin necesidad de descargar nada.
function atlas(imagenes = {}) {
  const dibuja = typeof OffscreenCanvas === 'function', n = dibuja ? 256 : 1;
  const datos = new Uint8Array(n * n * 4 * cantidad);
  const g = dibuja && new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
  let semilla = 16807;
  const r = () => ((semilla = Math.imul(1664525, semilla) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < cantidad; i++) {
    if (!g) {
      datos.set([255, 255, 255, 255], i * 4);
      continue;
    }
    g.save();
    const foto = imagenes[i];
    if (foto) g.drawImage(foto, 0, 0, n, n);
    else dibujar(g, i, r);
    g.restore();
    const rgba = g.getImageData(0, 0, n, n).data;
    let media = 0;
    if (foto) for (let j = 0; j < rgba.length; j += 4) media += rgba[j] + rgba[j + 1] + rgba[j + 2];
    media /= n * n * 3;
    // Invertir V, modular el tono con el color de la fachada y empaquetar el
    // encendido de las ventanas lejanas en el canal alfa del mismo atlas.
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = (x + y * n) * 4, d = (i * n * n + x + (n - 1 - y) * n) * 4;
      if (foto) {
        const gris = (rgba[a] + rgba[a + 1] + rgba[a + 2]) / 3;
        const v = Math.max(50, Math.min(255, 214 + (gris - media) * 1.55));
        datos[d] = datos[d + 1] = datos[d + 2] = v;
      } else {
        datos[d] = rgba[a]; datos[d + 1] = rgba[a + 1]; datos[d + 2] = rgba[a + 2];
      }
      datos[d + 3] = i >= CAPA.lejos && i < CAPA.rotulo && rgba[a] < 100 &&
        (Math.floor(x / 64) * 7 + Math.floor(y / 64) * 3 + i) % 5 < 2 ? 255 : 0;
    }
  }
  const t = new THREE.DataArrayTexture(datos, n, n, cantidad);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function materiales(imagenes, ruido, muros, sol) {
  const mapa = atlas(imagenes), noche = uniform(0);
  const rasgo = attribute('rasgo', 'vec2'), tinte = attribute('tinte', 'vec3');
  const muestra = texture(mapa, uv()).depth(rasgo.x.round());
  // Chorretones que bajan de cornisas y balcones, polvo a manchas y paños con distinto tono.
  // Periodos divisores de 2048 m: al mover el origen del mapa no salta nada.
  const suciedad = () => {
    if (!ruido) return float(1);
    const N = normalWorldGeometry, x = dot(positionWorld, vec3(N.z, 0, N.x.negate())), y = positionWorld.y, muro = step(abs(N.y), .5);
    const a = texture(ruido, vec2(x.div(4), y.div(128))), b = texture(ruido, vec2(x.div(32), y.div(16))), c = texture(ruido, vec2(x.div(8).add(.37), y.div(64)));
    const chorro = smoothstep(.50, .78, a.b.mul(.6).add(c.a.mul(.4))).mul(smoothstep(.34, .62, b.r));
    const mancha = smoothstep(.45, .80, b.g.mul(.6).add(c.r.mul(.4)));
    const t = float(1).sub(chorro.mul(.38)).mul(float(1).sub(mancha.mul(.22))).mul(b.b.mul(.16).add(.94));
    return mix(vec3(b.r.mul(.3).add(.68)), mix(vec3(.93, .88, .80), vec3(1), t).mul(t), muro);
  };
  const obra = new THREE.MeshStandardNodeMaterial({ roughness: .8 });
  obra.colorNode = muestra.rgb.mul(tinte).mul(suciedad());
  obra.emissiveNode = muestra.rgb.mul(tinte).mul(rasgo.y).mul(noche);

  if (muros) { // muros de verdad (color, relieve y rugosidad) también en zócalos, cornisas y jambas
    const C = CAPA, d = detalleObra(muros, { [C.lisa]: [MURO.revoco, .5], [C.cal]: [MURO.revoco, 1], [C.ladrillo]: [MURO.ladrillo, 1], [C.piedra]: [MURO.granito, 2 / 2.6], [C.teja]: [MURO.teja, .9], [C.chapa]: [MURO.chapa, 1], [C.granito]: [MURO.hormigon, 2 / 3], [C.mampuesto]: [MURO.mampuesto, .9] });
    const c = mix(muestra.rgb, d.c, d.si).mul(tinte); obra.colorNode = c.mul(suciedad()); obra.normalNode = d.n; obra.roughnessNode = mix(.7, d.r, d.si);
  }
  const lejos = muros ? materialFachada(muros, ruido, sol, noche) : new THREE.MeshStandardNodeMaterial({ roughness: .92 });
  if (!muros) lejos.colorNode = tinte;

  const vidrio = materialVidrio(undefined, noche);
  // rótulos con el nombre real del comercio: la lámina la dibuja el obrero y se cambia entera
  const lam = new THREE.Texture(typeof document === 'undefined' ? null : Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 })); lam.flipY = false; /* con ImageBitmap, WebGL no voltea y WebGPU sí */ lam.colorSpace = THREE.SRGBColorSpace; lam.anisotropy = 4; lam.generateMipmaps = true; lam.minFilter = THREE.LinearMipmapLinearFilter; lam.needsUpdate = true;
  const letrero = new THREE.MeshStandardNodeMaterial({ roughness: .5 }); letrero.colorNode = texture(lam, uv()).rgb; letrero.emissiveNode = texture(lam, uv()).rgb.mul(rasgo.y).mul(noche);
  return { obra, lejos, vidrio, letrero, rotula(img) { const v = lam.image; lam.image = img; lam.needsUpdate = true; v?.close?.(); }, noche, dispose() {
    obra.dispose(); lejos.dispose(); vidrio.dispose(); mapa.dispose();
  } };
}

let defecto;
export function materialesEdificios() {
  return defecto ??= materiales();
}

// Llamar una sola vez en el visor. Se comparte este juego entre todas las teselas.
export async function cargarMaterialesEdificios() {
  const fotos = {};
  await Promise.all(Object.entries(mapas).map(async ([nombre, fichero]) => {
    const url = new URL('../../tex2/' + fichero + '_c.webp', import.meta.url);
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error('No se pudo cargar ' + url);
    fotos[CAPA[nombre]] = await createImageBitmap(await respuesta.blob(), { imageOrientation: 'flipY', resizeWidth: 256, resizeHeight: 256 }); // las de 2K vienen volteadas
  }));
  const { T } = await import('../../../src/mundo/base.js'); // aquí y no arriba: el obrero no tiene importmap
  const { SOL } = await import('../../../src/mundo/cielo.js'), muros = juegoMuros(); await muros.listo;
  try { return materiales(fotos, T.ruido, muros, SOL); }
  finally { for (const imagen of Object.values(fotos)) imagen.close(); }
}
