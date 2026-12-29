// Solo cambia la vista del conductor. La física sigue en el mismo simulador.
// Si vuelve una función que necesita la escena 3D, se cierra la vista 2D.
export function admiteMapa(sim) {
  const panel = sim.movil?.dir;
  return !!(sim.listo && !sim.auto && !sim.pue?.est?.activo && !sim.c360?.on &&
    sim.movil?.on && panel?.activo && panel.gps && panel.plano?.worker &&
    panel.plano.dibujada && !panel.plano.fallos);
}

export function vistaMapa(sim, cambiar) {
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
  let activa = false;

  function reflejar() {
    mapa.classList.toggle('grande',activa);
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
      // Un estilo sin cargar nunca debe apagar el dibujo de la carretera.
      const r = mapa.getBoundingClientRect();
      if (r.width < innerWidth-4 || r.height < innerHeight-4) {
        activa = false;
        reflejar();
        return;
      }
      document.exitPointerLock?.();
    }
    plano.grande = activa;
    plano.redimensionar();
    cambiar(performance.now());
  }
  function salir() { poner(false); }
  function teclado(e) {
    if (!activa || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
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
    const disponible = !document.hidden && admiteMapa(sim);
    if (!disponible) salir();
    if (boton.hidden === disponible) boton.hidden = !disponible;
    return activa;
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
