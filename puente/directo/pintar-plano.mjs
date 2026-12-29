let canvas, ctx, plano, cuadro, w, h, dpr, mpp, cx, cz;
let muestras = [], inicio = 0, pintados = 0;
const pi = Math.PI;

// El recorte de calles se lee en cada giro. Mantener los tres lienzos en
// 2D con la misma preferencia evita transferir su contenido hacia y desde
// la GPU que ya comparten el juego y Android.
const opciones = { alpha:false, willReadFrequently:true };

// Los índices corresponden a USO de mapa/plantas.js. La misma capa que
// reparte la vegetación del escenario explica ríos, parques y manzanas.
const colorUso = [
  0xe9efe3, 0xeff2f3, 0xb5dcf5, 0xb2d9be, 0xd5e7cc, 0xbfe5c7, 0xe1eac9,
  0xdde8c4, 0xd4eccc, 0xeee9db, 0xe0e7eb, 0xeeeae5, 0xd1ebce,
];

function fondo(g,{suelo,muros}) {
  for (const {x,z,w,h,paso,pixeles} of suelo || []) {
    const raster = new OffscreenCanvas(w,h);
    const capa = raster.getContext('2d',opciones);
    const datos = capa.createImageData(w,h);
    for (let i=0;i<pixeles.length;i++) {
      const c = colorUso[pixeles[i]] ?? 0xe1e9e9;
      const j = i*4;
      datos.data[j] = c>>16;
      datos.data[j+1] = (c>>8)&255;
      datos.data[j+2] = c&255;
      datos.data[j+3] = 255;
    }
    capa.putImageData(datos,0,0);
    g.drawImage(raster,x,z,w*paso,h*paso);
  }
  if (muros?.length) {
    g.beginPath();
    for (let j=0;j<muros.length;j+=4) {
      g.moveTo(muros[j],muros[j+1]);
      g.lineTo(muros[j+2],muros[j+3]);
    }
    g.strokeStyle='#c8d3db';
    g.lineWidth=1.1*mpp;
    g.stroke();
  }
}

function crearBase({x,z,base,real}) {
  ({w,h,dpr,mpp} = base);
  const a = Math.round(w*dpr), b = Math.round(h*dpr);
  if (canvas.width!==a || canvas.height!==b) { canvas.width=a; canvas.height=b; }
  cx = x; cz = z;
  const lado = Math.ceil(2.5*base.radio/mpp*dpr);
  if (!plano || plano.width!==lado) plano = new OffscreenCanvas(lado,lado);
  cuadro = lado/2;
  const g = plano.getContext('2d',opciones);
  g.setTransform(1,0,0,1,0,0);
  g.fillStyle = real ? '#e1e9e9' : '#dfe9df';
  g.fillRect(0,0,lado,lado);
  const s = dpr/mpp;
  g.setTransform(s,0,0,s,cuadro,cuadro);
  if (real) fondo(g,base);
  // Marcas de escala en metros fijas al terreno.
  const salto = mpp>.9 ? 100 : 50, borde = cuadro/s;
  g.fillStyle = real ? '#c1d0d6' : '#bccfbf';
  if (!base.suelo?.length) for(let px=Math.floor((x-borde)/salto)*salto-x;px<borde;px+=salto) {
    for(let pz=Math.floor((z-borde)/salto)*salto-z;pz<borde;pz+=salto) {
      g.fillRect(px-mpp,pz-mpp,2*mpp,2*mpp);
    }
  }
  g.lineCap='round';g.lineJoin='round';
  const capas = base.vias.map(lineas => {
    const p = new Path2D();
    for(let j=0;j<lineas.length;j+=4) {
      if (!j || lineas[j]!==lineas[j-2] || lineas[j+1]!==lineas[j-1]) p.moveTo(lineas[j],lineas[j+1]);
      p.lineTo(lineas[j+2],lineas[j+3]);
    }
    return p;
  });
  const pintar = (i,color,ancho) => {
    g.strokeStyle=color;
    g.lineWidth=ancho;
    g.stroke(capas[i]);
  };
  const ancho = [Math.max(3*mpp,5),Math.max(5*mpp,8),Math.max(7*mpp,12)];
  capas.forEach((v,i)=>pintar(i,real?'#c5d3d9':'#acc4b8',ancho[i]+mpp*2.6));
  capas.forEach((v,i)=>pintar(i,['#f7fafb','#fff',real?'#ffe5ab':'#fff'][i],ancho[i]));
  if (!real) {
    g.setLineDash([4.5*mpp,6*mpp]);
    g.lineCap='butt';
    for (const i of [1,2]) pintar(i,'#a2b9c9',1.25*mpp);
    g.setLineDash([]);
  }
}

let ruta=null;
function guia(x,z,tramo) {
  const xFin=(ruta.at(-2)-x)/mpp,zFin=(ruta.at(-1)-z)/mpp;
  ctx.lineJoin=ctx.lineCap='round';
  if(tramo*2<ruta.length-2) {
    ctx.beginPath();
    ctx.moveTo(0,0);
    for(let i=2*(tramo+1);i<ruta.length;i+=2)
      ctx.lineTo((ruta[i]-x)/mpp,(ruta[i+1]-z)/mpp);
    ctx.strokeStyle='#fff';ctx.lineWidth=9;ctx.stroke();
    ctx.strokeStyle='#2252d9';ctx.lineWidth=5.5;ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(xFin,zFin,8,0,2*pi);
  ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle='#be244e';ctx.fill();
  ctx.beginPath();ctx.arc(xFin,zFin,2.7,0,2*pi);ctx.fillStyle='#fff';ctx.fill();
}

function pintarCoches(a) {
  ctx.lineWidth=1.2;
  for (let i=0;i<a.length;i+=6) {
    const largo=Math.max(9,a[i+3]/mpp), ancho=Math.max(5,a[i+4]/mpp);
    ctx.save();
    ctx.translate(a[i]/mpp,a[i+1]/mpp);
    ctx.rotate(a[i+2]);
    ctx.beginPath();
    ctx.roundRect(-largo/2,-ancho/2,largo,ancho,Math.min(ancho*.4,2));
    ctx.strokeStyle='#fff';ctx.stroke();
    ctx.fillStyle='#416383';ctx.fill();
    ctx.fillStyle='#c9dded';
    ctx.fillRect(largo*.12,-ancho*.35,Math.max(1.4,largo*.14),ancho*.7);
    if (a[i+5]) {
      ctx.fillStyle='#f16654';
      ctx.fillRect(-largo*.5,-ancho*.33,2,ancho*.66);
    }
    ctx.restore();
  }
}

function pintar(m) {
  if (m.base) crearBase(m);
  const {x,z,angulo,rumbo} = m;
  const ultimo = muestras.at(-1);
  if (ultimo && Math.hypot(x-ultimo.x,z-ultimo.z)>80) muestras = [];
  if (!ultimo || Math.hypot(x-ultimo.x,z-ultimo.z)>=1.6) {
    muestras.push({x,z});
    if (muestras.length>240) muestras.shift();
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const ox=w/2, oz=h*.57;
  ctx.save();
  ctx.translate(ox,oz);
  ctx.rotate(-angulo);
  ctx.drawImage(plano,(cx-x)/mpp-cuadro/dpr,(cz-z)/mpp-cuadro/dpr,plano.width/dpr,plano.height/dpr);
  if (muestras.length>1) {
    ctx.beginPath();
    for (const p of muestras) ctx.lineTo((p.x-x)/mpp,(p.z-z)/mpp);
    ctx.lineTo(0,0);
    ctx.lineWidth=4;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.strokeStyle='#6297ef';ctx.stroke();
  }
  if (m.ruta!==undefined) ruta=m.ruta;
  if (ruta && Number.isInteger(m.tramo)) guia(x,z,m.tramo);
  if (m.trafico) pintarCoches(m.trafico);
  ctx.rotate(rumbo);
  ctx.beginPath();ctx.arc(0,0,28,0,pi*2);ctx.fillStyle='#377df025';ctx.fill();
  ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(14,14);ctx.lineTo(0,8);ctx.lineTo(-14,14);ctx.closePath();
  ctx.shadowBlur=6;ctx.shadowOffsetY=3;ctx.shadowColor='#22468052';
  ctx.lineWidth=6;ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.stroke();
  ctx.fillStyle='#1f59db';ctx.fill();
  ctx.restore();
  // En un móvil corto la escala se sitúa a la altura de la flecha.
  // Acotarla a su izquierda para todas las combinaciones de zoom.
  const x0=w<245?10:20, y=h-(m.trafico?(h<=490?112:145):h<395?91:123);
  const espacio=w/2-x0-32;
  const opciones=[5,10,20,50,100,200,500];
  const largo=Math.min(opciones.find(u=>u/mpp>=48)||500,
    opciones.findLast(u=>u/mpp<=espacio)||5);
  ctx.strokeStyle='#52687c';ctx.fillStyle='#293e51';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x0,y-5);ctx.lineTo(x0,y);ctx.lineTo(x0+largo/mpp,y);ctx.lineTo(x0+largo/mpp,y-5);
  ctx.stroke();ctx.font='600 11px system-ui';ctx.fillText(largo+' m',x0,y-8);
}

self.onmessage = ({data:m}) => {
  if (m.lienzo) {
    canvas = m.lienzo;
    ctx = canvas.getContext('2d',opciones);
    return;
  }
  pintar(m);
  const ahora = performance.now(), respuesta = {dibujado:true};
  if (!inicio || ahora-inicio>2400) {inicio=ahora; pintados=0;}
  if (++pintados && ahora-inicio>1000) {
    respuesta.fps=pintados*1000/(ahora-inicio);
    inicio=ahora;
    pintados=0;
  }
  self.postMessage(respuesta);
};
