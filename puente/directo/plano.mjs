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
    if (!this.worker) {
      this.worker = new Worker(new URL('./pintar-plano.mjs',import.meta.url),{type:'module',name:'GPS del coche'});
      const lienzo = this.lienzo.transferControlToOffscreen();
      this.worker.onmessage = ({data:m}) => {
        this.pendiente = false;
        this.cambios += m.dibujado ? 1 : 0;
        if (m.fps != null) this.fps = m.fps;
      };
      this.worker.postMessage({lienzo},[lienzo]);
    }
    this.redimensionar();
    this.cuadro();
    this.reloj = setInterval(this.cuadro, 16);
  }
  actualizar(t) {
    if (!this.w || !this.h || this.pendiente || t-this.ahora<12) return;
    const sim = globalThis.sim, p = posicion(sim,this.donde());
    if (!p) return;
    this.ahora = t;
    const mpp = RADIO[this.nivel];
    const radio = Math.hypot(this.w*.5,this.h*.58)*mpp;
    const a = this.vista, b = this.base;
    const total = sim.mapa?.red?.sup?.vias?.size || 0;
    const renovar = !b || Math.hypot(p.x-b.x,p.z-b.z)>radio*.21 ||
      (b.total!==total && t-b.t>800);
    // El juego anula la velocidad del GPS al pasar un segundo sin pasos
    // de física. Un dato vencido es distinto de estar parado en un semáforo.
    if (sim.t !== this.instante || this.pulso == null) {
      this.instante = sim.t;
      this.pulso = t;
    }
    const pausa = Number.isFinite(sim.t) && t-this.pulso>1000 && p.vel===0;
    if (!a || pausa !== this.pausa || t-this.ultimoTexto>150) {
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
    if (a && !renovar && a.x===p.x && a.z===p.z && a.rumbo===p.rumbo) return;
    const mensaje = {x:p.x,z:p.z,angulo:(this.norte?0:p.rumbo)*rad,rumbo:p.rumbo*rad,real:p.real};
    const transferir = [];
    if (renovar) {
      this.base = {x:p.x,z:p.z,t,total};
      const vias = segmentos(sim,p.x,p.z,radio*1.28);
      mensaje.base = {vias,w:this.w,h:this.h,mpp,radio,dpr:Math.min(1.6,devicePixelRatio||1)};
      for (const v of vias) transferir.push(v.buffer);
    }
    this.vista = p;
    this.pendiente = true;
    this.worker.postMessage(mensaje,transferir);
  }
}
