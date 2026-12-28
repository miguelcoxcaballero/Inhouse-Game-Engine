import * as T from 'three';
import {poste} from '../../src/mundo/senales-es.js';
import {paisaje} from './ambiente.js';

export async function crearVisor(elemento,q,estado) {
  async function renderizador(gl){
    const r=new T.WebGPURenderer({antialias:true,forceWebGL:gl,powerPreference:'high-performance'});
    r.toneMapping=T.NeutralToneMapping;
    r.toneMappingExposure=.95;
    await r.init();
    r.onDeviceLost=recuperar;
    return r;
  }
  let r;
  try {r=await renderizador(q.has('gl'));}
  catch(error) {
    if(q.has('gl'))throw error;
    r=await renderizador(true);
  }
  const e=new T.Scene(),c=new T.PerspectiveCamera(36,1,.015,300);
  const clima=paisaje(e),faro=new T.Matrix4().makeRotationY(Math.PI);
  let pieza=null,selec=null,escala=1,angulo=-.13,encendido=false,pendiente=false;
  let arrastre=null,recuperando=false;
  elemento.replaceChildren(r.domElement);
  async function recuperar(info){
    if(recuperando)return;
    recuperando=true;
    console.warn('Se perdió la vista 3D.',info);
    const anterior=r;
    try {
      if(!anterior.backend.isWebGPUBackend)throw new Error('Sin contexto WebGL2');
      r=await renderizador(true);
      elemento.replaceChildren(r.domElement);
      estado('3D · WebGL2');
      recuperando=false;
      pedir();
    } catch {
      observador.disconnect();
      pieza?.liberar();pieza=null;
      estado('SVG');
    }
    anterior.dispose();
  }
  function dibujar(){
    pendiente=false;
    const w=elemento.clientWidth,h=elemento.clientHeight;
    if(!w||!h||!pieza||recuperando)return;
    const {ancho,alto,altura}=pieza.userData.medidas;
    const pixeles=Math.min(devicePixelRatio||1,2);
    if(w!==r.domElement.width/pixeles||h!==r.domElement.height/pixeles){
      r.setPixelRatio(pixeles);r.setSize(w,h,false);
      c.aspect=w/h;c.updateProjectionMatrix();
    }
    const a=altura+alto/2;
    const encuadre=Math.max(alto/.59,ancho/(.67*c.aspect),.45)*escala;
    const d=encuadre/(2*Math.tan(c.fov*Math.PI/360));
    const objetivo=Math.max(a-alto*.13-(escala-1)*alto*.17,a*.90/escala,.05);
    const y=a-Math.min(.31,alto*.26);
    c.position.set(-d*.025,Math.max(.24,y),d+.09);
    c.lookAt(0,objetivo,0);
    pieza.rotation.y=angulo;
    faro.setPosition(-d*.025,0,Math.max(8,d+2));
    pieza.faros(faro,encendido,3.55);
    try {r.render(e,c);} catch(error) {recuperar(error);}
  }
  function pedir(){
    if(!pendiente){pendiente=true;requestAnimationFrame(dibujar);}
  }
  function centrar(){
    angulo=-.13;escala=1;pedir();
  }
  function girar(){angulo+=Math.PI;pedir();}
  function zoom(k){escala=Math.max(.56,Math.min(5,escala*k));pedir();}
  function cambiar(codigo,via,datos) {
    const obj=poste(codigo,via,{...datos,resolucion:512});
    pieza?.liberar();
    pieza=obj;e.add(pieza);
    if(codigo!==selec)centrar();
    selec=codigo;pedir();
  }
  function iluminar(noche,faros){
    encendido=faros;clima(noche,faros);pedir();
  }
  elemento.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowRight':angulo+=.21;break;
      case 'ArrowLeft':angulo-=.21;break;
      case '+':case '=':zoom(.84);break;
      case '-':zoom(1.19);break;
      case 'Home':centrar();break;
      default:return;
    }
    e.preventDefault();pedir();
  });
  elemento.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    arrastre={x:e.clientX,y:e.clientY,a:angulo,k:escala};
    elemento.setPointerCapture(e.pointerId);
  });
  elemento.addEventListener('pointermove',ev=>{
    if(!arrastre||!ev.isPrimary)return;
    angulo=arrastre.a+(ev.clientX-arrastre.x)*Math.PI*2/elemento.clientWidth;
    escala=Math.max(.56,Math.min(5,arrastre.k*Math.exp((ev.clientY-arrastre.y)/135)));
    pedir();
  });
  elemento.addEventListener('lostpointercapture',()=>{arrastre=null;});
  elemento.addEventListener('dblclick',centrar);
  elemento.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();zoom(Math.exp(e.deltaY*.0012));
  },{passive:false});
  const observador=new ResizeObserver(pedir);
  observador.observe(elemento);
  return {cambiar,centrar,girar,iluminar,motor:r.backend.isWebGPUBackend?'3D · WebGPU':'3D · WebGL2'};
}
