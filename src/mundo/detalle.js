/** Conserva la última malla al oscilar junto a una frontera.
 * La primera observación y los saltos de cámara no requieren un periodo de ajuste.
 * La unidad puede ser metros o radios de la pieza. Se admite 3 como estado fuera de vista.
 */
export function nivelEstable(d, cerca, lejos, previo, limite = Infinity) {
  if (previo == null) return d < cerca ? 0 : d < lejos ? 1 : d <= limite ? 2 : 3;
  if (d < cerca * (previo === 0 ? 1.06 : .96)) return 0;
  if (d < lejos * (previo <= 1 ? 1.06 : .96)) return 1;
  return d <= limite * (previo <= 2 ? 1.04 : .98) ? 2 : 3;
}
