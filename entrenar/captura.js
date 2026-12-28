// Se carga únicamente desde Playwright en la sesión de entrenamiento, con ?paso.
import * as THREE from 'three';
import {uCam, lineaCentral} from '../src/mundo/suelo.js';
import {DS} from '../src/road.js';
import {rng} from '../src/util.js';

const lienzo = document.createElement('canvas');
lienzo.width = 640;
lienzo.height = 360;
const ctx = lienzo.getContext('2d', {alpha:false});
const red = x => Math.round(x*1000)/1000;

// Los cuatro contornos se ordenan a lo ancho de la calzada, incluso en sentido inverso.
// Una discontinua mantiene el carril en los huecos. Una doble se anota por su centro.
function limites(road, i, carril) {
  // El tercer campo identifica la marca física. Al abrirse otro carril,
  // la discontinua puede ocupar la posición que antes tenía el borde.
  const p = road.P[i], borde = [p.edge, 0, 2];
  // La geometría pintada ya ha eliminado los tramos centrales muy cortos.
  const interior = p.m > .15 ? [p.inner, 0, 0] : [0, (road.central?.[i] ?? lineaCentral(road, i)) ? 2 : 1, 0];
  // El separador aparece con smoothstep(3.05, 3.2, div-inner) en suelo.js.
  if (p.w2 < 3.125) return [p.m <= .15 ? [-p.edge, 0, -1] : null, interior, borde, null];
  const division = [p.div, 1, 1];
  return carril === 1 ? [null, interior, division, borde] : [interior, division, borde, null];
}

function verdad(road, cam, s, carril, sentido) {
  const v = new THREE.Vector3(), lineas = [[],[],[],[]];
  // Los vértices de calzada se crean precisamente en estos múltiplos de DS.
  for (let k=-1;k<=58;k++) {
    const i = (road.idx(s)+k*sentido+road.n)%road.n;
    const corte = road.cebras.some(z => Math.abs(road.delta(z,i*DS)) < 3.4);
    const bordes = limites(road,i,carril);
    for (let l=0;l<4;l++) {
      const dato = bordes[l];
      if (!dato) continue;
      const u = sentido*dato[0];
      v.set(road.x[i]-road.tz[i]*u,road.y[i],road.z[i]+road.tx[i]*u).applyMatrix4(cam.matrixWorldInverse);
      const d = -v.z;
      if (d < .5) continue;
      v.applyMatrix4(cam.projectionMatrix);
      const x = (v.x+1)*320, y = (1-v.y)*180;
      // Guardar también profundidad óptica para medir a 10, 15, 20 y 40 m.
      lineas[l].push([red(x),red(y),red(d),dato[1],+corte,k,dato[2]]);
    }
  }
  return lineas;
}

export async function foto(indice) {
  const {road, coche, tra, sens, cielo, veg} = window.sim;
  const r = rng((indice+1)*65537+road.seed*98747);
  const sentido = r()<.5 ? 1 : -1;
  // Recorrer el anillo completo sin sesgar los tramos fáciles.
  const s = ((indice*.618033988749895+r()*.005+road.seed*.1568)%1)*road.L;
  const p = road.prof(s);
  const carril = p.w2>=3.125 && r()<.43 ? 1 : 2;
  const lateral = r.range(-.9,.9)*(.28+.72*r());
  const q = road.at(s,road.laneU(s,carril,sentido)+sentido*lateral);
  coche.colocar(s,carril,sentido);
  const inclinacion = Math.atan(q.grade*sentido);
  Object.assign(coche,{x:q.x,z:q.z,y:q.y,y0:q.y,pit0:inclinacion,rol0:0,
    pit:inclinacion+r.range(-.027,.023),rol:r.range(-.017,.017),
    yaw:Math.atan2(q.tz*sentido,q.tx*sentido)+r.range(-.048,.048)});
  const o = sens.del, f = r()<.6 ? 42 : r.range(38,48);
  o.cam.fov = f;
  o.cam.updateProjectionMatrix();
  o.c.pos[1] = r()<.6 ? 1.262 : r.range(1.11,1.53);
  const hora = cielo.hora || 'mediodia';
  const intensidad = r.range(2.5,13.4);
  // El motor nuevo fija la luz del sensor al entrar en persona(false).
  // La iluminación del perfil no es la de la cámara del jugador.
  const sol = cielo.H?.sol[1] ?? intensidad;
  if (!cielo.H) cielo.sol.intensity = sol;
  const conTrafico = r()<.69;
  // Respetar las flotillas, las medidas y las pinturas del propio simulador.
  let dist = r.range(11,48);
  for (let i=0;i<tra.v.length;i++) {
    const c = tra.v[(i+indice)%tra.v.length];
    c.fuera = !conTrafico || i>=7;
    if (c.fuera) continue;
    c.s = road.wrap(s+sentido*dist);
    c.d = i>0 && r()<.32 ? -sentido : sentido;
    c.u = road.laneU(c.s,i===0 ? carril : (r()<.4 ? 1 : 2),c.d);
    c.v = 20;
    c.a = r()<.17 ? -1 : 0;
    dist += r.range(18,44);
  }
  const tiempo = indice*.1;
  window.sim.postura();
  const noche = hora === 'anochecer';
  tra.dibujar(coche,+noche,tiempo);
  if (noche) {
    // En modo paso solo se dibuja el ojo del piloto. Actualizar los faros
    // igual que en pintar() sin dibujar otra vez la vista de juego.
    const faro = sens.escena.children.find(o => o.isSpotLight);
    if (faro) {
      faro.intensity = 420;
      faro.position.set(0,.68,2.05).applyMatrix4(window.sim.Mc);
      faro.target.position.set(-.4,-.55,22).applyMatrix4(window.sim.Mc);
    }
  }
  uCam.value.set(coche.x,coche.y+o.c.pos[1],coche.z);
  o.cam.matrixWorld.makeRotationY(Math.PI).premultiply(window.sim.Mc);
  veg.mira?.(o.cam);
  veg.actualizar(uCam.value,s);
  const {px} = await sens.imagen('del',window.sim.Mc,tiempo,false);
  ctx.putImageData(new ImageData(px,640,360),0,0);
  const lineas = verdad(road,o.cam,s,carril,sentido);
  return {jpg:lienzo.toDataURL('image/jpeg',.965).split(',')[1], indice,semilla:road.seed,
    f:180*o.cam.projectionMatrix.elements[5],altura:o.c.pos[1],s,carril,sentido,lateral,
    via:p.kind,trafico:conTrafico,hora,sol,lineas};
}
