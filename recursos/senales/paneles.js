import {N,B,recuadro,flecha} from './trazo.js';
import {camion,coche,perfil,bice,patinete,nieve,peaton} from './pictogramas.js';
import {autobus} from './generales.js';

export function distancia(d,unidad='m') {
  return typeof d==='number'?d+' '+unidad:d;
}

function prioridad(g,n) {
  const d=n===852||n===853?g.grupo(100,0,-1,1):g;
  d.caja(50,14,5,21);
  if(n===850||n===853)d.linea('M50 86V58Q50 52 45 47L22 24',17,N,'butt');
  else d.linea('M50 86V66Q50 50 66 50H86',17,N,'butt');
  if(n>=852)d.caja(n===853?67:13,46,20,5);
}

function vehiculos(g,l) {
  const y=g.h/2;
  switch(l) {
    case 'a':camion(g,50,y,56,24);break;
    case 'b':
      g.caja(18,12,20,13);g.caja(45,17,37,8);g.caja(22,25,60,2);
      for(const x of [27,51,74])g.circulo(x,29,4);
      g.caja(19,33,63,1);break;
    case 'c':autobus(g,50,y,66,29);break;
    case 'd':bice(g,50,y,55,43);break;
    case 'e':patinete(g,50,y,41,33);break;
    case 'f':patinete(g,26,y,29,26);bice(g,65,y,44,32);break;
  }
}

function meteorologia(g,l) {
  if(l==='a'){
    g.caja(2.6,2.6,94.8,g.h-5.2,N,2.4);
    for(const x of [31,69])nieve(g,x,g.h/2,13,B);
  } else if(l==='b') {
    g.path('M45 3H95Q97 3 97 6V31Q93 30 88 25Q80 31 69 22Q59 23 54 15Q43 15 45 3Z');
    for(let i=0;i<5;i++)for(let j=0;j<4;j++) {
      const x=35+i*6-j*7,y=10+j*7+i%2*2;
      if(x<44||y>19)g.linea('M'+x+' '+y+'l-3.8 3.2',1.25);
    }
  } else {
    perfil(g,60,28,37,22);
    g.path('M21 34L38 4H46L54 36Z',B);
    for(let i=0;i<10;i++)g.caja(38-i*2.15,5+i*3.47,12+i*2.6,1.8);
  }
}

export function paneles(g,n,l,datos) {
  recuadro(g,B,N,4.7,2.2);
  const y=g.h/2,m=datos.distancia;
  if(n===800)g.texto(distancia(m??1000),50,y,21,N,84);
  else if(n===810) {
    g.texto(distancia(m??800),50,y,18,N,61);
    for(const x of [11,89])flecha(g,x,y,10,16);
  } else if(n===820||n===821){
    g.texto(distancia(m??10),50,14,18,N,85);
    flecha(g,50,31,12,39,n===820?90:-90);
  } else if(n===830) {
    g.caja(49,2,2,g.h-4,N);
    g.texto(distancia(datos.izquierda??10),25,14,14,N,40);
    g.texto(distancia(datos.derecha??25),75,14,14,N,40);
    flecha(g,25,31,12,33,-90);flecha(g,75,31,12,33,90);
  } else if(n===840)g.texto('STOP '+distancia(m??150),50,y,14,N,83);
  else if(n>=850&&n<=853)prioridad(g,n);
  else if(n===860) {
    const lineas=String(datos.texto??'').split('\n').slice(0,4);
    const alto=46/lineas.length;
    lineas.forEach((s,i)=>g.texto(s,50,y+(i-(lineas.length-1)/2)*alto,Math.min(17,alto*.86),N,87));
  } else if(n===870)flecha(g,50,y,34,41,l==='a'?57:-57);
  else if(n===880)vehiculos(g,l);
  else if(n===890)meteorologia(g,l);
  else if(n===891){
    coche(g,24,y,29,21);
    g.texto(distancia(m??'1,5 m'),58,16,10,N,28);
    g.path('M41 25L47 22V24H65V22L71 25L65 28V26H47V28Z');
    for(const x of [78,88]){
      g.circulo(x,13,2.5);
      g.grupo(x,24,1,1.5).circulo(0,0,3.5,N,1.35);
      g.linea('M'+x+' 16v15m-4 -9l1 -5h6l1 5',1.9);
    }
  } else if(n===892){
    g.caja(33,6,32,2);g.caja(48,6,3,14);
    const d=g.grupo(50,y,1,1,23);
    d.caja(-19,-7,29,14);d.caja(11,-5,4,10);d.caja(16,-6,4,12);
  } else throw new RangeError('Panel sin trazar: S-'+n+l);
}
