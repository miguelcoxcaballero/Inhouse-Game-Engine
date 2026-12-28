// Waze dentro del propio juego, sin instalar nada. Punto de entrada que usa src/movil.js al abrir el móvil (tecla M).
// Mientras `disponible` sea false, el juego enseña el panel del puente de siempre.
export const disponible = () => false;
// new Publico({ sitio, donde, aviso }): `sitio` es un div vacío que ocupa la pantalla del móvil; donde() da { lat, lon, alt, vel, rumbo } del coche en ese instante; aviso(texto, 'bien' | 'medio' | 'mal') cambia el letrero de arriba.
export class Publico { constructor(o) { Object.assign(this, o); } mostrar() { } }
