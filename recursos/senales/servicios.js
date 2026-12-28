import {A,B,N,R,V,recuadro} from './trazo.js';
import {caja,bus,nieve,peaton} from './pictogramas.js';
import {hospital} from './generales.js';

export function arbol(g,x,y,w,h,t=N) {
  caja(g,x,y,w,h).path('M44 100V75H2L25 48H9L32 27H21L50 0L79 27H68L91 48H75L98 75H56V100Z',t);
}
function tienda(g,x,y,w,h) {
  const d=caja(g,x,y,w,h);
  d.path('M48 13L41 4L44 1L51 10L58 1L61 4L54 13L97 95H100V100H0V95H4ZM36 95H65L51 67Z');
}

function caravana(g,x,y,w,h) {
  const d=caja(g,x,y,w,h);
  d.path('M1 70V21Q2 8 33 8Q79 7 79 25V68H98V81H94V73H1Z');
  d.caja(8,18,29,25,B,2);d.caja(55,18,14,44,B,2);
  d.grupo(35,73,1,w/h).circulo(0,0,12,B);
  d.grupo(35,73,1,w/h).circulo(0,0,10,N);
}

function surtidor(g,x,y,w,h,t=N,ev=false) {
  const d=caja(g,x,y,w,h);
  d.path('M22 98V91H29V4Q29 1 32 1H75Q78 1 78 4V91H86V98Z',t);
  if(ev){
    d.linea('M78 42Q92 42 92 27M85 22H99M88 14V22M96 14V22M89 26H95',4,t);
    d.texto('E',53,31,34,B,34);d.texto('V',53,68,34,B,34);
  } else {
    d.caja(37,13,33,23,B,2);
    d.linea('M30 50C18 62 26 81 13 81Q2 81 10 54L23 22M17 25L26 12M20 24L21 36',4,t);
  }
}

function hidran(g,x,y,w) {
  const d=caja(g,x,y,w);
  d.path('M10 92V87H27V83H60V30H45V34H35V26H58V12Q68 3 81 5V87H92V92Z');
  d.circulo(40,24,4,N);
  d.path('M40 39Q32 52 40 52Q48 52 40 39Z');
}

function herramienta(g,x,y,w,h) {
  const d=caja(g,x,y,w,h);
  d.path('M3 9H37V4H60V0H96V10H65V21H98V28H65V34H58V53H63V96Q51 105 39 96V53H43V34H35V29H8V23H36V17H3Z');
}

function cena(g) {
  g.grupo(48,50,1,1,-33).path('M-3 -3Q-7 -4 -7 -16Q-7 -30 0 -30Q7 -30 7 -16Q7 -4 3 -3L5 24Q4 29 0 29Q-4 29 -5 24Z');
  const d=g.grupo(52,50,1,1,33);
  d.path('M-5 24L-3 -5Q-10 -7 -7 -26H-5V-12H-2V-28H2V-12H5V-26H7Q10 -7 3 -5L5 24Q4 29 0 29Q-4 29 -5 24Z');
}

function paisaje(g) {
  g.circulo(65,32,8);g.circulo(74,38,7);g.circulo(57,38,7);g.circulo(66,39,9);
  g.path('M62 43H69V56L79 61H51L62 56Z');
  g.path('M18 45Q28 52 34 47L40 40L38 35L46 40L44 46L55 52L49 56L42 52L40 59L51 78L42 74L34 62L26 65L27 57L20 58Z');
  g.linea('M42 42L47 34M44 40L51 37M25 29L31 27L35 30Q37 25 43 23',2.4);
}

function parking(g,n) {
  g.caja(22,39,21,22,A);g.texto('P',32.5,50,23,B,16);
  g.texto('+',50,50,15);
  if(n===124)bus(g,67,50,22,25,N,B,true);
  else if(n===125){g.circulo(67,50,11,N,2);g.texto('M',67,50,16,N,15);}
  else bus(g,67,50,20,24);
}

function vaciado(g) {
  g.path('M19 48L27 32H42V30H24L27 23H78V56H19Z');
  g.path('M23 45L30 35H39V45Z',B);
  g.caja(47,30,7,23,B);g.caja(61,30,12,10,B);
  for(const x of [32,65]){g.circulo(x,55,7,B);g.circulo(x,55,5);}
  g.linea('M50 54V64M46 61L50 65L54 61M39 68H61V78H39ZM43 71L57 75M43 75L57 71',1.8);
}

// S-100…129 admiten distancia, horario o posición bajo el símbolo.
export function servicios(g,n,l,datos) {
  recuadro(g);
  if(n===101) {
    g.caja(1,1,98,23,N,4);g.caja(3,3,94,19,B,3);
    g.texto('ambulancia',50,12,15,R,84);
    g.caja(16.67,36,66.66,66.66,B);
    hospital(g,50,69,55);g.texto('S.O.S.',50,125,28,B,83);
    return;
  }
  if(n===123) {
    g.path('M47 22A37 37 0 0 0 47 93Z',V);
    g.path('M50 130V22A36 36 0 0 1 62 92V130ZM62 38V77Q90 57 62 38Z',B);
    g.circulo(28,92,4,B);
    g.path('M17 102L26 97H35L43 116H26V127H19L15 111H7V106H24V102Z',B);
    g.caja(29,120,14,10,B);g.caja(4,130,92,17,V);
    return;
  }
  if(n===129){
    g.path('M22 79V12H57A22 22 0 0 1 57 56H38V79ZM38 25V43H55A9 9 0 0 0 55 25Z',B);
    nieve(g,50,109,26,B);
    return;
  }
  g.caja(16.67,16.67,66.66,66.66,B);
  switch(n) {
    case 100:hospital(g,50,50,55);break;
    case 102:
      g.circulo(26,37,5);
      g.path('M21 45H31V71H21ZM35 32H45V40H52V47H45V71H35ZM49 47H59L63 57L70 36H81L69 71H58Z');
      break;
    case 103:herramienta(g,50,50,30,49);break;
    case 104:g.path('M51 24Q35 25 35 50Q35 75 51 76V61Q45 57 45 50Q45 43 51 39ZM54 24H61V39H54ZM54 61H61V76H54Z');break;
    case 105:
      if(l==='b'||l==='c'||l==='f'){
        g.texto('GLP',l==='c'?50:65,26,l==='c'?15:11,A,l==='c'?46:31);
        surtidor(g,l==='c'?50:37,l==='c'?57:43,l==='c'?58:40,l==='c'?44:31,A);
      }
      if(!l)surtidor(g,51,50,59,48);
      if(l==='b'||l==='d'||l==='f') {
        const x=l==='b'?58:l==='d'?39:52,y=l==='d'?40:l==='b'?59:51;
        g.caja(x-12,y-19,25,38,B);
        surtidor(g,x,y,43,35);
      }
      if(l==='e')surtidor(g,49,50,51,54,V,true);
      if(l==='d'||l==='f'){
        g.caja(47,41,27,40,B);surtidor(g,59,61,44,39,V,true);
      }
      break;
    case 106:
      g.caja(15,47,70,6,A);herramienta(g,50,32,19,24);surtidor(g,50,68,32,24);
      break;
    case 107:tienda(g,50,52,61,42);break;
    case 108:hidran(g,50,50,59);break;
    case 109:
      g.path('M32 43L66 34V27H75V74H66V65L32 58ZM26 41H31V59H26Z');
      g.linea('M27 33L23 42V72H63M35 41V36H41V43',2);
      for(let x=36;x<63;x+=5)g.linea('M'+x+' 39v22',.8,B);
      break;
    case 110:
      g.path('M23 61V39H27V54H72V39H76V63H72V58H27V63H23Z');
      g.circulo(32,46,4);g.caja(37,43,33,9,N,3);break;
    case 111:cena(g);break;
    case 112:
      g.path('M30 40H65Q64 61 47 61Q31 61 30 40ZM22 58H78Q77 66 66 66H34Q23 66 22 58Z');
      g.linea('M64 42H74Q73 52 63 52',3);break;
    case 113:caravana(g,50,52,58,40);break;
    case 114:arbol(g,42,49,30,48);g.caja(51,60,26,4);g.caja(62,64,5,9);break;
    case 115:
      for(const x of [39,63]) {
        peaton(g,x,50,28,47,N,12);
        g.caja(x+7,36,7,18,N,2);g.linea('M'+(x-10)+' 47l-7 23',2);
      }
      break;
    case 116:tienda(g,50,34,32,21);caravana(g,50,62,55,36);break;
    case 117:arbol(g,35,48,29,47);g.path('M47 56L63 38L80 56H75V71H67V57H57V71H51V56Z');break;
    case 118:
      g.circulo(58,31,5);
      g.path('M48 39H59L47 64Q46 69 55 65L54 69Q33 78 36 66L45 47L37 52L36 50Z');break;
    case 119:
      g.circulo(28,30,3,N,1.5);g.linea('M28 34V43Q28 51 34 51Q41 51 39 41L36 44',1.7);
      g.path('M24 64Q37 46 63 61L74 54V72L63 66Q37 81 24 64Z');g.circulo(33,62,1.6,B);break;
    case 120:paisaje(g);break;
    case 121:
      g.path('M24 37H76V42H72V66H76V69H24V66H28V42H24ZM33 66H39V55A3 3 0 0 0 33 55ZM42 66H58V55A8 8 0 0 0 42 55ZM61 66H67V55A3 3 0 0 0 61 55Z');break;
    case 122:g.texto(datos.servicio??'',50,50,20,N,60);break;
    case 124:case 125:case 126:parking(g,n);break;
    case 128:vaciado(g);break;
    default:throw new RangeError('Servicio sin trazar: S-'+n+l);
  }
  const leyenda=datos.leyenda??datos.distancia??(n===119?'COTO':'');
  if(leyenda)g.texto(leyenda,50,112,22,B,88);
}
