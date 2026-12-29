// El simulador dedica como máximo 100 ms de física por presentación.
// Distribuye ese mismo período mientras se espera al siguiente fotograma.
// Resto es la fracción de paso (1/120 s) que aún no ha simulado el coche.
// El límite es el tiempo de reloj real en el que se pueden repartir los
// pasos. El número de pasos del coche nunca aumenta por esta opción.
export function crearReloj(inicio, mover, muestra, resto, limite = 100) {
  if (!Number.isFinite(limite) || limite < 100 || limite > 335) throw new RangeError('Plazo de reparto no válido.');
  let origen = inicio, ultimo = inicio, inicial, enviado = inicio;
  let reparto = 100;
  const recientes = [];
  function reiniciar(t) {
    origen = ultimo = enviado = t;
    inicial = undefined;
    recientes.length = 0;
    reparto = 100;
  }
  function distribuir(lapso) {
    // Tomar una referencia de los últimos cuadros. Una espera aislada no
    // debe marcar el ritmo cuando vuelve a ir bien la carretera.
    if (lapso > 1800) recientes.length = 0;
    else if (lapso > 0) {
      recientes.push(lapso);
      if (recientes.length > 9) recientes.shift();
      if (recientes.length >= 3 && recientes.slice(-3).every(t => t < 65)) recientes.length = 0;
    }
    const t65 = recientes.length >= 2 ?
      recientes.slice().sort((a,b) => a-b)[Math.floor(.65*recientes.length)] : 0;
    reparto = t65 >= 112 ? Math.min(limite,t65) : 100;
  }
  function paso(t, cuadro) {
    if (t < enviado) return;
    const lapso = t-origen;
    const lento = !cuadro && reparto > 100;
    // Si los últimos cuadros son lentos y regulares, espaciar los doce pasos
    // en lugar de consumirlos todos durante los primeros 100 ms. El dibujo
    // recibe exactamente lo pendiente, aunque llegue antes de lo esperado.
    const avance = lento ? Math.floor(lapso*12/reparto + 1e-9)*100/12 : lapso;
    const hasta = origen + Math.min(avance,100);
    const ms = hasta - ultimo;
    if (ms > 0 && (cuadro || hasta === origen + 100 || t-enviado >= 1000/60 - 1e-6)) {
      if (!cuadro && inicial == null) inicial = resto.leer();
      enviado = t;
      ultimo = hasta;
      mover(ms/1000);
      muestra(t);
    }
    if (cuadro) {
      // S.fisica hace min(acum + dt, .1) antes de los pasos de 1/120 s.
      // Si al empezar había una fracción y se saturó el límite en esta
      // imagen, no hay que arrastrarla al próximo fotograma.
      if (inicial != null && inicial + (hasta-origen)/1000 >= .1) resto.vaciar();
      if (limite > 100) distribuir(lapso);
      origen = ultimo = enviado = t;
      inicial = undefined;
    }
  }
  return {imagen:t=>paso(t,true), pulso:t=>paso(t,false), reiniciar};
}

export function conectarReloj(sim,inicio,resto,{reparto = 100} = {}) {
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
  },resto,reparto);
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
