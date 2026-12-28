import {cargar} from './leer.js';

const $ = id => document.getElementById(id);
const salida = $('salida'), ctx = salida.getContext('2d');
const video = $('video'), motor = $('motor');
const nombres = ['Exterior izquierda', 'Izquierda propia', 'Derecha propia', 'Exterior derecha'];
const colores = ['#7ebcff', '#41ffd1', '#ffcf43', '#e3a9ff'];
const tipos = {continua:'Continua', discontinua:'Discontinua', doble:'Doble', borde:'Borde sin pintar'};
const buffer = document.createElement('canvas');
buffer.width = 640;
buffer.height = 360;
const entrada = buffer.getContext('2d', {alpha:false, willReadFrequently:true});
const foto = document.createElement('canvas');
foto.width = 640;
foto.height = 360;
const imagen = foto.getContext('2d');
let red, fuente, lineas, objeto, version = 0, funcionando = false, cargando = false;
let procesando = Promise.resolve(), local = false, tiempos = [], tick;

function estado(texto, clase='') {
  $('estado').className = clase;
  $('estado').textContent = texto;
}
function error(e) {
  video.pause();
  estado(e.message || String(e), 'error');
}
const filas = nombres.map(nombre => {
  const li = document.createElement('li');
  li.className = 'fila baja';
  const titulo = document.createElement('strong');
  titulo.textContent = nombre;
  const x = document.createElement('span'), tipo = document.createElement('small'), p = document.createElement('small');
  x.className = p.className = 'lectura';
  li.append(titulo, x, tipo, p);
  $('marcas').append(li);
  return {li, x, tipo, p};
});
function pintar() {
  const y = +$('fila').value, umbral = +$('umbral').value / 100;
  const valida = q => q && q.p >= umbral && q.x >= 0 && q.x < 640;
  $('porcentaje').textContent = $('umbral').value + ' %';
  $('y').textContent = y + ' px';
  let n = 0;
  filas.forEach(({li, x, tipo, p}, i) => {
    const q = lineas?.[i][(y - 170) / 5], ok = valida(q);
    if (ok) n++;
    li.classList.toggle('baja', !ok);
    x.textContent = ok ? Math.round(q.x) + ' px' : '—';
    tipo.textContent = !q ? 'Sin imagen' : ok ? tipos[q.tipo] : 'Bajo el umbral';
    p.textContent = q ? Math.round(q.p * 100) + ' %' : '—';
  });
  $('cantidad').textContent = lineas ? n + ' / 4' : '—';
  if (!lineas) return;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.drawImage(foto, 0, 0);
  if (!$('superponer').checked) return;
  ctx.fillStyle = 'rgba(86,255,194,.14)';
  for(let j=1; j<36; j++) {
    const puntos = [lineas[1][j-1],lineas[2][j-1],lineas[2][j],lineas[1][j]];
    if (!puntos.every(valida) || puntos[0].x >= puntos[1].x || puntos[3].x >= puntos[2].x) continue;
    ctx.beginPath();
    for (const q of puntos) ctx.lineTo(q.x, q.fila);
    ctx.closePath();
    ctx.fill();
  }
  ctx.lineWidth = .8;
  ctx.strokeStyle = '#ffffffab';
  ctx.setLineDash([5,4]);
  ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(640,y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineCap = ctx.lineJoin = 'round';
  lineas.forEach((trazo,i) => {
    if (!$('laterales').checked && (i===0 || i===3)) return;
    let anterior;
    ctx.beginPath();
    for (const q of trazo) {
      if (!valida(q)) { anterior = null; continue; }
      if (!anterior || Math.abs(q.x-anterior.x)>65) ctx.moveTo(q.x, q.fila);
      else ctx.lineTo(q.x, q.fila);
      anterior = q;
    }
    ctx.lineWidth = 3.8; ctx.strokeStyle = '#00161680'; ctx.stroke();
    ctx.lineWidth = 2.15; ctx.strokeStyle = colores[i]; ctx.stroke();
    const q = trazo[(y - 170) / 5];
    if (valida(q)) {
      ctx.beginPath(); ctx.arc(q.x, y, 3.8, 0, 2*Math.PI);
      ctx.fillStyle = colores[i]; ctx.fill();
      ctx.strokeStyle = '#112a25'; ctx.lineWidth = 1.3; ctx.stroke();
    }
  });
}
function procesar() {
  if (!fuente || !red || cargando || funcionando) return;
  if (fuente === video && (video.readyState < 2 || video.seeking)) return;
  const id = version;
  funcionando = true;
  procesando = (async () => {
    entrada.drawImage(fuente, 0, 0, 640, 360);
    const rgba = entrada.getImageData(0,0,640,360).data;
    const t = performance.now();
    const resultado = await red.detectar(rgba);
    if (id !== version) return;
    lineas = resultado;
    tiempos.push(performance.now()-t);
    if (tiempos.length > 30) tiempos.shift();
    const mediana = tiempos.slice().sort((a,b)=>a-b)[Math.floor((tiempos.length-1)/2)];
    $('ms').textContent = mediana.toFixed(1).replace('.',',') + ' ms';
    $('ms').title = 'Mediana de las últimas ' + tiempos.length + ' lecturas, incluida la preparación de la entrada y sin el arranque inicial';
    imagen.drawImage(buffer,0,0);
    $('vacio').hidden = true;
    $('guardar').disabled = false;
    pintar();
    $('capa').hidden = false;
    estado('Modelo activo en ' + motor.selectedOptions[0].textContent, 'bien');
  })().catch(e=>{ if (id===version) error(e); }).finally(()=>{
    funcionando = false;
    if (id !== version && !cargando) procesar();
  });
}
async function iniciar() {
  let reintentar = false;
  motor.disabled = cargando = true;
  estado('Cargando el modelo…');
  version++;
  tiempos = [];
  await procesando;
  try {
    await red?.cerrar();
    red = null;
    const base = local ? '/ort-local/' : '../lib/ort/';
    const ort = await import(base + 'ort.' + motor.value + '.min.mjs');
    ort.env.wasm.wasmPaths = new URL(base, location.href).href;
    red = await cargar({ort,proveedor:motor.value});
    estado('Preparando la primera inferencia en ' + motor.selectedOptions[0].textContent + '…');
    await red.detectar(new Uint8Array(640 * 360 * 4));
    $('version').textContent = 'carril.onnx · ONNX Runtime Web ' + ort.env.versions.web;
    estado('Modelo listo en ' + motor.selectedOptions[0].textContent,'bien');
  } catch(e) {
    console.error(e);
    await red?.cerrar().catch(()=>{});
    red = null;
    if (motor.value === 'webgpu') {
      motor.value = 'wasm';
      motor.options[1].disabled = true;
      reintentar = true;
    } else {
      error(new Error('No se pudo cargar carril.onnx. Comprueba el modelo y el servidor local.'));
    }
  } finally {
    if (!reintentar) {
      cargando = false;
      motor.disabled = motor.options[1].disabled;
    }
  }
  if (reintentar) return iniciar();
  procesar();
}
function limpiar(nombre, enlace) {
  version++;
  lineas = fuente = null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  if (objeto) URL.revokeObjectURL(objeto);
  objeto = null;
  $('guardar').disabled = true;
  $('capa').hidden = $('reproductor').hidden = true;
  $('fuente').textContent = nombre;
  for (const e of $('ejemplos').children) e.setAttribute('aria-pressed', e === enlace);
  ctx.clearRect(0,0,1280,720);
  pintar();
  if (red) estado('Leyendo la cámara…');
}
async function fotoLocal(url,nombre,enlace) {
  limpiar(nombre,enlace);
  const id = version, im = new Image();
  if (url instanceof File) url = objeto = URL.createObjectURL(url);
  im.src = url;
  try {
    await im.decode();
    if (id !== version) return;
    fuente = im;
    procesar();
  } catch {
    if (id === version) error(new Error('No se pudo leer la imagen. Prueba con un JPEG, PNG o WebP.'));
  }
}
function archivo(f) {
  if (!f) return;
  if (/^image\/(jpeg|webp|png)$/.test(f.type)) return fotoLocal(f,f.name);
  if (!/^video\/(mp4|webm)$/.test(f.type)) return estado('Selecciona un JPEG, PNG, WebP, MP4 o WebM.', 'error');
  limpiar(f.name);
  fuente = video;
  video.src = objeto = URL.createObjectURL(f);
  video.load();
}
function reloj(t) {
  const dig = v => String(v).padStart(2,'0');
  return (t>=3600 ? Math.floor(t/3600)+':' : '') + dig(Math.floor(t/60)%60) + ':' + dig(Math.floor(t)%60);
}
function actualizarReloj() {
  if (fuente !== video || !Number.isFinite(video.duration)) return;
  $('tiempo').value = video.currentTime;
  $('reloj').textContent = reloj(video.currentTime) + ' / ' + reloj(video.duration);
}
function cancelar() {
  if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(tick);
  else cancelAnimationFrame(tick);
}
function siguiente() {
  if (video.paused || fuente !== video) return;
  procesar();
  if (video.requestVideoFrameCallback) tick = video.requestVideoFrameCallback(siguiente);
  else tick = requestAnimationFrame(siguiente);
}
video.onloadeddata = () => {
  if (fuente !== video) return;
  $('reproductor').hidden = false;
  $('tiempo').max = video.duration;
  actualizarReloj();
  procesar();
};
video.ontimeupdate = actualizarReloj;
video.onseeked = () => { version++; procesar(); };
video.onplay = () => { cancelar(); $('play').textContent = 'Pausar'; siguiente(); };
video.onpause = () => {
  cancelar();
  $('play').textContent = 'Reproducir';
  if (fuente===video) { version++; procesar(); }
};
video.onerror = () => {
  if (fuente===video) error(new Error('No se pudo decodificar este vídeo. Prueba con MP4 H.264 o WebM.'));
};
$('play').onclick = () => video.paused ? video.play().catch(error) : video.pause();
$('tiempo').oninput = () => { video.pause(); video.currentTime=+$('tiempo').value; };
$('archivo').onchange = e => { archivo(e.target.files[0]); e.target.value=''; };
$('abrir').onclick = () => $('archivo').click();
for (const evento of ['dragenter','dragover','dragleave','drop']) {
  $('zona').addEventListener(evento,e=>{
    e.preventDefault();
    $('zona').classList.toggle('arrastre', evento==='dragenter' || evento==='dragover');
    if (evento==='drop') archivo(e.dataTransfer.files[0]);
  });
}
$('guardar').onclick = () => salida.toBlob(blob=>{
  if (!blob) return;
  const a = document.createElement('a');
  a.download = 'carril-fila-' + $('fila').value + '.png';
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
});
for (const id of ['fila','umbral','laterales','superponer']) $(id).oninput = pintar;
salida.onpointerdown = e => {
  const r = salida.getBoundingClientRect();
  $('fila').value = Math.max(170,Math.min(345,5*Math.round(72*(e.clientY-r.top)/r.height)));
  pintar();
};
motor.onchange = iniciar;
async function preparar() {
  if (new URLSearchParams(location.search).has('local')) {
    const config = await (await fetch('./visor.json')).json();
    local = config.local;
    motor.options[1].disabled = !local || !navigator.gpu;
    for (const e of config.ejemplos) {
      const boton = document.createElement('button'), mini = new Image();
      mini.src = e.url;
      mini.alt = boton.title = e.nombre;
      boton.type = 'button';
      boton.append(mini);
      boton.onclick = () => fotoLocal(e.url,e.nombre,boton);
      $('ejemplos').append(boton);
    }
    $('muestras').hidden = !config.ejemplos.length;
  }
  pintar();
  await iniciar();
  if (!fuente && !objeto) $('ejemplos').firstElementChild?.click();
}
preparar().catch(error);
