// En WebGL, leer los píxeles de una cámara puede bloquear el hilo del
// juego si ya se está dibujando otro fotograma. La marca va detrás de
// la escena y sus cámaras. Nunca se espera activamente a la gráfica.
export function graficaPorSoftware(sim) {
  const b = sim.render?.backend;
  return !!b?.gl && !b.isWebGPUBackend &&
    /llvmpipe|swiftshader|basic render driver|software rasterizer/i.test(sim.grafica?.n || '');
}

export function coordinarCamaras(sim, dibujar, { tablero } = {}) {
  const gl = sim.render?.backend?.gl;
  if (!graficaPorSoftware(sim) || !gl.fenceSync || !gl.clientWaitSync || !gl.deleteSync || !gl.flush)
    return null;

  let marca, plazo, tarea, aviso, anterior, cerrado = false, fallo = false;

  function activo() {
    const m = sim.movil;
    return !fallo && !document.hidden && sim.listo && !sim.auto && !sim.pue?.est?.activo &&
      m?.on && m.dir?.activo && (m.dir.gps || m.dir.puerto);
  }
  function soltar() {
    if (!marca) return;
    try { gl.deleteSync(marca); } catch { fallo = true; }
    marca = null;
  }
  function anularAviso() {
    if (aviso != null) clearTimeout(aviso);
    aviso = null;
  }
  function cancelar() {
    anularAviso();
    if (tarea != null) clearTimeout(tarea);
    tarea = null;
    soltar();
    anterior = undefined;
  }
  function listo(t) {
    if (!marca) return true;
    try {
      const estado = gl.clientWaitSync(marca,0,0);
      if (estado === gl.TIMEOUT_EXPIRED && t < plazo) return false;
      if (estado === gl.WAIT_FAILED) fallo = true;
    } catch { fallo = true; }
    soltar();
    return true;
  }
  function pintar() {
    tarea = null;
    if (cerrado || document.hidden) return;
    anterior = performance.now();
    dibujar();
    if (cerrado || !activo()) return;
    try {
      marca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if (marca) {
        plazo = performance.now()+1200;
        gl.flush();
        if (tablero) {
          // Solo una actualización intermedia. Si sigue sin llegar la
          // siguiente imagen, no hay más turnos hasta volver a dibujar.
          const refrescar = () => {
            aviso = null;
            const t = performance.now();
            if (!cerrado && activo() && t-anterior < 600) tablero(t);
          };
          aviso = setTimeout(refrescar,Math.max(0,285-(performance.now()-anterior)));
        }
      } else fallo = true;
    } catch {
      fallo = true;
      soltar();
    }
  }
  function cuadro() {
    if (cerrado) return;
    if (!activo()) {
      cancelar();
      dibujar();
      return;
    }
    if (tarea != null) return;
    const t = performance.now();
    if (!listo(t)) return;
    anularAviso();
    // Las lecturas asíncronas de three.js terminan en otros callbacks de
    // este mismo cuadro. Darles su turno antes de emitir más órdenes.
    if (sim.pue?.ocup && !sim.pue.ocup.del && !sim.pue.ocup.tras) pintar();
    else tarea = setTimeout(pintar,0);
  }
  document.addEventListener('visibilitychange',cancelar);
  addEventListener('pagehide',cancelar);
  cuadro.cerrar = () => {
    if (cerrado) return;
    cerrado = true;
    cancelar();
    document.removeEventListener('visibilitychange',cancelar);
    removeEventListener('pagehide',cancelar);
  };
  return cuadro;
}
