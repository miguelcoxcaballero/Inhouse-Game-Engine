import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Una cuneta de prueba para examinar las piezas. No sustituye a la carretera
// del simulador. Los colores del cielo y las dos capas de relieve son propios.
function cielo(noche) {
  const c=document.createElement('canvas'),w=c.width=768,h=c.height=640;
  const g=c.getContext('2d'),f=g.createLinearGradient(0,0,0,h);
  const tonos=noche?['#09132b','#203858','#60769b']:['#63a5de','#b9dafa','#ffefd7'];
  f.addColorStop(0,tonos[0]);f.addColorStop(.42,tonos[1]);f.addColorStop(.75,tonos[2]);
  g.fillStyle=f;g.fillRect(0,0,w,h);
  if(noche){
    for(let i=0;i<60;i++){
      g.fillStyle='rgba(236,245,255,'+(.10+(i*7%11)*.03)+')';
      g.beginPath();g.arc((i*177.43)%w,(i*i*39.12)%250,.6+.1*(i%6),0,Math.PI*2);g.fill();
    }
  } else {
    for(let i=0;i<10;i++){
      g.save();g.translate((i*117.6)%w,130+(i*i*55.14)%190);
      g.scale(1,.11);g.rotate(i*.2);
      const n=g.createRadialGradient(0,0,2,0,0,152);
      n.addColorStop(0,'rgba(255,255,255,.35)');n.addColorStop(1,'rgba(255,255,255,0)');
      g.fillStyle=n;g.fillRect(-155,-155,310,310);g.restore();
    }
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  return t;
}

function grava() {
  const c=document.createElement('canvas'),w=c.width=c.height=256;
  const g=c.getContext('2d'),a=g.createImageData(w,w);
  for(let i=0;i<w*w;i++){
    const valor=196+Math.floor((Math.sin(i*84.257)+Math.cos(i*i*1.989))*26);
    for(let k=0;k<3;k++)a.data[i*4+k]=valor;
    a.data[i*4+3]=255;
  }
  g.putImageData(a,0,0);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(28,92);return t;
}

export function paisaje(e) {
  const cielos=[cielo(false),cielo(true)],piedra=grava();
  const sol=new T.DirectionalLight('#fffaf3',3.3),amb=new T.HemisphereLight('#e4f2ff','#a29b90',2);
  sol.position.set(-5.3,8.5,6);
  e.add(sol,amb);
  const material=(color,metalness=0,roughness=.86)=>{
    const m=new T.MeshStandardNodeMaterial({color,metalness,roughness});
    return m;
  };
  function malla(geo,mat){
    const o=new T.Mesh(geo,mat);
    e.add(o);
    return o;
  }
  const terreno=material('#91845c'),asfalto=material('#525860'),arido=material('#b79c72');
  for(const a of [terreno,asfalto,arido])a.map=piedra;
  const zona=(x,y,w,mat)=>malla(new T.PlaneGeometry(w,150).rotateX(-Math.PI/2).translate(x,y,-32),mat);
  zona(0,-.045,220,terreno);
  zona(-5.1,-.005,11.8,arido);
  zona(-5.8,0,10.05,asfalto);
  zona(-1.32,.004,.14,material('#eeefe9'));
  const rayas=[];
  for(let i=-1;i<13;i++)rayas.push(new T.BoxGeometry(.13,.01,3.8).translate(-4.65,.002,-7*i));
  malla(mergeGeometries(rayas),material('#e5e9e9'));
  // Horizonte quebrado en dos planos con arbolado bajo en la vaguada.
  for(let j=0;j<2;j++){
    const s=new T.Shape();s.moveTo(-145,-1);
    for(let i=-145;i<=145;i++) {
      const y=2.2+(1-j)*4.5+1.6*Math.sin(i*.08)+.73*Math.sin(i*.37+1.45*j)+.35*Math.cos(2.4*i*i);
      s.lineTo(i,y);
    }
    s.lineTo(145,-1);s.closePath();
    malla(new T.ShapeGeometry(s).translate(0,0,j===0?-97:-62),material(j===0?'#687c91':'#68795f'));
  }

  const matas=[],troncos=[];
  for(let i=0;i<96;i++){
    const x=-55+(i*7.58)%110,z=-15-(i*2.35%38),a=.5+Math.abs(Math.sin(i*12.23))*.85;
    if(x> -11&&x<1.6)continue;
    troncos.push(new T.CylinderGeometry(.065,.13,a*2,5).translate(x,a,z));
    for(let j=0;j<3;j++)matas.push(new T.IcosahedronGeometry(a*(1-j*.16))
      .scale(1.5,1.08,1.35).translate(x+Math.sin(j*3.5+i)*a,(1.8+j*.47)*a,z));
  }
  malla(mergeGeometries(troncos),material('#665246'));
  malla(mergeGeometries(matas),material('#455b2d'));
  // Pequeños grupos de hierba en el borde del arcén.
  const posiciones=[];
  for(let i=0;i<1800;i++){
    const x=.54+(i*1.754)%5.1,z=1-(i*i*5.31)%18,y=.1+.20*Math.abs(Math.sin(i*94.44));
    posiciones.push(x,-.03,z,x+.06,-.03,z,x+.1*Math.cos(i),y,z+.045);
  }
  const hierba=new T.BufferGeometry();
  hierba.setAttribute('position',new T.Float32BufferAttribute(posiciones,3));hierba.computeVertexNormals();
  const verde=material('#a79a52');verde.side=T.DoubleSide;
  malla(hierba,verde);
  // Poste de referencia, línea de borde y piezas de defensa metálica.
  const defensa=[],uniones=[];
  for(let i=0;i<26;i++){
    const z=-2-i*2.4;
    uniones.push(new T.BoxGeometry(.12,.77,.09).translate(.9,.36,z));
    for(const sy of [-1,1])defensa.push(new T.BoxGeometry(.11,.145,2.4).rotateZ(sy*.39).translate(.81,.59+sy*.10,z-1.2));
    defensa.push(new T.BoxGeometry(.055,.105,2.4).translate(.865,.59,z-1.2));
  }
  malla(mergeGeometries(defensa),material('#b8c2c7',.3,.52));
  malla(mergeGeometries(uniones),material('#8e989e',.38,.54));
  const proyector=new T.SpotLight('#ffefd4',0,24,.46,.54,1.25);
  proyector.position.set(0,.82,5);
  proyector.target.position.set(0,.61,-4);e.add(proyector,proyector.target);
  e.fog=new T.FogExp2('#c4def5',.013);
  return (noche,faros)=>{
    e.background=cielos[+noche];
    e.fog.color.set(noche?'#202f49':'#c4def5');
    e.fog.density=noche?.027:.012;
    amb.intensity=noche?.12:1.75;
    sol.intensity=noche?.075:2.55;
    proyector.intensity=faros?8.7:0;
  };
}
