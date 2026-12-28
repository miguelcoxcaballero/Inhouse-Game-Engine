import {Trazo,N,B,R,A,Y,G,recuadro,flecha,rotonda,fin,numero} from './trazo.js';
import {triangulo} from './peligro.js';
import {caja,coche,camion,bice,patinete,tractor,peaton,caballo,riesgo,nieve,bombilla} from './pictogramas.js';

const octogono = 'M29.29 0H70.71L100 29.29V70.71L70.71 100H29.29L0 70.71V29.29Z';
export function stop(g) {
  g.path(octogono,B);
  g.grupo(2.78,2.78,.9444).path(octogono,R);
  // Letras altas y estrechas, con remates redondeados en S y P.
  g.path('M26 41H21Q20 36 17 37C12 37 12 43 17 45C29 50 28 62 22 66C16 70 8 66 8 58H13C14 65 23 64 20 56C19 53 15 52 12 50C4 44 10 31 18 32Q25 33 26 41Z',B);
  g.path('M29 33H46V38H40V67H35V38H29Z',B);
  g.path('M59 32C46 32 46 68 59 68S72 32 59 32M59 37C65 37 65 63 59 63S53 37 59 37',B);
  g.path('M74 67V33H84C95 33 95 53 84 53H79V67ZM79 38V48H84C89 48 89 38 84 38Z',B);
}

export function limite(g,valor,color=N,optica=false) {
  const v=String(valor);
  if(!/^\d{1,3}$/.test(v))throw new RangeError('Límite fuera de rango');
  // Orla de 120 mm y cifras de 270 mm en el disco de 900 mm (tomo II).
  // En proyección pequeña las curvas finas se cierran por el filtrado. Se
  // conserva la separación original en los palos verticales consecutivos.
  if (optica&&!v.includes('11'))numero(g,v,50,v.length>2?52.5:53.5,[0,26,55,66][v.length],v.length>2?34:40,color);
  else numero(g,v,50,50,[0,26,56,68][v.length],30,color);
}

function prioridad(n,fondo) {
  const g=new Trazo(100,n===1?86.603:100);
  if(n===1)triangulo(g,fondo,true);
  else if(n===2)stop(g);
  else if(n===3||n===4) {
    const d=g.grupo(50,50,Math.SQRT1_2,Math.SQRT1_2,45);
    d.caja(-50,-50,100,100,N,5.55);
    d.caja(-47.55,-47.55,95.1,95.1,B,3.1);
    d.caja(-29.16,-29.16,58.32,58.32);
    d.caja(-27.5,-27.5,55,55,Y);
    if(n===4)d.caja(-9,-50,18,100);
  } else {
    if(n===5){g.circulo(50,50,50,R);g.circulo(50,50,36.667,fondo);}
    else recuadro(g);
    flecha(g,30,50,n===5?17:24,n===5?43:67,180,n===5?N:R);
    flecha(g,68,50,n===5?17:24,n===5?43:67,0,n===5?R:B);
  }
  return g;
}

export function remolque(g,x,y,w,h,masa) {
  const d=caja(g,x,y,w,h);
  d.caja(3,6,56,58);d.caja(0,68,100,9);
  for(const a of [23,75])d.circulo(a,81,12);
  if(masa)g.texto(masa,x+w*.25,y,h*.33,N,w*.38);
}

function entrada(g,n,datos,fondo) {
  switch(n) {
    case 100: break;
    case 101: g.caja(15,41,70,18,B);break;
    case 102: coche(g,50,31,31,22,N,fondo);g.caja(9,45,82,10,R);bice(g,50,69,32,25,N,true,true);break;
    case 103: coche(g,50,50,47,33,N,fondo);break;
    case 104: bice(g,50,50,55,43,N,true,true);break;
    case 105: bice(g,50,53,56,40,N,false,true);break;
    case 106: case 107: camion(g,50,50,56,28,N,fondo,n===107?(datos.masa??'5,5 t'):null);break;
    case 108: case 109: case 110: riesgo(g,50,50,50,50,n,N,fondo);break;
    case 111: tractor(g,50,50,54,46,N,fondo);break;
    case 112: remolque(g,50,50,57,28,datos.masa??'2 t');break;
    case 113: caballo(g,50,50,60,37,N,false,true);break;
    case 114: bice(g,50,51,57,45);break;
    case 115: {
      const d=caja(g,50,50,58,39);
      d.linea('M2 57H67L74 43M13 57L21 37H58L65 56',5);
      d.circulo(34,71,16,N,5);
      peaton(d,82,50,39,94);break;
    }
    case 116: peaton(g,50,50,43,60);break;
    case 117: caballo(g,50,50,55,45,N,true);break;
    case 118: patinete(g,50,50,54,45);break;
    case 119: patinete(g,50,32,33,22);g.caja(9,45,82,10,R);bice(g,50,70,35,27);break;
    case 120:
      coche(g,37,56,32,24,N,fondo);
      for(let j=0;j<4;j++)for(let i=0;i<4;i++)g.circulo(57+5*i+2*j,60-6*j-2*i,1.9-j*.18);
      break;
    default: throw new RangeError('Entrada '+n);
  }
}

function restriccion(g,n,datos) {
  switch(n) {
    case 200:
      g.caja(20,46,60,8,N,4);
      if(datos.texto)g.texto(datos.texto,50,35,10,N,46);
      break;
    case 201: g.texto(datos.masa??'5,5t',50,50,33,N,57); break;
    case 202:
      g.texto(datos.masa??'2,4t',50,31,18,N,42);
      flecha(g,50,48,13,16,180);g.caja(28,61,44,4);
      g.circulo(50,63,6);for(const x of [25,68])g.caja(x,55,7,16,N,3);break;
    case 203: camion(g,50,41,51,24);g.texto(datos.longitud??'10 m',50,65,11,N,26);
      flecha(g,30,65,10,12,-90);flecha(g,70,65,10,12,90);break;
    case 204: g.texto(datos.anchura??'2,5',50,53,31,N,42);g.texto('m',58,32,12);
      g.path('M14 40L30 50L14 60ZM86 40L70 50L86 60Z');break;
    case 205: g.texto(datos.altura??'4,5m',50,50,24,N,54);g.path('M40 14H60L50 29ZM40 86H60L50 71Z');break;
    default: throw new RangeError('Restricción '+n);
  }
}

export function separacion(g,m=70,fondo=B) {
  g.texto(m+' m',50,33,16,N,43);
  g.path('M12 49H24L31 54L32 60H12ZM13 51V54H16V51ZM18 51V54H25L24 51Z');
  g.path('M89 49H81L76 54L67 55L65 60H89ZM80 53H88V51H82Z');
  for(const a of [25,72])g.circulo(a,60,3.2);
  g.circulo(50,50,43.33,R,13.34);
}

function estacionamiento(g,n,v) {
  if(n===307||n===308) {
    g.circulo(50,50,50,R);g.circulo(50,50,38,A);
    g.grupo(50,50,1,1,45).caja(-43,-4.5,86,9,R);
    if(n===307){
      g.grupo(50,50,1,1,-45).caja(-43,-4.5,86,9,R);
      if(v==='a'||v==='b')flecha(g,73,50,11,18,90,B);
      if(v==='a'||v==='c')flecha(g,27,50,11,18,-90,B);
    }else{
      if(v==='c')g.texto('1-15',53,30,13,B,30);
      if(v==='d')g.texto('16-31',47,70,12,B,32);
      if(v==='f'||v==='g')flecha(g,52,27,10,21,90,B);
      if(v==='f'||v==='h')flecha(g,48,73,10,21,-90,B);
    }
  }
}

export function adelantamiento(g,camiones,fin=false,fondo=B) {
  if(camiones) {
    g.caja(22,35,25,28,fin?N:R,2);
    g.caja(22,51,25,2,fondo);
    for(const x of [24,41])g.caja(x,61,4,4,fin?N:R,1);
  } else coche(g,34,53,25,19,fin?N:R,fondo);
  coche(g,66,53,25,19,N,fondo);
}

function prohibicion(g,n,v,datos,fondo,optica) {
  switch(n){
    case 300: separacion(g,datos.distancia,fondo);break;
    case 301: limite(g,datos.velocidad??datos.valor??datos.v??90,N,optica);break;
    case 302: case 303: case 304: {
      const d=n===303?g.grupo(100,0,-1,1):g;
      d.path(n===304?'M30 78V46A20 20 0 0 1 70 46V69L65 74L60 69V46A10 10 0 0 0 40 46V78L35 73Z':'M33 80V43Q33 32 44 32H76L81 37L76 42H43V80L38 75Z');
      g.grupo(50,50,1,1,n===302?-45:45).caja(-42,-3.89,84,7.78,R);
      break;
    }
    case 305: case 306: adelantamiento(g,n===306,false,fondo);break;
    case 307: case 308: estacionamiento(g,n,v);break;
    case 310:
      g.path('M20 39L38 47H62V53H38L20 61ZM62 48A9 9 0 1 1 62 52Z');
      g.linea('M30 44V39H47L53 49',3);
      g.grupo(50,50,1,1,45).caja(-42,-4,84,8,R);break;
    default: throw new RangeError('Prohibición '+n);
  }
}

function giro(g) {
  g.linea('M34 79V54Q34 34 54 34H68',7,B,'butt');
  g.path('M59 19L80 34L59 49L63 34Z',B);
}
function obligacion(g,n,v,datos) {
  g.circulo(50,50,50,B);g.circulo(50,50,48.8,A);
  const reflejo=()=>g.grupo(100,0,-1,1);
  switch(n) {
    case 400:
      if(v==='d'||v==='e')giro(v==='d'?g:reflejo());
      else flecha(g,50,50,40,69,{a:90,b:-90,c:0}[v],B);
      break;
    case 401:
      if(v==='c'){flecha(g,71,50,29,53,140,B);flecha(g,29,50,29,53,-140,B);}
      else flecha(g,50,50,39,69,v==='a'?120:-120,B);
      break;
    case 402: rotonda(g,50,50,39,B);break;
    case 403: {
      const d=v==='b'?reflejo():g;
      if(v==='c') {
        d.linea('M50 81V59Q50 44 33 44H25M50 59Q50 44 67 44H75',7,B,'butt');
        flecha(g,25,44,26,25,-90,B);flecha(g,75,44,26,25,90,B);
      }else {
        d.linea('M39 79V28M39 61Q39 49 56 49H74',7,B,'butt');
        flecha(d,39,25,26,26,0,B);flecha(d,75,49,26,26,90,B);
      }break;
    }
    case 404: coche(g,50,50,45,33,B,A);break;
    case 405: bice(g,50,50,65,51,B,true,true);break;
    case 406: camion(g,50,50,58,30,B,A);break;
    case 407: bice(g,50,53,68,56,B,false,v==='b');break;
    case 408: caballo(g,50,50,67,45,B,false,true);break;
    case 409: caballo(g,50,50,61,52,B,true);break;
    case 410: peaton(g,50,50,50,64,B);break;
    case 411: limite(g,datos.velocidad??datos.valor??datos.v??40,B);break;
    case 412:{
      const d=v==='b'?g.grupo(-1,15,.72):g;
      d.caja(25,16,44,68,B,21);
      const e=caja(d,59,50,29,68);
      e.circulo(50,50,47,B);e.circulo(50,50,39,A);e.circulo(50,50,32,B);e.circulo(50,50,27,A);
      if(v==='b'){
        g.path('M65 58L75 35L85 58Z',B);nieve(g,75,50,5,A);
      }
      for(let i=0;i<6;i++)d.linea('M'+(i%2?29:27)+' '+(26+i*7.5)+'l12 5l-12 5',1.8,v==='b'?A:N);
      break;
    }
    case 413: bombilla(g,50,50,62,54,B);break;
    case 414: case 415: case 416: riesgo(g,50,50,54,52,[108,110,109][n-414],B,A);break;
    case 417:
      g.circulo(55,20,8,B);g.circulo(55,20,7);
      g.caja(44,30,20,37,B,9);g.caja(45,31,18,35,N,8);
      g.linea('M55 63H36L26 81',8,B);g.linea('M55 63H36L26 81',6);
      g.linea('M45 55H68M45 51L66 32',3,B);
      break;
    case 418: g.path('M19 18H81V30H65V82H55V18H51V82H47V18H43V82H34V30H19Z',B);break;
    case 419: tractor(g,50,50,58,51,B,A);break;
    case 420: patinete(g,50,50,60,52,B);break;
    case 421: patinete(g,50,32,39,29,B);bice(g,50,67,45,37,B);break;
    case 422: peaton(g,62,50,31,64,B);bice(g,32,61,26,34,B);break;
    default: throw new RangeError('Obligación '+n);
  }
}

const termina = ['407a','411','404','405','406','407b','408','409','410','419','420','421'];
export function reglamento(c,datos={},fondo=B,optica=false) {
  const n=parseInt(c.slice(2)), v=c.at(-1),g=new Trazo();
  if(n<100)return prioridad(n,fondo);
  if(c==='R-308e'||n===309||n===504) {
    recuadro(g,fondo,N,9,4);
    if(n===504){
      g.circulo(50,50,31,G,7);
      g.linea('M29 29L71 71',7,G);
      g.path('M0 89L89 0H96L100 6V12L12 100H6L0 96Z');
    } else {
      estacionamiento(g.grupo(18,9,.64),308,'8');
      if(c==='R-308e')g.texto('VADO',50,84,18,R,65);
    }
  } else if(n>=500&&n<504) {
    g.circulo(50,50,50,N);g.circulo(50,50,47.5,fondo);
    if(n===501)limite(g,datos.velocidad??datos.valor??datos.v??70);
    if(n===502||n===503)adelantamiento(g,n===503,true,fondo);
    const d=g.grupo(50,50,1,1,-45);
    for(let i=-2;i<=2;i++)d.caja(-49.3,i*3.1-.85,98.6,1.7);
  } else if(n>=505) {
    const original=termina[n-505];
    obligacion(g,parseInt(original),original.at(-1),datos);
    fin(g,50,50,49);
  } else if(n>=400)obligacion(g,n,v,datos);
  else{
    g.circulo(50,50,50,R);
    if(n!==101)g.circulo(50,50,36.667,fondo);
    if(n<200)entrada(g,n,datos,fondo);
    else if(n<300)restriccion(g,n,datos);
    else prohibicion(g,n,v,datos,fondo,optica);
  }
  return g;
}
