import {A,B,N,R,Y,G,recuadro} from './trazo.js';
import {camion,perfil,bice,caja} from './pictogramas.js';
import {stop,separacion} from './reglamento.js';

function control(g,l,datos) {
  const azul=l==='b'||l==='f',aereo=l==='g',t=azul?B:N,f=azul?A:aereo?Y:B;
  recuadro(g,f,t,6,1.5);
  if(azul){
    g.caja(1,1,98,g.h-2,A,5);
    g.caja(2,2,96,g.h-4,B,4);
    g.caja(3,3,94,g.h-6,A,3);
  }
  const d=g.grupo(0,0,1,g.h/68);
  const x=l==='a'||l==='b'?24:41;
  if(l==='c') {
    d.caja(10,6,21,56,N,6);d.caja(11,7,19,54,B,5);
    for(let i=0;i<3;i++){d.circulo(20.5,17+i*17,7.2);d.circulo(20.5,17+i*17,6,i===0?R:B);}
  } else if(l==='d')stop(caja(d,22,34,36));
  else if(l==='e'||l==='f'){
    d.circulo(22,34,17,B);separacion(caja(d,22,34,34),datos.separacion??70);
  } else if(aereo) {
    d.path('M7 16L13 19H22L26 13H35Q45 13 44 24H30L26 21H13L9 25L5 16ZM33 16V21H41L37 16Z');
    d.linea('M12 12H40M28 9V16M28 26H43M34 22V26M8 16L6 10',1.8);
    d.caja(16,43,17,5);d.caja(20,47,9,7);
    d.linea('M14 42V45H36V42M7 41H21M29 41H43M20 46L17 56M29 46L32 56',2);
    d.circulo(25,51,2,B);
    for(const j of [13,37])d.circulo(j,45,2);
  }
  const o=d.grupo(x,34,x===24?.82:.70,1);
  if(x===24||aereo)o.circulo(aereo?6:0,0,5.5,t);
  for(let i=0;i<4;i++) {
    const s=6+5*i;
    o.linea('M'+(s+4)+' '+(-s)+'q'+s+' '+s+' 0 '+(s*2),1.85,t);
  }
  const p=d.grupo(x===24?58:70,0,x===24?1:.85,1);
  perfil(p,8,17,25,11,t,f);camion(p,11,34,30,13,t,f);
  bice(p,7,51,25,18,t,true,true);
}

function distanciaMinima(g,l) {
  const tunel=l==='b'||l==='d',niebla=l==='e',azul=l>='c',t=azul?B:N,f=azul?A:B;
  const h=g.h,y=tunel?32:34;
  g.caja(0,0,100,h,B,5);
  for(const [a,b] of [[0,y],[y,h-y]]) {
    g.caja(0,a,100,b,t,5);g.caja(1.7,a+1.7,96.6,b-3.4,f,3.3);
    if(azul)g.caja(2,a+2,96,b-4,A,3);
  }
  if(niebla){
    g.texto('PRECAUCIÓN',50,11,9,t,85);g.texto('CON NIEBLA',50,23,9,t,85);
  } else ['PRECAUCIÓN','COLISIONES','POR ALCANCES'].forEach((v,i)=>g.texto(v,50,7.9+i*8.6,7.6,t,85));
  g.texto('distancia mínima',50,y+11,9.3,t,88);g.texto('entre vehículos',50,y+22,9.3,t,88);
  const fila=(cy,pesados)=>{
    const a=pesados?camion:perfil,b=pesados?22:24;
    g.caja(7,cy-12,86,24,t,1);g.caja(8,cy-11,84,22,f,1);
    a(g.grupo(100,0,-1,1),81,cy,b,pesados?13:10,t,f);a(g,81,cy,b,pesados?13:10,t,f);
    if(niebla)for(const x of [40,58]){
      g.caja(x,cy-5,6,10,Y);g.caja(x+1,cy-4,4,8,N);
      g.circulo(x+3,cy,1.8,R);
    }else{
      const k=pesados?3:2;
      for(let i=0;i<k;i++)g.grupo(50+(i-(k-1)/2)*(pesados?12:19),cy)
        .path('M6 -3L-6 0L6 3L-1 0Z',t);
    }
  };
  fila(y+44,false);
  if(tunel)fila(y+70,true);
}

function alcance(g) {
  recuadro(g,Y,N,5,1.3);
  g.texto('ATENCIÓN',50,12,10,R,80);
  const d=g.grupo(50,53,1,1,-7);
  d.path('M-42 2H42V9L-42 2Z');
  perfil(d.grupo(0,0,-1,1),24,-4,20,8,A,Y);perfil(d.grupo(0,0,-1,1),1,-4,20,8,A,Y);
  camion(d.grupo(40,0,-1,1),15,-8,29,14,A,Y);
  for(const [x,y,v,w] of [[23,32,'120',26],[76,27,'40',19]]){
    g.grupo(x,y).path('M-4 5L-7 12L4 5Z',G);
    g.caja(x-w/2,y-6,w,12,'#e6dcc5',4);
    g.texto(v,x,y,9,N,w-4);
  }
}

export function avisos(g,n,l,datos) {
  if(n===991)control(g,l,datos);
  else if(n===992)distanciaMinima(g,l);
  else if(n===993)alcance(g);
  else throw new RangeError('Aviso sin trazar: S-'+n+l);
}
