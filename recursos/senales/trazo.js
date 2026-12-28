// Cada pieza es un trazado vectorial. SVG y Canvas consumen las mismas curvas,
// sin peticiones, imágenes externas, emojis ni una fuente de pictogramas.
export const N = '#08090b', B = '#fafaf7', R = '#d80e1d', A = '#0040af',
  Y = '#ffdc00', V = '#008540', O = '#ff9200', M = '#8d512e', G = '#737679';

const escapar = t => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const fuente = 'Arial, Liberation Sans, sans-serif';
const num = n => +n.toFixed(5);

export class Trazo {
  constructor(w=100,h=100) {
    this.w = w;
    this.h = h;
    this.piezas = [];
  }
  path(d, color=N, grosor=0, extremo='butt', union='round') {
    this.piezas.push({d,color,grosor,extremo,union});
  }
  linea(d, grosor=2, color=N, extremo='round', union='round') {
    this.path(d,color,grosor,extremo,union);
  }
  caja(x,y,w,h,color=N,r=0) {
    r = Math.max(0,Math.min(r,w/2,h/2));
    this.path(r ? 'M'+(x+r)+' '+y+'h'+(w-2*r)+'q'+r+' 0 '+r+' '+r+
      'v'+(h-2*r)+'q0 '+r+' '+(-r)+' '+r+'h'+(2*r-w)+'q'+(-r)+' 0 '+(-r)+' '+(-r)+
      'v'+(2*r-h)+'q0 '+(-r)+' '+r+' '+(-r)+'Z' : 'M'+x+' '+y+'h'+w+'v'+h+'h'+(-w)+'Z',color);
  }
  circulo(x,y,r,color=N,grosor=0) {
    const a='a'+r+' '+r+' 0 1 0 ';
    this.path('M'+(x-r)+' '+y+a+(r*2)+' 0'+a+(-r*2)+' 0Z',color,grosor);
  }
  texto(t,x,y,tamano,color=N,ancho=94,peso=700) {
    this.piezas.push({texto:String(t).slice(0,100),x,y,tamano,color,ancho,peso});
  }
  // Coordenadas locales con origen trasladado, escala (con signo) y giro en grados.
  grupo(x,y,sx=1,sy=sx,ang=0) {
    const g = new Trazo();
    this.piezas.push({g,x,y,sx,sy,ang});
    return g;
  }
  cuerpo() {
    return this.piezas.map(q=>{
      if (q.g) return '<g transform="translate('+num(q.x)+' '+num(q.y)+') rotate('+q.ang+') scale('+num(q.sx)+' '+num(q.sy)+')">'+q.g.cuerpo()+'</g>';
      if (q.texto !== undefined) {
        const comprime = q.texto.length*q.tamano*.62>q.ancho ? ' textLength="'+q.ancho+'" lengthAdjust="spacingAndGlyphs"' : '';
        return '<text x="'+q.x+'" y="'+(q.y+q.tamano*.35)+'" fill="'+q.color+'" text-anchor="middle" font-family="'+fuente+'" font-weight="'+q.peso+'" font-size="'+q.tamano+'"'+comprime+'>'+escapar(q.texto)+'</text>';
      }
      return '<path d="'+q.d+'" '+(q.grosor ? 'fill="none" stroke="'+q.color+'" stroke-width="'+q.grosor+'" stroke-linejoin="'+q.union+'" stroke-linecap="'+q.extremo+'"' : 'fill="'+q.color+'" fill-rule="evenodd"')+'/>';
    }).join('');
  }
  svg() {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+this.w+' '+this.h+'" width="'+this.w+'" height="'+this.h+'">'+this.cuerpo()+'</svg>';
  }
  pintar(ctx,x,y,w,h) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(w/this.w,h/this.h);
    this.trazar(ctx);
    ctx.restore();
  }
  trazar(ctx) {
    for (const q of this.piezas) {
      if (q.g) {
        ctx.save();
        ctx.translate(q.x,q.y);
        ctx.rotate(q.ang*Math.PI/180);
        ctx.scale(q.sx,q.sy);
        q.g.trazar(ctx);
        ctx.restore();
      } else if (q.texto !== undefined) {
        ctx.fillStyle=q.color;
        ctx.font=q.peso+' '+q.tamano+'px '+fuente;
        ctx.textAlign='center';
        ctx.textBaseline='alphabetic';
        ctx.fillText(q.texto,q.x,q.y+q.tamano*.35,q.ancho);
      } else if (q.grosor) {
        ctx.strokeStyle=q.color;
        ctx.lineWidth=q.grosor;
        ctx.lineCap=q.extremo;
        ctx.lineJoin=q.union;
        ctx.stroke(new Path2D(q.d));
      } else {
        ctx.fillStyle=q.color;
        ctx.fill(new Path2D(q.d),'evenodd');
      }
    }
  }
}

export function recuadro(g, fondo=A, orla=B, radio=5, filete=1.5) {
  g.caja(0,0,g.w,g.h,orla,radio);
  g.caja(filete,filete,g.w-2*filete,g.h-2*filete,fondo,radio-filete);
}

// Flecha con extremo triangular y cola recta. 0° apunta al norte.
export function flecha(g,x,y,ancho,alto,giro=0,color=N) {
  g.grupo(x,y,ancho/100,alto/100,giro).path('M0 -50L50 -15H15V50H-15V-15H-50Z',color);
}

export function rotonda(g,x,y,radio,color=N) {
  const d=g.grupo(x,y,radio/50);
  for (let i=0;i<3;i++) {
    const a=d.grupo(0,0,1,1,i*120-7);
    a.path('M32 -27A42 42 0 0 0 -18 -38L-22 -49L-33 -23L-6 -20L-12 -26A28 28 0 0 1 21 -18Z',color);
  }
}

export function fin(g,x,y,r,color=R) {
  g.grupo(x,y,r/50,r/50,-45).caja(-50,-6,100,12,color);
}

// Cifras de tráfico trazadas a mano sobre una caja de 72×100. No dependen
// de la sustitución de Arial/DIN en el navegador ni del redondeo de hinting.
const digitos = [
  'M36 0C11 0 1 19 1 50S11 100 36 100S71 81 71 50S61 0 36 0ZM36 17C47 17 51 27 51 50S47 83 36 83S21 73 21 50S25 17 36 17Z',
  'M10 19Q28 15 31 2H49V98H28V29Q19 35 10 35Z',
  'M3 32C3 10 18 0 37 0C56 0 69 11 69 29Q69 46 46 62L25 81H70V98H2Q3 77 17 64L39 45Q50 36 49 28Q49 17 36 17Q22 17 22 32Z',
  'M3 29Q5 0 37 0Q67 1 68 26Q68 40 55 47Q71 52 71 71Q69 100 35 100Q3 100 1 68H20Q21 84 36 84Q51 84 51 70Q51 56 34 56H27V41H34Q48 41 48 28Q47 16 35 16Q23 16 22 29Z',
  'M39 2H60V62H72V79H60V98H41V79H0V61ZM41 27L17 62H41Z',
  'M12 2H66V19H27L24 40Q30 34 43 34Q70 35 71 66Q71 100 35 100Q5 100 2 72H22Q25 84 37 84Q51 83 51 66Q51 49 37 49Q26 49 22 57L5 55Z',
  'M69 26H50Q48 16 38 16Q22 16 21 43Q29 34 42 34Q70 35 71 65Q71 99 37 100Q1 100 1 51Q2 0 39 0Q65 0 69 26ZM37 49Q22 50 22 66Q23 84 37 84Q52 84 51 66Q51 50 37 49Z',
  'M3 2H69V18Q37 53 34 98H12Q18 52 48 20H3Z',
  'M36 0Q67 0 68 26Q68 39 56 46Q71 52 71 71Q71 100 36 100Q1 100 1 71Q1 52 16 46Q4 39 4 26Q5 0 36 0ZM36 15Q24 15 24 28Q24 40 36 40Q48 40 48 28Q48 15 36 15ZM36 55Q21 55 21 70Q21 84 36 84Q51 84 51 70Q51 55 36 55Z',
];
export function numero(g,v,x,y,ancho,alto,color=N) {
  const str=String(v);
  if (!/^\d{1,3}$/.test(str)) throw new RangeError('Se requiere una cifra de 0 a 999');
  const q=g.grupo(x-ancho/2,y-alto/2,ancho/(str.length*78-6),alto/100);
  [...str].forEach((ch,i)=>{
    const a=q.grupo(i*78,0);
    if(ch==='9') a.grupo(72,100,-1,-1).path(digitos[6],color);
    else a.path(digitos[+ch],color);
  });
}
