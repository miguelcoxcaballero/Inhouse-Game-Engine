// Diagnóstico de la cámara delantera. Solo se carga en páginas de medición.
// Todas las posiciones usan metros a lo largo y a lo ancho de la vía.
// Se mantiene el carril izquierdo de paso con su pintura y su verdad original.
import * as THREE from 'three';
import {foto} from './captura.js';
import {rng} from '../src/util.js';

function escena(road, m, caso) {
  const pos = [], color = [], opacos = [], velos = [];
  const azar = rng(m.semilla * 997 + m.indice * 6521);
  function punto(d, u, h) {
    const p = road.at(m.s + m.sentido*d, m.sentido*u);
    return [p.x, p.y+h, p.z];
  }
  function cara(c, a, b, d, e, k=1, sombra=false) {
    const i = pos.length/3, rgb = new THREE.Color(c).multiplyScalar(k);
    const indices = sombra ? velos : opacos;
    for (const v of [a,b,d,e]) {
      pos.push(...punto(...v));
      color.push(rgb.r,rgb.g,rgb.b);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function franja(c,d,f,u,v,y,k=1,sombra=false) {
    cara(c,[d,u,y],[d,v,y],[f,v,y],[f,u,y],k,sombra);
  }
  function frente(c,d,u,v,y,h,k=1) {
    cara(c,[d,u,y],[d,v,y],[d,v,h],[d,u,h],k);
  }
  const blanco = 0xfffceb, negro = 0x171b21, rojo = 0xde2308;
  function cono(d,u) {
    franja(negro,d-.2,d+.2,u-.2,u+.2,.038);
    franja(negro,d-.22,d+.27,u-.23,u+.48,.027,1,true);
    const pisos = [.04,.21,.33,.46,.58,.73];
    const p = (i,h) => {
      const t = i*Math.PI/6, r = .167-.18*h;
      return [d+Math.cos(t)*r,u+Math.sin(t)*r,h];
    };
    for(let i=0;i<12;i++) for(let j=1;j<pisos.length;j++) {
      const a = pisos[j-1], b = pisos[j];
      cara(j%2 ? 0xff4300 : blanco,p(i,a),p(i+1,a),p(i+1,b),p(i,b),1.5+.76*Math.sin(i*.524));
    }
  }
  function obras() {
    const inicio = azar.range(4,13);
    for(let d=inicio;d<90;d+=3.8) {
      const u = Math.max(6.88,9.96-(d-inicio)*.19);
      cono(d,u+azar.range(-.06,.06));
      if (u>6.9) continue;
      // Barreras separadas de la marca. Las marcas propias siguen visibles.
      frente(rojo,d,7.23,7.73,0,.7);
      cara(blanco,[d,7.23,.7],[d,7.73,.7],[d+3.68,7.73,.7],[d+3.68,7.23,.7],.78);
      cara(Math.round((d-inicio)/3.8)%2?rojo:blanco,[d,7.23,.02],[d,7.23,.7],
        [d+3.68,7.23,.7],[d+3.68,7.23,.02],.73);
    }
    const a = inicio+12;
    frente(negro,a+.04,8.35,8.52,0,2.1);
    frente(0xffaf00,a,7.45,9.43,.74,2.13,1.4);
    frente(negro,a-.01,7.53,9.35,.82,2.05);
    for(const z of [-1,1]) for(const u of [7.71,8.51])
      cara(0xffc12d,[a-.02,u,1.435],[a-.02,u+.36,1.435],
        [a-.02,u+.72,1.435+z*.51],[a-.02,u+.36,1.435+z*.51],3.7);
    for (const u of [7.64,9.23]) frente(0xff9900,a,u-.14,u+.14,2.13,2.38,4);
  }
  function tunel() {
    // Bóveda de una calzada con vanos de luminarias y bordillos reflectantes.
    const inicio=azar()<.5 ? azar.range(-42,-4) : azar.range(5,22);
    const fin=inicio+azar.range(79,106);
    const arco=(d,i,dr=0)=>{
      const t=(i/28-.5)*Math.PI;
      return [d,7.18+(5.06+dr)*Math.sin(t),3.22+(3.1+dr)*Math.cos(t)];
    };
    const ambiente=m.hora==='anochecer' ? .26 : m.hora==='tarde' ? .67 : 1;
    const luz=(k=1)=>k*ambiente;
    if (inicio>0) {
      // Talud y muros de contención por fuera de las dos marcas de paso.
      const pie=u=>Math.max(0,7.18-.6*Math.max(0,Math.abs(u)-7));
      const cima=u=>Math.max(pie(u)+.25,9.3+2.35*Math.cos(u*.09)+.72*Math.sin(u*.32)-.006*u*u);
      for(let u=-35;u<35;u++) {
        const a=7.18+u,b=a+1;
        cara(0x697044,[inicio+.2,a,pie(u)],[inicio+.2,b,pie(u+1)],
          [inicio+6,b,cima(u+1)],[inicio+6,a,cima(u)],luz(.69+.08*Math.sin(u*.44)));
      }
      for(let i=0;i<28;i++) {
        const a=arco(inicio,i),b=arco(inicio,i+1);
        cara(0xaaa699,a,b,[inicio,b[1],7.28],[inicio,a[1],7.28],luz(.82));
        const seccion=(p,h)=>arco(inicio-.09,p,h);
        cara(0x494945,seccion(i,.01),seccion(i+1,.01),seccion(i+1,.52),seccion(i,.52),luz());
        cara(0xc5c1b6,arco(inicio-.12,i+.02,.02),arco(inicio-.12,i+.98,.02),
          arco(inicio-.12,i+.98,.47),arco(inicio-.12,i+.02,.47),luz(.83+.06*Math.sin(i*3)));
      }
      for(const [u,z] of [[2.12,-1],[12.24,1]]) {
        const v=u+1.94*z;
        frente(0xa6a193,inicio,u,v,-.2,7.28,luz(.79));
        frente(0xbcb9ac,inicio-.085,u,u+.48*z,-.1,3.22,luz());
        frente(0x494c49,inicio-.11,u,u+.48*z,-.1,.98,luz());
        for(let i=0;i<4;i++) frente(i%2 ? 0xfed569 : 0x39332e,inicio-.12,u+.03*z,u+.44*z,i*.24,.24*(i+1),1.2);
        // Piezas del ala escalonadas hacia el arcén.
        for(let j=0;j<14;j++) {
          const borde=(i,y)=>[inicio-.32*i,v+.74*z*i,y];
          const a=7.28-.44*j, b=a-.44;
          cara(0x928e81,borde(j,-.1),borde(j+1,-.1),borde(j+1,b-.19),borde(j,a-.19),luz(.92+.055*Math.sin(j*2.7)));
          cara(0x656154,borde(j,a-.19),borde(j+1,b-.19),borde(j+1,b),borde(j,a),luz());
        }
      }
      frente(0x665f50,inicio-.05,.14,14.22,7.1,7.29,luz());
      frente(0xd0ccb9,inicio-.06,.14,14.22,7.22,7.38,luz());
    }
    for(let j=0;inicio+2*j<fin;j++) {
      const d=inicio+2*j,f=Math.min(fin,d+2), luz=.72+.21*Math.cos(j*Math.PI/2);
      for(let i=0;i<28;i++) {
        const k=(i===7||i===20) && j%4===0;
        cara(k ? 0xfff4cd : 0x504d47,arco(d,i),arco(d,i+1),arco(f,i+1),arco(f,i),
          k ? 6 : luz*(.31+.5*Math.abs(i-13.5)/13.5));
      }
      for(const [u,z] of [[2.12,1],[12.24,-1]]) {
        const pared=(h1,h2,c,b)=>{
          const a=u+z*b;
          cara(c,[d,a,h1],[d,a,h2],[f,a,h2],[f,a,h1],luz);
        };
        pared(-.03,.49,0x444644,0);
        pared(.49,.69,0xb57739,0);
        pared(.69,2.45,0x979e99,0);
        pared(2.45,3.22,0x5d5c56,0);
        pared(0,.21,j%2 ? 0xaeae9e : 0x383c3c,.24);
        franja(0x797875,d,f,u,u+z*.24,.21);
        if (j%4===1) frente(0xffad48,d,u,u+z*.14,.55,.69,4);
      }
      franja(0x090c13,d,f,2.13,12.23,.022,1,true);
    }
  }
  function salida() {
    // Inicio de la divergencia en la banda derecha. Acaba en el arcén.
    const inicio=azar.range(5,19);
    const borde=d=>6.77+Math.min(1.71,Math.max(0,d-inicio)*.069);
    for(let d=0;d<96;d+=2) {
      const f=d+2,a=borde(d),b=borde(f);
      for (const [u,v,ancho] of [[a,b,.14],[a+3.37,b+3.37,.17]]) {
        cara(blanco,[d,u,.032],[d,u+ancho,.032],[f,v+ancho,.032],[f,v,.032],1.18);
      }
      if(a>7.23) cara(blanco,[d,6.78,.036],[d+.43,6.78,.036],[f,b,.036],[f-.43,b-.03,.036]);
    }
    const d=inicio+22;
    frente(0x767d82,d,11.98,12.20,0,7.1);
    frente(0x62676b,d,6.62,12.2,6.56,6.90);
    frente(blanco,d-.02,7.1,11.86,4.59,7.29);
    frente(0x06429a,d-.04,7.20,11.76,4.69,7.19);
    // Letras trazadas en el plano del cartel, sin tipografía ni imagen externa.
    const S=[[[6,9],[5,10],[1,10],[0,9],[0,6],[1,5],[5,5],[6,4],[6,1],[5,0],[1,0],[0,1]]];
    const A=[[[0,0],[2.5,10],[3.5,10],[6,0]],[[1,4],[5,4]]];
    const L=[[[0,10],[0,0],[5.5,0]]], I=[[[0,10],[0,0]]];
    const D=[[[0,0],[0,10],[4,10],[6,8],[6,2],[4,0],[0,0]]];
    let x=7.49;
    for (const letra of [S,A,L,I,D,A]) {
      for (const trazo of letra) {
        for (let i=1;i<trazo.length;i++) {
          const [u,v]=trazo[i-1],[a,b]=trazo[i];
          const ang=Math.atan2(b-v,a-u), c=.70*Math.cos(ang),s=.70*Math.sin(ang);
          const p=(u,v)=>[d-.065,x+.044*u,5.94+.055*v];
          cara(blanco,p(u-s-.6*c,v+c-.6*s),p(u+s-.6*c,v-c-.6*s),
            p(a+s+.6*c,b-c+.6*s),p(a-s+.6*c,b+c+.6*s),1.25);
        }
      }
      x+=letra===I ? .145 : .403;
    }
    cara(blanco,[d-.06,9.70,5.25],[d-.06,9.95,5.04],[d-.06,11.28,6.50],[d-.06,11.03,6.71]);
    frente(blanco,d-.06,10.18,11.27,6.42,6.72);
    frente(blanco,d-.06,10.97,11.27,5.61,6.71);
  }
  ({tunel,obras,salida})[caso]();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  g.setIndex([...opacos,...velos]);
  const opciones={side:THREE.DoubleSide, vertexColors:true};
  const mats = [new THREE.MeshBasicMaterial(opciones)];
  g.addGroup(0,opacos.length,0);
  if (velos.length) {
    g.addGroup(opacos.length,velos.length,1);
    mats.push(new THREE.MeshBasicMaterial({...opciones,transparent:true,opacity:.76,depthWrite:false,forceSinglePass:true}));
  }
  return new THREE.Mesh(g,mats);
}

function autovia(road, m) {
  if (m.conTrafico || m.carril!==1) return false;
  for(let t=-46;t<=140;t+=2) {
    const p=road.prof(m.s+t*m.sentido);
    if(p.kind!=='A' || p.div!==6.5 || p.edge!==10 || p.pave!==12.5) return false;
  }
  return true;
}

export async function contrastes(indice) {
  const {road,sens}=window.sim;
  const m=await foto(indice,false,autovia);
  if (!m) return null;
  const lienzo=document.createElement('canvas'), ctx=lienzo.getContext('2d',{alpha:false});
  lienzo.width=640;
  lienzo.height=360;
  const fotos={control:m.jpg};
  delete m.jpg;
  for (const caso of ['tunel','obras','salida']) {
    const modelo=escena(road,m,caso);
    sens.escena.add(modelo);
    try {
      const {px}=await sens.imagen('del',window.sim.Mc,indice*.1,false);
      ctx.putImageData(new ImageData(px,640,360),0,0);
      fotos[caso]=lienzo.toDataURL('image/jpeg',.965).split(',')[1];
    } finally {
      sens.escena.remove(modelo);
      modelo.geometry.dispose();
      modelo.material.forEach(x=>x.dispose());
    }
  }
  return {m,fotos};
}
