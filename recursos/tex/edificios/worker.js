// Se puede cambiar de foco sin volver a clonar toda la entrada.
import { datosEdificios, transferibles } from '../../../src/mundo/edificios-es.js';

const cache = new WeakMap();
let edificios;
self.onmessage = ({ data: { id, lista, opciones, reutilizar } }) => {
  try {
    if (lista) edificios = lista;
    const inicio = performance.now();
    const datos = datosEdificios(edificios, opciones, cache, reutilizar);
    datos.estadisticas.ms = performance.now() - inicio;
    self.postMessage({ id, datos }, transferibles(datos));
  } catch (e) {
    self.postMessage({ id, error: String(e.message || e) });
  }
};
