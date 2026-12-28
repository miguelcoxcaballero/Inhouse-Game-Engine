// Geometría de conducción de OSRM, © OpenStreetMap contributors (ODbL).
const puntos = [[-0.370201, 39.464655], [-0.370428, 39.464989], [-0.371048, 39.465885], [-0.370897, 39.465946], [-0.370764, 39.466001], [-0.370328, 39.466182], [-0.370189, 39.46624], [-0.37003, 39.466304], [-0.36992, 39.46635], [-0.369763, 39.466417], [-0.369309, 39.466609], [-0.369174, 39.466665], [-0.369016, 39.466732], [-0.368892, 39.466785], [-0.368856, 39.4668], [-0.36874, 39.466849], [-0.368207, 39.467074], [-0.36809, 39.467123], [-0.367923, 39.467194], [-0.367778, 39.467259], [-0.367632, 39.467322], [-0.367078, 39.467558], [-0.366933, 39.46762], [-0.366775, 39.467685], [-0.366639, 39.467744], [-0.366505, 39.467802], [-0.366011, 39.468016], [-0.365893, 39.468082], [-0.365412, 39.468286], [-0.365274, 39.468343], [-0.365253, 39.468352]];
const rad = Math.PI/180, metros = 6371000*rad;
const xy = puntos.map(([lon,lat]) => [(lon-puntos[0][0])*metros*Math.cos(lat*rad),(puntos[0][1]-lat)*metros]);
const tramos = [];
let total = 0;
for (let i=1;i<xy.length;i++) {
  const dx = xy[i][0]-xy[i-1][0], dy = xy[i][1]-xy[i-1][1];
  const largo = Math.hypot(dx,dy);
  tramos.push({i,desde:total,largo,rumbo:(Math.atan2(dx,-dy)/rad+360)%360});
  total += largo;
}

// Recorrido de prueba. Se usa solo cuando el usuario pulsa Probar GPS.
export function valencia(segundos) {
  const d = Math.min(total, Math.max(0, segundos * 10));
  const { i, desde, largo, rumbo } = tramos.find(t => d < t.desde + t.largo) || tramos.at(-1);
  const f = (d - desde) / largo;
  const [lon, lat] = puntos[i - 1].map((v, j) => v + (puntos[i][j] - v) * f);
  return { lat, lon, alt: 15, vel: d < total ? 10 : 0, rumbo };
}
