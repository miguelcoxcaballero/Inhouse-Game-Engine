let canvas, ctx, plano, cuadro, w, h, dpr, mpp, cx, cz;
let muestras = [], inicio = 0, pintados = 0;
const pi = Math.PI;

function crearBase({x,z,base,real}) {
  ({w,h,dpr,mpp} = base);
  const a = Math.round(w*dpr), b = Math.round(h*dpr);
  if (canvas.width!==a || canvas.height!==b) { canvas.width=a; canvas.height=b; }
  cx = x; cz = z;
  const lado = Math.ceil(2.5*base.radio/mpp*dpr);
  if (!plano || plano.width!==lado) plano = new OffscreenCanvas(lado,lado);
  cuadro = lado/2;
  const g = plano.getContext('2d',{alpha:false});
  g.setTransform(1,0,0,1,0,0);
  g.fillStyle = real ? '#e1e9e9' : '#dfe9df';
  g.fillRect(0,0,lado,lado);
  const s = dpr/mpp;
  g.setTransform(s,0,0,s,cuadro,cuadro);
  // Marcas de escala en metros fijas al terreno.
  const salto = mpp>.9 ? 100 : 50, borde = cuadro/s;
  g.fillStyle = real ? '#c1d0d6' : '#bccfbf';
  for(let px=Math.floor((x-borde)/salto)*salto-x;px<borde;px+=salto) {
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
  capas.forEach((v,i)=>pintar(i,real?'#bdced4':'#acc4b8',ancho[i]+mpp*2.6));
  capas.forEach((v,i)=>pintar(i,['#f7fafb','#fff',real?'#ffe5ab':'#fff'][i],ancho[i]));
  if (!real) {
    g.setLineDash([4.5*mpp,6*mpp]);
    g.lineCap='butt';
    for (const i of [1,2]) pintar(i,'#a2b9c9',1.25*mpp);
    g.setLineDash([]);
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
  ctx.rotate(rumbo);
  ctx.beginPath();ctx.arc(0,0,28,0,pi*2);ctx.fillStyle='#377df025';ctx.fill();
  ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(14,14);ctx.lineTo(0,8);ctx.lineTo(-14,14);ctx.closePath();
  ctx.shadowBlur=6;ctx.shadowOffsetY=3;ctx.shadowColor='#22468052';
  ctx.lineWidth=6;ctx.lineJoin='round';ctx.strokeStyle='#fff';ctx.stroke();
  ctx.fillStyle='#1f59db';ctx.fill();
  ctx.restore();
  const largo = [10,20,50,100,200,500].find(u=>u/mpp>=48) || 500;
  const y=h-123;
  ctx.strokeStyle='#52687c';ctx.fillStyle='#293e51';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(20,y-5);ctx.lineTo(20,y);ctx.lineTo(20+largo/mpp,y);ctx.lineTo(20+largo/mpp,y-5);
  ctx.stroke();ctx.font='600 11px system-ui';ctx.fillText(largo+' m',20,y-8);
}

self.onmessage = ({data:m}) => {
  if (m.lienzo) {
    canvas = m.lienzo;
    ctx = canvas.getContext('2d',{ alpha:false,desynchronized:true });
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
