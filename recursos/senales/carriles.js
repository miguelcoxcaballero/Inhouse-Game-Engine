import {A,B,N,R,numero,recuadro,flecha} from './trazo.js';
import {bice} from './pictogramas.js';
import {autobus} from './generales.js';

export function carriles(g,n,l,datos,fondo) {
  const azul=fondo===B,t=azul?B:N,f=azul?A:fondo;
  recuadro(g,f,t);
  const h=g.h,y0=h*.08,y1=h*.92;
  const w=Math.min(5.5,h*.061),a=w*2.7;
  const d=g.grupo(0,0,1,h/100);
  const recto=(x,sentido=1)=>{
    if(!sentido)return;
    const q=sentido>0?g:g.grupo(0,h,1,-1);
    q.caja(x-w/2,y0+a*.72,w,y1-y0-a*.72,t);
    q.grupo(x,y0,a/2).path('M0 0L1 1.8H-1Z',t);
  };
  function disco(x,y,r,v,minimo=false) {
    g.circulo(x,y,r,minimo?B:R);
    g.circulo(x,y,r*(minimo?.94:.75),minimo?A:B);
    numero(g,v,x,y,1.18*r,(v>99?.54:.64)*r,minimo?B:N);
  }
  if(n===50) {
    const ancha=l==='d'||l==='e';
    recto(17,l==='c'||l==='e'?1:-1);
    if(ancha||l==='a')recto(83);
    if(ancha)recto(50);
    else {
      const x=l==='a'?83:50;
      d.linea('M'+x+' 68L'+(x===83?50:83)+' 49V15',5.5,t,'butt');
      // La ramificación se une al carril que ya existía en el tramo anterior.
      if(x===50){recto(50);flecha(g,83,21,15,19,0,t);}
      else {
        d.linea('M50 49V18',5.5,t);
        flecha(g,50,21,15,19,0,t);
      }
    }
    const y=h*(ancha?.57:.36);
    disco(50,y,ancha?12:15,datos.min??70,true);
    if(l==='c'||l==='e')disco(17,y,ancha?12:15,datos.min??70,true);
  } else if(n===51){
    if(l==='a'){
      autobus(g,50,22,82,32,t,f);
      bice(g,50,52,49,37,t);
      g.texto('TAXI',50,82,26,t,73);
    }else{
      g.path('M12 57V34L18 31L26 10H74L83 31L88 34V57H84V66H73V57H27V66H16V57Z',t);
      g.path('M22 31L29 14H71L78 31Z',f);
      for(const x of [37,63])g.circulo(x,23,6,t);
      g.texto(datos.ocupacion??'2+',50,46,24,f,55);
      g.linea('M7 91L22 58M93 91L78 58',2,t);
      flecha(g,50,83,23,25,0,t);
    }
  } else if(n===52) {
    const cols={
      '':[1,1,0],a:[-1,1,0],b:[-1,0,1],c:[1,0],d:[0,1],
      e:[0,1,1],f:[0,1,1,1],g:[1,1,1,0]
    }[l],k=cols.length,dx=k===2?28:k===3?25:17;
    cols.forEach((v,i)=>{
      const x=50+(i-(k-1)/2)*dx;
      if(v)recto(x,v);
      else d.linea('M'+x+' 92V65L'+(x+(i===0||l==='b'?dx:-dx))+' 48',5,t,'butt');
    });
  } else if(n===53) {
    const xs=!l||l==='a'?[36,65]:[17,50,83],ultima=xs.at(-1),anterior=xs.at(-2);
    xs.slice(0,-1).forEach(x=>recto(x));
    g.linea('M'+anterior+' '+h*.66+'L'+ultima+' '+h*.49+'V'+(y0+a*.72),w,t,'butt');
    g.grupo(ultima,y0,a/2).path('M0 0L1 1.8H-1Z',t);
    if(l==='a'||l==='c')xs.forEach((x,i)=>disco(x,h*.30,13.8,datos.velocidades?.[i]??[90,80,60][i]));
  } else if(n<=63) {
    const lineas={
      '60a':'i+','60b':'+d','61a':'i++','61b':'++d','61c':'-+d',
      '62a':'i+++','62b':'+++d','63a':'iidd','63b':'i+d','63c':'ii++','63d':'++dd'
    }[n+l],dx=lineas.length===2?26:lineas.length===3?19:15;
    [...lineas].forEach((v,i)=>{
      const x=50+(i-(lineas.length-1)/2)*dx;
      if(v==='+'||v==='-')recto(x,v==='+'?1:-1);
      else {
        const a=v==='i'?-1:1,des=Math.min(17,h*.21),y=h*.49;
        const giro=Math.atan2(des,h*.30)*180/Math.PI;
        g.linea('M'+x+' '+y1+'V'+y+'l'+(a*des)+' '+(-h*.30),w,t,'butt');
        g.grupo(x+a*des,y-h*.30,w*1.35,w*1.35,a*giro).path('M0 -1.45L1 .45H-1Z',t);
      }
    });
  } else if(n===64||n===65||n===66) {
    const opuesto=n===66,x=opuesto?31:77,y=opuesto?41:39,r=opuesto?22:14;
    if(opuesto){recto(31,-1);recto(73);}
    else {recto(21,l==='b'?-1:1);recto(49);recto(77);}
    if(n===65){g.caja(x-r,y-r,2*r,2*r,B,2);g.caja(x-r+1,y-r+1,2*r-2,2*r-2,A,1.5);}
    else {g.circulo(x,y,r,B);g.circulo(x,y,r-1,A);}
    bice(g,x,y,r*1.58,r*1.19,B);
  } else if(n===68)[-1,-1,1].forEach((s,i)=>recto(21+i*29,s));
  else if(n>=70) {
    const iz=l==='a',k=n===73?4:n-68,nuevos=n===73?2:1,dx=k===2?30:k===3?19:16;
    for(let i=0;i<k;i++) {
      const x=50+(i-(k-1)/2)*dx*(iz?1:-1);
      if(i>=nuevos)recto(x);
      else {
        const des=iz?-1:1;
        g.grupo(x,y0,a/2).path('M0 0L1 1.8H-1Z',t);
        for(let j=0;j<4;j++)g.caja(x-w/2,h*(.235+j*.092),w,h*.054,t);
        for(let j=0;j<4;j++)g.grupo(x+des*(1.9+4*j),h*(.625+j*.077),1,1,-des*34)
          .caja(-w/2,-h*.026,w,h*.052,t);
      }
    }
  } else throw new RangeError('Carril sin trazar: S-'+n+l);
}
