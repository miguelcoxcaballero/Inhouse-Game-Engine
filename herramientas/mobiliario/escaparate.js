import * as T from 'three';
import { uniform, uv, vec3 } from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Peatones} from './peatones.js';
import {pose} from './vistas.js';
import {crearBase, liberarBase} from './suelo.js';

const base=new URL('../../recursos/modelos/calle/',import.meta.url);
const luces={
  dia:   [0xf0f0ec,0xffefd7,2.60,0xe5efff,0xddcdbf,1.63, -4,7,3.8],
  tarde: [0xf1dfce,0xffc48b,3.24,0xdbeaff,0xdec3a9,1.43, 7,3.3,2],
  noche: [0x344259,0xb7d3ff,1.24,0xacc0ed,0x928ab0,1.06, -2,5,-4]
};

// Los GLB contienen referencias a los mismos tres WebP. Cargar cada uno
// una sola vez, incluso si llegan varias familias en el primer lote.
function cargador(){
  const gestor=new T.LoadingManager(), mapas=new Map(), imagenes=new T.TextureLoader();
  gestor.addHandler(/\.webp$/i,{
    load(url,listo,progreso,error){
      if(!mapas.has(url))mapas.set(url,imagenes.loadAsync(url).catch(e=>{
        mapas.delete(url); throw e;
      }));
      mapas.get(url).then(listo,error);
    }
  });
  return new GLTFLoader(gestor);
}

export class Escaparate {
  constructor(canvas){
    this.canvas=canvas;
    this.cargador=cargador();
    this.cache=new Map();
    this.revision=0;
    this.nivel=0;
    this.matriz=new T.Matrix4();
    this.lista=[];
    this.instancias=[];
    this.lamparas=[];
    this.emision=uniform(0);
    this.actual=null;
    this.sol=new T.DirectionalLight();
    this.sol.castShadow=true;
    this.sol.shadow.mapSize.set(1536,1536);
    this.sol.shadow.bias=-.00015;
    this.sol.shadow.normalBias=.007;
    this.ambiente=new T.HemisphereLight();
    this.camara=new T.OrthographicCamera(-1,1,1,-1,.01,220);
    this.escena=new T.Scene();
    this.escena.background=new T.Color();
    this.suelo=new T.Mesh(new T.PlaneGeometry(230,230),
      new T.MeshStandardNodeMaterial({roughness:1}));
    this.suelo.rotation.x=-Math.PI/2;
    this.suelo.receiveShadow=true;
    this.escena.add(this.sol,this.sol.target,this.ambiente,this.suelo);
    this.reloj=0;
    this.estadoLuz='dia';
    this.zoom=1;
  }
  async iniciar(webgl){
    this.r=new T.WebGPURenderer({canvas:this.canvas,antialias:true,forceWebGL:webgl});
    await this.r.init();
    this.r.shadowMap.enabled=true;
    this.r.shadowMap.type=T.PCFShadowMap;
    this.dimension();
    return this.r.backend.isWebGPUBackend?'WebGPU':'WebGL2';
  }
  dimension(){
    const w=Math.max(this.canvas.clientWidth,1),h=Math.max(this.canvas.clientHeight,1);
    this.r.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    this.r.setSize(w,h,false);
    this.aspecto=w/h;
    if(this.actual)this.encuadrar();
  }
  async recurso(f){
    if(f.andar){
      const p=await Peatones.cargar(f,{loader:this.cargador,capacidad:24,atlas:this.atlas});
      this.atlas??=p.atlas;
      return {p,f};
    }
    const glb=await this.cargador.loadAsync(new URL(f.archivo,base).href);
    const niveles=[0,1,2].map(n=>glb.scene.getObjectByName(f.id+'_'+n));
    if(niveles.some(m=>!m?.geometry))throw new Error('Falta una malla de '+f.id);
    const origen=niveles[0].material;
    if(!this.material){
      this.material=new T.MeshStandardNodeMaterial();
      this.material.vertexColors=true;
      for(const k of ['map','normalMap','roughnessMap'])this.material[k]=origen[k];
      this.atlas??={map:origen.map,normalMap:origen.normalMap,roughnessMap:origen.roughnessMap};
      this.farol=this.material.clone();
      // Solo las superficies de vidrio pulido ocupan la baldosa 7 de las farolas.
      const cristal=uv().x.greaterThan(7/8).and(uv().y.lessThan(1/8));
      this.farol.emissiveNode=cristal.select(vec3(1,.69,.32).mul(this.emision),vec3(0));
    }
    origen.dispose();
    return {f,geometrias:niveles.map(m=>m.geometry)};
  }
  async ver(v,porId){
    const revision=++this.revision;
    const ids=[...new Set(v.lista.map(e=>e.id))];
    const lista=await Promise.all(ids.map(async id=>{
      if(!this.cache.has(id)){
        this.cache.set(id,this.recurso(porId.get(id)).catch(e=>{this.cache.delete(id);throw e;}));
      }
      const datos=await this.cache.get(id);
      return {...datos,elementos:v.lista.filter(e=>e.id===id)};
    }));
    if(revision!==this.revision)return false;
    this.vaciar();
    this.actual=v;
    this.lista=lista;
    this.base=crearBase(v);
    this.escena.add(this.base);
    this.suelo.position.y=v.ficha?-.002:-.352;
    this.radio=Math.max(v.ancho,v.fondo,v.alto||0,.25);
    for(const {p,f,elementos} of lista){
      if(p)this.escena.add(p.grupo);
      if(f.luces)for(const e of elementos)this.alumbrado(f,e);
    }
    this.detalle(this.nivel);
    this.iluminar(this.estadoLuz);
    this.centrar();
    return true;
  }
  vaciar(){
    for(const {p} of this.lista)p?.grupo.removeFromParent();
    for(const m of this.instancias){m.removeFromParent();m.dispose();}
    for(const m of this.lamparas){
      m.removeFromParent();
      if(m.isLight)m.dispose();
      else {m.material.dispose();m.geometry.dispose();}
    }
    if(this.base)liberarBase(this.base);
    this.base=null;
    this.lamparas=[];
    this.instancias=[];
    this.lista=[];
    this.actual=null;
  }
  alumbrado(f,e){
    for(const l of f.luces){
      const semaforo=f.id==='semaforo';
      const luz=semaforo?new T.Mesh(new T.CircleGeometry(l.radio*.93,24),
        new T.MeshBasicNodeMaterial({color:0xe43721})):
        new T.PointLight(l.color==='calido'?0xffc777:0xffefd7,0,Math.max(3.2,l.centro[1]*2.05));
      luz.position.fromArray(l.centro).applyMatrix4(pose(e,0,this.matriz));
      luz.rotation.y=e.giro;
      luz.userData={semaforo,color:l.color};
      this.escena.add(luz);
      this.lamparas.push(luz);
    }
  }
  iluminar(nombre){
    this.estadoLuz=nombre;
    const [fondo,tinte,potencia,cielo,piso,ambiente,x,y,z]=luces[nombre];
    this.escena.background.set(fondo);
    this.suelo.material.color.set(fondo);
    this.ambiente.color.set(cielo);this.ambiente.groundColor.set(piso);
    this.ambiente.intensity=ambiente;
    this.sol.color.set(tinte);this.sol.intensity=potencia;
    const n=this.radio||5;
    this.sol.position.set(x,y,z).normalize().multiplyScalar(n*2.7);
    this.sol.target.position.set(0,n*.14,0);
    Object.assign(this.sol.shadow.camera,{left:-n,right:n,bottom:-n,top:n,near:n*.1,far:n*6});
    this.sol.shadow.camera.updateProjectionMatrix();
    this.sol.shadow.normalBias=Math.min(.01,.0012*n);
    this.sol.shadow.needsUpdate=true;
    this.emision.value=nombre==='noche'?1.35:0;
    for(const m of this.lamparas){
      if(m.isLight)m.intensity=nombre==='noche'?(m.userData.color==='calido'?29:149):0;
      else m.visible=m.userData.color==='rojo';
    }
  }
  detalle(n){
    this.nivel=n;
    for(const m of this.instancias){m.removeFromParent();m.dispose();}
    this.instancias=[];
    let cuenta=0;
    for(const {p,f,geometrias,elementos} of this.lista){
      cuenta+=f.triangulos[n]*elementos.length;
      if(p)continue;
      const mat=f.id.startsWith('farol')?this.farol:this.material;
      const m=new T.InstancedMesh(geometrias[n],mat,elementos.length);
      elementos.forEach((e,i)=>m.setMatrixAt(i,pose(e,0,this.matriz)));
      m.instanceMatrix.needsUpdate=true;
      m.castShadow=m.receiveShadow=true;
      this.escena.add(m);
      this.instancias.push(m);
    }
    this.triangulos=cuenta;
  }
  centrar(){
    if(!this.actual)return;
    this.azimut=this.actual.angulo;
    this.elevacion=this.actual.altura;
    this.zoom=1;
    this.encuadrar();
  }
  encuadrar(){
    const {ancho:a,fondo:f,ficha,alto:h}=this.actual;
    const cam=this.camara;
    const A=this.azimut, B=this.elevacion;
    cam.position.set(Math.sin(A)*Math.cos(B),Math.sin(B),Math.cos(A)*Math.cos(B)).multiplyScalar(44);
    cam.lookAt(0,0,0);
    cam.updateMatrixWorld();
    const caja=new T.Box3(), tmp=new T.Vector3();
    const punto=(x,y,z)=>caja.expandByPoint(tmp.set(x,y,z).applyMatrix4(cam.matrixWorldInverse));
    if(ficha){
      for(const x of [-a/2,a/2])for(const z of [-f/2,f/2])for(const y of [0,h])punto(x,y,z);
    }else{
      for(const x of [-a/2,a/2])for(const z of [-f/2,f/2])for(const y of [-.35,0])punto(x,y,z);
      for(const {f,elementos} of this.lista){
        for(const e of elementos){
          const [mi,ma]=f.limites[0];
          const matriz=pose(e,0,this.matriz);
          for(const x of [mi[0],ma[0]])for(const z of [mi[2],ma[2]]){
            tmp.set(x,ma[1],z).applyMatrix4(matriz);
            punto(tmp.x,tmp.y,tmp.z);
          }
        }
      }
    }
    const centro=caja.getCenter(new T.Vector3()), extension=caja.getSize(new T.Vector3());
    const anchoLibre=this.canvas.clientWidth>670?.852:.928;
    const altoLibre=this.canvas.clientHeight<390?.69:.723;
    const alto=Math.max(extension.x/(this.aspecto*anchoLibre),extension.y/altoLibre)/this.zoom;
    const ancho=alto*this.aspecto;
    const despl=this.canvas.clientWidth>670?.015:0;
    cam.top=centro.y+alto*.54;cam.bottom=centro.y-alto*.46;
    cam.right=centro.x+ancho*(.5+despl);cam.left=centro.x-ancho*(.5-despl);
    cam.updateProjectionMatrix();
  }
  mover(dx,dy,escala=1){
    if(!this.actual)return;
    this.azimut-=dx*.009;
    this.elevacion=T.MathUtils.clamp(this.elevacion+dy*.007,.017,1.525);
    this.zoom=T.MathUtils.clamp(this.zoom*escala,.53,5);
    this.encuadrar();
  }
  dibujar(t,reposo){
    if(!this.actual)return;
    for(const {p,elementos} of this.lista){
      if(!p)continue;
      p.iniciar();
      for(const e of elementos){
        p.agregar(pose(e,t,this.matriz),e.fase,reposo?0:e.velocidad,e.tono,this.nivel);
      }
      p.confirmar(t);
    }
    this.r.render(this.escena,this.camara);
  }
  async foto(t,reposo){
    this.dibujar(t,reposo);
    return new Promise((ok,fallo)=>this.canvas.toBlob(
      b=>b?ok(b):fallo(new Error('No se pudo guardar la captura')),'image/png'));
  }
  liberar(){
    this.vaciar();
    for(const entry of this.cache.values())entry.then(({p,geometrias})=>{
      p?.liberar();geometrias?.forEach(g=>g.dispose());
    }).catch(()=>{});
    this.cache.clear();
    this.material?.dispose();
    this.farol?.dispose();
    if(this.atlas)for(const tex of Object.values(this.atlas))tex.dispose();
    this.suelo.geometry.dispose();this.suelo.material.dispose();this.sol.dispose();
    this.r?.dispose();
  }
}
