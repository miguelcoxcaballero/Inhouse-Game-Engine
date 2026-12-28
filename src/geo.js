// Paso del mundo del simulador a coordenadas geográficas. Es el único sitio donde se decide: un mapa real solo tiene que sustituir sim.geo por otra función con la misma salida.
// Convenio: x crece hacia el este, z hacia el sur, y es la altura; yaw = 0 mira al este y crece hacia la derecha.
export const ORIGEN = { lat: 39.4699, lon: -.3763, alt: 15 }; // Valencia
const G = Math.PI / 180, A = 6378137, E2 = .00669437999014; // WGS84
export function aGeo(coche, o = ORIGEN) { // { lat, lon, alt, vel, rumbo }: grados, metros, m/s y grados desde el norte en sentido horario
  const s = Math.sin(o.lat * G), w = 1 - E2 * s * s, N = A / Math.sqrt(w), M = N * (1 - E2) / w; // radios de curvatura en el origen: menos de 1 m de error en 10 km
  const c = Math.cos(coche.yaw), n = Math.sin(coche.yaw), X = coche.vx * c - coche.vy * n, Z = coche.vx * n + coche.vy * c, vel = Math.hypot(X, Z), a = vel > 1 ? Math.atan2(Z, X) : coche.yaw; // como un GPS: la dirección de la marcha, también marcha atrás; casi parado, el morro
  return { lat: o.lat - coche.z / M / G, lon: o.lon + coche.x / (N * Math.cos(o.lat * G)) / G, alt: o.alt + coche.y, vel, rumbo: ((90 + a / G) % 360 + 360) % 360 };
}
