// Esta variante es voluntaria. El simulador deja de mover y dibujar la
// carretera mientras el conductor prefiera dedicar los recursos al móvil.
const arranque = new Set(['Bajando Android','Iniciando','Encendiendo Android',
  'Iniciando la aceleración gráfica','Arrancando Android','Preparando el teléfono',
  'Instalando Waze','Verificando la firma en Android','Abriendo Waze']);

const conduccion = ['KeyW','KeyS','KeyA','KeyD','Space'];
const opcionPausa = 'pausarAlIniciarWaze';

function preferencia() {
  try { return localStorage.getItem(opcionPausa)==='1'; } catch { return false; }
}

function quieto({coche,ent}) {
  return !!coche && Math.hypot(coche.vx,coche.vy)<.6 && !coche.gas &&
    !conduccion.some(k=>ent?.k?.(k));
}

export function crearPausa(sim, avisar, recordar=()=>false) {
  let pausa = false, descartada = false, vista = '', primerPaso = true;
  function disponible() {
    const m=sim.movil?.dir;
    return !!(m?.activo && !m.gps && !sim.auto && !sim.pue?.est?.activo);
  }
  function presentar(estado,t) {
    if (vista !== estado) {
      vista = estado;
      avisar(estado,t);
    }
    return pausa;
  }
  function comprobar(t) {
    const m=sim.movil?.dir;
    // La instalación y la verificación añaden un porcentaje al nombre.
    const fase=String(m?.estado?.[0] ?? '').replace(/ · \d{1,3} %$/,'');
    const cargando=arranque.has(fase);
    if (!disponible()) pausa=false;
    if (!cargando) {
      descartada=false;
      primerPaso=true;
    } else if (primerPaso) {
      // La preferencia solo interviene al iniciar Android. Si se estaba
      // conduciendo, frenar más tarde nunca provoca una pausa inesperada.
      primerPaso=false;
      const iniciando = fase==='Bajando Android' || fase==='Iniciando' ||
        fase==='Encendiendo Android' || fase==='Iniciando la aceleración gráfica' || fase==='Arrancando Android';
      if (iniciando && disponible() && quieto(sim) && recordar()) pausa=true;
    }
    if (pausa) return presentar('pausa',t);
    return presentar(cargando && disponible() && !descartada ? 'oferta':'',t);
  }
  comprobar.parar=t=>{
    if (comprobar(t) !== false || vista !== 'oferta') return pausa;
    pausa=true;
    return comprobar(t);
  };
  comprobar.continuar=t=>{
    if (vista) descartada=true;
    pausa=false;
    return comprobar(t);
  };
  return comprobar;
}

export function pausaParaWaze(sim,vista,observar) {
  let cartel, texto, boton, recordar, borde, anterior=false;
  // La ayuda se reparte en más filas en las ventanas estrechas. Se mide
  // solo al cambiar el tamaño y cuando se presenta el control.
  function colocar() {
    const ayuda=document.getElementById('ayuda');
    if (!cartel || !ayuda) return;
    const zona=vista.getBoundingClientRect(), aviso=cartel.getBoundingClientRect();
    const bajo=ayuda.classList.contains('fuera') ? 0 : zona.bottom-ayuda.getBoundingClientRect().top+12;
    const margen=Math.max(0,Math.min(zona.height-aviso.height-38,Math.max(zona.height*.15,bajo)));
    cartel.style.bottom=margen+'px';
  }
  function opcion() {
    const fila=document.createElement('label');
    fila.style.cssText='display:flex;align-items:center;justify-content:center;gap:7px;'+
      'font-size:13px;font-weight:400;cursor:pointer;color:#eef3ff;margin-top:8px';
    const marca=document.createElement('input');
    const nombre=document.createElement('span');
    nombre.textContent='Pausar al abrir Waze si estoy parado';
    marca.type='checkbox';
    marca.checked=preferencia();
    marca.style.cssText='width:17px;height:17px;flex-shrink:0;cursor:pointer;margin:0;accent-color:#7baaff';
    marca.addEventListener('keydown',e=>{
      if (['Tab','Space','Enter'].includes(e.code)) e.stopPropagation();
    });
    marca.addEventListener('change',()=>{
      try {
        if (marca.checked) localStorage.setItem(opcionPausa,'1');
        else localStorage.removeItem(opcionPausa);
      } catch {
        marca.checked=preferencia();
        nombre.textContent='No se pudo guardar la preferencia en este navegador.';
        marca.disabled=true;
      }
    });
    fila.append(marca,nombre);
    return fila;
  }
  function teclado(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.code==='Escape' || (anterior && (conduccion.includes(e.code) || e.code==='KeyM')))
      estado.continuar(performance.now());
  }
  const estado=crearPausa(sim,(fase,t)=>{
    if (anterior !== (fase==='pausa')) {
      anterior=fase==='pausa';
      observar?.(anterior,t);
    }
    if (!fase) {
      borde?.disconnect();
      borde=null;
      cartel?.remove();
      cartel=null;
      recordar=null;
      removeEventListener('keydown',teclado);
      return;
    }
    if (!cartel) {
      cartel=document.createElement('div');
      cartel.setAttribute('role','status');
      cartel.style.cssText='position:absolute;bottom:15%;left:50%;transform:translateX(-50%);'+
        'width:max-content;max-width:94%;box-sizing:border-box;z-index:11;background:#152337f2;'+
        'color:white;font:500 14px/1.35 system-ui;padding:10px 12px;border-radius:14px;'+
        'max-height:80%;overflow:auto;text-align:center';
      const fila=document.createElement('div');
      fila.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:center';
      texto=document.createElement('span');
      boton=document.createElement('button');
      boton.type='button';
      boton.style.cssText='background:#fff;color:#152337;cursor:pointer;font:600 14px system-ui;'+
        'padding:9px 14px;border:0;border-radius:9px;white-space:nowrap';
      fila.append(texto,boton);
      cartel.append(fila);
      boton.addEventListener('keydown',e=>{
        if (['Tab','Space','Enter'].includes(e.code)) e.stopPropagation();
      });
      vista.appendChild(cartel);
      const ayuda=document.getElementById('ayuda');
      if (ayuda && typeof ResizeObserver==='function') {
        borde=new ResizeObserver(colocar);
        for (const n of [vista,cartel,ayuda]) borde.observe(n);
      }
      addEventListener('keydown',teclado);
    }
    const detenido=fase==='pausa';
    if (detenido && !recordar) {
      recordar=opcion();
      cartel.append(recordar);
    }
    texto.textContent=detenido ? 'Juego en pausa' : 'Waze se está iniciando';
    boton.textContent=detenido ? 'Reanudar' : 'Pausar juego';
    boton.onclick=()=>estado[detenido?'continuar':'parar'](performance.now());
    colocar();
  },preferencia);
  return estado;
}
