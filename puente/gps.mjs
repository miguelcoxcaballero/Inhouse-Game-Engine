// Adaptador opcional para el autor del panel. No lee ni modifica window.sim.
// src/sensores.js usa metros en el plano x,z, segundos y radianes desde +x.
// Por defecto +x es el este, +z el sur. La primera muestra fija el origen.
export function crearGPS({lat = 39.47, lon = -0.376, alt = 15, giro = 0} = {}) {
  if (![lat, lon, alt, giro].every(Number.isFinite) || Math.abs(lat) >= 89 || Math.abs(lon) > 180) {
    throw new RangeError('Origen GPS no válido');
  }
  const rad = Math.PI / 180;
  const cos = Math.cos(giro * rad), sen = Math.sin(giro * rad);
  // Radio de curvatura meridiano y transversal de WGS84 en el origen.
  const a = 6378137, e2 = 0.00669437999014;
  const w = Math.sqrt(1 - e2 * Math.sin(lat * rad) ** 2);
  const metrosLat = rad * a * (1 - e2) / w ** 3;
  const metrosLon = rad * a * Math.cos(lat * rad) / w;
  let origen, anterior, rumbo = 0;

  return function convertir(g) {
    if (!g || g.t === anterior) return null;
    if (![g.t, g.x, g.z, g.v].every(Number.isFinite) || g.t < 0 || g.v < 0 ||
        (g.rumbo != null && !Number.isFinite(g.rumbo))) {
      throw new RangeError('Muestra de src/sensores.js no válida');
    }
    if (!origen || g.t < anterior) {
      origen = {x:g.x, z:g.z};
      rumbo = 0;
    }
    anterior = g.t;
    const dx = g.x - origen.x, dz = g.z - origen.z;
    if (g.rumbo != null) rumbo = ((90 + g.rumbo / rad + giro) % 360 + 360) % 360;
    return {
      k: 'gps',
      lat: lat - (dx * sen + dz * cos) / metrosLat,
      lon: ((lon + (dx * cos - dz * sen) / metrosLon + 540) % 360) - 180,
      alt, vel:g.v, rumbo, t:Math.round(g.t * 1000)
    };
  };
}
