import { conectarReloj } from './reloj.mjs';
import { coordinarCamaras, graficaPorSoftware } from './camaras.mjs';

// El interruptor solo reparte la física del conductor. Nunca envía al
// piloto coordenadas nuevas ni sustituye una cámara por datos del juego.
export function ritmoDelMovil(sim, dibujar, { resto, reiniciar, enPausa }) {
  const panel = sim.movil?.dir;
  const opcion = panel?.$?.('ritmo');
  const aviso = panel?.$?.('turno');
  if (!opcion || !aviso || !sim.listo) return null;
  const software = graficaPorSoftware(sim);
  let avanzar, ciclo, estado, elegido = false, previa, lectura;
  function cadencia(t) {
    // Solo se cuentan los dibujos confirmados del plano o los envíos al
    // teléfono. No miden imágenes presentadas ni posiciones leídas por Waze.
    const mapa = panel.gps;
    const total = mapa ? panel.plano?.cambios : panel.gpsEnviados;
    if (!Number.isFinite(total)) return 'GPS prioritario';
    if (!lectura || lectura.mapa !== mapa || total < lectura.total || t - lectura.t > 3500)
      lectura = { mapa, total, t, texto: 'GPS prioritario' };
    if (t - lectura.t >= 1000) {
      const n = Math.round((total - lectura.total) * 1000 / (t - lectura.t));
      const texto = mapa ? 'Mapa · ' + n + (n===1?' dibujo/s':' dibujos/s') :
        'Al móvil · ' + n + (n===1?' envío/s':' envíos/s');
      lectura = { mapa, total, t, texto };
    }
    return lectura.texto;
  }
  const vigente = () => elegido && !enPausa() && !document.hidden &&
    !sim.auto && !sim.pue?.est?.activo && sim.movil?.on && panel.activo && (panel.gps || panel.puerto);
  function soltar(t) {
    if (!avanzar) return;
    ciclo?.cerrar();
    ciclo = previa = lectura = null;
    avanzar.cerrar();
    avanzar = null;
    reiniciar(t);
  }
  function tablero(t) {
    // Solo en gráficos por software, como máximo una vez entre dos imágenes.
    if (!vigente() || !avanzar) return;
    avanzar(t);
    sim.ui.estado(sim,sim.pue.est);
  }
  function iniciar(t) {
    reiniciar(t);
    avanzar = conectarReloj(sim,t,resto,{reparto:software?335:100});
    if (software) ciclo = coordinarCamaras(sim,dibujar,{tablero});
  }
  function actualizar(t) {
    if (vigente()) {
      if (!avanzar) iniciar(t);
    } else soltar(t);
    const texto = !elegido ? 'Priorizar el GPS' :
      sim.auto || sim.pue?.est?.activo ? 'GPS prioritario al conducir tú' :
      avanzar ? cadencia(t) : enPausa() ? 'GPS en pausa' : 'GPS prioritario al conducir';
    if (texto !== estado) {
      estado = texto;
      aviso.textContent = texto;
    }
  }
  function cambiar() {
    elegido = opcion.checked;
    actualizar(performance.now());
  }
  const suspender = () => soltar(performance.now());
  opcion.addEventListener('change',cambiar);
  document.addEventListener('visibilitychange',suspender);
  addEventListener('pagehide',suspender);
  opcion.checked = false;
  opcion.closest('label').hidden = false;
  return {
    mover(t,dt) {
      if (avanzar) avanzar(t);
      else sim.mover(dt);
    },
    frecuencia(k) {
      // Si el reloj ya avanzó 150 ms al dibujar, la delantera
      // siempre vencería antes que la cámara trasera en cada paso.
      if (!ciclo || !vigente() || sim.pue.c360?.on || !Number.isFinite(sim.t)) return k;
      const lapso=sim.t-(previa??sim.t);
      previa=sim.t;
      return Math.max(k,Math.min(5,Math.floor((lapso+.004)*20)+1));
    },
    cuadro() {
      actualizar(performance.now());
      if (ciclo) ciclo(); else dibujar();
    },
    pausa(t) { soltar(t); },
    cerrar() {
      suspender();
      opcion.removeEventListener('change',cambiar);
      document.removeEventListener('visibilitychange',suspender);
      removeEventListener('pagehide',suspender);
      opcion.closest('label').hidden = true;
    },
  };
}
