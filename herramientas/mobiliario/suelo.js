// Base de exposición. Las marcas y el firme se fabrican aquí, en metros.
import * as T from 'three';
import {viviendas} from './viviendas.js';

function baldosa(g,x,z,a,b,azar){
  const gris=185+Math.round(azar()*18);
  g.fillStyle='rgb('+[gris+9,gris+5,gris-4].join(',')+')';
  g.fillRect(x+.004,z+.004,a-.008,b-.008);
  g.fillStyle='#ffffff44';
  g.fillRect(x+.005,z+.004,a-.01,.007);
  g.fillRect(x+.005,z+.004,.007,b-.01);
}

function pintar(ancho,fondo,modo,inicio){
  const plano=document.createElement('canvas');
  plano.width=1536;
  plano.height=Math.max(128,Math.round(1536*fondo/ancho));
  const g=plano.getContext('2d',{willReadFrequently:true});
  g.scale(plano.width/ancho,plano.height/fondo);
  g.translate(ancho/2,-inicio);
  let semilla=1471;
  function azar(){
    semilla=(Math.imul(1664525,semilla)+1013904223)>>>0;
    return semilla/4294967296;
  }
  function rect(color,x,y,a,b){
    g.fillStyle=color;
    g.fillRect(x-a/2,y-b/2,a,b);
  }
  const punto=inicio+fondo/2, blanco='#ede9d9', amarillo='#f4bf29';
  const calzada=['bus','acera','paso','obra','arcen'].includes(modo);
  rect(calzada?'#646568':'#a6a296',0,punto,ancho,fondo);
  if(modo==='losa'||modo==='plaza'){
    const a=modo==='losa'?.54:.49;
    for(let i=0;i<fondo/a;i++){
      for(let j=-1;j<ancho/a+1;j++){
        baldosa(g,(j+(i%2)*.5)*a-ancho/2,inicio+i*a,a,a,azar);
      }
    }
  }else if(modo==='paso'){
    for(let i=-2;i<=2;i++)rect(blanco,0,i*.95,3.54,.48);
    for(const signo of [-1,1]){
      rect(blanco,signo*2.7,signo*1.25,.25,2.1);
      rect(blanco,signo*4,0,2.8,.11);
      rect(blanco,0,signo*(fondo/2-.16),ancho,.12);
    }
  }else if(modo==='bus'){
    rect(amarillo,0,inicio+.18,ancho,.105);
    for(let i=-3;i<=3;i++)rect(amarillo,i*1.78,inicio+1.94,.99,.12);
    g.save();
    g.translate(-.25,inicio+1.11);
    g.transform(1,0,-.23,1.30,0,0);
    g.fillStyle=amarillo;
    g.font='900 1px Arial,sans-serif';
    g.textAlign='center';
    g.textBaseline='middle';
    g.fillText('BUS',0,0);
    g.restore();
  }else if(modo==='arcen'){
    rect(blanco,0,inicio+.77,ancho,.16);
    for(const x of [-4,0,4])rect(blanco,x,inicio+2.84,2.26,.15);
  }else if(modo==='campo'||modo==='tierra'){
    rect('#b49c73',0,punto,ancho,fondo);
    for(let j=0;j<8000;j++){
      const x=(azar()-.5)*ancho,z=inicio+fondo*azar(),r=.006+.054*azar();
      rect(azar()>.5?'#74633955':'#f1dea552',x,z,r*1.7,r);
    }
    if(modo==='campo'){
      for(let i=0;i<100;i++){
        const r=.4+.53*azar(),x=(azar()-.5)*ancho,z=inicio+fondo*azar();
        g.fillStyle=azar()>.48?'#7b803e26':'#5f6e382e';
        g.beginPath();g.ellipse(x,z,r,.74*r,azar()*Math.PI,0,Math.PI*2);g.fill();
      }
      for(const z of [2.77,3.57])rect('#d6bc8b9b',0,z,ancho,.29);
    }
  }else if(modo==='obra'){
    for(const x of [-4,-1,2,5])rect(blanco,x,inicio+2.4,1.84,.12);
    for(const x of [-3.6,-.6,2.4,5.4])rect(amarillo,x,3.12,1.84,.11);
  }else if(modo==='acera'){
    rect('#ece1b5',0,inicio+.20,ancho,.10);
  }
  // Conservar un grano de árido en el asfalto y una variación más fina en losas.
  const pixels=g.getImageData(0,0,plano.width,plano.height);
  const a=pixels.data;
  for(let i=0;i<a.length;i+=4){
    let d=(azar()+azar()-1)*(calzada?38:19);
    if(calzada&&a[i]>170&&azar()<.065)d-=92;
    a[i]+=d; a[i+1]+=d; a[i+2]+=d;
  }
  g.putImageData(pixels,0,0);
  const textura=new T.CanvasTexture(plano);
  textura.colorSpace=T.SRGBColorSpace;
  textura.anisotropy=4;
  return textura;
}

export function crearBase(v){
  const grupo=new T.Group();
  const {ancho:a,fondo:f,borde,modo}=v;
  if(modo==='pieza')return grupo;
  function bloque(x,y,z,w,h,d,color,superficie){
    const material=new T.MeshStandardNodeMaterial({color,roughness:.89});
    if(superficie){
      material.map=pintar(w,d,superficie,z-d/2);
      material.color.set(0xffffff);
    }
    const geo=superficie?new T.PlaneGeometry(w,d):new T.BoxGeometry(w,h,d);
    const m=new T.Mesh(geo,material);
    m.position.set(x,y,z);
    if(superficie)m.rotation.x=-Math.PI/2;
    m.receiveShadow=true;
    if(v.id==='viviendas'&&y>0)m.castShadow=true;
    grupo.add(m);
  }
  function zona(inicio,fin,y,mat,acera=false){
    bloque(0,y,(inicio+fin)/2,a,0,fin-inicio,0xffffff,mat);
    if(!acera)return;
    const rev=inicio>0;
    const n=Math.ceil(a/.93);
    for(let i=0;i<n;i++){
      bloque(-a/2+a*(i+.5)/n,y-.059,rev?inicio+.08:fin-.08,
        a/n-.008,.13,.16,i%3===0?0xc1baab:0xcac5b9);
    }
  }
  const h=.24;
  bloque(0,-h/2-.111,0,a,h,f,0x908d84);
  if(borde!==undefined){
    bloque(0,-.056,(borde-f/2)/2,a,.11,f/2+borde,0xb7b4a9);
    zona(-f/2,borde,0,'losa',true);
    zona(borde,f/2,-.11,modo);
  }else{
    bloque(0,-.057,0,a,.11,f,modo==='campo'?0x9e845c:0x938f86);
    if(modo==='paso'){
      zona(-f/2,-2.62,0,'losa',true);
      zona(2.62,f/2,0,'losa',true);
      zona(-2.62,2.62,0,'paso');
    }else if(modo==='arcen'){
      zona(-f/2,.32,0,'tierra');
      zona(.32,f/2,0,'arcen');
    }else zona(-f/2,f/2,0,modo);
  }
  if(v.id==='viviendas')viviendas(bloque);
  return grupo;
}

export function liberarBase(grupo){
  grupo.removeFromParent();
  for(const m of grupo.children){
    m.geometry.dispose();
    m.material.map?.dispose();
    m.material.dispose();
  }
}
