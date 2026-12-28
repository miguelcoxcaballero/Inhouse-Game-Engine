import {A,B,N,R,V,recuadro,flecha,numero} from './trazo.js';
import {caja,coche,peaton,bice,patinete,tranvia} from './pictogramas.js';

export function banda(g) {
  g.grupo(0,0,g.w/100,g.h/100).path('M0 89L89 0H98Q100 0 100 2V11L11 100H2Q0 100 0 98Z',R);
}

// S-1 a S-2c. En las carreteras 2+1 se alterna el carril de adelantamiento.
function vias(g,n,l) {
  const azul=l===''||l==='a',t=azul?B:N;
  if(!azul)recuadro(g,B,N,5,3);
  if(!l){
    g.path('M25 124L42 20H47L45 124ZM55 124L53 20H58L75 124Z',B);
    g.caja(15,53,70,10,A);g.caja(15,55,70,4,B);
    for(const x of [27,68])g.caja(x,58,5,6,B);
  } else if(l==='c') {
    g.texto('CARRETERA',50,15,16,N,89);g.texto('2+1',50,31,16);
    g.path('M10 137L40 42H42L17 137ZM83 137L58 42H60L90 137Z');
    g.linea('M52 42L48 88L60 108L64 137M55 42L51 88L64 108L69 137',1.8);
    g.linea('M46 42L45 48M44 52L42 63M40 69L38 82M47 98L46 110M45 119L44 137',2.2);
  } else {
    if(l==='a')g.texto('AUTOVÍA',50,19,18,B,85);
    else {g.texto('MULTI-',50,15,18);g.texto('CARRIL',50,34,18);}
    const d=g.grupo(0,l==='a'?34:45,1,l==='a'?1.06:.93);
    d.path('M6 100L40 2H42L13 100ZM87 100L58 2H60L94 100ZM47 100L49 2H51L53 100Z',t);
    for(const m of [d,d.grupo(100,0,-1,1)]){
      m.path('M27 100L32 71H35L31 100ZM34 59L37 43H39.5L37 59ZM39 35L41 23H43L41 35ZM42 18L43 11H45L44 18ZM44 7L45 2H46L45 7Z',t);
      if(!azul){
        m.path('M9 15L28 21H50V35H30L9 25Z',B);
        m.path('M9 18L30 24H50V26H31L9 22ZM11 23L37 30H50V32H38Z');
      }
    }
  }
  if(n===2)banda(g);
}

function paso(g,n) {
  g.path('M2 85L50 3L98 85Z',B);
  if(n===45) {
    for(let i=0;i<8;i++)g.caja(8+i*11,78,6,5);
    bice(g,50,48,62,54,N,true);
  } else {
    for(let i=0;i<7;i++){
      const x=50+(i-3)*10;
      g.grupo(x,65).path('M-3.1 0H3.1L'+(3+(i-3)*2.65)+' 17H'+(-3+(i-3)*2.65)+'Z');
    }
    const x=n===13?50:35;
    g.path('M'+(x-12)+' 63h25l6 17h-38Z',B);
    peaton(g,x,n===13?50:59,n===13?45:32,n===13?61:42);
    if(n===46)bice(g,61,44,33,31,N,true);
  }
}

function desnivel(g,l) {
  const arriba='ace'.includes(l);
  const a=arriba?g:g.grupo(100,0,-1,1);
  if(l==='a'||l==='b') {
    a.path('M13 97H38V106H53V115H68V124H85V133H60V124H45V115H30V106H13Z',B);
    peaton(a,51,59,57,79,B);
  } else if(l==='c'||l==='d') {
    a.path('M12 85L88 128H12Z',B);
    peaton(a,50,61,56,81,B);
  } else {
    a.path('M7 83V100H25V109H43V118H61V127H82V122L9 82Z',B);
    a.linea('M7 81L93 127',3,B);
    bice(a,53,81,73,55,B,false);
    peaton(a,53,68,43,73,B);
  }
}

function sinSalida(g,l) {
  const barra=(x,y,k=1,ang=0)=>{
    const a=g.grupo(x,y,k,k,ang);
    a.caja(-17,-8,34,16,B);
    a.caja(-16,-7,32,14,R);
  };
  if(l==='a'||l==='e') {
    g.caja(44,l==='a'?37:49,12,l==='a'?48:47,B);
    barra(50,l==='a'?39:52);
    if(l==='e'){
      peaton(g,32,21,24,28,B);bice(g,65,21,34,25,B);
      g.caja(48.5,35,3,9,B);
    }
  } else if(l==='d') {
    g.caja(43,42,13,101,B);g.caja(8,108,84,12,B);barra(50,49);
  } else {
    g.caja(69,8,11,134,B);
    if(l==='b'){g.caja(32,69,42,11,B);barra(29,75,1,90);}
    else {g.linea('M42 43L73 75',11,B,'butt');barra(42,43,1,-45);}
  }
}

export function hospital(g,x,y,w) {
  const d=caja(g,x,y,w);
  d.path('M35 3H65V35H97V65H65V97H35V65H3V35H35Z',R);
}

export function autobus(g,x,y,w,h,t=N,f=B) {
  const d=caja(g,x,y,w,h);
  d.caja(1,12,98,65,t,3);
  for(let i=0;i<7;i++)d.caja(4+13.5*i,17,11,i===2||i===5?54:31,f,1.5);
  for(const a of [23,78]) {
    d.grupo(a,78,1,w/h).circulo(0,0,6,t);
    d.grupo(a,78,1,w/h).circulo(0,0,2.4,f);
  }
}

function puerto(g,datos) {
  g.caja(0,0,100,g.h,B,4);
  const d=g.grupo(0,0,1,g.h/100);
  for(const [i,y] of [1,22,44,70].entries()){
    const h=i<2?20:25;
    d.caja(1,y,98,h,A,4);d.caja(2,y+1,96,h-2,B,3);d.caja(3,y+2,94,h-4,A,2);
    if(i)d.caja(i>1?24:7,y+6,i>1?69:86,h-12,B);
    if(i>1) {
      d.caja(6,y+5,15,15,B);
      if(i===2)coche(d,13.5,y+12.5,12,10);
      else d.grupo(13.5,y+12.5).path('M-6 4V-3H0V-1H6V4ZM-4 -1H-2V1H-4Z');
    }
  }
  d.texto(datos.puerto??'PAJARES',50,11,13,B,83);
  d.texto(datos.estado??'CON RESTRICCIÓN',50,32,8.8,N,78);
  d.texto(datos.turismos??'CADENAS',58,56.5,9,N,65);
  d.texto(datos.pesados??'CERRADO',58,82.5,9,N,65);
}

function convivencia(g,n) {
  const d=g.grupo(0,0,1,g.h/100);
  if(n<=29){
    peaton(g,18,33,26,45,B);
    coche(g,46,16,24,18,B,A);
    peaton(g,53,49,17,23,B);g.circulo(40,56,3,B);
    d.linea('M88 85L70 49V32M68 28L82 11L93 29M73 25V50H91V26M82 34V51',4,B);
  } else if(n<=31) {
    d.linea('M8 54H25L28 43H32M13 54L23 65H8L17 58M12 50L8 43H5',2.4,B);
    for(const x of [10,23])d.circulo(x,69,4,B,2.4);
    peaton(d,43,44,35,60,B);
    peaton(d.grupo(100,0,-1,1),24,51,36,64,B);
  } else {
    coche(d,25,18,29,21,B,A);
    bice(d,70,25,42,34,B,true);
    peaton(d,20,60,35,56,B);peaton(d,38,77,18,31,B);
    d.circulo(71,69,25,R);d.circulo(71,69,18.3,B);
    numero(d,20,71,69,25,15);
  }
  if([29,31,48].includes(n))banda(g);
}

function reservada(g,n) {
  if(n===33){
    recuadro(g,V);peaton(g,50,33,38,49,B);bice(g,50,73,77,51,B);
  }
  if(n===35||n===36)bice(g,50,49,81,61,B);
  if(n===37||n===39)patinete(g,50,50,73,67,B);
  if(n===38||n===40){patinete(g,50,28,44,38,B);bice(g,50,70,63,45,B);}
  if(n>=41){
    g.caja(58,1,3,98,B);
    peaton(g,79,51,28,39,B);
    if(n<43)bice(g,30,50,50,41,B);
    else {patinete(g,30,32,29,27,B);bice(g,30,68,40,35,B);}
  }
  if([36,39,40,42,44].includes(n))banda(g);
}

export function generales(g,n,l,datos) {
  recuadro(g);
  if(n<=2)vias(g,n,l);
  else if(n<5){coche(g,50,75,61,44,B,A);if(n===4)banda(g);}
  else if(n===5){
    g.caja(16,18,68,68,B);
    g.path('M25 77V55A25 25 0 0 1 75 55V77Z');
    g.linea('M32 77V55A18 18 0 0 1 68 55V77',2,B,'butt');
    for(let i=0;i<11;i++)g.grupo(50,55,1,1,18*i-90).caja(-.7,-26,1.4,8,B);
    for(const y of [59,65,71])for(const x of [25,68])g.caja(x,y,7,1.4,B);
  } else if(n<=10){
    const v=datos.velocidad??datos.v??70;
    if(n<=8)numero(g,v,50,50,69,43,B);
    else {
      numero(g,datos.min??v,23,25,36,24,B);g.caja(46,23,8,4,B);
      numero(g,datos.max??90,77,25,36,24,B);
    }
    if(n%2===0)banda(g);
  } else if(n===11){
    const k=!l?1:l==='a'?2:3;
    for(let i=0;i<k;i++)flecha(g,50+(i-(k-1)/2)*(k===2?39:28),g.h/2,44/k,79/(k===1?1:k===2?1.18:1.75),0,B);
  } else if(n===12)flecha(g,50,25,32,74,l==='a'?90:-90,B);
  else if(n===13||n===45||n===46)paso(g,n);
  else if(n===14)desnivel(g,l);
  else if(n===15)sinSalida(g,l);
  else if(n===16){
    g.linea('M74 139V42M74 122L10 12',11,B,'butt');
    g.caja(66,15,16,61,B);
    for(let i=0;i<5;i++)for(let j=0;j<20;j++)if((i+j)%2===0)g.caja(66+3.2*i,15+3*j,3.2,3,R);
  } else if(n===17){
    g.path('M22 88V12H57A23 23 0 0 1 57 58H38V88ZM38 26V44H54A9 9 0 0 0 54 26Z',B);
    if(l==='a'){
      g.caja(51,74,20,20,B);g.caja(53,76,16,16,V);g.path('M60 77H63V82H68V86H63V91H60V86H55V82H60Z',B);
      g.circulo(84,78,3,B);g.linea('M83 82L84 86H89L92 91M81 84A5 5 0 1 0 88 90',1.8,B);
    }
  } else if(n===18)g.texto('TAXI',50,50,39,B,90);
  else if(n===19||n===20){
    g.caja(16,16,68,68,B);
    if(n===19)autobus(g,50,50,61,26);
    else tranvia(g,50,50,62,41);
  } else if(n===21)puerto(g,datos);
  else if(n===22){
    g.linea('M81 82V42A22 22 0 0 0 37 42V45',8,B,'butt');
    g.path('M20 33L37 59L54 33L37 41Z',B);
    g.texto(datos.distancia??'150 m',34,76,18,B,57);
  } else if(n===23){
    hospital(g,70,30,40);
    g.linea('M13 88V62L33 58V70L64 76L87 70V84M13 78L64 87L87 82M64 76V93',3,B);
  } else if(n===24){
    g.path('M48 18A17 17 0 0 1 48 52Z',B);
    for(let i=0;i<5;i++)g.linea('M'+(11+4*i)+' '+(41+4*i)+'L45 '+(21+7*i),3,B);
    g.texto('?',83,34,49,B,24);
  } else if(n===25){
    g.path('M45 89L48 56H58L57 69L65 54H30V63H36L26 72L16 63H22V49Q22 46 26 46H69Q75 46 73 53L56 89Z',B);
    flecha(g,51,30,18,33,0,B);
  } else if(n===26) {
    const k=3-'abc'.indexOf(l);
    numero(g,k*100,50,23,83,24,B);g.texto('m',50,50,29,B);
    for(let i=0;i<k;i++)g.grupo(0,(k===3?108:119)+i*36).path('M1 0L99 -51V-31L1 20Z',B);
  } else if(n===27){
    g.piezas.length=0;recuadro(g,A,B,14,6);g.texto('SOS',50,34,35,B,79);
    flecha(g,50,68,35,68,datos.sentido==='derecha'?90:-90,B);
  } else if(n<32||n===47||n===48)convivencia(g,n);
  else if(n===32)g.path('M19 11H44V89H34V24H19ZM46 11H54V89H46ZM56 89V11H81V24H66V89Z',B);
  else if(n===34) {
    if(!l){
      for(let i=0;i<5;i++)g.caja(25,4+22*i,9,i===4?5:17,B);
      g.linea('M45 4V22L74 33V66L45 78V96',9,B,'butt','miter');
    }else{
      g.path('M15 5H48V26L81 48V102L48 123V145H15Z',B);
      for(let i=0;i<7;i++)g.caja(43,33+i*13,3,9,N);
      [...'SOS'].forEach((a,i)=>g.texto(a,62,58+17*i,16));
    }
  } else if(n<45)reservada(g,n);
  else if(n===49){
    for(const y of [14,56])g.caja(2,y,96,3,B);
    bice(g,29,36,33,28,B,false,true);bice(g,69,36,35,26,B);
    flecha(g,50,77,18,32,0,B);
  } else throw new RangeError('Indicación general sin trazar: S-'+n+l);
}
