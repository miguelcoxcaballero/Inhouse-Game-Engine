/** Conserva la última malla al oscilar junto a una frontera.
 * La primera observación y los saltos de cámara no requieren un periodo de ajuste.
 * Conservar la entrada evita retrasar la aparición de piezas pequeñas.
 * La unidad puede ser metros o radios de la pieza. Se admite 3 como estado fuera de vista.
 */
export function nivelEstable(d, cerca, lejos, previo, limite = Infinity, conservarEntrada = false) {
  if (previo == null) return d < cerca ? 0 : d < lejos ? 1 : d <= limite ? 2 : 3;
  const entrada = conservarEntrada ? 1 : .96;
  if (d < cerca * (previo === 0 ? 1.06 : entrada)) return 0;
  if (d < lejos * (previo <= 1 ? 1.06 : entrada)) return 1;
  return d <= limite * (previo <= 2 ? 1.04 : conservarEntrada ? 1 : .98) ? 2 : 3;
}

// La carga de más zonas no debe cambiar la calidad de las piezas ya colocadas.
// Se vuelve a calcular al avanzar, dejando margen para pequeños cambios en los espejos.
export function escalaObjetos(escala, triangulos, tope, avance) {
  if (!triangulos || avance < 2.5) return escala;
  const carga = triangulos / tope;
  if (carga >= .90 && carga <= 1.035) return escala;
  const paso = Math.min(1.025, Math.max(.94, Math.sqrt(1 / carga)));
  return Math.min(1, Math.max(.45, escala * paso));
}

// Las piezas pueden tener varios grupos, incluso de materiales distintos.
// Si se llena la lista, cabe una malla más sencilla o se descarta la pieza entera.
export function nivelCompleto(niveles, nivel, quedan) {
  for (let l = nivel; l < 3; l++) {
    const partes = niveles[l];
    let grupos = 0;
    for (let i = 0; i < partes.length; i++) grupos += partes[i][1];
    if (grupos <= quedan) return l;
  }
  return 3;
}
