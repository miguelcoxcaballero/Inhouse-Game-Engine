// Símbolos de fabricación propia sobre una caja de 100 × 100.
// Se indica el centro del símbolo y el tamaño que ocupa en la señal.
import {N,B,R,O} from './trazo.js';

export function caja(g,x,y,w,h=w,ang=0) {
  return g.grupo(x,y,w/100,h/100,ang).grupo(-50,-50);
}

export function coche(g,x,y,w,h,color=N,fondo=B,ang=0) {
  const d=caja(g,x,y,w,h,ang);
  d.path('M1 42Q3 32 10 31L20 6Q22 1 30 1H70Q78 1 80 6L90 31Q97 32 99 42V77H94V95Q94 99 90 99H79Q75 99 75 95V77H25V95Q25 99 21 99H10Q6 99 6 95V77H1Z',color);
  d.path('M16 31L24 9H76L84 31Z',fondo);
  for(const a of [14,86])d.grupo(a,55,1,w/h).circulo(0,0,6,fondo);
}

export function perfil(g,x,y,w,h,color=N,fondo=B,ang=0) {
  const d=caja(g,x,y,w,h,ang);
  d.path('M1 73L4 45L21 40L38 8Q41 4 50 4H74Q79 5 82 11L93 36L99 45V76H1Z',color);
  d.path('M29 40L42 12H56V40ZM61 12H74Q78 12 86 40H61Z',fondo);
  for(const a of [23,78])d.path('M'+(a-10)+' 75a10 21 0 1 0 20 0a10 21 0 1 0 -20 0Z',color);
}

export function camion(g,x,y,w,h,color=N,fondo=B,masa) {
  const d=caja(g,x,y,w,h);
  d.path('M0 77V49L12 44L18 17Q18 14 21 14H33V4H99V80H0Z',color);
  d.path('M18 42L22 22H30V42Z',fondo);
  for(const a of [22,81])d.path('M'+(a-9)+' 78a9 19 0 1 0 18 0a9 19 0 1 0 -18 0Z',color);
  if(masa)g.texto(masa,x+w*.16,y-h*.09,h*.47,fondo,w*.60);
}

export function bus(g,x,y,w,h,color=N,fondo=B,tren=false) {
  const d=caja(g,x,y,w,h);
  if (tren) {
    d.linea('M20 97L35 75M67 75L81 97M20 90H81',5,color);
    d.circulo(50,13,12,color);d.circulo(50,13,6,fondo);
  }
  d.caja(9,9,82,73,color,11);
  d.caja(16,23,68,31,fondo,4);
  d.caja(34,13,32,5,fondo,2);
  for (const a of [24,76]) {
    d.circulo(a,68,6,fondo);
    if (!tren) d.caja(a-7,77,14,16,color,3);
  }
}

export function tranvia(g,x,y,w,h,color=N,fondo=B) {
  const d=caja(g,x,y,w,h);
  d.linea('M20 38L37 27L20 16L37 4L54 16L37 27',3,color);
  d.caja(6,37,88,45,color,3);
  for(let i=0;i<6;i++)d.caja(9+14*i,40,11,i===1||i===4?36:20,fondo,1.5);
  for(const a of [23,77])d.circulo(a,84,6,color);
  d.caja(0,90,100,4,color);
}

export function peaton(g,x,y,w,h,color=N,ang=0) {
  const d=caja(g,x,y,w,h,ang);
  d.grupo(53,10,h/w,1).circulo(0,0,9,color);
  d.path('M46 22Q51 19 59 22L82 39L85 54Q84 61 78 58L72 45L61 39L62 60L82 91Q85 100 74 98L49 69L42 55L42 38L18 55Q8 57 12 50L28 35Z',color);
  d.path('M42 54L56 65L40 78L32 97Q17 104 18 96L25 72Z',color);
}

export function bice(g,x,y,w,h,color=N,conductor=false,motor=false) {
  const d=caja(g,x,y,w,h), cy=conductor?75:65;
  for(const a of [18,82]) d.grupo(a,cy,1,Math.min(w/h,1.3)).circulo(0,0,15,color,motor?6:4.7);
  const a=d.grupo(0,cy);
  if(!motor) {
    a.linea('M18 0L32 -24H69L52 0H18M50 0L35 -34M28 -34H44M82 0L67 -34L77 -38',4,color);
    a.circulo(52,0,4,color);
  } else {
    a.path('M17 0L31 -35H43V-29H36L28 -20L44 -18L54 -7H82V0H47L34 -13L28 0Z',color);
    a.caja(50,-28,36,6,color,2);
  }
  if(conductor) {
    d.grupo(57,12,1,1.25).circulo(0,0,7.5,color);
    d.path('M50 22Q57 17 61 22L73 44L51 53L59 69Q55 74 51 71L38 51Q36 47 43 43L54 38L48 31L36 38H22Q18 34 22 32L32 31Z',color);
  }
}

export function patinete(g,x,y,w,h,color=N) {
  const d=caja(g,x,y,w,h);
  for(const a of [15,85])d.grupo(a,81,1,w/h).circulo(0,0,10.5,color,5);
  d.linea('M15 81L32 6H42M22 48L43 81H85M53 81L50 57M46 54H57',6,color);
  d.linea('M39 10H43',3,color);
}

export function tractor(g,x,y,w,h,color=N,fondo=B) {
  const d=caja(g,x,y,w,h);
  d.path('M4 40H46L53 72H10Z',color);
  d.linea('M40 40L54 9H90V61M50 76H17M49 58L69 49V33L53 40',5,color);
  d.circulo(68,23,5,color);
  d.circulo(19,80,14,color);d.circulo(19,80,6,fondo);
  d.circulo(77,72,26,fondo);d.circulo(77,72,22,color);d.circulo(77,72,9,fondo);
}

export function caballo(g,x,y,w,h,color=N,montura=false,carro=false) {
  const d=caja(g,x,y,w,h), a=carro?caja(d,28,58,56,84):d;
  a.path('M1 26L6 19L5 9L14 17L21 15Q29 19 32 35L59 39Q75 35 81 49Q84 57 96 65Q88 69 77 57L71 67L77 88L72 96L66 74L55 59L39 61L35 82L40 94L30 92L26 67L17 56L20 35L12 28L7 35L0 33Z',color);
  a.path('M23 58L11 77L23 92L26 88L19 76L34 64ZM62 55L55 77L51 96H57L66 76L71 61Z',color);
  if(montura) {
    a.circulo(43,7,6,color);
    a.path('M39 16Q43 10 48 15L56 32L49 44H34L29 37L41 31L39 24L28 32L20 29Z',color);
    a.linea('M44 33L33 41L44 56',2.2,B);
  }
  if(carro) {
    d.path('M51 47H99L95 73H55Z',color);
    d.linea('M23 53L64 73M65 46V23L54 28',4,color);
    d.circulo(65,14,6,color);
    d.circulo(79,75,14,color,4);
  }
}

export function nieve(g,x,y,r,color=N) {
  for(let i=0;i<6;i++)g.grupo(x,y,r/16,r/16,i*60).linea('M0 0V-16M-5 -14L0 -9L5 -14',1.8,color);
}
export function aviso(g,x,y,w,h,color=N,fondo=B) {
  const d=caja(g,x,y,w,h);
  d.path('M33 8Q50 -6 67 8L58 68H42Z',color);
  d.circulo(50,86,12,color);
}
export function bombilla(g,x,y,w,h,color=N) {
  const d=caja(g,x,y,w,h);
  d.path('M56 19Q54 13 61 13C103 13 109 88 61 88Q54 87 56 81Q49 50 56 19Z',color);
  for(let i=0;i<4;i++)d.linea('M'+(3+i*8)+' '+(54+12*i)+'L49 '+(23+16*i),6,color,'butt');
}
export function riesgo(g,x,y,w,h,tipo,color=N,fondo=B) {
  const d=caja(g,x,y,w,h);
  if(tipo===108) {
    d.caja(20,1,60,61,color);
    d.caja(25,6,50,51,O);
  } else if(tipo===110) {
    d.path('M12 46C-20 1 120 1 88 46L96 47V53H4V47Z',O);
    for(const a of [82,92])d.linea('M0 '+a+'q14 -5 25 0t25 0t25 0t25 0',5,color,'butt');
  } else {
    coche(d,50,71,64,55,color,fondo);
    d.path('M18 43Q19 11 50 11Q81 11 82 43Z',O);
    for(const a of [35,50,65])d.path('M'+a+' 44q-10 -2 -5 -12t0 -20q9 2 6 13q6 -4 5 -10q8 20 -6 29',N);
    return;
  }
  const a=tipo===110 ? d.grupo(0,22,1,.6) : d;
  a.caja(13,64,74,7,color);
  for(const q of [16,72])a.caja(q,74,12,16,color,2);
  a.caja(22,79,56,5,color);
  a.circulo(50,81,6,color);
}
export function peligroLluvia(g,x,y,w,h,color=N) {
  const a=caja(g,x,y,w,h);
  a.path('M7 49C-7 32 11 20 24 22C30 -4 65 -4 75 22C104 16 107 52 89 52H12Z',color);
  for(let j=0;j<4;j++)a.linea('M'+(21+j*21)+' 62l-13 30',6,color);
}
export function extintor(g,x,y,w,h,color=R) {
  const a=caja(g,x,y,w,h);
  a.caja(24,22,54,76,color,10);a.caja(46,8,11,26,color);
  a.linea('M75 5L48 10Q8 6 12 44M50 12L77 18',5,color);
  a.path('M8 36H17L21 60H3Z',color);a.caja(34,42,34,30,B,3);
  a.path('M42 68Q30 56 51 48Q50 56 57 56Q64 68 42 68Z',color);
}
export function telefono(g,x,y,w,h,color=N) {
  caja(g,x,y,w,h).path('M23 9L42 4L48 28L31 35Q36 59 55 68L69 53L90 69L79 89Q72 100 50 86Q-4 50 23 9Z',color);
}
