import {icono} from './iconos.js';
import {Escaparate} from './escaparate.js';
import {categorias,individual,vistas} from './vistas.js';

const $=s=>document.querySelector(s);
const todo=s=>document.querySelectorAll(s);
const preferencia=matchMedia('(prefers-reduced-motion: reduce)');
const movil=matchMedia('(max-width: 960px)');
const q=new URLSearchParams(location.search);
const escenario=new Escaparate($('#vista'));
const fmt=new Intl.NumberFormat('es-ES');
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const crear=(tipo,texto,clase)=>{
  const el=document.createElement(tipo);
  el.textContent=texto;
  if(clase)el.className=clase;
  return el;
};

let piezas=[],porId,actual,seleccion,tipo='escenas',cambio=0,tiempo=0,ultimo=0,inicio=0;
let marcha=!preferencia.matches&&!q.has('pausa'),reposo=false,sucio=false,enCurso=false;
const pausa=()=>!marcha||reposo||!actual?.lista.some(e=>e.velocidad>0);

function estadoPausa(){
  const el=$('#reproducir');
  const label=pausa()?'Reproducir':'Pausar';
  el.title=label;
  el.setAttribute('aria-label',label);
  icono(el,pausa()?'play':'pausa');
  $('#quieto').setAttribute('aria-pressed',String(reposo));
  $('#tiempo').disabled=reposo;
  ultimo=0;
  pintar();
}

function reloj(){
  $('#tiempo').value=Math.round(tiempo*100);
  $('#segundos').textContent=tiempo.toFixed(1).replace('.',',')+' s';
}

function pintar(){
  sucio=true;
  if(!enCurso&&actual){enCurso=true;requestAnimationFrame(cuadro);}
}

function cuadro(ahora){
  enCurso=false;
  if(!actual)return;
  try{
    if(!pausa()&&ultimo){
      tiempo+=Math.min(.2,(ahora-ultimo)/1000);
      if(tiempo>=20){tiempo-=20;inicio+=20;}
    }
    ultimo=ahora;
    if(sucio||!pausa()){
      reloj();escenario.dibujar(inicio+tiempo,reposo);
      sucio=false;
    }
    if(!pausa()&&!document.hidden){enCurso=true;requestAnimationFrame(cuadro);}
  }catch(e){fallo(e);}
}

function cambiarModo(modo){
  tipo=modo;
  for(const el of todo('.modos button'))el.setAttribute('aria-pressed',String(el.id===modo));
  $('.busqueda').hidden=modo!=='piezas';
  const filtro=normal($('#buscar').value.trim());
  const frag=document.createDocumentFragment();
  let grupo;
  for(const [i,v] of (modo==='escenas'?vistas:piezas).entries()){
    const boton=crear('button','');
    boton.dataset.id=v.id;
    if(v.ficha){
      const categoria=categorias[v.ficha.grupo];
      if(filtro&&!normal(v.titulo+' '+categoria+' '+v.id).includes(filtro))continue;
      if(categoria!==grupo){grupo=categoria;frag.append(crear('h2',categoria));}
      boton.className='fila';
      boton.append(crear('span',String(i+1).padStart(2,'0'),'numero'),crear('span',v.titulo));
    }else{
      const nombre=crear('span','');
      const n=v.lista.filter(e=>e.velocidad!==undefined).length;
      const texto=(v.lista.length-n?v.lista.length-n+' objetos':'')+
        (v.lista.length>n&&n?' · ':'')+(n?n+(n===1?' peatón':' peatones'):'');
      nombre.append(crear('b',v.titulo),crear('small',texto));
      boton.append(nombre);icono(boton,v.simbolo,true);
    }
    boton.onclick=()=>navegar(v);
    boton.setAttribute('aria-current',String(v.id===seleccion?.id));
    frag.append(boton);
  }
  if(!frag.childNodes.length)frag.append(crear('p','Sin coincidencias'));
  $('#lista').replaceChildren(frag);
}

function abrirBiblioteca(abierta){
  const estado=abierta&&movil.matches;
  $('#biblioteca').classList.toggle('abierto',estado);
  $('#abrir').setAttribute('aria-expanded',String(estado));
  $('#velo').hidden=!estado;
  $('main').inert=estado;
  if(estado){
    $('#'+tipo).focus();
    $('#lista [aria-current=true]')?.scrollIntoView({block:'nearest'});
  }else if(movil.matches)$('#abrir').focus();
}

function datos(){
  if(!actual)return;
  const caja=$('#datos');
  caja.replaceChildren();
  const dato=(valor,unidad)=>{
    const span=crear('span','');
    span.append(crear('b',valor),' '+unidad);
    caja.append(span);
  };
  if(actual.ficha){
    const [a,h,b]=actual.ficha.metros;
    dato([a,h,b].map(n=>n.toFixed(2).replace('.',',')).join(' × '),'m');
    caja.firstChild.title='Ancho × alto × fondo';
  }else{
    dato(actual.lista.length,'instancias');
    dato(escenario.lista.length,'modelos');
  }
  dato(fmt.format(escenario.triangulos),'triángulos');
  caja.lastChild.title='Geometría del catálogo, sin suelo ni luces auxiliares';
}

function fallo(e){
  console.error(e);
  $('#espera').hidden=true;
  $('#error p').textContent=location.protocol==='file:'?'Abre el visor desde el servidor local incluido.':(e?.message||'Comprueba que la carpeta de modelos y las bibliotecas estén disponibles.');
  $('#error').hidden=false;
  $('#foto').disabled=true;
  marcha=false;
}

async function mostrar(){
  const turno=++cambio;
  const v=[...vistas,...piezas].find(e=>e.id===location.hash.slice(1))||vistas[0];
  seleccion=v;
  const grupo=v.ficha?piezas:vistas;
  const indice=grupo.indexOf(v)+1;
  $('#buscar').value='';
  cambiarModo(v.ficha?'piezas':'escenas');
  $('#lista [aria-current=true]')?.scrollIntoView({block:'nearest'});
  $('#indice').textContent=(v.ficha?categorias[v.ficha.grupo]:'Escena')+'   /   '+String(indice).padStart(2,'0')+' de '+grupo.length;
  $('h1').textContent=v.titulo;
  document.title=v.titulo+' · Calle';
  $('#espera').hidden=false;
  $('#error').hidden=true;
  $('#foto').disabled=true;
  $('#escenario').setAttribute('aria-busy','true');
  actual=null;
  try{
    if(!await escenario.ver(v,porId)||turno!==cambio)return;
    actual=v;
    $('main').classList.toggle('vertical',Boolean(v.ficha&&v.alto>Math.max(v.ancho,v.fondo)));
    tiempo=0;inicio=0;reposo=false;ultimo=0;
    $('#animacion').hidden=!v.lista.some(e=>e.velocidad>0);
    $('#quieto').hidden=!v.ficha&&v.id!=='grupo';
    datos();estadoPausa();
    escenario.dibujar(tiempo,reposo);
    $('#espera').hidden=true;
    $('#foto').disabled=false;
    $('#escenario').setAttribute('aria-busy','false');
    $('main').dataset.vista=v.id;
  }catch(e){if(turno===cambio)fallo(e);}
}

function navegar(v){
  abrirBiblioteca(false);
  if(location.hash==='#'+v.id)mostrar();
  else location.hash=v.id;
}

function alternar(el){
  for(const b of el.parentNode.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===el));
}

function camara(){
  const el=$('#vista');
  const puntos=new Map();
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.target.setPointerCapture(e.pointerId);
    puntos.set(e.pointerId,[e.clientX,e.clientY]);
  });
  const distancia=()=>{
    const [a,b]=puntos.values();
    return Math.max(.1,Math.hypot(a[0]-b[0],a[1]-b[1]));
  };
  el.addEventListener('pointermove',e=>{
    const antes=puntos.get(e.pointerId);
    if(!antes)return;
    const d=puntos.size===2?distancia():0;
    puntos.set(e.pointerId,[e.clientX,e.clientY]);
    if(d)escenario.mover(0,0,distancia()/d);
    else escenario.mover(e.clientX-antes[0],e.clientY-antes[1]);
    pintar();
  });
  for(const k of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(k,e=>puntos.delete(e.pointerId));
  el.addEventListener('wheel',e=>{
    e.preventDefault();
    const dy=e.deltaY*(e.deltaMode===1?16:1);
    escenario.mover(0,0,Math.exp(Math.max(-.35,Math.min(.35,-dy*.0014))));
    pintar();
  },{passive:false});
  el.ondblclick=()=>$('#centrar').click();
  $('#centrar').onclick=()=>{escenario.centrar();pintar();};
  $('#acercar').onclick=()=>{escenario.mover(0,0,1.22);pintar();};
  $('#alejar').onclick=()=>{escenario.mover(0,0,1/1.22);pintar();};
  new ResizeObserver(()=>{escenario.dimension();pintar();}).observe(el);
}

function controles(){
  for(const el of todo('.modos button'))el.onclick=()=>{
    cambiarModo(el.id);
    $('#lista [aria-current=true]')?.scrollIntoView({block:'nearest'});
  };
  $('#buscar').oninput=()=>cambiarModo('piezas');
  $('#abrir').onclick=()=>abrirBiblioteca(!$('#biblioteca').classList.contains('abierto'));
  $('#velo').onclick=()=>abrirBiblioteca(false);
  movil.addEventListener('change',()=>abrirBiblioteca(false));
  $('#reproducir').onclick=()=>{marcha=pausa();reposo=false;estadoPausa();};
  $('#quieto').onclick=()=>{reposo=!reposo;estadoPausa();};
  $('#tiempo').oninput=e=>{
    marcha=false;tiempo=e.target.valueAsNumber/100;
    estadoPausa();
  };
  for(const b of todo('#detalle button'))b.onclick=()=>{
    alternar(b);escenario.detalle(Number(b.value));datos();pintar();
  };
  for(const b of todo('#luz button'))b.onclick=()=>{
    alternar(b);
    document.body.classList.toggle('oscuro',b.value==='noche');
    escenario.iluminar(b.value);pintar();
  };
  $('#foto').onclick=async()=>{
    const nombre=actual.id;
    try{
      const a=crear('a',''),blob=await escenario.foto(inicio+tiempo,reposo);
      const url=URL.createObjectURL(blob);
      a.href=url;
      a.download=nombre+'-'+escenario.estadoLuz+'-'+escenario.nivel+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(url),12000);
    }catch(e){fallo(e);}
  };
  const grande=$('#ampliar');
  grande.hidden=!document.fullscreenEnabled;
  grande.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{grande.hidden=true;}
  };
  document.onfullscreenchange=()=>{
    const activo=Boolean(document.fullscreenElement);
    const texto=activo?'Salir de pantalla completa':'Pantalla completa';
    grande.title=texto;
    grande.setAttribute('aria-label',texto);
    icono(grande,activo?'reducir':'ampliar');
    escenario.dimension();pintar();
  };
  document.onvisibilitychange=()=>{ultimo=0;if(!document.hidden)pintar();};
  document.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT')return;
    if(e.key==='Escape')abrirBiblioteca(false);
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      const all=[...todo('#lista button')];
      if(!all.length)return;
      const dir=e.key==='ArrowRight'?1:-1;
      const i=all.findIndex(b=>b.dataset.id===seleccion.id);
      all[i<0?0:(i+dir+all.length)%all.length].click();
      e.preventDefault();
    }
    if(e.key==='+'||e.key==='=')$('#acercar').click();
    if(e.key==='-')$('#alejar').click();
    if(e.key===' '&&e.target.tagName!=='BUTTON'&&!$('#animacion').hidden){
      e.preventDefault();$('#reproducir').click();
    }
  };
  window.addEventListener('hashchange',mostrar);
  window.addEventListener('pagehide',e=>{if(!e.persisted)escenario.liberar();});
  camara();
}

async function arrancar(){
  for(const e of todo('[data-icono]'))icono(e,e.dataset.icono);
  $('#error button').onclick=()=>location.reload();
  const [motor,catalogo]=await Promise.all([
    escenario.iniciar(q.has('webgl')),
    fetch('../../recursos/modelos/calle/catalogo.json').then(r=>{
      if(!r.ok)throw new Error('Catálogo no disponible ('+r.status+')');
      return r.json();
    })
  ]);
  $('#motor').textContent=motor;
  $('#motor').classList.add('listo');
  porId=new Map(catalogo.familias.map(f=>[f.id,f]));
  piezas=catalogo.familias.map(individual);
  $('#escenas span').textContent=vistas.length;
  $('#piezas span').textContent=piezas.length;
  controles();
  await mostrar();
}
arrancar().catch(fallo);
