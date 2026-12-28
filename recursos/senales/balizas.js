import {Trazo,N,B,R,A,Y,O} from './trazo.js';

// Claves internas, no códigos de señal vertical. RGC, anexo I, 3.1.
// Las dimensiones de postes de arista, conos y captafaros son ejemplos de instalación.
const modelos=[
  ['B-ARISTA','Hito de arista',.12,1,0,'arista'],
  ['B-CAPTAFAROS','Captafaros horizontal',.11,.022,0,'captafaro'],
  ['B-VERTICAL','Captafaro vertical',.08,.12,.55,'captafaroV'],
  ['B-CURVA','Panel direccional permanente',1.6,.4,1,'rectangulo'],
  ['B-VERTICE','Hito de vértice o bifurcación',1,1,0,'vertice'],
  ['B-CONO','Cono de obras',.38,.75,0,'cono'],
  ['B-CILINDRO','Baliza cilíndrica',.2,.75,0,'cilindro'],
  ['B-PANEL','Panel vertical de obstáculo',.25,1.25,0,'rectangulo'],
  ['B-BORDE','Baliza de borde provisional',.25,1.20,0,'balizaObra'],
  ['B-OBRA','Panel direccional provisional',1.6,.4,.7,'rectangulo'],
  ['B-BARRERA','Dispositivo delimitador fijo',1.50,.20,.75,'rectangulo'],
  ['B-NIEVE','Jalón de nieve',.06,2.50,0,'jalon']
];

export const balizas=Object.freeze(modelos.map(([codigo,nombre,ancho,alto,altura,forma])=>
  Object.freeze({codigo,nombre,grupo:'Balizamiento',externa:false,ancho,alto,altura,forma})));

export function medidasBaliza(f,datos) {
  const {codigo,ancho,alto,altura,forma}=f;
  const galones=datos.galones??4;
  if(codigo==='B-CURVA'&&![1,2,4].includes(galones))throw new RangeError('Se admiten uno, dos o cuatro galones.');
  return {codigo,ancho:codigo==='B-CURVA'?galones*.4:ancho,alto,altura,forma,variable:false,espesor:.022};
}

export const verdeBaliza='#008377', naranjaCono='#ff4b08';
export function baliza(f,datos) {
  const m=medidasBaliza(f,datos);
  const g=new Trazo(100,100*m.alto/m.ancho);
  const izq=datos.sentido==='izquierda'||datos.izquierda;
  const d=izq?g.grupo(100,0,-1,1):g;
  switch(f.codigo) {
    case 'B-ARISTA':
      d.path('M0 0L100 40V833.33H0Z',B);
      d.path('M0 146L100 186V360L0 320Z');
      if(!izq)d.caja(32,198,36,112,O,4);
      else for(const y of [212,291])d.circulo(50,y,21,B);
      break;
    case 'B-VERTICAL':
    case 'B-CAPTAFAROS':
      g.caja(0,0,100,g.h,Grafito,4);
      g.caja(9,4,82,g.h-8,izq?B:O,2);break;
    case 'B-OBRA':
    case 'B-CURVA': {
      const n=f.codigo==='B-OBRA'?4:datos.galones??4;
      d.caja(0,0,100,g.h,f.codigo==='B-OBRA'?R:A);
      for(let i=0;i<n;i++)d.grupo(i*100/n,0,1/n).path('M10 0H44L88 50L44 100H10L54 50Z',B);
      break;
    }
    case 'B-VERTICE':
      g.caja(0,0,100,100,datos.azul?A:verdeBaliza,3);
      g.path('M45 10V88L3 49ZM55 10L97 49L55 88Z',B);break;
    case 'B-CONO':
      g.caja(0,g.h-13,100,13,Grafito,3);
      g.path('M43 0H57L91 185H9Z',naranjaCono);
      g.path('M36 40H64L70 70H30ZM25 100H75L82 140H18Z',B);break;
    case 'B-CILINDRO':
    case 'B-NIEVE': {
      const nieve=f.codigo==='B-NIEVE';
      g.caja(0,0,100,g.h,nieve?R:verdeBaliza,10);
      if(nieve)for(let y=0;y<8;y+=2)g.caja(0,g.h*(y+1)/8,100,g.h/8,B);
      else for(const y of [50,153])g.caja(0,y,100,48,B);
      break;
    }
    case 'B-BARRERA':
      g.caja(0,0,100,g.h,B);
      for(let i=0;i<5;i++)g.caja(20*i,0,10,g.h,R);
      break;
    case 'B-PANEL':
    case 'B-BORDE':
      d.caja(0,0,100,g.h,B);
      for(let i=0;i<4;i++)d.path('M0 '+i*110+'h0l100 60v50l-100 -60Z',f.codigo==='B-BORDE'?R:A);
      if(f.codigo==='B-BORDE')d.circulo(50,34,26,Y,7);
      break;
  }
  return g;
}
const Grafito='#283139';
