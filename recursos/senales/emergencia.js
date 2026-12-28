import {A,B,N,R,V,Y,recuadro,flecha} from './trazo.js';
import {caja,extintor,telefono} from './pictogramas.js';
import {reglamento} from './reglamento.js';
import {distancia} from './paneles.js';

export function salida(g,x,y,w,h,t=B) {
  const d=caja(g,x,y,w,h);
  d.grupo(52,10,h/w,1).circulo(0,0,9,t);
  d.linea('M12 47L22 27H49L67 45H85M47 29L34 56L26 72H6M35 55L47 69L58 95',11,t);
}

function incendio(g) {
  recuadro(g,B,R,9,8);
  g.path('M48 91L45 44Q31 55 24 45C9 46 12 23 25 25Q30 11 50 24Q80 13 83 32Q84 43 70 42Q62 55 53 43L54 89Z');
  g.linea('M49 85L48 56L33 38M49 68L64 42',3);
  g.path('M71 121Q61 112 39 113Q20 114 19 95L25 90Q24 103 34 100Q26 94 32 80Q34 89 42 91Q45 74 40 66Q57 81 57 89Q65 88 60 76Q79 92 74 98Q82 96 76 81C93 97 85 120 71 121Z',R);
  g.linea('M19 93L72 119',8,B);g.linea('M19 93L72 119',4);
  g.texto('PELIGRO DE INCENDIO',50,130,6.6,N,81);
}

function pais(g,n,datos) {
  const h=n===930?g.h*.80:g.h;
  g.caja(0,0,100,g.h,N,2);
  g.caja(1,1,98,g.h-2,B,1);
  g.caja(2,2,96,h-3,A);
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12;
    g.grupo(50+35*Math.cos(a),h/2+34*h/100*Math.sin(a),.9).path('M0 -5L1 -1H5L2 1L3 5L0 2L-3 5L-2 1L-5 -1H-1Z',Y);
  }
  g.texto(datos.pais??(n===920?'ESPAÑA':'PORTUGAL'),50,h/2,n===920?12:10,B,56);
  if(n===930)g.texto(distancia(datos.distancia??'1 km'),50,g.h*.9,13);
}

function limites(g,datos) {
  recuadro(g);
  for(const [i,v] of [30,50,90,120].entries()){
    const y=17.5+35*i;
    if(i>0)g.caja(1,y-17.5,98,1.8,B);
    if(i<2){
      for(const x of (i===0?[18,45]:[18])){
        const d=caja(g,x,y,23,23);
        d.caja(0,0,100,100,B,4);
        d.path('M5 80V43L19 28L32 44V58L42 52V26L51 7L58 26V56L72 43L81 53V36L94 51V80Z');
        d.caja(7,84,86,8);
      }
    }else if(i===2){
      g.path('M8 99L15 76H23L30 99Z',B);
      g.linea('M19 79V84M19 88V96',1.8,A);
    }else {
      g.path('M7 134L15 112H17L15 134ZM19 134L18 112H20L28 134ZM37 134L45 112H46L40 134ZM49 134L48 112H49L57 134Z',B);
      g.caja(9,120,18,1.8,B);g.caja(46,114,1,20,B);
    }
    const a=reglamento('R-301',{v:datos.velocidades?.[i]??v});
    caja(g,81,y,25).piezas.push(...a.piezas);
  }
}

function emergencia(g,n,l,datos) {
  const izquierda=l==='b';
  if(n===990){
    const d=izquierda?g.grupo(100,0,-1,1):g;
    d.path('M7 0H69L100 30L69 60H7Q0 60 0 53V7Q0 0 7 0Z',V);
    salida(d,17,22,23,30);flecha(d,44,22,15,29,90,B);
    d.caja(64,8,13,43,B);
    g.texto(distancia(datos.distancia??100),izquierda?66:34,48,17,B,54);
  } else {
    recuadro(g,V,B,8,4);
    const d=izquierda?g.grupo(100,0,-1,1):g;
    salida(d,34,52,48,72);
    d.caja(69,13,23,74,B);
    if(l)flecha(d,80,50,17,20,90,V);
  }
}

export function auxiliares(g,n,l,datos) {
  switch(n){
    case 900:incendio(g);break;
    case 910:recuadro(g,B,A,3,7);extintor(g,54,50,56,71);break;
    case 920:case 930:pais(g,n,datos);break;
    case 940:limites(g,datos);break;
    case 950:
      recuadro(g);
      g.caja(16,16,68,68,B);
      g.texto(datos.emisora??'Radio',50,35,25,N,59,500);g.texto('RDS',50,64,25,N,58,500);
      g.texto(datos.frecuencia??'94,6',50,116,31,B,84);break;
    case 960:case 970:{
      recuadro(g,B,A,4,6);
      const q=n===960?g:g.grupo(33,0,.667);
      telefono(q.grupo(98,98,-1,-1),47,52,80,73);
      q.texto('S.O.S.',34,80,14,N,43);
      if(n===970)extintor(g,25,32,31,45);
      break;
    }
    case 980:case 990:emergencia(g,n,l,datos);break;
    default:throw new RangeError('Señal auxiliar sin trazar: S-'+n+l);
  }
}
