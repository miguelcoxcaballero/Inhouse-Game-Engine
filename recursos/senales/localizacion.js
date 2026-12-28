import {A,B,N,R,M,V,Y,O,flecha,recuadro} from './trazo.js';
import {caja,bus,extintor} from './pictogramas.js';
import {reglamento,separacion} from './reglamento.js';
import {marco,cajetin} from './orientacion.js';
import {salida} from './emergencia.js';
import {distancia} from './paneles.js';

// Cajetines. El color de la red se conserva en sus hitos y paneles asociados.
const redes={
  '400':['E-90',V,B], '410':['A-30',A,B], '410a':['AP-6',A,B],
  '420':['N-401',R,B], '430':['EX-100',O,N], '440':['ZA-320',M,B], '450':['CC-30',Y,N]
};

function escudo(g,x,y,w,t=B) {
  const d=caja(g,x,y,w);
  d.path('M34 14L21 5L30 26H70L79 5L66 14L50 4ZM24 31H76V66Q76 87 50 96Q24 87 24 65ZM30 37V60H47V37ZM53 37V60H70V37ZM30 66Q32 82 47 86V66ZM53 66V86Q68 82 70 66Z',t);
  d.linea('M12 33V86M6 38H18M6 82H18M88 33V86M82 38H94M82 82H94',6,t);
  d.circulo(50,62,7,t);
}

function poblado(g,n,d){
  const texto=d.poblado??d.nombre??'PUERTO LOPE',h=g.h;
  if(n===500) {
    marco(g,0,0,100,h*.57,B,N,1.3);
    marco(g,0,h*.57,100,h*.43,B,R,1.4);
    g.path('M18 22V12L22 7L27 12V17L30 14V8L33 2L36 8V13L43 17L48 14L52 9L62 13V18L70 15L78 18V22Z');
    for(let i=0;i<9;i++)g.caja(22+i*6,18,2,2,B);
    const a=reglamento('R-301',{v:d.velocidad??40});
    caja(g,69,9,15).piezas.push(...a.piezas);
    g.texto(texto,50,h*.78,11,N,89);
  }else if(n===510){
    recuadro(g,B,N,6,1.6);
    g.path('M4 26L84 1.6H94L97 3L17 26Z',R);
    g.texto(texto,50,h/2,12,N,89);
  } else {
    recuadro(g,M,B,5,1.2);
    marco(g,1,1,98,h-2,M,B,.8,4);
    g.texto(d.accidente??'puerto de',50,h*.31,6.8,B,60);
    g.texto(d.nombre??'Navacerrada 1700 m',50,h*.69,10,B,88);
  }
}

function tunel(g,n,d) {
  const azul=n%2===1,f=azul?A:B,t=azul?B:N,y=g.h*.31;
  marco(g,0,0,100,y,f,t,1.6);
  marco(g,0,y,100,g.h-y,f,t,1.6);
  g.texto('TÚNEL DE '+(d.nombre??(azul?'BOADILLA':'VIELHA')),50,y/2,10,t,91);
  if(n<532){
    g.texto('L.  '+distancia(d.longitud??(azul?1250:5240)),50,32,9.5,t,80);
    for(let i=0;i<5;i++){
      const x=12+i*19;
      g.caja(x-6,40,12,12,i===0?N:B);
      if(!i)salida(g,x,46,8,10);
      if(i===1)extintor(g,x,46,9,10,N);
      if(i===2){g.circulo(x,46,5,N);g.linea('M'+x+' 42v8m-4 -4h8',1,B);}
      if(i===3)g.texto('SOS',x,46,4,N,11);
      if(i===4)g.texto('FM',x,46,5,N,10);
      g.texto([400,800,250,200,''][i]+(i<4?' m':''),x,57,4.7,t,15);
    }
  }else {
    const v=reglamento('R-301',{v:d.velocidad??(azul?100:80)});
    caja(g,29,44,31).piezas.push(...v.piezas);
    g.circulo(70,44,15.5,B);separacion(caja(g,70,44,31),d.separacion??70);
  }
}

function territorio(g,n,d){
  const h=g.h,verde='#00801c';
  const base=(y,h)=>{
    marco(g,0,y,100,h,verde,B,1,5);
    marco(g,1,y+1,98,h-2,verde,B,1,4);
  };
  if(n===551){
    base(0,h);
    g.caja(8,12,26,26,B);
    g.path('M8 12H34V18L28 16L26 21L18 17L12 20L8 16Z',M);
    g.path('M8 25L14 20L29 32L34 21V38H8Z',V);
    g.path('M12 38L23 33L15 25L23 21L18 17L27 22L20 26L30 33L24 38Z',A);
    ['Demarcación','hidrográfica','del '+(d.cuenca??'Duero')].forEach((a,i)=>g.texto(a,65,13+12*i,9.5,B,52));
    return;
  }
  const doble=n===560,h1=doble?h/2:h;
  base(0,h1);
  if(n===540){
    g.texto('PROVINCIA DE',50,h*.32,9,B,87);
    g.texto(d.provincia??'LUGO',50,h*.69,11,B,88);
  } else {
    escudo(g,11,h1*.5,13);
    g.texto('COMUNIDAD DE',57,h1*.32,9,B,76);
    g.texto(d.comunidad??(doble?'ANDALUCÍA':'CANTABRIA'),57,h1*.69,11,B,77);
    if(doble){
      base(h1,h1);
      g.texto('PROVINCIA DE',50,h1*1.32,10,B,88);
      g.texto(d.provincia??'ALMERÍA',50,h1*1.70,12,B,87);
    }
  }
}

function institucional(g,n,d) {
  const f=n===562?A:B,t=n===562?B:N,h=g.h;
  marco(g,0,0,100,h*.43,f,t);
  marco(g,0,h*.43,100,h*.57,f,t);
  escudo(g,9,h*.22,10,t);
  g.texto('Red de Carreteras del Estado',55,h*.22,5.4,t,78);
  if(n===561){
    g.texto('Carretera',32,h*.72,9,t,44);
    cajetin(g,d.ruta??'N-220',72,h*.72,26,9);
  } else {
    marco(g,37,h*.49,26,9,A,B,.7,1);
    g.texto(d.ruta??'A-23',50,h*.57,8,B,24);
    g.texto(d.nombre??'Autovía Mudéjar',50,h*.82,8.5,B,89);
  }
}

function kilometro(g,n,l,d) {
  const internacional=n===571||n===573,aut=n<=571;
  const [nom,f,t]=redes[aut?l?'410a':'410':d.red??'420']??redes['420'];
  const ruta=d.ruta??(aut?l?'AP-7':internacional?'A-3':'A-67':internacional?'N-122':'N-204');
  const h=g.h,y=internacional?h*.25:0;
  if(internacional) {
    marco(g,0,0,100,y,V,B,3,7);
    g.texto(d.europea??(aut?'E-90':'E-82'),50,y/2,y*.85,B,88);
  }
  const a=g.grupo(0,y,1,(h-y)/100);
  if(aut){
    marco(a,0,0,100,30,A,B,2.4,6);
    marco(a,0,30,100,70,A,B,2.4,6);
  } else {
    a.caja(0,0,100,100,f,6);a.caja(4,30,92,66,B,4);
  }
  a.texto(d.red&&!d.ruta?nom:ruta,50,16,24,t,89);
  a.texto('km',50,45,19,aut?B:N,69);
  a.texto(d.km??(aut?l?225:144:43),50,73,36,aut?B:N,86);
}

function miriametrico(g,n,l,d){
  const red=n===575?(d.red??'430'):['420','410','410a','420','410','410a'][' abcde'.indexOf(l||' ')];
  const [ruta,f,t]=redes[red]??redes['430'];
  g.path('M0 26.75L100 0V'+g.h+'H0Z',f);
  if(l&&'cde'.includes(l)){
    marco(g,2,29,96,35,V,B,1.6,4);
    g.texto(d.europea??'E-90',50,46,30,B,87);
  }
  g.texto(d.ruta??ruta,50,90,35,t,93);
  g.texto('km',50,132,27,t,85);
  g.texto(d.km??(n===575?10:270),50,170,47,t,86);
  if(n!==575) {
    escudo(g,50,257,64,t);
    ['Red de','Carreteras','del Estado'].forEach((s,i)=>g.texto(s,50,312+i*16,13,t,80));
  }
}

function confirmacion(g,d) {
  recuadro(g,B,N,6,1.6);
  cajetin(g,d.ruta??'N-420',50,11,33,11);
  for(const [i,lugar] of ['ALCAÑIZ','TERUEL'].entries()){
    const y=25+15*i;
    g.texto(d.destinos?.[i]??lugar,36,y,11+i*2,N,60);
    g.texto(d.km?.[i]??[13,157][i],82,y,11+i*2,N,23);
  }
}

function urbana(g,n,d){
  const [f,t,tipo,nombre]={
    700:[V,B,'calle','Sierpes'],710:[Y,N,'estación de','Chamartín'],
    720:[O,N,'estadio','Las Gaunas'],730:[M,B,'castillo de','Mirabel'],
    740:[B,N,'teatro','Campoamor'],750:[B,N,'','zona industrial'],770:[B,N,'','TOLEDO']
  }[n];
  recuadro(g,f,t,2.5,1.2);
  const sentido=d.sentido??(n===720?'recto':[710,730,770].includes(n)?'izquierda':'derecha');
  const izq=sentido==='izquierda',x=izq?62:34;
  flecha(g,izq?10:90,10,13,13,izq?-90:sentido==='recto'?0:90,t);
  if(tipo)g.texto(d.tipo??tipo,x,5.8,5.8,t,55);
  g.texto(d.nombre??nombre,x,tipo?13.5:10,8.2,t,57);
  const xx=izq?24:75;
  if(n===770)cajetin(g,d.ruta??'N-401',xx,10,19,7);
  else if(n!==700){
    const a=caja(g,xx,10,13);
    a.caja(0,0,100,100,B);
    if(n===710)bus(a,50,50,70,85,N,B,true);
    if(n===720){
      a.circulo(50,50,42,N,6);a.path('M50 29L69 43L62 65H38L31 43Z');
      for(let i=0;i<5;i++)a.grupo(50,50,1,1,72*i).linea('M0 -21V-37M-8 -38H8',5);
    }
    if(n===730)a.path('M8 88V17H16V28H24V17H33V51H45V35H59V51H68V17H77V28H85V17H93V88H62V76A12 12 0 0 0 38 76V88Z');
    if(n===740){
      a.path('M15 22Q50 9 85 22L80 60Q50 110 20 60ZM25 36L41 40V48L25 44ZM75 36L59 40V48L75 44ZM32 57Q50 70 68 57Q50 87 32 57Z');
    }
    if(n===750)a.path('M8 83V19H20V50L40 35V50L66 35V50L89 35V83ZM25 69H34V60H25ZM45 69H54V60H45ZM66 69H75V60H66Z');
  }
}

export function localizacion(g,n,l,d) {
  if(n<500){
    const [ruta,f,t]=redes[n+l];
    g.caja(0,0,100,g.h,f);g.texto(d.ruta??ruta,50,g.h*.5,g.h*.89,t,93);
  } else if(n<=520)poblado(g,n,d);
  else if(n<540)tunel(g,n,d);
  else if(n<=560)territorio(g,n,d);
  else if(n<570)institucional(g,n,d);
  else if(n<574)kilometro(g,n,l,d);
  else if(n<580)miriametrico(g,n,l,d);
  else if(n===600)confirmacion(g,d);
  else if(n>=700)urbana(g,n,d);
  else throw new RangeError('Señal de localización sin trazar: S-'+n+l);
}
