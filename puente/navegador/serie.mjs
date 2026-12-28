const esperar = ms => new Promise(ok => setTimeout(ok, ms));

// Consola serie interna y no privilegiada. Solo los módulos locales de arranque
// y del instalador pueden escribir operaciones fijas. El WS no tiene acceso.
export function serie() {
  let cola = Promise.resolve(), texto = '';
  const decodificar = new TextDecoder();
  return {
    salida(bytes) {
      texto = (texto + decodificar.decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
        { stream: true })).slice(-65536);
    },
    unir(vm) {
      return (operacion, limite = 90000) => {
        const ejecutar = async () => {
          texto = '';
          const id = crypto.randomUUID().slice(-12);
          const inicio = 'P' + id, fin = 'F' + id;
          // Se separan las dos mitades de los marcadores para no confundirlos con el eco.
          await vm.write("echo P''" + id + '; ' + operacion + "; echo F''" + id + '\n');
          const plazo = performance.now() + limite;
          do {
            const a = texto.indexOf(inicio), b = texto.indexOf(fin);
            if (a !== -1 && b > a) return texto.slice(a + inicio.length, b).replaceAll('\r', '').trim();
            await esperar(100);
          } while (performance.now() < plazo);
          throw new Error('Android ha tardado demasiado en responder. Reinicia la pestaña.');
        };
        const pendiente = cola.then(ejecutar);
        cola = pendiente.catch(() => {});
        return pendiente;
      };
    }
  };
}
