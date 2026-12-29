// Se carga únicamente desde Playwright en la sesión de entrenamiento, con ?paso.
import * as THREE from 'three';
import {uCam, lineaCentral} from '../src/mundo/suelo.js';
import {DS} from '../src/road.js';
import {rng} from '../src/util.js';
import {SPECS} from '../src/cars.js';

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

// Aproximación conservadora de la chapa, sin incluir el hueco bajo el coche.
// Una caja para el cuerpo y otra más estrecha para el habitáculo. Guardar la
// transformación desde la cámara permite comprobar la profundidad de cada rayo.
function obstaculos(tra, cam, coches) {
  const salida = [];
  for (const c of coches) {
    const p = tra.pose(c), datos = SPECS[c.t];
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
      -Math.atan(p.grade || 0)-Math.max(-5,Math.min(3,c.a || 0))*.004, Math.PI/2-p.yaw, 0, 'YXZ'));
    m.setPosition(p.x,p.y,p.z).invert().multiply(cam.matrixWorld);
    const e = m.elements;
    const matriz = [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]
      .map(x => Math.round(x*1e6)/1e6);
    const rx = c.W*.46, rz = c.L*.46, alto = datos.H;
    let cajas;
    if (datos.truck) {
      // En la flota original el origen está en la cabeza tractora.
      const dz = tra.flotas[c.t]?.lotes ? 0 : -4.7;
      cajas = [[-rx,.58,dz-rz,rx,3.54,dz+rz]];
    } else if (c.t === 'furgoneta' || c.t === 'autobus') {
      cajas = [[-rx,.25,-rz,rx,alto*.91,rz*.87]];
    } else {
      cajas = [[-rx,.22,-rz,rx,alto*.6,rz],[-rx*.85,alto*.59,-rz*.72,rx*.85,alto*.91,rz*.41]];
    }
    salida.push({tipo:c.t,matriz,cajas});
  }
  return salida;
}

// Buscar un tramo largo con poca curvatura sin modificar el trazado original.
// Los candidatos están dentro de la autovía y se evalúan en ambos sentidos.
function tramoSuave(road, sentido, azar) {
  const tramo = road.sec.find(([tipo])=>tipo==='A');
  if (!tramo) return null;
  let mejor = null, coste = Infinity;
  for (let k=0;k<8;k++) {
    const s = road.wrap((tramo[1]+azar.range(.018,.38))*road.L);
    let c = 0;
    for (let d=0;d<=100;d+=10) {
      if (road.prof(s+sentido*d).kind!=='A') {c=Infinity;break;}
      c += Math.abs(road.k[road.idx(s+sentido*d)]);
    }
    if (c<coste) {coste=c; mejor=s;}
  }
  return mejor;
}

export async function foto(indice, ampliar=false, seleccionar=null) {
  const {road, coche, tra, sens, cielo, veg} = window.sim;
  const r = rng((indice+1)*65537+road.seed*98747);
  const a = rng((indice+7)*15551+road.seed*34769);
  const b = rng((indice+11)*43411+road.seed*58727);
  const sentido = r()<.5 ? 1 : -1;
  // La mayor parte conserva el muestreo uniforme. Reforzar las avenidas
  // y los cruces evitando que un índice dependa del orden de captura.
  let s = ((indice*.618033988749895+r()*.005+road.seed*.1568)%1)*road.L;
  const zona = a();
  const refuerzo = ampliar && zona>=.16 && b()<.28;
  const suave = refuerzo && b()<.55;
  if (zona<.085 && road.cebras.length) {
    const paso = road.cebras[Math.floor(a()*road.cebras.length)];
    s = road.wrap(paso-sentido*a.range(6,33));
  } else if (zona<.16) {
    const tramo = road.sec.find(([tipo])=>tipo==='V');
    if (tramo) s = road.wrap((tramo[1]+a.range(.009,.087))*road.L);
  } else if (suave) {
    s = tramoSuave(road,sentido,b) ?? s;
  }
  const p = road.prof(s);
  const carril = p.w2>=3.125 && r()<.43 ? 1 : 2;
  const lateral = refuerzo ? (b()<.5?-1:1)*b.range(.39,1.05) : r.range(-.9,.9)*(.28+.72*r());
  const q = road.at(s,road.laneU(s,carril,sentido)+sentido*lateral);
  coche.colocar(s,carril,sentido);
  const inclinacion = Math.atan(q.grade*sentido);
  const variable = a()<.23;
  Object.assign(coche,{x:q.x,z:q.z,y:q.y,y0:q.y,pit0:inclinacion,rol0:0,
    pit:inclinacion+(variable ? a.range(-.067,.056) : r.range(-.027,.023)),
    rol:variable ? a.range(-.035,.035) : r.range(-.017,.017),
    yaw:Math.atan2(q.tz*sentido,q.tx*sentido)+(refuerzo ? b.range(-.085,.085) : r.range(-.048,.048))});
  const o = sens.del, f = variable ? a.range(34,57) : (r()<.6 ? 42 : r.range(38,48));
  o.cam.fov = f;
  o.cam.updateProjectionMatrix();
  o.c.pos[1] = variable ? a.range(1.02,1.79) : (r()<.6 ? 1.262 : r.range(1.11,1.53));
  const hora = cielo.hora || 'mediodia';
  const intensidad = r.range(2.5,13.4);
  const sol = cielo.H?.sol[1] ?? intensidad;
  if (!cielo.H) cielo.sol.intensity = sol;
  const cola = a()<.21, conTrafico = cola || r()<.69;
  if (seleccionar && !seleccionar(road,{s,sentido,carril,conTrafico})) return null;
  const coches = [];
  let dist = cola ? a.range(3.9,10.8) : r.range(11,48);
  for (let i=0;i<tra.v.length;i++) {
    const c = tra.v[(i+indice)%tra.v.length];
    c.fuera = !conTrafico || i>=7;
    if (c.fuera) continue;
    // En cola se controla la distancia entre parachoques para no solaparlos.
    const separacion = cola ? dist+c.L/2 : dist;
    c.d = !cola && i>0 && r()<.32 ? -sentido : sentido;
    const origen = c.t==='camion' && !tra.flotas[c.t]?.lotes ? 4.7 : 0;
    c.s = road.wrap(s+sentido*separacion+c.d*origen);
    const otro = i>0 && !cola && r()<.4 ? 1 : 2;
    const canal = (i===0 || cola) ? carril : otro;
    c.ca = road.prof(c.s).w2>=3.125 ? canal : 2;
    c.u = road.laneU(c.s,c.ca,c.d);
    if (cola) c.u += sentido*a.range(-.42,.42);
    c.v = cola ? 0 : 20;
    c.a = !cola && r()<.17 ? -1 : 0;
    dist += cola ? c.L+a.range(1.7,4.7) : r.range(18,44);
    if (separacion-c.L/2<78) coches.push(c);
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
    via:p.kind,trafico:conTrafico,hora,sol,lineas,version:5,cola,variable,refuerzo,suave,
    cruce:road.cebras.some(z=>{const d=sentido*road.delta(s,z);return d>0 && d<40;}),
    obstaculos:obstaculos(tra,o.cam,coches)};
}
