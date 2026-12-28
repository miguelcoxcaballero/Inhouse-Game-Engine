import {Trazo,N,B,R,Y,V,O,flecha,rotonda} from './trazo.js';

import {bus,caja,tranvia,coche,perfil,peaton,bice,nieve} from './pictogramas.js';

export const cruce = 'M0 4L12 0L50 19.5L88 0L100 4L96.5 16L70 30L96.5 44L100 56L88 60L50 40.5L12 60L0 56L3.5 44L30 30L3.5 16Z';
export const doble = 'M0 87.6L3.5 75.6L50 51.8L96.5 75.6L100 87.6L88 91.6L50 72.3L12 91.6Z';

function aspa(multiple,fondo) {
  const d=new Trazo(100,multiple?91.6:60.11);
  d.path(cruce,R);
  d.path('M5.7 7L11.5 5L50 25L88.5 5L94.3 7L92.5 13L60 30L92.5 47L94.3 53L88.5 55L50 35L11.5 55L5.7 53L7.5 47L40 30L7.5 13Z',fondo);
  if(multiple) {
    d.path(doble,R);
    d.path('M5.7 84.6L7.5 78.6L50 56.9L92.5 78.6L94.3 84.6L88.5 86.6L50 66.8L11.5 86.6Z',fondo);
  }
  return d;
}

function aproximacion(n,letra,fondo) {
  const g=new Trazo(100,475);
  g.path('M0 475V10Q0 0 10 0H90Q100 0 100 10V475Z',fondo);
  const a=n===10?g.grupo(100,0,-1,1):g;
  for(let i=0;i<3-'abc'.indexOf(letra);i++)a.path('M100 '+(40+80*i)+'v40L0 '+(137.74+80*i)+'v-40Z',R);
  return g;
}

export function paso(g,y=62) {
  for(let i=-3;i<=3;i++) {
    const x=50+i*6;
    g.path('M'+(x-1.6)+' '+y+'h3.2l'+(i*.9+.6)+' 11h-4.4Z');
  }
}

// La base y el vértice corresponden al lado nominal antes de redondear las esquinas.
export function triangulo(g, fondo=B, invertido=false) {
  const d=invertido ? g.grupo(0,86.603,1,-1) : g;
  d.path('M45.51 7.778A5.185 5.185 0 0 1 54.49 7.778L95.508 78.825A5.185 5.185 0 0 1 91.019 86.603H8.981A5.185 5.185 0 0 1 4.492 78.825Z',R);
  d.path('M50 15.556L86.53 78.825H13.47Z',fondo);
}
export function peligro(c,datos={},fondo=B) {
  const n=parseInt(c.slice(2)),v=c.at(-1);
  if(n===11)return aspa(v==='a',fondo);
  if(n===9||n===10)return aproximacion(n,v,fondo);
  const placa = new Trazo(100,86.603);
  triangulo(placa,c==='P-18'?Y:fondo);
  const k=[14,17,18,19,20,21,23,24,29].includes(n) ? .88 : 1;
  const g=k===1 ? placa : placa.grupo(50*(1-k),62*(1-k),k);
  switch(n) {
    case 1: {
      g.path('M43 74V39L50 32L57 39V74L50 67Z');
      const d='bd'.includes(v)?g.grupo(100,0,-1,1):g;
      if(c==='P-1') d.caja(34,49,32,6);
      if(v==='a'||v==='b') d.caja(56,49,11,6);
      if(v==='c'||v==='d') d.path('M56 46L67 57L63 61L56 54Z');
      if(v==='e'){d.caja(56,44,9,6);d.caja(33,57,11,6);}
      break;
    }
    case 2: g.grupo(14,18,.72).path('M32 44L38 38L50 50L62 38L68 44L56 56L68 68L62 74L50 62L38 74L32 68L44 56Z'); break;
    case 3: [R,O,V].forEach((col,i)=>g.circulo(50,35+i*16.5,5.8,col)); break;
    case 4: rotonda(g,50,56,18); break;
    case 5:
      g.path('M19 75L25 64H32V72Q36 68 40 72Q44 68 48 72Q52 68 56 72Q60 68 64 72H68V64H75L81 75Z');
      g.path('M30 61L60 44L62 48L32 65Z');break;
    case 6: tranvia(g,50,59,43,33); break;
    case 7: {
      const a=g.grupo(12,15,.76);
      for (let x=35;x<=65;x+=10)a.path('M'+x+' 44l3 3v27h-6v-27Z');
      a.caja(29,48,42,5);a.caja(29,65,42,5);break;}
    case 8: bus(g,50,56,27,36,N,fondo,true);break;
    case 12: g.path('M34 60Q30 57 34 54H44L52 37H56L52 54H61L65 49H67L66 57L67 65H65L61 60H52L56 76H52L44 60Z'); break;
    case 13: case 14: {
      const d=v==='b'?g.grupo(100,0,-1,1):g;
      d.path(n===13?'M36 74V64Q36 41 59 41L63 45L59 49Q44 49 44 64V74L40 70Z':'M33 74V53Q33 48 39 49L55 54V38L59 34L63 38V58Q63 64 57 63L41 58V74L37 70Z');break;
    }
    case 15: g.path(v==='a'?'M28 75V66H37Q50 51 63 66H72V75Z':v==='b'?'M30 61Q50 75 70 61V75H30Z':'M25 75V67H30Q37 58 45 67H55Q63 58 70 67H75V75Z');break;
    case 16: {
      const b=v==='b',d=b?g.grupo(100,0,-1,1):g;
      d.path('M17 77L33.6 48.5L83 77Z');
      flecha(d,44,64,11,28,b?-61:119,B);
      g.grupo(b?46:54,50,1,1,b?-30:30).texto((datos.pendiente??10)+'%',0,0,16,N,30);
      break;
    }
    case 17:
      for(const i of [1,-1])g.grupo(50,0,i,1).linea('M12 74V59L'+(v===(i>0?'b':'a')?12:6)+' 47V37',5,N,'butt','miter');
      break;
    case 18:
      g.circulo(58,41,3.8);
      g.path('M54 46L50 56L48 62L41 73L37 71L42 61L39 57L37 72H32L34 56L38 42Q45 36 54 46ZM42 46L40 51L46 53L48 46Z');
      g.path('M49 73L60 64L66 65L74 73Z');
      g.linea('M34 45L61 68',1.8);
      break;
    case 19:
      g.linea('M43 54C36 53 33 60 41 61S50 71 33 70M59 60C50 58 47 64 54 66S69 68 64 73',1.8);
      coche(g,49,47,25,20,N,fondo,30);break;
    case 20:
      paso(g);
      if(v==='c') {
        peaton(g,40,52,16,30); bice(g,59,51,21,21,N,true);
      } else {
        if(v==='b')g.caja(25,60,50,15,fondo);
        const d=caja(g,50,55,33,42);
        d.linea('M38 52L35 73L22 94M50 55L76 93',21,fondo);
        peaton(d,50,50,100,100);
      }
      break;
    case 21:
      if(v==='a'){
        peaton(g,43,56,27,32,N,8);
        peaton(g,61,61,22,25,N,-11);
        g.grupo(31,60,1,1,22).caja(-5,0,9,7);
        g.path('M38 43L34 40L38 38L42 42Z');
        g.path('M65 53L69 51L68 55Z');
      }else{
        for(let i=0;i<2;i++) {
          const d=g.grupo(40+i*20,42);
          d.circulo(0,0,3.4);
          d.path('M-3 5Q0 3 3 5L7 20H-7Z');
          d.linea('M-3 19V31M3 19V31M-3 7L-10 15M3 7L10 15',3);
          d.linea(i?'M10 15L13 31':'M-10 15L-13 31',1);
        }
      }break;
    case 22:
      bice(g,50,54,38,33,N,true);
      if(v==='a') for(let i=0;i<8;i++)g.caja(24+7*i,72,4,3);
      break;
    case 23:
      g.path('M33 53L29 48L30 54L28 59L36 58L39 62L40 72H44V65Q50 68 59 65L60 72H64L66 61L69 65L66 54Q46 56 33 53Z');
      break;
    case 24:
      if(v==='a'){
        g.path('M28 60L31 57L34 52Q41 44 55 48Q69 51 66 64L69 70H66L61 65L59 71H56L57 63H45L42 71H39L40 62H31ZM66 54L70 52L68 58Z');
        g.path('M32 54L32 49L36 53ZM30 61L28 64L35 62Z');
      }else{
        g.path('M31 57L44 56L39 44L35 42L34 39L45 40L49 50Q64 56 65 62L73 73L69 73L59 64L45 61L37 60L41 65L38 67Z');
        g.linea('M42 42Q50 34 47 32M46 35L52 33M45 39L51 38M42 40L40 35M40 37L37 35',1.7);
      }break;
    case 25: flecha(g,39,57,14,30,180);flecha(g,60,57,14,30);break;
    case 26:
      g.path('M20 76H40L45 62L53 58L52 51L59 43L78 76Z');
      for(const [x,y,r] of [[37,69,2.4],[32,65,2],[39,61,2.7],[45,55,2],[43,51,2],[50,44,1],[54,41,1.8]])g.circulo(x,y,r);
      break;
    case 27:
      g.path('M19 76L29 58H35V76Z');
      perfil(g,49,58,29,14,N,fondo,33);
      g.linea('M35 74q4 -4 8 0t8 0t8 0t8 0t8 0',3);
      break;
    case 28:
      g.path('M21 71L26 61H41L46 65L45 71Z');
      g.caja(20,73,58,2);
      for(const [x,y] of [[56,47],[63,53],[65,60],[70,68]]){
        g.circulo(x,y,1.9);g.linea('M46 72L'+(x-3)+' '+(y+3),1.2);
      }
      break;
    case 29:
      g.linea('M27 72V53L38 46L35 63L27 53',1.2);
      g.path('M38 46L70 58L73 65L35 63Q32 54 38 46Z');
      for(const a of [42,54,64])g.path('M'+a+' '+(47+(a-38)*.36)+'l5 2l-3 '+(13-(a-38)*.32)+'h-5Z',fondo);
      break;
    case 30: coche(g,50,57,29,19,N,fondo,14);g.path('M22 69H49V72H74V75H43V74H22Z');break;
    case 31:
      for(let i=0;i<3;i++){
        g.caja(38+i*3,40+i*7,16+i*5,12+i*4,fondo,3);
        coche(g,46+i*5,46+i*9,13+i*5,10+i*4,N,fondo);
      }
      break;
    case 32: coche(g,49,57,27,19,N,fondo,110);break;
    case 33:
      perfil(g,58,62,28,16,N,fondo);
      for(let i=0;i<11;i++)g.caja(44-i*2.15,41+3.1*i,11+i*1.35,1.5);
      break;
    case 34: nieve(g,50,56,16);break;
    case 35:
      coche(g,36,68,17,13,N,fondo);coche(g,64,68,17,13,N,fondo);
      g.linea('M36 58L58 43V39M64 58L55 52M46 49L42 44V39',3);
      for(const x of [42,58])flecha(g,x,41,9,12);
      break;
    case 50: g.path('M48 61L46 36A4 4 0 0 1 54 36L52 61Z');g.circulo(50,69,4);break;
    default: throw new RangeError(c);
  }
  return placa;
}
