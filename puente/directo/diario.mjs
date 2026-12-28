// Apunta por dónde va Android. Si la pestaña se cae no da tiempo a avisar de nada: la siguiente vez queda aquí
// la última fase. Solo guarda el motor gráfico, la fase y las horas.
const CLAVE = 'diarioWaze';
let hoja = null;
const guardar = () => { try { localStorage.setItem(CLAVE,JSON.stringify(hoja)); } catch {} };

export function empezarDiario(motor, ahora = Date.now()) {
  hoja = { motor, inicio:ahora, visto:ahora, fase:'Iniciando' };
  guardar();
}
export function apuntar(fase, ahora = Date.now()) {
  if (!hoja || (!fase && ahora - hoja.visto < 5000)) return;
  if (fase) hoja.fase = fase;
  hoja.visto = ahora;
  guardar();
}
export function cerrarDiario() {
  hoja = null;
  try { localStorage.removeItem(CLAVE); } catch {}
}
// Una sesión sin cerrar es una caída, salvo que siga abierta en otra pestaña.
export function ultimaCaida(enUso) {
  if (enUso) return null;
  try {
    const h = JSON.parse(localStorage.getItem(CLAVE));
    if (!h || typeof h.fase !== 'string' || !(h.visto >= h.inicio)) return null;
    return { gpu:h.motor === 'gpu', fase:h.fase.slice(0,60) };
  } catch { return null; }
}
