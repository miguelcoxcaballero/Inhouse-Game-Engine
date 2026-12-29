// El simulador dedica como máximo 100 ms de física por presentación.
// Distribuye ese mismo período mientras se espera al siguiente fotograma.
// Resto es la fracción de paso (1/120 s) que aún no ha simulado el coche.
export function crearReloj(inicio, mover, muestra, resto) {
  let origen = inicio, ultimo = inicio, inicial;
  function reiniciar(t) {
    origen = ultimo = t;
    inicial = undefined;
  }
  function paso(t, cuadro) {
    if (t < ultimo) return;
    const hasta = Math.min(t,origen + 100);
    const ms = hasta - ultimo;
    if (ms > 0 && (cuadro || hasta === origen + 100 || ms >= 1000/60 - 1e-6)) {
      if (!cuadro && inicial == null) inicial = resto.leer();
      ultimo = hasta;
      mover(ms/1000);
      muestra(t);
    }
    if (cuadro) {
      // S.fisica hace min(acum + dt, .1) antes de los pasos de 1/120 s.
      // Si al empezar había una fracción y se saturó el límite en esta
      // imagen, no hay que arrastrarla al próximo fotograma.
      if (inicial != null && inicial + (hasta-origen)/1000 >= .1) resto.vaciar();
      reiniciar(t);
    }
  }
  return {imagen:t=>paso(t,true), pulso:t=>paso(t,false), reiniciar};
}

export function conectarReloj(sim,inicio,resto) {
  let intervalo, publicado = -Infinity;
  function permitido() {
    const movil = sim.movil?.dir;
    return sim.listo && !sim.auto && !sim.pue?.est?.activo && !document.hidden &&
      sim.movil?.on && movil?.activo && !!(movil.gps || movil.puerto);
  }
  const reloj = crearReloj(inicio, dt => sim.mover(dt), t => {
    if (t-publicado < 1000/60-1e-6 || !permitido()) return;
    const p = sim.movil.dir;
    publicado=t;
    if (p.puerto && (!p.ultima || performance.timeOrigin+t-p.ultima.t>=14)) p.tick();
    if (p.gps) p.plano.cuadro();
  },resto);
  const detener = () => { clearInterval(intervalo); intervalo=undefined; };
  const ocultar = () => {
    detener();
    reloj.reiniciar(performance.now());
  };
  function pulso() {
    if (!permitido()) { detener();return; }
    reloj.pulso(performance.now());
  }
  document.addEventListener('visibilitychange',ocultar);
  addEventListener('pagehide',ocultar);
  const avanzar = (t,pausa=false) => {
    if (document.hidden || pausa) { detener(); reloj.reiniciar(t);return; }
    reloj.imagen(t);
    if (!permitido()) { if(intervalo!=null)detener();return; }
    if (intervalo == null) intervalo=setInterval(pulso,9);
  };
  avanzar.cerrar=() => {
    detener();
    document.removeEventListener('visibilitychange',ocultar);
    removeEventListener('pagehide',ocultar);
  };
  return avanzar;
}
