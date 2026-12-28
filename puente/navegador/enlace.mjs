// Un solo JPEG sin confirmar. Los eventos que vuelven de la web pública
// ya han pasado por el validador del protocolo v1 en 127.0.0.1:8765.
export async function leerSesion() {
  const r = await fetch('/sesion.json', { headers: { 'X-Puente': '1' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('No se pudo conectar con el servicio local.');
  return r.json();
}

export function enlacePrivado(sesion, eventos) {
  const id = [...crypto.getRandomValues(new Uint8Array(24))].map(n => n.toString(16).padStart(2, '0')).join('');
  const internet = sesion.internet ? sesion.internet + id : null;
  let ws, conectado = false, video = false, disponible = true;
  let estado = { k: 'estado', emulador: false, waze: false, error: 'Esperando el paquete de Waze.' };
  const enviarEstado = () => {
    if (conectado && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(estado));
  };
  async function reintentar() {
    try { conectar(await leerSesion()); }
    catch { setTimeout(reintentar, 2000); }
  }
  function conectar(datos) {
    ws = new WebSocket(datos.canal);
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      switch (m.k) {
        case 'listo':
          if (internet && datos.internet) ws.send(JSON.stringify({ k: 'red', id }));
          conectado = true;
          disponible = true;
          eventos.conectado(true, 0, !!(internet && datos.internet));
          enviarEstado();
          break;
        case 'video': video = !!m.activo; eventos.video(video); break;
        case 'recibido': disponible = true; break;
        case 'toque':
        case 'tecla':
        case 'texto':
        case 'gps': eventos.entrada(m); break;
      }
    };
    ws.onclose = ({ code }) => {
      conectado = video = false;
      eventos.conectado(false, code);
      eventos.video(false);
      if (code !== 1008) setTimeout(reintentar, 1800);
    };
  }
  conectar(sesion);
  const pideImagen = () => conectado && video && ws.readyState === WebSocket.OPEN && estado.emulador;
  return {
    pideImagen, internet,
    conectado: () => conectado,
    imagen(jpeg) {
      if (!pideImagen() || !disponible || ws.bufferedAmount > 16384) return;
      disponible = false;
      ws.send(jpeg);
    },
    estado(emulador, waze, error = null) {
      estado = { k: 'estado', emulador, waze, error: error?.slice(0, 190) || null };
      enviarEstado();
    }
  };
}
