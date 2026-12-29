// Guía del GPS del coche. Usa solo las calles ya cargadas del simulador.
// No envía órdenes al piloto, no consulta GPS real ni servidores de mapas.
const RAD = Math.PI / 180;
const limitar = (a,m,M) => Math.max(m,Math.min(M,a));
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const punto = (v,i) => ({x:v.x[i],z:v.z[i]});
const valido = p => p && Number.isFinite(p.x) && Number.isFinite(p.z);

export function desdePantalla(u,v,{x,z,angulo,w,h,mpp}) {
  const dx=(u-w/2)*mpp, dz=(v-h*.57)*mpp;
  const c=Math.cos(angulo),s=Math.sin(angulo);
  return {x:x+dx*c-dz*s,z:z+dx*s+dz*c};
}

function proyectar(a,b,p) {
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
  if (!(l>.001)) return null;
  const t=limitar(((p.x-a.x)*dx+(p.z-a.z)*dz)/(l*l),0,1);
  const x=a.x+t*dx,z=a.z+t*dz;
  return {x,z,t,l,d:Math.hypot(p.x-x,p.z-z),tx:dx/l,tz:dz/l};
}

// Si hay dos alturas, para el origen se prefiere la calzada del vehículo.
// Para el destino solo se usan las coordenadas del toque.
function anclar(red,p,origen,margen) {
  const K=red.carriles,S=red.sup;
  let candidato=null,menor=Infinity;
  const a=(p.rumbo||0)*RAD,tx=Math.sin(a),tz=-Math.cos(a);
  for(const {v,i} of S.G.caja(p.x-margen,p.z-margen,p.x+margen,p.z+margen)) {
    if (!v || i<0 || i+1>=v.n || S.vias.get(v.id)!==v) continue;
    const r=proyectar(punto(v,i),punto(v,i+1),p);
    if (!r || r.d>margen) continue;
    const y=v.y?.[i]+r.t*(v.y?.[i+1]-v.y?.[i]);
    const dy=origen && Number.isFinite(p.alt) && Number.isFinite(y) ? Math.abs(p.alt-y) : 0;
    if (dy>3.5) continue;
    for(const sentido of [1,-1]) {
      if (!(K.cuantos(v,i,sentido)>0)) continue;
      const cos=sentido*(r.tx*tx+r.tz*tz);
      if (origen && cos<-.5) continue;
      const coste=r.d+(origen ? 6*(1-cos)+2*dy : 0);
      if (coste<menor) {
        menor=coste;
        candidato={v,i,sentido,x:r.x,z:r.z,t:r.t};
      }
    }
  }
  return candidato;
}

class Frontera {
  datos=[];
  agregar(v) {
    const d=this.datos;
    let i=d.length;
    d.push(v);
    while(i>0) {
      const j=(i-1)>>1;
      if(d[j].estimado<=v.estimado) break;
      d[i]=d[j];
      i=j;
    }
    d[i]=v;
  }
  sacar() {
    const d=this.datos, primero=d[0],ultimo=d.pop();
    if (!d.length) return primero;
    let i=0;
    while(2*i+1<d.length) {
      let j=2*i+1;
      if(j+1<d.length && d[j+1].estimado<d[j].estimado) j++;
      if(ultimo.estimado<=d[j].estimado)break;
      d[i]=d[j];i=j;
    }
    d[i]=ultimo;
    return primero;
  }
}

function describir(puntos,giros,tipo) {
  const puntosRuta=[],indicaciones=[];
  let largo=0;
  for(let i=0;i<puntos.length;i++) {
    const p=puntos[i],u=puntosRuta.at(-1);
    const d=u?dist(u,p):0;
    if (!u||d>.01) {
      largo+=d;
      puntosRuta.push({x:p.x,z:p.z,s:largo});
    }
    const giro=giros.get(i);
    if(giro && Math.abs(giro)>.44 && largo>1 && largo-(indicaciones.at(-1)?.s??-99)>6)
      indicaciones.push({s:largo,giro});
  }
  if(largo<8 || puntosRuta.length<2) return {error:'Ya estás junto al destino.'};
  return {puntos:puntosRuta,longitud:largo,giros:indicaciones,tipo,destino:puntosRuta.at(-1)};
}

function reconstruir(fin,objetivo) {
  const puntos=[],giros=new Map();
  for(let actual=fin;actual;actual=actual.previo)puntos.push(actual);
  puntos.reverse();
  for(let i=1;i<puntos.length;i++)if(puntos[i].giro)giros.set(i,puntos[i].giro);
  puntos.push(objetivo);
  return describir(puntos,giros,'calles');
}

const pausa=()=>new Promise(ok=>setTimeout(ok,0));
const pendiente='No hay ruta por las calles cargadas. Prueba más cerca.';
async function calles(red,origen,destino,{margen,vigente,limite}) {
  const S=red.sup,K=red.carriles;
  if (!S?.G?.caja||!K?.salidas||!K?.cuantos) return {error:'El mapa sigue cargando.'};
  const a=anclar(red,origen,true,19),b=anclar(red,destino,false,margen);
  if(!a)return {error:'Acércate a una calle y orienta el coche.'};
  if(!b)return {error:'Toca una calle visible.'};
  if(a.v===b.v && a.i===b.i && dist(a,b)<8)return {error:'Ya estás junto al destino.'};
  const lista=new Frontera(),costes=new Map();
  lista.agregar({...a,coste:0,estimado:dist(a,b)});
  let n=0,siguiente=performance.now()+4;
  while(lista.datos.length) {
    if(++n>limite)break;
    if(n%64===0 && performance.now()>=siguiente) {
      await pausa();
      if(!vigente())return {cancelada:true};
      siguiente=performance.now()+4;
    }
    const actual=lista.sacar(),{v,i,sentido,coste}=actual;
    if(actual.clave && costes.get(actual.clave)!==coste)continue;
    if (S.vias.get(v.id)!==v)continue;
    if (v===b.v && i===b.i && (b.t-actual.t)*sentido>=0)
      return reconstruir(actual,b);
    const salida=punto(v,sentido>0?i+1:i);
    const recorrido=coste+dist(actual,salida);
    // El empalme lo decide la red del juego. Dos líneas que se cruzan
    // en planta no implican una conexión, por ejemplo, en un puente.
    const elecciones=K.salidas(v,i,sentido,1,true);
    for(const e of elecciones) {
      if (S.vias.get(e.v.id)!==e.v || !K.cuantos(e.v,e.i,e.sentido)) continue;
      const t=e.sentido>0?0:1,entrada=punto(e.v,e.i+t);
      const clave=e.v.id+' '+e.i+' '+e.sentido;
      const giro=e.giro||0;
      const nuevo=recorrido+dist(salida,entrada)+Math.abs(giro)*3;
      if(nuevo>5000 || nuevo>=(costes.get(clave)??Infinity))continue;
      costes.set(clave,nuevo);
      lista.agregar({...entrada,t,v:e.v,i:e.i,sentido:e.sentido,clave,giro,previo:actual,
        coste:nuevo,estimado:nuevo+dist(entrada,b)});
    }
  }
  return {error:pendiente};
}

function circuito(v,origen,destino,margen) {
  if (!v?.x || !v?.z || v.n<2) return {error:'El circuito sigue cargando.'};
  let a=null,b=null;
  for(let i=0;i<v.n;i++) {
    const p=punto(v,i),q=punto(v,(i+1)%v.n);
    const u=proyectar(p,q,origen),w=proyectar(p,q,destino);
    if(u&&(!a||u.d<a.d))a={...u,i};
    if(w&&(!b||w.d<b.d))b={...w,i};
  }
  if (!a||a.d>25)return {error:'Vuelve a la pista para trazar una ruta.'};
  if (!b||b.d>margen)return {error:'Toca la pista del circuito.'};
  if(a.i===b.i && dist(a,b)<8)return {error:'Ya estás junto al destino.'};
  const ang=origen.rumbo*RAD;
  const signo=a.tx*Math.sin(ang)-a.tz*Math.cos(ang)<0?-1:1;
  const puntos=[a];
  let i=a.i;
  for(let n=0;n<=v.n;n++) {
    if(i===b.i && (n>0 || signo*(b.t-a.t)>=0))break;
    puntos.push(punto(v,(i+(signo>0?1:0))%v.n));
    i=(i+v.n+signo)%v.n;
    if(puntos.length>2800)return {error:'Elige un punto más adelante en el circuito.'};
  }
  puntos.push(b);
  return describir(puntos,new Map(),'pista');
}

export async function calcularRuta(sim,origen,destino,{mpp=1,vigente=()=>true,limite=26000}={}) {
  if(!valido(origen)||!valido(destino))return {error:'Falta la posición del coche.'};
  if(!vigente())return {cancelada:true};
  const margen=limitar(mpp*14,12,42);
  if(sim?.mapa?.red)return calles(sim.mapa.red,origen,destino,{margen,vigente,limite});
  return circuito(sim?.road,origen,destino,margen);
}
export function distancia(metros) {
  if (metros>=1000) return (metros/1000).toFixed(1).replace('.',',')+' km';
  if(metros<10)return Math.max(0,Math.round(metros))+' m';
  return Math.round(metros/5)*5+' m';
}

// Comparar también el sentido y el último avance. En un cruce en planta,
// estar cerca de una calle de la vuelta no significa haber llegado.
export function seguirRuta(ruta,p,anterior=0) {
  const puntos=ruta.puntos;
  let elegido=null,menor=Infinity;
  const ang=(p.rumbo||0)*RAD,tx=Math.sin(ang),tz=-Math.cos(ang);
  for (let i=0;i<puntos.length-1;i++) {
    const a=puntos[i],b=puntos[i+1];
    if (b.s<anterior-45 || a.s>anterior+180) continue;
    const r=proyectar(a,b,p);
    if(!r)continue;
    const s=a.s+r.l*r.t,cos=tx*r.tx+tz*r.tz;
    const coste=r.d+(1-cos)*3+Math.max(0,Math.abs(s-anterior)-15)*.15;
    if(coste<menor) {
      menor=coste;
      elegido={i,s,cos,d:r.d};
    }
  }
  if(!elegido||elegido.d>22||(p.vel>2 && elegido.cos<-.65))return {fuera:true};
  const {s,i}=elegido,resta=Math.max(0,ruta.longitud-s);
  if(resta<=9 && dist(ruta.destino,p)<=14)
    return {i,s,resta,fin:true,titulo:'Has llegado',detalle:'Destino de la ruta local'};
  const proximo=ruta.giros.find(g=>g.s>s+3);
  if (proximo && proximo.s-s<200) {
    const lado=proximo.giro>0?'derecha':'izquierda';
    const titulo=Math.abs(proximo.giro)>2.35?'Cambio de sentido':'Gira a la '+lado;
    return {i,s,resta,titulo,detalle:'En '+distancia(proximo.s-s)+' · quedan '+distancia(resta)};
  }
  return {i,s,resta,titulo:ruta.tipo==='pista'?'Sigue el circuito':'Sigue la ruta',
          detalle:distancia(resta)+' hasta el destino'};
}
export class GuiaLocal {
  constructor(plano) {
    this.plano=plano;
    this.$=plano.$;
    this.encargo=0;
    this.siguiendo=false;
    const mapa=this.$('mapa');
    mapa.addEventListener('click',e=>{
      if(!this.eligiendo || e.target!==plano.lienzo)return;
      const r=plano.lienzo.getBoundingClientRect();
      if(r.width&&r.height)this.elegir((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    });
    mapa.addEventListener('keydown',e=>{
      if(!this.eligiendo)return;
      if(e.key==='Escape') {
        e.preventDefault();e.stopPropagation();
        this.quitar();
        return;
      }
      if(e.target!==plano.lienzo)return;
      if(e.key==='Enter'||e.key===' ') {
        e.preventDefault();e.stopPropagation();
        void this.elegir(this.u,this.v);
        return;
      }
      const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!d)return;
      e.preventDefault();e.stopPropagation();
      const paso=e.shiftKey?2:12;
      this.u=limitar(this.u+paso*d[0]/Math.max(1,plano.w),.02,.98);
      this.v=limitar(this.v+paso*d[1]/Math.max(1,plano.h),.02,.98);
      this.puntero(true);
    });
  }
  puntero(si) {
    const marca=this.$('cursorRuta');
    marca.hidden=!si;
    if(si) {
      marca.style.left=100*this.u+'%';
      marca.style.top=100*this.v+'%';
    }
  }
  seleccionar(si,teclado=false) {
    this.eligiendo=si;
    this.$('mapa').classList.toggle('elige',si);
    const lienzo=this.plano.lienzo;
    if(si) {
      this.u=.5;this.v=.4;
      lienzo.tabIndex=0;
      if(teclado)lienzo.focus({preventScroll:true});
    } else {
      lienzo.removeAttribute('tabindex');
      lienzo.blur();
    }
    this.puntero(si&&teclado);
  }
  texto(t,d) {
    for(const [id,v] of [['maniobra',t],['trayecto',d]]) {
      const campo=this.$(id);
      if(campo.textContent!==v)campo.textContent=v;
    }
  }
  alternar(teclado=false) {
    if(this.activa)return this.quitar();
    this.activa=true;
    this.$('mapa').classList.add('guiando');
    this.$('trazar').textContent='Cancelar';
    this.$('trazar').setAttribute('aria-pressed','true');
    this.texto('Elige el destino',teclado?'Flechas para mover e Intro':'Toca una vía del mapa.');
    this.seleccionar(true,teclado);
  }
  quitar() {
    this.encargo++;
    this.activa=this.siguiendo=this.calculando=false;
    this.ruta=this.meta=null;
    this.cambio=true;
    this.seleccionar(false);
    this.$('mapa').classList.remove('guiando');
    this.$('trazar').textContent='Destino';
    this.$('trazar').setAttribute('aria-pressed','false');
    this.texto('','');
  }
  elegir(u,v) {
    const vista=this.plano.dibujada;
    if(!vista || !this.plano.worker)return this.texto('Espera al mapa','El dibujo sigue cargando.');
    const destino=desdePantalla(u*vista.w,v*vista.h,vista);
    if(this.plano.vista)return this.calcular(destino,false);
    this.texto('Espera al mapa','El dibujo sigue cargando.');
  }
  async calcular(meta,nueva) {
    const solicitud=++this.encargo;
    const vigente=()=>this.activa&&this.encargo===solicitud;
    const teclado=this.plano.lienzo.matches(':focus-visible');
    this.seleccionar(false);
    this.siguiendo=false;
    this.ruta=null;
    this.cambio=true;
    this.calculando=true;
    this.texto(nueva?'Recalculando…':'Calculando…','Solo vías del simulador');
    try {
      const ruta=await calcularRuta(globalThis.sim,this.plano.vista,meta,
        {mpp:this.plano.dibujada?.mpp,vigente});
      if(!vigente()||ruta.cancelada)return;
      if(ruta.error) {
        this.texto('Prueba otro punto',ruta.error);
        this.seleccionar(true,teclado);
        return;
      }
      this.ruta=ruta;
      this.meta=ruta.destino;
      this.cambio=this.siguiendo=true;
      this.s=this.i=this.desvio=0;
      this.ultimo=-Infinity;
      this.ultimoCalculo=performance.now();
      this.texto(ruta.tipo==='pista'?'Sigue el circuito':'Sigue la ruta',distancia(ruta.longitud)+' de recorrido');
      if(this.plano.vista)this.paso(this.plano.vista,this.ultimoCalculo);
    } catch {
      if(!vigente())return;
      this.texto('Ruta no disponible','Toca otra vía del mapa.');
      this.seleccionar(true,teclado);
    } finally { if(vigente())this.calculando=false; }
  }
  paso(p,t) {
    if(!this.siguiendo || t-this.ultimo<175)return;
    this.ultimo=t;
    const r=seguirRuta(this.ruta,p,this.s);
    if(r.fuera) {
      if(!this.desvio)this.desvio=t;
      if(t-this.desvio>1100 && t-this.ultimoCalculo>3500)void this.calcular(this.meta,true);
      return;
    }
    this.desvio=0;
    this.s=r.s;
    this.i=r.i;
    if(r.fin) {
      this.siguiendo=false;
      this.$('trazar').textContent='Cerrar';
      this.cambio=true;
    }
    this.texto(r.titulo,r.detalle);
  }
  dibujar(mensaje,transferir) {
    if(this.cambio||mensaje.base) {
      mensaje.ruta=null;
      if(this.ruta) {
        const a=new Float64Array(2*this.ruta.puntos.length);
        this.ruta.puntos.forEach(({x,z},i)=>{a[2*i]=x;a[2*i+1]=z;});
        mensaje.ruta=a;
        transferir.push(a.buffer);
      }
      this.cambio=false;
    }
    if(this.ruta)mensaje.tramo=this.siguiendo?this.i:this.ruta.puntos.length-1;
  }
}
