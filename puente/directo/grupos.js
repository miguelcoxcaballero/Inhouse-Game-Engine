// Auxiliar para publica.js, un service worker clásico. Solo se llama para los
// grupos de Android que faltan en disco. No recibe el APK ni el disco privado.
'use strict';
function lectorDeGrupos(catalogo, descargar, limite) {
  const partes = new Map(), leyendo = new Map();
  // El emulador reserva 3 GiB aparte del juego. En máquinas pequeñas se
  // reduce el presupuesto y en navegadores sin dato se elige el intermedio.
  const ram = globalThis.navigator?.deviceMemory ?? 4;
  limite ??= (ram >= 16 ? 640 : ram >= 8 ? 384 : ram >= 4 ? 128 : 32) * 1024 ** 2;
  let ocupado = 0;
  function quitar(g) {
    if (!partes.has(g)) return;
    ocupado -= partes.get(g).byteLength;
    partes.delete(g);
  }
  async function leer(g, verificar, avisar) {
    const tam = Number.isSafeInteger(g) && g >= 0 ? catalogo.grupos[g] : 0;
    if (!Number.isSafeInteger(tam) || tam <= 0) {
      throw new Error('Grupo de Android desconocido.');
    }
    const guardado = partes.get(g);
    let bytes = guardado;
    if (!guardado) {
      const r = await descargar(String(g).padStart(3,'0') + '.gz');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      bytes = await r.arrayBuffer();
      if (bytes.byteLength !== tam) throw new Error('Grupo comprimido incompleto.');
    }
    try {
      // Verificar también los aciertos. El catálogo valida el contenido
      // descomprimido, y una respuesta dañada nunca queda en la caché.
      const entrada = new ReadableStream({
        start(control) { control.enqueue(new Uint8Array(bytes)); control.close(); },
      });
      let restante = 8 * catalogo.paso;
      const salida = entrada.pipeThrough(new DecompressionStream('gzip')).pipeThrough(
        new TransformStream({transform(trozo, control) {
          restante -= trozo.byteLength;
          if (restante < 0) throw new Error('Grupo de Android demasiado grande.');
          control.enqueue(trozo);
        }}),
      );
      const b = await new Response(salida).arrayBuffer();
      const claro = await verificar(b);
      if (tam <= limite) {
        quitar(g);
        while (partes.size && ocupado + tam > limite) quitar(partes.keys().next().value);
        partes.set(g, bytes);
        ocupado += tam;
      }
      avisar(!guardado, claro.byteLength);
      return claro;
    } catch (e) {
      quitar(g);
      throw e;
    }
  }
  return (g, verificar, avisar) => {
    // Un grupo puede salir de la ventana descomprimida antes de que su
    // descarga termine. Una segunda petición espera al mismo resultado.
    if (!leyendo.has(g)) {
      leyendo.set(g, leer(g, verificar, avisar).finally(() => leyendo.delete(g)));
    }
    return leyendo.get(g);
  };
}
