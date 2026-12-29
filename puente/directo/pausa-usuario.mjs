// Esta variante es voluntaria. El simulador deja de mover y dibujar la
// carretera mientras el conductor prefiera dedicar los recursos al móvil.
const arranque = new Set(['Bajando Android','Iniciando','Encendiendo Android',
  'Iniciando la aceleración gráfica','Arrancando Android','Preparando el teléfono',
  'Instalando Waze','Verificando la firma en Android','Abriendo Waze']);

export function crearPausa(sim, avisar) {
  let pausa = false, descartada = false, vista = '';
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
    if (!cargando) descartada=false;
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
  let cartel, texto, boton, anterior=false;
  function teclado(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.code==='Escape' || (anterior && ['KeyW','KeyS','KeyA','KeyD','Space','KeyM'].includes(e.code)))
      estado.continuar(performance.now());
  }
  const estado=crearPausa(sim,(fase,t)=>{
    if (anterior !== (fase==='pausa')) {
      anterior=fase==='pausa';
      observar?.(anterior,t);
    }
    if (!fase) {
      cartel?.remove();
      cartel=null;
      removeEventListener('keydown',teclado);
      return;
    }
    if (!cartel) {
      cartel=document.createElement('div');
      cartel.setAttribute('role','status');
      cartel.style.cssText='position:absolute;bottom:15%;left:50%;transform:translateX(-50%);'+
        'width:max-content;max-width:94%;box-sizing:border-box;z-index:11;background:#152337f2;'+
        'color:white;font:500 14px/1.35 system-ui;padding:10px 12px;border-radius:14px;'+
        'display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:center;text-align:center';
      texto=document.createElement('span');
      boton=document.createElement('button');
      boton.type='button';
      boton.style.cssText='background:#fff;color:#152337;cursor:pointer;font:600 14px system-ui;'+
        'padding:9px 14px;border:0;border-radius:9px;white-space:nowrap';
      cartel.append(texto,boton);
      vista.appendChild(cartel);
      addEventListener('keydown',teclado);
    }
    const detenido=fase==='pausa';
    texto.textContent=detenido ? 'Juego en pausa' : 'Waze se está iniciando';
    boton.textContent=detenido ? 'Reanudar' : 'Pausar juego';
    boton.onclick=()=>estado[detenido?'continuar':'parar'](performance.now());
  });
  return estado;
}
