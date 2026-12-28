// Salida a internet del Android de la página: Wisp v1 en una cuenta gratuita
// de Cloudflare. Solo atiende a la página del simulador y solo conecta con los
// servicios de Waze y de Google que usa la app. El cifrado va del Android al
// servidor de Waze: aquí solo pasan bytes que no se pueden leer.
import { connect } from 'cloudflare:sockets';
import { DurableObject } from 'cloudflare:workers';

const SERVICIOS = [
  'waze.com', 'waze.co.il', 'googleapis.com', 'gstatic.com', 'googleusercontent.com', 'ggpht.com', 'crashlytics.com',
  'accounts.google.com', 'www.google.com', 'maps.google.com', 'play.google.com', 'fonts.google.com',
  'maps.google.es', 'android.clients.google.com', 'connectivitycheck.android.com',
];
const SONDAS = ['connectivitycheck.gstatic.com', 'connectivitycheck.android.com', 'www.google.com'];
const CREDITO = 24, CANALES = 48, MENSAJE = 65541;

export function permitido(nombre, puerto) {
  if (nombre.length > 253 || !/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(nombre)) return false;
  if (puerto === 80) return SONDAS.includes(nombre);
  return puerto === 443 && SERVICIOS.some(d => nombre === d || nombre.endsWith('.' + d));
}

const paquete = (tipo, canal, datos) => {
  const b = new Uint8Array(5 + datos.length);
  b[0] = tipo;
  new DataView(b.buffer).setUint32(1, canal, true);
  b.set(datos, 5);
  return b;
};

export class Telefono extends DurableObject {
  async fetch() {
    const [cliente, ws] = Object.values(new WebSocketPair());
    // Un solo teléfono a la vez: abrir otra pestaña sustituye a la anterior.
    this.corta?.();
    ws.accept();
    ws.binaryType = 'arraybuffer';
    const canales = new Map();
    const manda = (tipo, canal, datos) => { try { ws.send(paquete(tipo, canal, datos)); } catch {} };
    const cierra = (n, c, motivo) => {
      if (canales.get(n) === c) {
        canales.delete(n);
        if (motivo) manda(4, n, [motivo]);
      }
      c.fin = true;
      c.salida?.close().catch(() => {});
    };
    const corta = this.corta = () => {
      for (const [n, c] of canales) cierra(n, c);
      try { ws.close(1000); } catch {}
      if (this.corta === corta) this.corta = null;
    };
    ws.addEventListener('close', corta);
    ws.addEventListener('error', corta);
    ws.addEventListener('message', ({ data }) => {
      if (typeof data === 'string' || data.byteLength < 5 || data.byteLength > MENSAJE) return corta();
      const v = new DataView(data), tipo = v.getUint8(0), n = v.getUint32(1, true);
      let c = canales.get(n);
      if (tipo === 1) {
        if (c || !n || data.byteLength < 9 || data.byteLength > 261) return corta();
        const puerto = v.getUint16(6, true), nombre = new TextDecoder().decode(new Uint8Array(data, 8)).toLowerCase();
        if (v.getUint8(5) !== 1 || canales.size >= CANALES || !permitido(nombre, puerto)) return manda(4, n, [0x48]);
        canales.set(n, c = { usados: 0, cola: 0 });
        this.lleva(n, c, nombre, puerto, manda, cierra);
      } else if (c && tipo === 4) cierra(n, c);
      else if (c && tipo === 2) {
        if (++c.cola > CREDITO * 3) return corta();
        c.escribe(new Uint8Array(data, 5));
      }
    });
    manda(3, 0, [CREDITO, 0, 0, 0]);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async lleva(n, c, nombre, puerto, manda, cierra) {
    try {
      const s = c.salida = connect({ hostname: nombre, port: puerto }, { secureTransport: 'off', allowHalfOpen: false });
      const w = s.writable.getWriter();
      let turno = Promise.resolve();
      c.escribe = d => {
        turno = turno.then(async () => {
          await w.write(d);
          c.cola--;
          if (++c.usados >= CREDITO / 2) { c.usados = 0; manda(3, n, [CREDITO, 0, 0, 0]); }
        }).catch(() => cierra(n, c, 3));
      };
      const plazo = setTimeout(() => cierra(n, c, 0x43), 14000);
      await s.opened.finally(() => clearTimeout(plazo));
      for await (const b of s.readable) {
        if (c.fin) return;
        for (let i = 0; i < b.length; i += 32768) manda(2, n, b.subarray(i, i + 32768));
      }
      cierra(n, c, 2);
    } catch { cierra(n, c, c.usados || c.cola ? 3 : 0x42); }
  }
}

export default {
  async fetch(r, env) {
    if (new URL(r.url).pathname !== '/') return new Response(null, { status: 404 });
    const origenes = env.ORIGENES.split(',');
    if (r.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Internet para Waze: funcionando.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (!origenes.includes(r.headers.get('Origin'))) return new Response(null, { status: 403 });
    return env.TELEFONO.get(env.TELEFONO.idFromName('unico')).fetch(r);
  },
};
