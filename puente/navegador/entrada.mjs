const espera = ms => new Promise(ok => setTimeout(ok, ms));
const grados = v => ((v % 360) + 360) % 360;
const limitar = n => Math.min(1, Math.max(0, n));

// Android muestra una fila por proveedor. Pueden incluir la misma lectura,
// así que usamos el mayor contador y nunca sumamos las filas.
export function diagnosticoGPS(texto) {
  const filas = texto.matchAll(/^\s*\d+\/com\.waze: min\/max[^\n]*?\blocations = (\d+)\b/gm);
  const contadores = Array.from(filas, fila => Number(fila[1])).filter(Number.isSafeInteger);
  const dato = texto.match(/last location=Location\[gps (-?\d+\.\d+),(-?\d+\.\d+)\b[^\n]*?\bvel=([\d.]+)\b[^\n]*?\bbear=([\d.]+)/);
  const ubicacion = dato && dato.slice(1).map(Number);
  return {
    entregas: contadores.length ? Math.max(...contadores) : null,
    gps: ubicacion?.every(Number.isFinite) ? ubicacion : null
  };
}

export function lineaGPS({ lat, lon, alt, vel, rumbo }) {
  if (![lat, lon, alt, vel, rumbo].every(Number.isFinite) || Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 || alt < -12000 || alt > 100000 || vel < 0 || vel > 1000) {
    throw new Error('El simulador ha enviado una posición inválida.');
  }
  // El HAL GNSS de android-wasm recibe metros, m/s y grados desde el norte.
  return [lat, lon, alt, 3, vel, grados(rumbo)].join(' ') + '\n';
}

export function conectarGPS(vm, situacion) {
  const salida = new Set();
  const codificar = new TextEncoder();
  let ultimo = null;
  let contador = 0;
  const publicar = (canal, posicion) => {
    canal.pendiente = posicion;
    if (canal.escribiendo) return;
    canal.escribiendo = true;
    (async () => {
      try {
        while (canal.pendiente) {
          const valor = canal.pendiente;
          canal.pendiente = null;
          await canal.writer.write(codificar.encode(lineaGPS(valor)));
          situacion(true, ++contador);
        }
      } catch {
        salida.delete(canal);
        situacion(salida.size > 0, contador);
      } finally { canal.escribiendo = false; }
    })();
  };
  const registro = vm.vsock.listen(7074, conexion => {
    const canal = { writer: conexion.writable.getWriter() };
    salida.add(canal);
    situacion(true, contador);
    if (ultimo) publicar(canal, ultimo);
  });
  return {
    posicion(m) {
      lineaGPS(m);
      ultimo = m;
      for (const canal of salida) publicar(canal, m);
    },
    detener() {
      if (ultimo && ultimo.vel !== 0) this.posicion({ ...ultimo, vel: 0 });
    },
    cerrar() {
      registro.close();
      for (const canal of salida) canal.writer.close().catch(() => {});
      salida.clear();
    }
  };
}

// Teclado evdev. El texto se convierte a pulsaciones, incluidos los acentos
// de Generic.kcm. Ningún texto del simulador se introduce en la consola.
const base = new Map();
for (const [primera, fila] of [[2, '1234567890-='], [16, 'qwertyuiop[]'],
  [30, "asdfghjkl;'"], [44, 'zxcvbnm,./'], [57, ' '], [41, '`'], [43, '\\']]) {
  [...fila].forEach((letra, n) => base.set(letra, primera + n));
}
const mayus = new Map();
for (const [primera, fila] of [[2, '!@#$%^&*()_+'], [26, '{}'], [39, ':"'], [51, '<>?'], [43, '|'], [41, '~']]) {
  [...fila].forEach((letra, n) => mayus.set(letra, primera + n));
}
const marcas = new Map([['\u0301', 18], ['\u0303', 49], ['\u0308', 22], ['\u0300', 41]]);

export function teclas(texto) {
  const lista = [];
  for (const letra of texto) {
    const [normal, acento, sobra] = [...letra.normalize('NFD')];
    if (sobra || (acento && !marcas.has(acento))) return null;
    if (acento) lista.push([marcas.get(acento), 56]);
    if (base.has(normal)) lista.push([base.get(normal)]);
    else if (mayus.has(normal)) lista.push([mayus.get(normal), 42]);
    else if (/[A-Z]/.test(normal)) lista.push([base.get(normal.toLowerCase()), 42]);
    else return null;
  }
  return lista;
}

export function controles(vm, avisar) {
  const dedos = new Map();
  let escribiendo = null;
  async function pulsar(codigo, modificador, ms = 32) {
    if (modificador) vm.evdev.key(modificador, true);
    vm.evdev.key(codigo, true);
    await espera(ms);
    vm.evdev.key(codigo, false);
    if (modificador) vm.evdev.key(modificador, false);
  }
  function tocar(id, fase, x, y) {
    let n = dedos.get(id);
    if (fase === 'baja' && n == null) {
      if (dedos.size >= 10) return;
      n = 0;
      const ocupados = new Set(dedos.values());
      while (ocupados.has(n)) n++;
      dedos.set(id, n);
    }
    if (n == null) return;
    const activo = fase !== 'sube';
    if (!activo) dedos.delete(id);
    vm.evdev.touch(n, limitar(x), limitar(y), activo);
  }
  return {
    despertar: () => pulsar(143, null, 65),
    soltar(prefijo) {
      if (escribiendo?.origen === prefijo) escribiendo.cancelado = true;
      for (const id of dedos.keys()) if (id.startsWith(prefijo)) tocar(id, 'sube', 0, 0);
    },
    entrada(m, prefijo = 'sim:') {
      if (m.k === 'toque') tocar(prefijo + m.id, m.fase, m.x, m.y);
      if (m.k === 'tecla' && ['atras', 'inicio'].includes(m.v)) pulsar(m.v === 'atras' ? 158 : 172, null, 80);
      if (m.k === 'texto' && !escribiendo) {
        const secuencia = teclas(m.v);
        if (!secuencia) return avisar('Usa el teclado de Android para esos caracteres.');
        const envio = escribiendo = { origen: prefijo, cancelado: false };
        (async () => {
          try {
            for (const [codigo, mod] of secuencia) {
              if (envio.cancelado) break;
              await pulsar(codigo, mod);
              await espera(12);
            }
          } finally { escribiendo = null; }
        })();
      }
    },
    enlazar(canvas) {
      const registrar = (e, fase) => {
        if (fase === 'baja') canvas.setPointerCapture(e.pointerId);
        if (fase === 'mueve' && !canvas.hasPointerCapture(e.pointerId)) return;
        const r = canvas.getBoundingClientRect();
        tocar('local:' + e.pointerId, fase, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      };
      for (const [nombre, fase] of Object.entries({ pointerdown:'baja', pointermove:'mueve', pointerup:'sube',
        pointercancel:'sube', lostpointercapture:'sube' })) {
        canvas.addEventListener(nombre, e => registrar(e, fase));
      }
      canvas.addEventListener('contextmenu', e => e.preventDefault());
    },
  };
}
