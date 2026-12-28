// Señalización vertical, con la cara vista hacia +z y el pie a ras de suelo.
// La placa se dibuja en coordenadas métricas. Para verla al conducir hacia +z
// se rota Math.PI en Y. Véase recursos/senales/README.md.
import * as T from 'three';
import {attribute,cameraPosition,dot,float,fwidth,length,max,mix,normalWorld,positionWorld,
  smoothstep,texture,uniform,uv} from 'three/tsl';
import {catalogo,ficha} from '../../recursos/senales/catalogo.js';
import {balizas,baliza} from '../../recursos/senales/balizas.js';
import {medidas} from '../../recursos/senales/medidas.js';
import {peligro} from '../../recursos/senales/peligro.js';
import {reglamento} from '../../recursos/senales/reglamento.js';
import {indicacion} from '../../recursos/senales/indicacion.js';
import {B,Y,O} from '../../recursos/senales/trazo.js';
import {fundir} from '../../recursos/senales/geometria.js';
export {catalogo,balizas,ficha,medidas};

// RGC, anexo I, 5.I.2.5 y 2.6. El amarillo se limita a las caras autorizadas.
export function admiteObras(codigo) {
  const c=ficha(codigo).codigo,n=parseInt(c.slice(2));
  if(c[0]==='P')return true;
  if(c[0]==='S')return n>=50&&n<=73;
  return c[0]==='R'&&(n===1||n===5||n>=100&&n<=120&&n!==101||
    n>=200&&n<=205||n>=300&&n<=306||n>=500&&n<=504);
}

export function dibujo(codigo,datos={}) {
  const f=ficha(codigo),c=f.codigo;
  if(f.externa)return null;
  const fondo=admiteObras(c)&&(datos.obras||datos.circunstancial)?(datos.circunstancial?O:Y):B;
  if(c[0]==='P')return peligro(c,datos,fondo);
  if(c[0]==='R')return reglamento(c,datos,fondo);
  if(c[0]==='B')return baliza(f,datos);
  return indicacion(c,datos,fondo);
}

export function svg(codigo,datos={}) {
  return dibujo(codigo,datos)?.svg()??null;
}

function lienzo(w,h) {
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');
  c.width=w;c.height=h;
  return c;
}

export function senal(codigo,datos={}) {
  const d=dibujo(codigo,datos);
  if(!d)return null;
  const px=datos.resolucion??1024;
  if(!Number.isInteger(px)||px<32||px>4096)throw new RangeError('Resolución entre 32 y 4096');
  const k=px/Math.max(d.w,d.h),c=lienzo(Math.ceil(d.w*k),Math.ceil(d.h*k));
  d.pintar(c.getContext('2d'),0,0,c.width,c.height);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.name=ficha(codigo).codigo;
  return t;
}

function caras(entradas,opciones) {
  const tabla=new Map(),dibujos=[];
  function reservar(id,dibujo) {
    if(!tabla.has(id)){
      const celda={};
      tabla.set(id,celda);
      dibujos.push({celda,dibujo});
    }
    return tabla.get(id);
  }
  for(const item of entradas) {
    const {datos,m:{codigo:c}}=item;
    const id=c+JSON.stringify(datos);
    item.tile=reservar(id,()=>dibujo(c,datos));
    if(c==='R-301'&&opciones.optica!==false) {
      // Una segunda celda del mismo atlas conserva los trazos finos en los
      // tamaños donde el número entero mide menos de 12 píxeles de alto.
      item.lejos=reservar(id+'/optica',()=>reglamento(c,datos,admiteObras(c)&&datos.circunstancial?O:datos.obras?Y:B,true));
    }
  }
  const potencia=x=>2**Math.ceil(Math.log2(x));
  const columnas=potencia(Math.ceil(Math.sqrt(dibujos.length)));
  const maximo=opciones.maximo??4096,res=opciones.resolucion??512;
  if(![512,1024,2048,4096].includes(maximo)||![128,256,512,1024,2048].includes(res))throw new RangeError('El tamaño del atlas debe ser una potencia de dos admitida.');
  const paso=Math.min(maximo/columnas,res),lado=paso*columnas;
  if(paso<64)throw new RangeError('Demasiadas caras distintas para este atlas.');
  const margen=paso/32,ancho=paso-2*margen;
  const canvas=lienzo(lado,lado),ctx=canvas.getContext('2d');
  dibujos.forEach(({celda,dibujo:trazar},i)=>{
    const x=(i%columnas)*paso+margen,y=Math.floor(i/columnas)*paso+margen;
    const d=trazar();
    // Respetar la proporción real de cada placa también en el mipmap.
    // Una banda alta comprimida en un cuadrado se emborronaría en vertical.
    const k=ancho/Math.max(d.w,d.h),w=d.w*k,h=d.h*k;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    d.pintar(ctx,x,y,w,h);
    ctx.restore();
    celda.x=x/lado;celda.y=1-(y+h)/lado;celda.sx=w/lado;celda.sy=h/lado;
  });
  const mapa=new T.CanvasTexture(canvas);
  mapa.name='Señalización vertical';mapa.anisotropy=1;
  // Se interpola la tinta antes de convertirla a luz lineal en el material.
  // El borde blanco invadiría las cifras negras en los mipmaps pequeños.
  mapa.colorSpace=T.NoColorSpace;
  return {mapa,escala:ancho/lado,celdas:dibujos.length};
}

function material(atlas,faros) {
  const m=new T.MeshStandardNodeMaterial();
  const acabado=attribute('acabado','vec4').xyz,tinte=attribute('tinte','vec4').xyz;
  const du=fwidth(uv()),distancia=max(du.x,du.y).div(atlas.escala);
  const escala=smoothstep(1/72,1/40,distancia),cerca=texture(atlas.mapa,uv());
  const lejos=texture(atlas.mapa,attribute('uvLejos','vec2'));
  const dibujo=mix(cerca,lejos,escala);
  const intensidad=smoothstep(1/34,1/13,distancia);
  const tinta=mix(dibujo.rgb,smoothstep(.12,.88,dibujo.rgb),intensidad).pow(2.2);
  const base=mix(tinte,tinta,acabado.x);
  m.colorNode=base;
  m.opacityNode=mix(float(1),dibujo.a,acabado.x);
  m.alphaTest=.28; m.maskShadowNode=mix(float(1),texture(atlas.mapa,uv()).a,acabado.x).greaterThan(.28);
  m.metalnessNode=acabado.y;
  m.roughnessNode=mix(float(.50),float(.40),acabado.x);

  // Lóbulo de retorno centrado en el foco. Pesa la incidencia en la cara,
  // el ángulo foco-observador y el cono iluminado del vehículo.
  const alFoco=faros.origen.sub(positionWorld),luz=alFoco.normalize();
  const vista=cameraPosition.sub(positionWorld).normalize();
  const haz=smoothstep(.88,.985,dot(faros.direccion,luz.negate()));
  const observacion=smoothstep(.965,.999,dot(luz,vista));
  const incidencia=dot(luz,normalWorld).max(0);
  const retorno=faros.potencia.mul(haz).mul(observacion).mul(incidencia)
    .div(length(alFoco).mul(.017).add(1).pow(2));
  m.emissiveNode=base.mul(acabado.z).mul(retorno);
  return m;
}

// `altura` cambia la altura libre bajo la placa cuando el emplazamiento la fija.
function entrada(v,opciones) {
  const instancia=typeof v==='string'?{codigo:v}:v,datos=instancia.datos??{};
  const m=medidas(instancia.codigo,instancia.via??opciones.via,datos);
  if(!m)throw new RangeError('El cartel '+instancia.codigo+' se reserva al módulo de orientación.');
  if(instancia.altura!==undefined)m.altura=instancia.altura;
  return {instancia,datos,m};
}

// Un lote es una sola malla, incluso mezclando chapas, postes y balizas.
// Cada entrada admite {codigo,datos,via,x,y,z,giro} o una matriz local.
export function lote(lista,opciones={}) {
  if(!Array.isArray(lista)||!lista.length)throw new RangeError('El lote necesita al menos una señal.');
  const entradas=lista.map(v=>entrada(v,opciones));
  const atlas=caras(entradas,opciones);
  const faros={origen:uniform(new T.Vector3()),direccion:uniform(new T.Vector3(0,0,1)),potencia:uniform(0)};
  const objeto=new T.Mesh(fundir(entradas),material(atlas,faros));
  objeto.name='Señalización vertical';
  objeto.receiveShadow=true;
  objeto.castShadow=opciones.sombras===true;
  objeto.userData={cantidad:entradas.length,celdas:atlas.celdas,lado:atlas.mapa.image.width};
  objeto.atlas=atlas.mapa;
  objeto.faros=(matrizCoche,encendidos=true,intensidad=5)=>{
    if(encendidos){
      faros.origen.value.set(0,.68,2.1).applyMatrix4(matrizCoche);
      faros.direccion.value.set(0,-.015,1).transformDirection(matrizCoche);
    }
    faros.potencia.value=encendidos?intensidad:0;
  };
  objeto.liberar=()=>{
    objeto.removeFromParent();
    objeto.material.dispose();objeto.geometry.dispose();objeto.atlas.dispose();
  };
  return objeto;
}

// Un juego fija de antemano las caras que se van a usar. Todas las mallas que
// coloca comparten atlas y material: sirve para un mundo que se carga por zonas.
export function juego(modelos,opciones={}) {
  const base=modelos.map(v=>entrada(v,opciones)),atlas=caras(base,opciones),tabla=new Map();
  const clave=e=>e.m.codigo+JSON.stringify(e.datos);
  for(const e of base)tabla.set(clave(e),e);
  const faros={origen:uniform(new T.Vector3()),direccion:uniform(new T.Vector3(0,0,1)),potencia:uniform(0)};
  const mat=material(atlas,faros);
  return {
    material:mat,
    colocar(lista) {
      const entradas=lista.map(v=>{
        const e=entrada(v,opciones),t=tabla.get(clave(e));
        if(!t)throw new RangeError('La señal '+e.m.codigo+' no está en el juego.');
        e.tile=t.tile;e.lejos=t.lejos;
        return e;
      });
      const objeto=new T.Mesh(fundir(entradas),mat);
      objeto.name='Señalización vertical';objeto.receiveShadow=true;objeto.castShadow=opciones.sombras===true;
      return objeto;
    },
  };
}

export function poste(codigo,via='convencional',datos={}) {
  const m=medidas(codigo,via,datos);
  if(!m)return null;
  const obj=lote([{codigo,via,datos}],{resolucion:datos.resolucion??1024});
  obj.name=m.codigo;
  obj.userData.medidas=m;
  return obj;
}
