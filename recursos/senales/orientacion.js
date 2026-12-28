// Señalización sobre fondo blanco, cajetines y flechas. No se construyen
// carteles azules de destino, postes de pórtico ni estructuras sobre la calzada.
import {Trazo,A,B,N,R,V,flecha,recuadro} from './trazo.js';
import {bice,caja} from './pictogramas.js';
import {servicios} from './servicios.js';
import {distancia} from './paneles.js';

export function marco(g,x,y,w,h,f=B,t=N,borde=1.5,r=4){
  g.caja(x,y,w,h,t,r);
  g.caja(x+borde,y+borde,w-borde*2,h-borde*2,f,Math.max(0,r-borde));
}

export function cajetin(g,texto,x,y,w,h,f=R,t=B) {
  g.caja(x-w/2,y-h/2,w,h,f,h*.04);
  g.texto(texto,x,y,h*.92,t,w*.94);
}

function ejemplo(d,i,ejemplo){
  return d.destinos?.[i]??(i===0?d.destino:null)??ejemplo;
}

function glorieta(g,n,d){
  const [a,b,c]=[ejemplo(d,0,'ALMANSA'),ejemplo(d,1,'HELLÍN'),ejemplo(d,2,'REQUENA')];
  recuadro(g,B,N,5,1.3);
  g.texto(a,50,10,7.8,N,78);
  const x=50,y=39;
  flecha(g,x,22,9,13);
  if(n===200){
    g.linea('M50 63V50A12 12 0 1 0 41 47',4.5,N,'butt');
    flecha(g,30,y,9,13,-90);flecha(g,70,y,9,13,90);
  } else if(n===201||n===202){
    const q=g.grupo(x,y,1,1,n===201?0:90);
    q.caja(-1.85,-19,3.7,38);q.path('M-3 -13A13 13 0 0 0 -3 13ZM3 -13A13 13 0 0 1 3 13Z');
    flecha(g,30,y,10,13,-90);flecha(g,70,y,10,13,90);
  }else{
    g.linea('M46 63V54Q43 48 38 47A12 12 0 1 1 60 46L54 54V63M53 62V51L58 45A9 9 0 1 0 42 46L49 52V63',2);
    flecha(g,68,y,8,14,90);flecha(g,31,y,8,14,-90);
    g.texto('vía de',83,y-4,5,N,20);g.texto('servicio',83,y+3,5,N,20);
  }
  cajetin(g,d.rutas?.[0]??'N-301',19,55,26,8);
  cajetin(g,d.rutas?.[1]??'N-330',81,55,26,8);
  g.texto(b,19,65,6.6,N,31);g.texto(c,81,65,6.6,N,31);
}

export function icono(g,codigo,x,y,w) {
  const d=new Trazo(100,150);
  servicios(d,codigo,'',{});
  const a=caja(g,x,y,w);
  // Solo el cuadrado blanco interior de las señales de servicio.
  a.caja(0,0,100,100,B);
  a.grupo(-25,-25,1.5).piezas.push(...d.piezas.slice(3));
}

function salida(g,x,y,w) {
  caja(g,x,y,w,w*.77).path('M1 95L19 5H31L27 95ZM33 95L36 5H48L51 31L68 16L61 8L96 5L94 39L86 32L59 58L66 95Z');
}

function direccion(g,n,d) {
  const izquierda=d.sentido==='izquierda',alto=g.h;
  const a=izquierda?g.grupo(100,0,-1,1):g;
  const xf=x=>izquierda?100-x:x;
  a.grupo(0,0,1,alto/100).path('M0 0H88L100 50L88 100H0Z');
  a.grupo(0,0,1,alto/100).path('M1.3 6H87.5L98.1 50L87.5 94H1.3Z',B);
  const y=alto/2;
  if(n===300){
    cajetin(g,d.ruta??'N-435',xf(16),y,25,8);
    g.texto(ejemplo(d,0,'HUELVA'),xf(48),y,9,N,35);
    g.texto(d.km??104,xf(76),y,10,N,16);
  }else if(n===320||n===322){
    if(n===320){
      g.grupo(xf(13),y,.7).path('M-10 6H10V9H-10ZM-3 5L0 -2L2 5ZM-10 0Q-5 -14 10 -7L9 -4Z');
    }else{
      g.caja(xf(13)-6,y-6,12,12,d.senda?V:A);
      bice(g,xf(13),y,11,8,B);
    }
    g.texto(ejemplo(d,0,n===320?'playa':'vía ciclista'),xf(46),y,9.5,N,43);
    g.texto(d.km??(n===320?3:'0,2'),xf(79),y,9,N,12);
  } else if(n===341) {
    salida(g,xf(23),y,21);g.texto(d.salida??22,xf(60),y,18,N,42);
  } else if(n===344||n===380){
    if(n===380){g.texto('S',xf(12),alto*.3,9);g.texto(ejemplo(d,0,'Penedès'),xf(41),alto*.3,9,N,43);}
    const w=n===344?13:8;
    for(const [i,num] of [105,103,110,111].entries())icono(g,num,xf(14+i*18),n===344?y:alto*.73,w);
  }
}

function destinos(g,n,l,d) {
  const previa=n<300,doble=l==='a',sobre=n===230||n===350||n===352;
  const h=g.h,y=previa||n===352?h*.26:0;
  g.caja(0,0,100,h,B,4);
  if(y){
    marco(g,n===352?0:23,0,n===352?100:54,y);
    if(n!==352)g.texto(distancia(d.distancia??(sobre?1000:500)),50,y/2,y*.76,N,45);
    else {salida(g,21,y/2,y*.95);g.texto(d.salida??249,76,y/2,y*.8,N,35);}
  }
  const alto=(h-y)/(doble?2:1);
  for(let i=0;i<(doble?2:1);i++){
    const cy=y+alto*(i+.5),recto=doble&&i===0;
    marco(g,0,cy-alto/2,100,alto);
    const x=recto?19:83;
    flecha(g,x,cy,alto*.34,alto*.50,recto?(sobre?180:0):sobre?135:doble?45:90);
    const lugar=ejemplo(d,i,recto?'RIBADESELLA':n===352?'ATAQUINES':sobre?'BESALÚ':doble?'CANGAS DE ONÍS':'HARO');
    const cx=recto?59:39;
    if(sobre||n===352)g.texto(lugar,cx,cy,Math.min(14,alto*.41),N,60);
    else {
      cajetin(g,d.rutas?.[i]??d.ruta??(recto?'N-634':'N-126'),cx,cy-alto*.20,32,alto*.29);
      g.texto(lugar,cx,cy+alto*.17,Math.min(13,alto*.35),N,63);
    }
  }
}

function serviciosSalida(g,n,d){
  const previo=n<300,detalle=n===261||n===376||n===378||n===379;
  const altura=g.h,inicio=previo||n===378?altura*.2:0;
  g.caja(0,0,100,altura,B,3);
  if(inicio){
    marco(g,25,0,50,inicio);
    if(n===378){salida(g,35,inicio/2,inicio*.72);g.texto(d.salida??134,57,inicio/2,inicio*.72,N,25);}
    else g.texto(distancia(d.distancia??500),50,inicio/2,inicio*.76,N,42);
  }
  const h=(altura-inicio)*(detalle?.70:1);
  marco(g,0,inicio,100,h);
  const t=inicio+h*.27;
  if(n===379){marco(g,9,t-7,14,14);g.texto('S',16,t,13);}
  else icono(g,105,14,t,13);
  g.texto(ejemplo(d,0,n===379?'Penedès':n===267?'Romeral':n===377?'8 - 20 h':'1,5 km  ·  24 h'),48,t,9,N,50);
  if(n===267||n===261||n===379)g.texto(ejemplo(d,1,n===267?'La Cartuja':n===261?'Sta. Clara':'24 h'),43,inicio+h*.50,8,N,52);
  [103,111,110].forEach((num,i)=>icono(g,num,15+i*19,inicio+h*.76,Math.min(13,h*.33)));
  flecha(g,85,inicio+h*.49,12,18,45);
  if(detalle){
    const y=inicio+h;
    marco(g,0,y,100,altura-y);
    icono(g,105,14,(altura+y)/2,11);
    g.texto(d.siguiente??'10 km  ·  24 h',47,(altura+y)/2,8,N,49);
    flecha(g,85,(altura+y)/2,9,13);
  }
}

function itinerario(g,n,d) {
  if(n===245){
    const h=g.h;
    g.caja(0,0,100,h,B,4);marco(g,20,0,60,h*.2);
    g.texto(distancia(d.distancia??1500),50,h*.10,10,N,51);
    marco(g,0,h*.2,100,h*.8);
    ['BENIDORM','L’ALFÀS DEL PI','LA NUCIA','CALLOSA','POLOP','GUADALEST'].forEach((s,i)=>
      g.texto(ejemplo(d,i,s),37,h*(.30+i*.116),9,N,60));
    flecha(g,83,h*.6,14,19,45);
  } else if(n===250){
    recuadro(g);
    for(const x of [25,63])g.caja(x,1,13,g.h-2,B);
    for(const y of [14,44])g.caja(1,y,98,12,B);
    g.linea('M31 65V50H69V20H22',3.6,N,'butt');flecha(g,23,20,8,11,-90);
  } else {
    recuadro(g);
    const d2=g.grupo(0,0,1,g.h/100);
    d2.caja(40,2,2,96,B);
    for(const x of [12,30,51])flecha(d2,x,55,12,71,0,B);
    d2.linea('M68 90V65L86 42M52 72L68 50',5,B,'butt');
    flecha(d2,86,42,12,15,45,B);flecha(d2,67,51,12,15,45,B);
    for(const x of [21,57,79]) {
      marco(d2,x-13,x===79?18:5,26,12,A,B,.8,1);
      d2.texto(x===79?(d.ramal??'A-72'):(d.ruta??'A-30'),x,x===79?24:11,8,B,23);
    }
  }
}

export function orientacion(g,n,l,d) {
  if(n<=203)glorieta(g,n,d);
  else if([220,230,348,350,352].includes(n))destinos(g,n,l,d);
  else if([245,250,260].includes(n))itinerario(g,n,d);
  else if([261,267,376,377,378,379].includes(n))serviciosSalida(g,n,d);
  else if([300,320,322,341,344,380].includes(n))direccion(g,n,d);
  else throw new RangeError('Señal de orientación sin trazar: S-'+n+l);
}
