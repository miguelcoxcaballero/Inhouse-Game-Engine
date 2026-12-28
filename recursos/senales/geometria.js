import * as T from 'three';
import {B,N,O,R} from './trazo.js';
import {naranjaCono,verdeBaliza} from './balizas.js';

const zinc='#abb2b7', gris='#838b91', canto='#cbd1d3', acero='#66717c';
const rad=Math.PI/180;

// Contornos en fracciones del ancho y el alto. Origen superior izquierdo.
function contornos(m,datos) {
  function arco(cx,cy,rx,ry,a,b,n=5) {
    return Array.from({length:n+1},(_,i)=>{
      const t=(a+(b-a)*i/n)*rad;
      return [cx+rx*Math.cos(t),cy+ry*Math.sin(t)];
    });
  }
  const poligono=p=>p.map(([x,y])=>[x/100,y/100]);
  switch(m.forma) {
    case 'circulo':return [arco(.5,.5,.5,.5,0,360,48).slice(0,-1)];
    case 'octogono':return [arco(.5,.5,.541196,.541196,22.5,382.5,8).slice(0,-1)];
    case 'triangulo':case 'invertida': {
      const r=70/1350, a=r*Math.sqrt(3), b=r/Math.sqrt(.75);
      const p=[...arco(.5,2*b,r,b,210,330),...arco(1-a,1-b,r,b,-30,90),...arco(a,1-b,r,b,90,210)];
      return [m.forma==='invertida'?p.map(([x,y])=>[x,1-y]):p];
    }
    case 'rombo': {
      const r=50/900/Math.SQRT2,q=r*Math.SQRT2;
      return [[...arco(.5,q,r,r,225,315),...arco(1-q,.5,r,r,-45,45),...arco(.5,1-q,r,r,45,135),...arco(q,.5,r,r,135,225)]];
    }
    case 'aspa': {
      const h=m.alto/m.ancho*100;
      const cruces=[[[0,4],[12,0],[50,19.5],[88,0],[100,4],[96.5,16],[70,30],[96.5,44],[100,56],[88,60],[50,40.5],[12,60],[0,56],[3.5,44],[30,30],[3.5,16]]];
      if(m.codigo==='P-11a')cruces.push([[0,87.6],[3.5,75.6],[50,51.8],[96.5,75.6],[100,87.6],[88,91.6],[50,72.3],[12,91.6]]);
      return cruces.map(lista=>lista.map(([x,y])=>[x/100,y/h]));
    }
    case 'salida': {
      const p=poligono([[0,10],[6,0],[69,0],[100,50],[69,100],[6,100],[0,90]]);
      return [m.codigo==='S-990b'?p.map(([x,y])=>[1-x,y]):p];
    }
    case 'flecha': {
      const p=poligono([[0,0],[88,0],[100,50],[88,100],[0,100]]);
      return [datos.sentido==='izquierda'?p.map(([x,y])=>[1-x,y]):p];
    }
    case 'arista':return [['izquierda'].includes(datos.sentido)||datos.izquierda?
      [[0,.048],[1,0],[1,1],[0,1]]:[[0,0],[1,.048],[1,1],[0,1]]];
    case 'hito':return [[[0,.055],[1,0],[1,1],[0,1]]];
    default: {
      const r=Math.min(m.ancho,m.alto)*.05, x=r/m.ancho,y=r/m.alto;
      return [[...arco(x,y,x,y,180,270,3),...arco(1-x,y,x,y,270,360,3),...arco(1-x,1-y,x,y,0,90,3),...arco(x,1-y,x,y,90,180,3)]];
    }
  }
}

function plantilla(m,datos) {
  const partes=[];
  // Acabado = uso de atlas, metalicidad, ganancia retrorreflectante.
  function parte(geo,color=zinc,metal=.55,retorno=0,mapa=0) {
    partes.push({geo,tinte:new T.Color(color).toArray(),acabado:[mapa,metal,retorno]});
  }
  function caja(x,y,z,w,h,p,color=zinc,metal=.55,retorno=0) {
    parte(new T.BoxGeometry(w,h,p).translate(x,y,z),color,metal,retorno);
  }
  function cilindro(x,y,z,r0,r1,h,color=zinc,metal=.55,retorno=0,n=12) {
    parte(new T.CylinderGeometry(r1,r0,h,n).translate(x,y+h/2,z),color,metal,retorno);
  }
  function torno(r0,r1,h,bandas) {
    let a=0;
    for(const [b,c,k=0] of bandas){
      cilindro(0,a*h,0,r0+(r1-r0)*a,r0+(r1-r0)*b,(b-a)*h,c,.04,k,20);
      a=b;
    }
  }
  const {ancho:w,alto:h,altura:y,espesor,forma}=m;
  if(forma==='cono') {
    caja(0,.026,0,w,.052,w,'#31343b',.02);
    torno(.166,.025,h,[[.28,naranjaCono],[.48,B,1],[.65,naranjaCono],[.82,B,1],[1,naranjaCono]]);
    cilindro(0,h,0,.022,.022,.002,N,.02);
  } else if(forma==='cilindro') {
    torno(.1,.098,h,[[.47,verdeBaliza],[.60,B,1],[.74,verdeBaliza],[.86,B,1],[1,verdeBaliza]]);
    cilindro(0,0,0,.125,.11,.025,acero,.18);
  } else if(forma==='jalon') {
    torno(.03,.03,h,Array.from({length:8},(_,i)=>[(i+1)/8,i%2?R:B,1]));
  } else if(forma==='captafaro') {
    caja(0,.007,0,w,.014,w*.86,gris,.1);
    for(const j of [-1,1]) {
      const geo=new T.BoxGeometry(w*.83,h*.84,.01).rotateX(-j*.43).translate(0,.012,j*w*.39);
      parte(geo,j>0?O:B,.025,1);
    }
  } else if(forma==='vertice') {
    // Parte delantera semicilíndrica y trasera plana. La UV recorre el arco.
    const a=datos.azul?'#0071b9':verdeBaliza;
    const cara=new T.CylinderGeometry(w*.47,w*.5,h,30,1,true,-Math.PI/2,Math.PI).translate(0,h/2,0);
    parte(cara,a,.02,1,1);
    caja(0,h/2,-.01,w*.95,h,.02,a,.02);
    parte(new T.CircleGeometry(w*.47,30,Math.PI,Math.PI).rotateX(-Math.PI/2).translate(0,h,0),a,.02);
  } else {
    const z=forma==='arista'?.035:.072;
    if(forma==='balizaObra')caja(0,.035,0,.4,.07,.45,'#35373a',.02);
    if(y>0&&forma!=='captafaroV'&&!datos.sinPoste) {
      const apoyos=w>1.45?[-w*.28,w*.28]:[0];
      const altoPoste=y+h*(forma==='triangulo'||forma==='aspa'?.64:.84);
      for(const x of apoyos) {
        cilindro(x,0,0,.038,.038,altoPoste,zinc,.56,0,12);
        cilindro(x,altoPoste,0,.039,.037,.012,canto,.5,0,12);
        for (const t of [.22,forma==='triangulo'||forma==='aspa'?.56:.71]) {
          const cy=y+h*t;
          cilindro(x,cy-.019,0,.044,.044,.038,acero);
          caja(x,cy,.035,.15,.043,.033,zinc);
          for(const j of [-1,1]){
            parte(new T.CylinderGeometry(.010,.010,.013,6).rotateX(Math.PI/2).translate(x+.06*j,cy,.012),canto);
          }
        }
      }
    }
    for (const puntos of contornos(m,datos)) {
      const forma2D=new T.Shape(puntos.map(([u,v])=>new T.Vector2((u-.5)*w,y+(1-v)*h)));
      const cara=new T.ShapeGeometry(forma2D);
      const {uv,position:p}=cara.attributes;
      for(let j=0;j<p.count;j++)uv.setXY(j,p.getX(j)/w+.5,(p.getY(j)-y)/h);
      parte(cara.translate(0,0,z),B,.012,1,1);
      const dorso=new T.ShapeGeometry(forma2D);
      const idx=dorso.index.array;
      for(let j=0;j<idx.length;j+=3)[idx[j],idx[j+2]]=[idx[j+2],idx[j]];
      dorso.computeVertexNormals();
      parte(dorso.translate(0,0,z-espesor),forma==='arista'?B:gris,.29);
      const borde=new T.ExtrudeGeometry(forma2D,{depth:espesor,bevelEnabled:false,steps:1});
      // Se retiran las dos tapas de la extrusión para evitar superficies solapadas.
      const lateral=borde.groups[1];
      borde.setIndex(Array.from({length:lateral.count},(_,i)=>lateral.start+i));
      parte(borde.translate(0,0,z-espesor),canto,.58);
    }
  }
  return partes;
}

// Agrupa geometría indexada en un único material. Se cachean las formas por lote,
// incluidas las abrazaderas, y las matrices y UV se aplican al copiar los vértices.
export function fundir(entradas) {
  const cache=new Map();
  let nv=0,ni=0;
  for(const item of entradas) {
    const {m,datos}=item;
    const id=[m.forma,m.forma==='salida'?m.codigo:'',m.ancho,m.alto,m.altura,datos.sinPoste,datos.sentido,datos.izquierda,datos.azul].join('/');
    if(!cache.has(id))cache.set(id,plantilla(m,datos));
    item.partes=cache.get(id);
    for(const {geo} of item.partes){
      nv+=geo.attributes.position.count;
      ni+=geo.index?.count??geo.attributes.position.count;
    }
  }
  const g=new T.BufferGeometry(),pos=new Float32Array(nv*3),nor=new Float32Array(nv*3);
  const uv=new Float32Array(nv*2),uvLejos=new Float32Array(nv*2);
  const color=new Float32Array(nv*3),acabado=new Float32Array(nv*3);
  const idx=nv>=65535?new Uint32Array(ni):new Uint16Array(ni);
  let iv=0,ii=0;
  const matriz=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3();
  for(const item of entradas){
    const {instancia:f,tile,lejos=tile}=item;
    if(f.matriz)matriz.copy(f.matriz);
    else matriz.makeRotationY(f.giro??0).setPosition(f.x??0,f.y??0,f.z??0);
    normal.getNormalMatrix(matriz);
    for(const pieza of item.partes) {
      const {geo,tinte,acabado:a}=pieza,attr=geo.attributes,n=attr.position.count;
      for(let i=0;i<n;i++) {
        const j=(i+iv)*3,k=(i+iv)*2;
        v.fromBufferAttribute(attr.position,i).applyMatrix4(matriz).toArray(pos,j);
        v.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal).toArray(nor,j);
        color.set(tinte,j);acabado.set(a,j);
        if(a[0]) {
          const u=attr.uv.getX(i),t=attr.uv.getY(i);
          uv[k]=tile.x+tile.s*u;uv[k+1]=tile.y+tile.s*t;
          uvLejos[k]=lejos.x+lejos.s*u;uvLejos[k+1]=lejos.y+lejos.s*t;
        }
      }
      const ar=geo.index?.array;
      for(let i=0;i<(ar?.length??n);i++)idx[ii++]=iv+(ar?ar[i]:i);
      iv+=n;
    }
  }
  g.setIndex(new T.BufferAttribute(idx,1));
  for (const [nombre,ar,tam] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['uvLejos',uvLejos,2],['tinte',color,3],['acabado',acabado,3]])g.setAttribute(nombre,new T.BufferAttribute(ar,tam));
  g.computeBoundingSphere();
  return g;
}
