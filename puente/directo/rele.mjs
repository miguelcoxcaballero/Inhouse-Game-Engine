// Internet del Android: el relevo de puente/rele, en la cuenta gratuita de
// Cloudflare del dueño. La dirección se pega en la página y se queda en este
// navegador. Solo se aceptan direcciones de workers.dev, como en la CSP.
const LLAVE = 'releWaze';

export function direccion(texto) {
  const nombre = String(texto).trim().toLowerCase().replace(/^(?:https?|wss?):\/\//, '').replace(/\/$/, '');
  return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.){2}workers\.dev$/.test(nombre) ? 'wss://' + nombre + '/' : null;
}

export function leerRele() {
  try { return direccion(localStorage.getItem(LLAVE) || ''); } catch { return null; }
}

export function guardarRele(url) {
  if (url) localStorage.setItem(LLAVE, url);
  else localStorage.removeItem(LLAVE);
}

// El relevo saluda con el crédito inicial de Wisp: tipo 3 en el canal 0.
export function probarRele(url, plazo = 9000) {
  return new Promise(fin => {
    let ws;
    const acabar = bien => { clearTimeout(reloj); try { ws?.close(); } catch {} fin(bien); };
    const reloj = setTimeout(() => acabar(false), plazo);
    try {
      ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      ws.onmessage = ({ data }) => acabar(data instanceof ArrayBuffer && data.byteLength === 9 &&
        new DataView(data).getUint8(0) === 3 && new DataView(data).getUint32(1, true) === 0);
      ws.onerror = ws.onclose = () => acabar(false);
    } catch { acabar(false); }
  });
}
