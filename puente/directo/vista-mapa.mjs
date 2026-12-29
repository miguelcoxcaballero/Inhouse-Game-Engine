// Solo cambia la vista del conductor. La física sigue en el mismo simulador.
// Si vuelve una función que necesita la escena 3D, se cierra la vista 2D.
function manual(sim) {
  return !!(sim.listo && !sim.auto && !sim.pue?.est?.activo && !sim.c360?.on &&
    sim.movil?.on && sim.movil.dir?.activo);
}
// Durante la descarga el teléfono ya tiene una pantalla, pero todavía no
// tiene un receptor de posiciones. El conductor puede usar el mapa mientras
// tanto. Guardar, cerrar o tener un error nunca se consideran un arranque.
const preparacion = new Map([
  ['Iniciando','Preparando Android'],
  ['Bajando Android','Descargando Android'],
  ['Encendiendo Android','Encendiendo Android'],
  ['Iniciando la aceleración gráfica','Preparando gráficos'],
  ['Arrancando Android','Arrancando Android'],
  ['Preparando el teléfono','Preparando el teléfono'],
  ['Instalando Waze','Instalando Waze'],
  ['Verificando la firma en Android','Verificando Waze'],
  ['Abriendo Waze','Abriendo Waze'],
  ['Volviendo a abrir Waze','Reabriendo Waze'],
]);
const abiertas = new Set(['Waze sin red','Waze en marcha','Android sin red','Android en marcha']);

function faseConjunta(panel) {
  const nombre = panel.estado?.[0];
  if (panel.estado?.[1] === 'mal') return '';
  if (panel.puerto && abiertas.has(nombre)) return nombre.replace(' sin red',' sin conexión');
  if (!panel.puerto && nombre !== 'Iniciando' && nombre !== 'Bajando Android') return '';
  return preparacion.get(nombre) || '';
}

export function admiteConjunto(sim,w,h) {
  const panel = sim.movil?.dir;
  return !!(manual(sim) && w>=920 && h>=500 && panel.marco &&
    !panel.cargando && !panel.marco.hidden && !panel.plano?.fallos && faseConjunta(panel));
}

export function admiteMapa(sim) {
  const panel = sim.movil?.dir;
  return !!(manual(sim) && panel.gps && panel.plano?.worker &&
    panel.plano.dibujada && !panel.plano.fallos);
}

export function vistaMapa(sim, cambiar, enPausa = () => false) {
  const panel = sim.movil.dir, plano = panel.plano;
  const mapa = panel.$('mapa');
  const boton = document.createElement('button');
  boton.id = 'ampliar';
  boton.type = 'button';
  boton.innerHTML = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg><span>Volver al 3D</span><kbd>Esc</kbd>';
  const pie = document.createElement('div');
  pie.id = 'manejo';
  pie.hidden = true;
  pie.innerHTML = '<strong>Conduces tú</strong><span>3D y cámaras en pausa</span><span class="teclas"><kbd>W</kbd><kbd>S</kbd> Pedales</span><span class="teclas"><kbd>A</kbd><kbd>D</kbd> Girar</span>';
  const juntos = panel.modo && panel.$('juntos');
  const android = juntos && panel.$('android'), conectado = juntos && panel.$('conectado');
  let activa = false, sesion;
  function estadoAndroid() {
    const nombre = faseConjunta(panel);
    if (conectado.textContent!==nombre) {
      conectado.textContent = nombre;
      conectado.classList.toggle('enRed',nombre.endsWith('en marcha'));
    }
  }
  function restaurar() {
    if (!sesion) return;
    const anterior = sesion.gps;
    sesion = null;
    juntos.disabled = false;
    juntos.textContent = 'Waze + GPS';
    juntos.title = 'Ver Waze y el GPS del coche a la vez. El dibujo 3D queda en pausa.';
    android.classList.toggle('conMapa',false);
    conectado.hidden = true;
    plano.conAndroid = false;
    // El mismo iframe conserva el proceso y los toques. Nunca se traslada
    // en el DOM ni se sustituye su dirección para alternar las vistas.
    if (!anterior && panel.gps && panel.marco) panel.modo(false);
    else android.hidden = panel.gps;
  }
  function compartir() {
    if (sesion || activa || enPausa() || document.hidden || !admiteConjunto(sim,innerWidth,innerHeight)) return;
    sesion = {gps:panel.gps,marco:panel.marco,puerto:panel.puerto,hasta:performance.now()+12000};
    juntos.textContent='Abriendo…';
    juntos.disabled=true;
    if (!panel.gps) panel.modo(true);
    revisar();
  }

  function reflejar() {
    mapa.classList.toggle('grande',activa);
    mapa.classList.toggle('conAndroid',activa && !!sesion);
    pie.hidden = !activa;
    boton.title = activa ? 'Volver a la carretera (Esc)' : 'Ampliar el GPS y pausar el dibujo 3D. El coche se sigue moviendo.';
    boton.setAttribute('aria-label',activa ? 'Volver al 3D' : 'Ampliar el GPS');
    boton.setAttribute('aria-expanded',String(activa));
  }
  function poner(si) {
    if (si === activa || (si && (document.hidden || !admiteMapa(sim)))) return;
    activa = si;
    reflejar();
    if (activa) {
      if (sesion) {
        plano.conAndroid = true;
        estadoAndroid();
        android.classList.toggle('conMapa',true);
        conectado.hidden = android.hidden = false;
      }
      // Un estilo sin cargar nunca debe apagar el dibujo de la carretera.
      const r = mapa.getBoundingClientRect();
      const f = sesion && android.getBoundingClientRect();
      const invalida = f && (f.height<innerHeight-4 || f.width<225 || Math.abs(f.left-r.right)>3);
      if (invalida || r.width+(f?.width||0)<innerWidth-4 || r.height<innerHeight-4) {
        activa = false;
        restaurar();
        reflejar();
        return;
      }
      document.exitPointerLock?.();
    }
    if (!activa) restaurar();
    plano.grande = activa;
    plano.redimensionar();
    cambiar(performance.now());
  }
  function salir() {
    if (activa) poner(false);
    else restaurar();
  }
  function teclado(e) {
    if ((!activa && !sesion) || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      if (plano.guia?.eligiendo) plano.guia.quitar();
      else salir();
      return;
    }
    // El piloto se solicita con el doble toque de la flecha hacia abajo.
    if (e.code === 'ArrowDown' && plano.guia?.eligiendo && e.composedPath()[0]===plano.lienzo) return;
    if (['ArrowDown','KeyM','KeyV','KeyP','KeyJ','Tab','Digit3','Numpad3','F1'].includes(e.code)) salir();
  }
  function revisar() {
    const doble = !!juntos && !enPausa() && !document.hidden && admiteConjunto(sim,innerWidth,innerHeight);
    if (sesion) {
      // Solo se admite el primer receptor del mismo teléfono. Si se
      // desconecta o se sustituye, volver al juego y conservar el aviso.
      if (!sesion.puerto && panel.puerto) sesion.puerto = panel.puerto;
      if (!doble || !panel.gps || sesion.marco!==panel.marco || sesion.puerto!==panel.puerto ||
          (!activa && performance.now()>sesion.hasta)) salir();
      else if (activa) estadoAndroid();
      else if (admiteMapa(sim)) poner(true);
    }
    const disponible = !document.hidden && admiteMapa(sim);
    if (activa && !disponible) salir();
    if (juntos) {
      const oculto = !doble || activa;
      if (juntos.hidden!==oculto) juntos.hidden=oculto;
      if (!oculto && !sesion) {
        const iniciando = preparacion.has(panel.estado?.[0]);
        const texto = iniciando ? 'Conducir con GPS' : 'Waze + GPS';
        if (juntos.textContent !== texto) {
          juntos.textContent = texto;
          juntos.title = iniciando ? 'Conducir con el GPS mientras se abre Waze. El dibujo 3D queda en pausa.' :
            'Ver Waze y el GPS del coche a la vez. El dibujo 3D queda en pausa.';
        }
      }
    }
    const ampliar = disponible && (!sesion || activa);
    if (boton.hidden === ampliar) boton.hidden = !ampliar;
    return activa;
  }
  if (juntos) {
    panel.cerrarVista=salir;
    juntos.addEventListener('pointerdown', e => e.preventDefault());
    juntos.addEventListener('click',compartir);
    juntos.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    });
  }
  boton.addEventListener('pointerdown', e => e.preventDefault());
  boton.addEventListener('click', () => poner(!activa));
  boton.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
  });
  document.addEventListener('visibilitychange',salir);
  addEventListener('pagehide',salir);
  addEventListener('keydown',teclado,true);
  reflejar();
  revisar();
  mapa.append(boton,pie);
  return { revisar, salir };
}
