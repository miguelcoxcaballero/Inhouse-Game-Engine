// Escaparate de las mismas instancias y materiales que utiliza el tráfico.
import * as T from 'three';
import { Fleet, SPECS, TIPOS, enJuego } from '../../src/flota.js';

const $ = id => document.getElementById(id);
const opciones = new URLSearchParams(location.search);
const nombres = ['Utilitario', 'Compacto', 'Berlina', 'Familiar', 'SUV', 'Furgoneta', 'Autobús', 'Camión'];
const tonos = [
  ['Blanco perla', '#e7e8e5'], ['Plata', '#9ea8b0'], ['Grafito', '#45494e'], ['Negro', '#11151a'],
  ['Rojo rubí', '#ab1624'], ['Azul marino', '#143d74'], ['Verde pino', '#19524e'], ['Ocre', '#c7741e']
];
const originales = [7, 4, 5, 1, 6, 0, 5, 4];
const colores = originales.slice();
const deg = Math.PI / 180;
const limitar = T.MathUtils.clamp;
const medida = n => n.toFixed(2).replace('.', ',');
const entero = new Intl.NumberFormat('es-ES', { useGrouping: 'always' });
const pulsado = (el, v) => el.setAttribute('aria-pressed', !!v);
const seleccionar = (id, elegido) => [...$(id).children].forEach((el, i) => pulsado(el, elegido === i));
const lienzo = $('lienzo');
const render = new T.WebGPURenderer({ antialias: true, alpha: true, forceWebGL: opciones.has('gl') });
await render.init();
lienzo.append(render.domElement);
$('motor').textContent = render.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
if (!document.fullscreenEnabled) $('ampliar').hidden = true;
render.setPixelRatio(Math.min(2, devicePixelRatio));
render.toneMapping = T.ACESFilmicToneMapping;
render.toneMappingExposure = 1.04;
render.shadowMap.enabled = true;
render.shadowMap.type = T.PCFShadowMap;
const escena = new T.Scene();
const camara = new T.PerspectiveCamera(26, 1, .07, 140);

// Paneles de reflexión propios. Las franjas altas dibujan las curvas de la chapa.
function reflejos() {
  const sala = new T.Scene();
  sala.background = new T.Color('#364454');
  const geo = new T.BoxGeometry();
  function panel(x, y, z, w, h, d, r, g, b) {
    const objeto = new T.Mesh(geo, new T.MeshBasicMaterial({ color: new T.Color(r, g, b) }));
    objeto.position.set(x, y, z);
    objeto.scale.set(w, h, d);
    sala.add(objeto);
  }
  panel(0, -2, 0, 42, .1, 42, .28, .29, .31);
  panel(0, 7, 0, 19, .1, 17, .58, .63, .73);
  panel(-3, 6.8, 1, 5, .15, 17, 3.8, 3.92, 4);
  panel(5, 6.8, 1, 2, .15, 17, 1.8, 1.88, 2);
  for (const s of [-1, 1]) {
    panel(11*s, 4.7, 1, .1, 1.65, 17, 3.6, 3.76, 4);
    panel(11*s, 2.2, -4, .3, 4, 2.3, 4.2, 4.4, 4.7);
    panel(11*s, 2.2, 6, .3, 3, 1, 2.6, 2.65, 3);
    panel(0, 2.5, 10*s, 11, 1.7, .1, .79, .84, .93);
    panel(-4, 2.4, 9.9*s, 4, 4, .1, 1.8, 1.9, 2.1);
  }
  const generador = new T.PMREMGenerator(render);
  escena.environment = generador.fromScene(sala, 0, .1, 100).texture;
  generador.dispose();
  geo.dispose();
  for (const hijo of sala.children) hijo.material.dispose();
}
reflejos();
const principal = new T.DirectionalLight('#fff8ee', 2.4);
principal.position.set(-5, 15, 8);
principal.castShadow = true;
principal.shadow.mapSize.set(2048, 2048);
principal.shadow.normalBias = .008;
principal.shadow.bias = -.00012;
principal.shadow.radius = 4;
const recorte = new T.DirectionalLight('#c2deff', 1.3);
recorte.position.set(6, 4, -10);
const suelo = new T.Mesh(new T.PlaneGeometry(250, 250), new T.MeshStandardMaterial({ roughness: .8 }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(principal, recorte, suelo);
// Solo en el estudio se proyecta el haz sobre el pavimento. El simulador
// comparte el material emisivo sin crear luces de escena por cada instancia.
const lamparas = [-1, 1].map(s => {
  const cruce = new T.SpotLight(0xe4eeff, 0, 10, .41, .68, 1.72);
  const piloto = new T.SpotLight(0xff1606, 0, 3.2, .75, .88, 2);
  escena.add(cruce, cruce.target, piloto, piloto.target);
  return { s, cruce, piloto };
});
escena.fog = new T.Fog(0xd0d9e3, 11, 36);

// La penumbra se ensancha con la separación al suelo. Los parches pequeños
// acompañan cada neumático, incluidos los tres ejes del semirremolque.
function sombra(centro) {
  const lado = 128, pixel = new Uint8Array(lado * lado * 4);
  for (let y = 0; y < lado; ++y) for (let x = 0; x < lado; ++x) {
    const d = a => Math.max(0, Math.abs((a + .5) / lado * 2 - 1) - centro) / (1 - centro);
    const v = Math.exp(-5 * (d(x)**2 + d(y)**2));
    pixel.set([255, 255, 255, Math.round(v * 255)], 4 * (y * lado + x));
  }
  const mapa = new T.DataTexture(pixel, lado, lado);
  mapa.magFilter = mapa.minFilter = T.LinearFilter;
  mapa.needsUpdate = true;
  return new T.MeshBasicMaterial({
    map: mapa, transparent: true, depthWrite: false, color: 0x02070c, opacity: centro ? .55 : .99
  });
}
const oscura = sombra(0), difusa = sombra(.42), plano = new T.PlaneGeometry();
const contacto = new T.Group(), caja = new T.Group();
escena.add(contacto, caja);
function sombras(f) {
  const p = f.p;
  contacto.clear();
  caja.clear();
  function mancha(grupo, mat, x, z, w, d) {
    const obj = new T.Mesh(plano, mat);
    obj.rotation.x = -Math.PI / 2;
    obj.scale.set(w, d, 1);
    obj.position.set(x, .004, z);
    grupo.add(obj);
  }
  if (p.truck) {
    mancha(contacto, difusa, 0, 4.7, p.W * 1.6, 7.6);
    mancha(caja, difusa, 0, -1.65, p.W * 1.77, 16);
  } else {
    mancha(contacto, difusa, 0, 0, p.W * 1.72, p.L * 1.42);
  }
  f.axles.forEach((z, i) => {
    for (const s of [-1, 1])
      mancha(i >= 2 ? caja : contacto, oscura, s * f.wx, z, p.r * 2.5, p.r * 3);
  });
}

let indice, flota, largo, alto, ancho;
let nivel = limitar(parseInt(opciones.get('nivel'), 10) || 0, 0, 2);
let noche = false, luces = 0, rodar = false, orbitar = false, roll = 0;
let azimut = 43, elevacion = 11, zoom = 1, mini = false;
let sucio = true, programa = null, antes = null, fase = false;
const base = new T.Matrix4(), pintura = new T.Color();
const flotas = [[], []], identidades = TIPOS.map(() => ({}));
let juego = enJuego;

function reflejarSeleccion() {
  if (mini) return;
  seleccionar('perfiles', Number(juego));
  const url = new URL(location.href);
  url.searchParams.set('flota', juego ? 'juego' : 'estudio');
  url.searchParams.set('tipo', TIPOS[indice]);
  url.searchParams.set('nivel', nivel);
  history.replaceState(null, '', url.href);
  for (const enlace of document.querySelectorAll('.prueba')) {
    const destino = new URL(enlace.href);
    for (const clave of ['gl', 'flota', 'tipo', 'nivel']) {
      if (url.searchParams.has(clave)) destino.searchParams.set(clave, url.searchParams.get(clave));
    }
    enlace.href = destino.href;
  }
}
function cambiarModelo(i) {
  if (flota) flota.count(0);
  indice = i;
  const tipo = TIPOS[i], p = SPECS[tipo];
  flota = flotas[Number(juego)][i] ??= new Fleet(tipo, 1, { nivel, juego }).addTo(escena);
  largo = p.truck ? 15.3 : p.L;
  alto = p.truck ? 3.84 : p.H;
  ancho = p.W;
  const b = Math.max(4, largo * .76);
  Object.assign(principal.shadow.camera, { left: -b, right: b, top: b, bottom: -b, near: .1, far: 34 });
  principal.shadow.camera.updateProjectionMatrix();
  sombras(flota);
  $('numero').textContent = String(i + 1).padStart(2, '0');
  $('categoria').textContent = p.truck ? 'Articulado' : p.bus ? 'Interurbano' : p.cargo ? 'Comercial' : 'Turismo';
  $('nombre').textContent = nombres[i];
  $('medidas').textContent = [largo, ancho, alto].map(medida).join(' × ') + ' m';
  $('semi').hidden = !p.truck;
  seleccionar('modelos', i);
  cambiarColor(colores[i]);
  cambiarNivel(nivel);
  zoom = 1;
  actualizar();
}
function cambiarColor(i) {
  colores[indice] = i;
  const [nombre, color] = tonos[i];
  $('tono').textContent = nombre;
  seleccionar('colores', i);
  flota.setColor(0, pintura.set(color), identidades[indice]);
  actualizar();
}
function cambiarNivel(n) {
  nivel = flota.nivel = n;
  seleccionar('niveles', n);
  reflejarSeleccion();
  $('triangulos').textContent = entero.format(flota.triangulos[n]) + ' triángulos';
  actualizar();
}
function alumbrar() {
  $('estudio').classList.toggle('noche', noche);
  pulsado($('noche'), noche);
  escena.background = new T.Color(noche ? '#192b43' : '#c7d4df');
  escena.fog.color.copy(escena.background);
  escena.environmentIntensity = noche ? .135 : .78;
  principal.intensity = noche ? .29 : 2.25;
  recorte.intensity = noche ? 1.8 : 1.08;
  suelo.material.color.set(noche ? '#354b66' : '#a9b5c3');
  actualizar();
}
function encuadrar() {
  const a = azimut * deg, e = elevacion * deg;
  const s = Math.sin(a), c = Math.cos(a), ce = Math.cos(e), se = Math.sin(e);
  const k = Math.tan(camara.fov * .5 * deg);
  // Ajustar a los extremos de la silueta, compensando la perspectiva de una caja larga.
  const fx = k * camara.aspect * (mini ? .925 : .86);
  const fy = k * (mini ? .91 : (flota.p.cls === 2 ? .628 : .66));
  const y0 = alto * .47;
  const cola = new T.Vector3(0, 0, -largo / 2);
  if (flota.p.truck) cola.applyMatrix4(caja.matrix);
  const x0 = cola.x * .5, z0 = (cola.z + largo / 2) * .5;
  let radio = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, alto]) {
    const techo = y && flota.p.cls === 1;
    cola.set(sx * ancho * (techo ? .365 : .48), y, sz * largo * (techo && sz > 0 ? .12 : .477));
    if (flota.p.truck && sz < 0) cola.applyMatrix4(caja.matrix);
    const z = s * (cola.x - x0) + c * (cola.z - z0);
    const x = c * (cola.x - x0) - s * (cola.z - z0);
    const v = (y - y0) * ce - se * z;
    radio = Math.max(radio, ce * z + (y - y0) * se + Math.max(Math.abs(x) / fx, Math.abs(v) / fy));
  }
  radio /= zoom;
  camara.position.set(x0 + radio * ce * s, y0 + radio * se, z0 + radio * ce * c);
  camara.lookAt(x0, y0, z0);
  camara.setViewOffset(camara.aspect, 1, 0, mini ? .026 : -.004, camara.aspect, 1);
  escena.fog.near = radio + .55 * largo;
  escena.fog.far = radio + 2.55 * largo;
}

function dibujar() {
  const lucesFase = fase ? luces : 0;
  const direccion = Number($('volante').value), articulacion = Number($('remolque').value);
  $('giro').textContent = direccion + '°';
  $('articulacion').textContent = articulacion + '°';
  flota.set(0, base, roll, direccion * deg, +$('freno').checked,
    lucesFase & 1, (lucesFase & 2) >> 1, +$('faros').checked, null, articulacion * deg);
  flota.count(1);
  flota.commit();
  if (flota.p.truck) {
    caja.matrixAutoUpdate = false;
    caja.matrix.copy(flota.filas[0].caja);
    caja.matrixWorldNeedsUpdate = true;
  }
  for (const { s, cruce, piloto } of lamparas) {
    cruce.intensity = $('faros').checked ? 15 : 0;
    cruce.position.set(s * ancho * .34, flota.p.noseY - .1, largo * .5 + .01);
    cruce.target.position.set(s * ancho * .435, 0, largo * .5 + 2.31);
    piloto.intensity = $('freno').checked ? 1.6 : $('faros').checked ? .29 : 0;
    piloto.position.set(s * ancho * .34, Math.min(1.02, alto * .5), -.5 * largo - .073);
    piloto.target.position.set(s * ancho * .4, 0, -.5 * largo - .79);
    if (flota.p.truck) {
      piloto.position.applyMatrix4(caja.matrix);
      piloto.target.position.applyMatrix4(caja.matrix);
    }
  }
  encuadrar();
  render.render(escena, camara);
  $('carga').hidden = true;
}

function animar(t) {
  programa = null;
  const dt = antes === null ? 0 : Math.min(.09, (t - antes) * .001);
  antes = t;
  if (rodar) roll = (roll + dt * 4) % (2 * Math.PI);
  if (orbitar) azimut = (azimut + dt * 15) % 360;
  const encendido = t % 720 < 380;
  if (sucio || orbitar || rodar || (luces && encendido !== fase)) {
    fase = encendido;
    dibujar();
    sucio = false;
  }
  if (rodar || orbitar || luces) programa = requestAnimationFrame(animar);
  else antes = null;
}
function actualizar() {
  sucio = true;
  if (!mini && programa === null) programa = requestAnimationFrame(animar);
}
function redimensionar() {
  if (mini) return;
  const w = lienzo.clientWidth, h = lienzo.clientHeight;
  if (!w || !h) return;
  camara.aspect = w / h;
  render.setSize(w, h, false);
  actualizar();
}

function girar(v) {
  orbitar = v;
  pulsado($('orbitar'), v);
  if (v) seleccionar('angulos', -1);
  actualizar();
}
function orientar(angulo) {
  girar(false);
  azimut = angulo;
  elevacion = angulo === 43 ? 11 : 5;
  zoom = 1;
  for (const b of $('angulos').children) pulsado(b, +b.dataset.ang === angulo);
}
function elegir(i) {
  cambiarModelo(i);
  const barra = $('modelos'), boton = barra.children[i];
  const desplazamiento = boton.getBoundingClientRect().left - barra.getBoundingClientRect().left;
  barra.scrollLeft += desplazamiento - (barra.clientWidth - boton.clientWidth) / 2;
}
TIPOS.forEach((tipo, i) => {
  const b = document.createElement('button'), figura = document.createElement('canvas');
  figura.setAttribute('aria-hidden', 'true');
  figura.className = 'mini';
  figura.width = 344;
  figura.height = 160;
  b.append(figura, nombres[i]);
  b.dataset.tipo = tipo;
  b.onclick = () => elegir(i);
  $('modelos').append(b);
});
tonos.forEach(([nombre, color], i) => {
  const b = document.createElement('button');
  b.setAttribute('aria-label', nombre);
  b.title = nombre;
  b.style.setProperty('--color', color);
  b.onclick = () => cambiarColor(i);
  $('colores').append(b);
});
for (const b of $('angulos').children) b.onclick = () => orientar(+b.dataset.ang);
for (const b of $('perfiles').children) b.onclick = () => {
  const nuevo = b.dataset.perfil === 'juego';
  if (juego === nuevo) return;
  const previo = zoom;
  juego = nuevo;
  cambiarModelo(indice);
  zoom = previo;
};
for (const b of $('niveles').children) b.onclick = () => cambiarNivel(+b.dataset.lod);
for (const b of $('intermitentes').children) b.onclick = () => {
  luces = luces === +b.dataset.luz ? 0 : +b.dataset.luz;
  for (const el of $('intermitentes').children) pulsado(el, +el.dataset.luz === luces);
  actualizar();
};
for (const id of ['faros', 'freno', 'volante', 'remolque']) $(id).oninput = actualizar;
$('noche').onclick = () => { noche = !noche; alumbrar(); };
$('restablecer').onclick = () => orientar(43);
$('ampliar').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else $('estudio').requestFullscreen();
};
$('orbitar').onclick = () => girar(!orbitar);
$('rodar').onclick = () => {
  rodar = !rodar;
  pulsado($('rodar'), rodar);
  $('rodar').querySelector('span').textContent = rodar ? 'Pausar' : 'Rodar';
  $('rodar').querySelector('path').setAttribute('d', rodar ? 'M5 3h4v14H5zM12 3h4v14h-4z' : 'M5 3 16 10 5 17Z');
  actualizar();
};
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    elegir((indice + (e.key === 'ArrowLeft' ? -1 : 1) + TIPOS.length) % TIPOS.length);
  }
});
const punteros = new Map(), canvas = render.domElement;
function distancia() {
  const [a, b] = punteros.values();
  return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
}
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId);
  punteros.set(e.pointerId, e);
  girar(false);
};
canvas.onpointermove = e => {
  const prev = punteros.get(e.pointerId);
  if (!prev) return;
  const d = punteros.size === 2 ? distancia() : 1;
  punteros.set(e.pointerId, e);
  if (punteros.size === 2) zoom = limitar(zoom * distancia() / d, .56, 2.5);
  else {
    azimut -= (e.x - prev.x) * .4;
    elevacion = limitar(elevacion + (e.y - prev.y) * .29, -1, 70);
    seleccionar('angulos', -1);
  }
  actualizar();
};
canvas.onlostpointercapture = e => punteros.delete(e.pointerId);
canvas.onwheel = e => {
  e.preventDefault();
  zoom = limitar(zoom * Math.exp(-e.deltaY * .001), .56, 2.5);
  actualizar();
};
// Las ocho vistas se dibujan desde los mismos GLB, sin una segunda textura.
function miniaturas() {
  const ratio = render.getPixelRatio(), seleccion = nivel;
  mini = true;
  const w = 344, h = 160;
  camara.aspect = w / h;
  render.setPixelRatio(1);
  render.setSize(w, h, false);
  render.setClearColor(0, 0);
  escena.background = null;
  suelo.visible = false;
  azimut = 54;
  elevacion = 8;
  nivel = 0;
  for (let i = 0; i < TIPOS.length; ++i) {
    cambiarModelo(i);
    dibujar();
    const figura = $('modelos').children[i].querySelector('canvas');
    figura.getContext('2d').drawImage(canvas, 0, 0);
  }
  mini = false;
  suelo.visible = true;
  azimut = 43;
  elevacion = 11;
  nivel = seleccion;
  render.setPixelRatio(ratio);
}
miniaturas();
const i0 = TIPOS.indexOf(opciones.get('tipo'));
elegir(i0 < 0 ? 1 : i0);
alumbrar();
new ResizeObserver(redimensionar).observe(lienzo);
redimensionar();
