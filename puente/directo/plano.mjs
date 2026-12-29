// Instrumento independiente. Solo usa la geometría y telemetría que el
// simulador ya tiene en memoria. Nunca consulta la ubicación del ordenador.
const RADIO = [0.31,0.5,0.8,1.3,2.1,3.4];
const rumbos = ['Norte','Noreste','Este','Sureste','Sur','Suroeste','Oeste','Noroeste'];
const grados = r => ((r%360)+360)%360;
const rad = Math.PI/180;

export function posicion(sim,g) {
  const r = sim?.mapa?.red;
  const c = sim?.coche;
  if (!c || !g || ![c.x,c.z,g.lat,g.lon,g.vel,g.rumbo,g.alt].every(Number.isFinite)) return null;
  return {x:c.x+(r?.ox||0), z:c.z+(r?.oz||0), rumbo:grados(g.rumbo), lat:g.lat, lon:g.lon,
    alt:g.alt, vel:Math.max(0,g.vel), real:!!r};
}

export function segmentos(sim,x,z,radio) {
  const red = sim.mapa?.red;
  const grupos = [[],[],[]];
  const agregar = (v,i,j,tipo) => {
    const x0 = v.x[i], z0 = v.z[i], x1 = v.x[j], z1 = v.z[j];
    if (Math.min(x0,x1)>x+radio || Math.max(x0,x1)<x-radio ||
        Math.min(z0,z1)>z+radio || Math.max(z0,z1)<z-radio) return;
    grupos[tipo].push(x0-x,z0-z,x1-x,z1-z);
  };
  if (red) {
    // Recorta con el índice espacial del propio juego. No recorre el país
    // ni manda la escena tridimensional al teléfono.
    const cerca = red.sup?.G?.caja?.(x-radio,z-radio,x+radio,z+radio) || [];
    for (const {v,i} of cerca) {
      if (!v || i < 0 || i+1 >= v.n) continue;
      const clase = v.cl?.[i] || 0;
      agregar(v,i,i+1,clase>=7 ? 2 : clase>=4 ? 1 : 0);
    }
  } else {
    const v = sim.road;
    if (v?.x && v.z) for (let i=0;i<v.n;i++) agregar(v,i,(i+1)%v.n,v.P?.[i]?.aut ? 2 : 1);
  }
  return grupos.map(a => new Float32Array(a));
}

// Cada muro de la rejilla se repite en todas las celdas que atraviesa.
// Guardamos una vez la geometría de cada celda según el punto medio.
// Las listas pertenecen al juego. Si se retira una zona, la caché débil
// no puede mantenerla viva, y si llegan más datos se rehace esa celda.
const piezas = new WeakMap();
function fachadas(M,x,z,r) {
  const vacio = new Float32Array(0);
  const c = M?.c;
  if (!M?.en || !(c>=8 && c<=128)) return vacio;
  const partes=[];
  let n=0;
  const i0=Math.floor((x-r)/c), i1=Math.floor((x+r)/c);
  const j0=Math.floor((z-r)/c), j1=Math.floor((z+r)/c);
  for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
    const lista=M.en((i+.5)*c,(j+.5)*c);
    if (!lista.length) continue;
    let parte=piezas.get(lista);
    if (parte?.n!==lista.length) {
      const datos=[];
      for (const m of lista) {
        if (m[5]-m[4]<2.6 || (m[0]-m[2])**2+(m[1]-m[3])**2<1) continue;
        if (Math.floor((m[0]+m[2])/(2*c))!==i || Math.floor((m[1]+m[3])/(2*c))!==j) continue;
        datos.push(m[0],m[1],m[2],m[3]);
      }
      parte={n:lista.length,datos};
      piezas.set(lista,parte);
    }
    if (parte.datos.length) {
      partes.push(parte.datos);
      n+=parte.datos.length;
    }
  }
  const muros=new Float32Array(n);
  let k=0;
  for (const p of partes) for (let j=0;j<p.length;j+=2) {
    muros[k++]=p[j]-x;
    muros[k++]=p[j+1]-z;
  }
  return muros;
}

// El simulador ya tiene un raster de usos de 256 × 256 para cada zona.
// Transfiere recortes propios. El buffer original debe seguir en el motor.
export function entorno(sim,x,z,radio,mpp) {
  const {base,zonas,red} = sim.mapa || {};
  const P = base?.P;
  const suelo = [];
  if (zonas?.size && P?.esquina && P?.tesela && P.lado>0) {
    const [i0,j0] = P.tesela(x-radio,z-radio);
    const [i1,j1] = P.tesela(x+radio,z+radio);
    const paso = P.lado/256;
    const corte = n => Math.max(0,Math.min(256,Math.floor(n/paso)));
    for (let j=j0;j<=j1;j++) for (let i=i0;i<=i1;i++) {
      const uso = zonas.get(i+'_'+j)?.uso;
      if (uso?.length!==65536) continue;
      const [u,v] = P.esquina(i,j);
      const a = corte(x-radio-u), b = corte(z-radio-v);
      const c = corte(x+radio-u+paso), d = corte(z+radio-v+paso);
      if (c<=a || d<=b) continue;
      const pixeles = new Uint8Array((c-a)*(d-b));
      for (let k=b;k<d;k++) {
        pixeles.set(uso.subarray(256*k+a,256*k+c),(k-b)*(c-a));
      }
      suelo.push({x:u-x+paso*a,z:v-z+paso*b,paso,w:c-a,h:d-b,pixeles});
    }
  }
  // Cerca se distinguen las caras de los edificios. Los segmentos cortos
  // de pilas y las defensas bajas no deben parecer fachadas en el plano.
  // Incluye el margen por el que avanzará el coche antes del próximo
  // recorte. Una fachada próxima al borde no debe desaparecer al girar.
  const muros = mpp<=1.3 ? fachadas(red?.sup?.M,x,z,radio) : new Float32Array(0);
  return {suelo,muros};
}

// Los vehículos en movimiento solo se dibujan en la vista 2D ampliada.
// La pose que usa la escena se expresa con el mismo origen que el coche.
export function vehiculos(sim,radio) {
  const tra=sim.tra, yo=sim.coche;
  if (!tra?.pose || !Array.isArray(tra.v)) return new Float32Array();
  const lista=[];
  for (const c of tra.v) {
    if (c.s===null || c.fuera) continue;
    const p=tra.pose(c);
    if (!p) continue;
    const x=p.x-yo.x, z=p.z-yo.z;
    if (!Number.isFinite(x+z+p.yaw) || Math.hypot(x,z)>radio+16) continue;
    if (Math.abs(p.y-yo.y)>3.5 && Math.hypot(x,z)<25) continue;
    lista.push(x,z,p.yaw,c.L||4.5,c.W||1.8,c.a<-.5||c.v<.2?1:0);
  }
  return new Float32Array(lista);
}

export class Plano {
  constructor(raiz,donde) {
    this.donde = donde;
    this.$ = id => raiz.getElementById(id);
    this.lienzo = raiz.querySelector('canvas');
    this.nivel = 2;
    this.ahora = 0;
    this.cambios = 0;
    this.fps = 0;
    this.norte = false;
    this.fallos = 0;
    this.intentos = 0;
    const boton = this.$('reponerPlano');
    if (boton) boton.onclick = () => {
      if (!this.visible || this.worker) return;
      this.fallos = 0;
      this.iniciar();
    };
    this.$('orientar').onclick = () => {
      this.norte = !this.norte;
      this.$('orientar').setAttribute('aria-label', this.norte ? 'Orientar en el sentido de la marcha' : 'Orientar al norte');
      this.vista = null;
    };
    this.$('mas').onclick = () => this.zoom(-1);
    this.$('menos').onclick = () => this.zoom(1);
    this.observador = new ResizeObserver(() => this.redimensionar());
    this.observador.observe(this.lienzo);
    // El render 3D puede esperar a la GPU. El plano solo necesita una pose
    // nueva. Nunca se acumulan mensajes si su propio dibujo tarda más.
    this.cuadro = () => {
      if (this.visible && !document.hidden) this.actualizar(performance.now());
    };
  }
  zoom(paso) {
    this.nivel = Math.max(0,Math.min(RADIO.length-1,this.nivel + paso));
    this.$('mas').disabled = this.nivel === 0;
    this.$('menos').disabled = this.nivel === RADIO.length-1;
    this.base = this.vista = null;
  }
  redimensionar() {
    this.w = this.lienzo.clientWidth;
    this.h = this.lienzo.clientHeight;
    this.base = this.vista = null;
  }
  mostrar(si) {
    if (si === !!this.visible) return;
    this.visible = si;
    if (!si) { clearInterval(this.reloj); return; }
    this.instante = null;
    if (!this.worker && this.fallos<2) this.iniciar();
    this.redimensionar();
    this.cuadro();
    this.reloj = setInterval(this.cuadro, 16);
  }
  iniciar() {
    const aviso = this.$('falloPlano');
    if (aviso) aviso.hidden = true;
    const url = new URL('./pintar-plano.mjs',import.meta.url);
    if (this.intentos++) url.searchParams.set('v',String(this.intentos));
    let trabajo;
    try {
      trabajo = this.worker = new Worker(url,{type:'module',name:'GPS del coche'});
      const lienzo = this.lienzo.transferControlToOffscreen();
      trabajo.onmessage = ({data:m}) => {
        if (this.worker!==trabajo) return;
        this.pendiente = false;
        this.fallos = 0;
        if (m.dibujado) this.dibujada = this.enviada;
        this.cambios += m.dibujado ? 1 : 0;
        if (m.fps != null) this.fps = m.fps;
      };
      trabajo.onerror = trabajo.onmessageerror = e => {
        e.preventDefault?.();
        if (this.worker===trabajo) this.recuperar();
      };
      trabajo.postMessage({lienzo},[lienzo]);
    } catch { this.recuperar(); }
  }
  recuperar() {
    this.worker?.terminate();
    this.worker = null;
    this.pendiente = false;
    this.fps = this.ahora = 0;
    this.enviada = this.dibujada = null;
    // Un lienzo transferido al hilo de dibujo no puede volver a usarse.
    // Solo se reemplaza el del GPS, nunca el teléfono de Android.
    const nuevo = this.lienzo.cloneNode(false);
    this.observador.unobserve(this.lienzo);
    this.lienzo.replaceWith(nuevo);
    this.lienzo = nuevo;
    this.observador.observe(nuevo);
    this.redimensionar();
    if (++this.fallos<2) {
      if (this.visible) this.iniciar();
    } else {
      const aviso = this.$('falloPlano');
      if (aviso) aviso.hidden = false;
    }
  }
  actualizar(t) {
    if (this.pendiente) {
      // Un worker detenido puede quedarse sin contestar ni enviar un error.
      if (t-this.ahora>25000) this.recuperar();
      return;
    }
    if (!this.w || !this.h || t-this.ahora<12) return;
    const sim = globalThis.sim, p = posicion(sim,this.donde());
    if (!p) return;
    this.ahora = t;
    const mpp = RADIO[this.nivel];
    const radio = Math.hypot(this.w*.5,this.h*.58)*mpp;
    const a = this.vista, b = this.base;
    const total = sim.mapa?.red?.sup?.vias?.size || 0;
    const zonas = sim.mapa?.zonas?.size || 0;
    const renovar = !b || Math.hypot(p.x-b.x,p.z-b.z)>radio*.21 ||
      ((b.total!==total || b.zonas!==zonas) && t-b.t>800);
    // El juego anula la velocidad del GPS al pasar un segundo sin pasos
    // de física. Un dato vencido es distinto de estar parado en un semáforo.
    if (sim.t !== this.instante || this.pulso == null) {
      this.instante = sim.t;
      this.pulso = t;
    }
    const pausa = Number.isFinite(sim.t) && t-this.pulso>1000 && p.vel===0;
    if (this.ultimoTexto==null || pausa !== this.pausa || t-this.ultimoTexto>150) {
      this.pausa = pausa;
      const texto = (k,v) => {const e=this.$(k); if (e.textContent!==v) e.textContent=v;};
      texto('zona', p.real ? 'Carreteras de España' : 'Circuito de pruebas');
      texto('credito',p.real ? 'Vías del simulador · © OpenStreetMap' : 'Circuito del simulador');
      texto('vel',pausa ? '—' : String(Math.round(p.vel*3.6)));
      texto('curso',pausa ? 'GPS en pausa' :
        rumbos[Math.round(p.rumbo/45)%8] + ' · ' + (Math.round(p.rumbo)%360) + '°');
      texto('elevacion',Math.round(p.alt)+' m de altitud');
      texto('coords',p.lat.toFixed(5)+'°, '+p.lon.toFixed(5)+'°');
      this.$('orientar').lastElementChild.style.transform = 'rotate(' + (this.norte ? 0 : -p.rumbo) + 'deg)';
      this.ultimoTexto = t;
    }
    this.guia?.paso(p,t);
    const trafico = this.grande && sim.t!==this.instanteTrafico && t-(this.ultimoTrafico||0)>=50;
    if (!this.worker || (a && !renovar && !trafico && !this.guia?.cambio &&
        a.x===p.x && a.z===p.z && a.rumbo===p.rumbo)) return;
    const mensaje = {x:p.x,z:p.z,angulo:(this.norte?0:p.rumbo)*rad,rumbo:p.rumbo*rad,real:p.real};
    const transferir = [];
    if (renovar) {
      this.base = {x:p.x,z:p.z,t,total,zonas};
      const vias = segmentos(sim,p.x,p.z,radio*1.28);
      const escala = this.grande ? Math.sqrt(2100000/(this.w*this.h)) : 1.6;
      mensaje.base = {vias,w:this.w,h:this.h,mpp,radio,dpr:Math.min(1.6,devicePixelRatio||1,escala)};
      for (const v of vias) transferir.push(v.buffer);
      if (p.real) {
        const {suelo,muros} = entorno(sim,p.x,p.z,radio*1.28,mpp);
        Object.assign(mensaje.base,{suelo,muros});
        for (const f of suelo) transferir.push(f.pixeles.buffer);
        transferir.push(muros.buffer);
      }
    }
    if (this.grande) {
      this.instanteTrafico = sim.t;
      this.ultimoTrafico = t;
      mensaje.trafico = vehiculos(sim,radio);
      transferir.push(mensaje.trafico.buffer);
    }
    this.guia?.dibujar(mensaje,transferir);
    this.enviada = {x:p.x,z:p.z,angulo:mensaje.angulo,w:this.w,h:this.h,mpp};
    this.vista = p;
    this.pendiente = true;
    try { this.worker.postMessage(mensaje,transferir); }
    catch { this.recuperar(); }
  }
}
