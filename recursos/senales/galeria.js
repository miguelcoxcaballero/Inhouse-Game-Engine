import {catalogo,balizas,ficha,svg,medidas,admiteObras} from '../../src/mundo/senales-es.js';

const $=id=>document.getElementById(id);
const movil=matchMedia('(max-width:820px)');
const q=new URLSearchParams(location.search);
const normalizar=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const texto=(t,id)=>{$(id).textContent=t;};
const mostrarMetros=n=>n.toFixed(n>0&&n<.1?3:2).replace('.',',')+' m';
const categorias=[
  ['','Todas',''],
  ['P','Peligro','<path d="M12 3 22 21H2Z" fill="white" stroke="#dc2339" stroke-width="3" stroke-linejoin="round"/>'],
  ['R','Reglamentación','<circle cx="12" cy="12" r="9" stroke="#dc2339" stroke-width="3" fill="white"/>'],
  ['S','Indicación','<rect x="3" y="3" width="18" height="18" rx="3" fill="#0956cc"/><path d="M12 6 6 13h4v5h4v-5h4Z" fill="white"/>'],
  ['8','Paneles','<rect x="1.5" y="5" width="21" height="14" rx="2" fill="white" stroke="#52617b" stroke-width="2"/><path d="M5 12h14" stroke="#52617b" stroke-width="2"/>'],
  ['B','Balizamiento','<path d="M10 2h4l6 18H4Z" fill="#ff6623"/><path d="M8 9h8l1 4H7Z" fill="white"/><path d="M2 21h20" stroke="#52617b" stroke-width="2.5"/>']
];
const preferidas=['R-301','R-1','R-2','S-13','P-18','R-305','S-1a','R-101','P-4','S-17'];
const todos=[...catalogo,...balizas];
const fichas=[...preferidas.map(ficha),...todos.filter(f=>!preferidas.includes(f.codigo))];
const tarjetas=new Map(),campos=new Map([
  ['S-122',['servicio','Servicio','Taller']],
  ['S-800',['distancia','Distancia','1000 m']],['S-810',['distancia','Longitud','800 m']],
  ['S-820',['distancia','Distancia','10 m']],['S-821',['distancia','Distancia','10 m']],
  ['S-840',['distancia','Distancia','150 m']],['S-860',['texto','Leyenda','EXCEPTO BUS']],
  ['S-950',['frecuencia','Frecuencia','94,6']],['S-920',['pais','País','ESPAÑA']]
]);
let seleccion=ficha('R-301'),familia='',vista=null,nocturna=q.has('noche'),faros=nocturna;
let focoAnterior=null;
const familiaDe=f=>f.grupo==='Paneles complementarios'?'8':f.codigo[0];
function campo(f) {
  const n=Number.parseInt(f.codigo.slice(2));
  if(f.codigo[0]==='S') {
    if(n>=570&&n<=575)return ['km','Kilómetro','120'];
    if(n>=400&&n<500)return ['ruta','Carretera',''];
    if(n>=300&&n<=322||n===348||n===350||n===352)return ['destino','Destino',''];
    if(n===500||n===510)return ['poblado','Población',''];
    if(n>=700&&n<760)return ['nombre','Nombre',''];
  }
  return campos.get(f.codigo);
}
function parametros() {
  const datos={},c=campo(seleccion);
  if(!$('limite').hidden)datos.velocidad=Number($('velocidad').value);
  if(!$('temporal').hidden&&$('obras').value)datos[$('obras').value]=true;
  if(c&&$('personalizar').value.trim())datos[c[0]]=$('personalizar').value.trim();
  return datos;
}

function tarjeta(f) {
  if(!tarjetas.has(f.codigo)){
    const b=document.createElement('button');
    b.className='tarjeta';
    const dibujo=document.createElement('span');
    dibujo.className='figura';dibujo.setAttribute('aria-hidden','true');
    dibujo.innerHTML=svg(f.codigo);
    const clave=document.createElement('strong'),nombre=document.createElement('span');
    clave.textContent=f.codigo;nombre.textContent=f.nombre;
    b.append(dibujo,clave,nombre);
    b.addEventListener('click',()=>seleccionar(f,true));
    tarjetas.set(f.codigo,b);
  }
  const b=tarjetas.get(f.codigo);
  b.setAttribute('aria-pressed',String(seleccion===f));
  return b;
}

function filtrar() {
  const consulta=normalizar($('buscar').value),grupo=$('grupo').value;
  const resultados=fichas.filter(f=>(!familia||familiaDe(f)===familia)&&(!grupo||f.grupo===grupo)&&
    (!consulta||normalizar(f.codigo+' '+f.nombre+' '+f.grupo).includes(consulta)));
  const disponibles=resultados.filter(f=>!f.externa),otras=resultados.filter(f=>f.externa);
  const lista=document.createDocumentFragment();
  for(const f of disponibles)lista.append(tarjeta(f));
  $('rejilla').replaceChildren(lista);
  $('vacio').hidden=resultados.length!==0;
  $('externas').hidden=otras.length===0;
  $('externas').open=disponibles.length===0;
  $('externas').querySelector('summary').textContent='Carteles azules de destino ('+otras.length+')';
  $('externas').querySelector('dl').replaceChildren(...otras.flatMap(f=>{
    const a=document.createElement('dt'),b=document.createElement('dd');
    a.textContent=f.codigo;b.textContent=f.nombre;
    return [a,b];
  }));
  const cuenta=disponibles.length+(disponibles.length===1?' modelo':' modelos');
  texto(!disponibles.length&&otras.length?otras.length+(otras.length===1?' ficha externa':' fichas externas'):cuenta,'cuenta');
  if(disponibles.length&&!disponibles.includes(seleccion))seleccionar(disponibles[0]);
  $('visor').hidden=!disponibles.length;
}

function elegirFamilia(id) {
  familia=id;
  for(const b of $('filtros').children)b.setAttribute('aria-pressed',String(b.value===id));
  const grupos=new Set(todos.filter(f=>!id||familiaDe(f)===id).map(f=>f.grupo));
  $('grupo').replaceChildren(new Option('Todos los tipos',''),...[...grupos].map(s=>new Option(s,s)));
  $('grupo').hidden=grupos.size===1;
  filtrar();
}

function actualizar() {
  const {codigo}=seleccion,via=$('via').value,datos=parametros();
  const m=medidas(codigo,via,datos);
  for(const k of ['ancho','alto','altura'])texto(mostrarMetros(m[k]),k);
  $('variable').hidden=!m.variable;
  const cara=svg(codigo,datos);
  const miniatura=tarjetas.get(codigo)?.querySelector('.figura');
  if(miniatura)miniatura.innerHTML=cara;
  if(vista)vista.cambiar(codigo,via,datos);
  else $('modelo').innerHTML=cara;
}

function seleccionar(f,abrir=false) {
  const anterior=tarjetas.get(seleccion.codigo);
  anterior?.setAttribute('aria-pressed','false');
  if(anterior&&seleccion!==f)anterior.querySelector('.figura').innerHTML=svg(seleccion.codigo);
  seleccion=f;
  tarjetas.get(f.codigo)?.setAttribute('aria-pressed','true');
  texto(f.codigo,'codigo');texto(f.grupo,'categoria');texto(f.nombre,'nombre');
  $('limite').hidden=!['R-301','R-411','R-501','S-7','S-8','S-500'].includes(f.codigo);
  $('velocidad').value=String(({'R-411':40,'R-501':70,'S-7':70,'S-8':70,'S-500':40})[f.codigo]??90);
  $('temporal').hidden=!admiteObras(f.codigo)||f.codigo==='P-18';
  $('obras').value='';
  const c=campo(f);
  $('campo').hidden=!c;
  $('personalizar').value='';
  if(c){
    texto(c[1],'etiqueta');$('personalizar').placeholder=c[2]||'Personalizar';
  }
  if(abrir){
    history.replaceState(null,'','#'+f.codigo);
    if(movil.matches)abrirDetalle();
  }
  $('visor').scrollTop=0;
  actualizar();
}

function abrirDetalle(){
  focoAnterior=document.activeElement;
  $('velo').hidden=false;
  document.body.classList.add('detalle');
  $('visor').setAttribute('role','dialog');
  $('visor').setAttribute('aria-modal','true');
  document.querySelector('header').inert=true;
  document.querySelector('.indice').inert=true;
  $('cerrarFicha').focus({preventScroll:true});
}

function cerrarDetalle(){
  if(!document.body.classList.contains('detalle'))return;
  document.body.classList.remove('detalle');
  $('visor').removeAttribute('role');$('visor').removeAttribute('aria-modal');
  $('velo').hidden=true;
  document.querySelector('header').inert=false;
  document.querySelector('.indice').inert=false;
  focoAnterior?.focus({preventScroll:true});
}

function luz(noche) {
  nocturna=noche;faros=noche;
  document.documentElement.classList.toggle('noche',noche);
  $('dia').setAttribute('aria-pressed',String(!noche));$('noche').setAttribute('aria-pressed',String(noche));
  $('faros').setAttribute('aria-pressed',String(noche));
  vista?.iluminar(noche,faros);
}

function descargar() {
  const a=document.createElement('a'),c=seleccion.codigo,d=parametros();
  const archivo=new Blob([svg(c,d)],{type:'image/svg+xml;charset=utf-8'});
  const url=URL.createObjectURL(archivo);
  a.href=url;
  a.download=c+(d.velocidad?'-'+d.velocidad:'')+(d.obras?'-obras':'')+(d.circunstancial?'-circunstancial':'')+'.svg';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

for(const [id,nombre,icono] of categorias) {
  const b=document.createElement('button');b.value=id;
  if(icono)b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+icono+'</svg>';
  b.append(nombre);b.addEventListener('click',()=>elegirFamilia(id));
  $('filtros').append(b);
}
for(let v=10;v<=120;v+=10)$('velocidad').append(new Option(v+' km/h',v));
for(const id of ['via','velocidad','obras'])$(id).addEventListener('change',actualizar);
$('personalizar').addEventListener('input',actualizar);
$('dia').onclick=()=>luz(false);$('noche').onclick=()=>luz(true);
$('faros').onclick=()=>{
  faros=!faros;$('faros').setAttribute('aria-pressed',String(faros));vista?.iluminar(nocturna,faros);
};
$('centrar').onclick=()=>vista?.centrar();
$('dorso').onclick=()=>vista?.girar();
$('descargar').onclick=descargar;
$('cerrarFicha').onclick=cerrarDetalle;
$('velo').onclick=cerrarDetalle;
$('limpiar').onclick=()=>{$('buscar').value='';elegirFamilia('');};
$('buscar').oninput=()=>{filtrar();window.scrollTo(0,0);};
$('grupo').onchange=filtrar;
movil.addEventListener('change',cerrarDetalle);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')cerrarDetalle();
  if(e.key==='/'&&!document.body.classList.contains('detalle')&&!e.target.matches('input,select')){
    e.preventDefault();$('buscar').focus();
  }
});

const inicial=todos.find(f=>f.codigo===location.hash.slice(1)&&!f.externa);
luz(nocturna);
elegirFamilia('');
seleccionar(inicial??seleccion,!!inicial);
async function iniciar(){
  try{
    const {crearVisor}=await import('./visor.js');
    vista=await crearVisor($('modelo'),q,motor=>{
      texto(motor,'motor');
      if(motor==='SVG'){
        vista=null;
        $('controles3d').hidden=true;
        actualizar();
      }
    });
    texto(vista.motor,'motor');
    $('controles3d').hidden=false;
    vista.iluminar(nocturna,faros);
    actualizar();
  } catch(error) {
    // Conserva catálogo, descarga y vista vectorial en equipos sin aceleración.
    vista=null;texto('SVG','motor');$('controles3d').hidden=true;
    actualizar();
    console.warn('Vista 3D no disponible.',error);
  }
}
iniciar();

if(q.has('pruebas'))import('./pruebas.js');
