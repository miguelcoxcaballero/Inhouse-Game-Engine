// Se ejecuta en el documento del móvil. El hilo de Android puede dejar de
// emitir incluso su contador de segundos durante una llamada a WebGL.
const GRAFICOS = 'Iniciando la aceleración gráfica';
const ENCENDIENDO = 'Encendiendo Android';
const ARRANCANDO = 'Arrancando Android';

function finDeEspera(m) {
  if (m?.k === 'fase') return ![ENCENDIENDO, GRAFICOS, ARRANCANDO].includes(m.texto);
  return ['apagado','fallo','actividad','instalado'].includes(m?.k);
}

export function medirEspera(inicio) {
  let anterior = inicio, fase = '', silencio = 0, enFase = 0;
  let visible = false, terminada = false;
  return (ahora, mensaje = null, oculta = false) => {
    if (finDeEspera(mensaje)) terminada = true;
    if (terminada) return false;
    const lapso = ahora - anterior;
    anterior = ahora;
    // Un equipo suspendido o un temporizador congelado no son tiempo de
    // espera observado. Tampoco se avisa mientras se usa otra pestaña.
    if (!oculta && visible && lapso > 0 && lapso <= 5000 && fase) {
      silencio += lapso;
      enFase += lapso;
    }
    visible = !oculta;
    if (mensaje?.k === 'fase') {
      if (mensaje.texto !== fase) {
        fase = mensaje.texto;
        silencio = enFase = 0;
      }
    } else if (mensaje?.k === 'medida' || mensaje?.k === 'pantalla') silencio = 0;
    return visible && (silencio >= 90000 || (fase === GRAFICOS && enFase >= 180000));
  };
}

// Solo presenta la opción. No cierra el teléfono por su cuenta, no pide
// archivos y no toca los datos de Android. Usa el cierre habitual del móvil.
export function vigilarArranque(worker, avance, apagar) {
  const medir = medirEspera(performance.now());
  const aviso = document.createElement('p');
  aviso.setAttribute('role','status');
  aviso.textContent = 'Android tarda en responder. Puedes esperar o volver al inicio del móvil.';
  const salir = document.createElement('button');
  salir.type = 'button';
  salir.textContent = 'Detener y volver';
  salir.className = 'principal';
  salir.onclick = () => apagar.click();
  let mostrado = false;
  function mostrar(si) {
    if (si === mostrado) return;
    mostrado = si;
    avance.hidden = si;
    if (si) avance.after(aviso, salir);
    else { aviso.remove(); salir.remove(); }
  }
  function comprobar(e) {
    const m = e?.data;
    if (finDeEspera(m)) return terminar();
    mostrar(medir(performance.now(), m, document.hidden));
  }
  function terminar() {
    clearInterval(timer);
    worker.removeEventListener('message', comprobar);
    document.removeEventListener('visibilitychange', comprobar);
    apagar.removeEventListener('click', terminar);
    mostrar(false);
  }
  const timer = setInterval(comprobar, 1000);
  worker.addEventListener('message', comprobar);
  document.addEventListener('visibilitychange', comprobar);
  apagar.addEventListener('click', terminar);
  return terminar;
}
