// Cielo fotografiado (CC0), sol, sombras en cascada centradas en el coche y niebla de distancia.
import * as THREE from 'three';
import { PCFShadowFilter, texture, uniform, vec2, vec3, vec4, float, positionLocal, positionWorld, cameraPosition, atan, asin, mix, smoothstep, exp, pow, dot, max, min, Fn, If, shadow, renderGroup, fog, shadowPositionWorld, length } from 'three/tsl';
import { T } from './base.js';
// Hora del día: se elige al cargar (?hora= o tecla O). «mediodia» usa la foto del cielo tal cual; las otras recolorean esa misma foto (aire calculado y nubes iluminadas por el sol bajo).
// el: altura del sol en grados; sol/solV: luz directa para las cámaras del piloto y para la vista; amb: luz del cielo en la vista; aire/haz: color del velo lejos del sol y hacia él; vis: metros a los que el velo deja pasar un 37 %
export const HORAS = {
  mediodia: { el: 47.9, az: 34.19, sol: ['#fff1dc', 11.5], solV: ['#fff0da', 14.5], amb: .76, aire: [.57, .75, 1.03], haz: [1.32, 1.22, 1.06], vis: 1900, cenit: null, suelo: [.50, .43, .33], noche: 0 },
  tarde: { el: 13, az: 197, sol: ['#ffc183', 11], solV: ['#ffb978', 13.5], amb: .8, aire: [.60, .66, .78], haz: [2.5, 1.62, .82], vis: 1250, cenit: [.13, .30, .68], suelo: [.34, .27, .20], noche: 0, nube: [[2.1, 1.38, .86], [.50, .47, .55]] },
  anochecer: { el: 7, az: 197, sol: ['#ff8a58', 1.1], solV: ['#ff8a58', 1.1], amb: 1, aire: [.13, .17, .30], haz: [.95, .42, .22], vis: 2000, cenit: [.028, .065, .19], suelo: [.06, .06, .08], noche: 1, nube: [[.62, .27, .22], [.10, .11, .19]] },
};
const elegida = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('hora') || (typeof localStorage === 'undefined' ? '' : localStorage.getItem('hora')); export const HORA = HORAS[elegida] ? elegida : 'mediodia', H = HORAS[HORA];
const EL = H.el * Math.PI / 180, AZ = HORA === 'mediodia' ? (0.59497 - .5) * Math.PI * 2 : H.az * Math.PI / 180;
export const SOL = new THREE.Vector3(Math.cos(EL) * Math.cos(AZ), Math.sin(EL), Math.cos(EL) * Math.sin(AZ));
const colorCielo = d => { const u = atan(d.z, d.x).div(Math.PI * 2).add(.5), e = asin(d.y.clamp(-1, 1)), v = float(1).sub(float(Math.PI / 2).sub(e).div(Math.PI * 1060 / 2048)); return texture(T.cielo, vec2(u, v.clamp(.002, .998))).rgb.pow(2.2).mul(5); };

// El filtro del conductor sigue los texeles de la sombra. Si la cámara se
// desplaza, un mismo punto del suelo mantiene los mismos pesos y posiciones.
const filtroSuelo = Fn(({ depthTexture, shadowCoord, shadow, depthLayer }) => {
  const luz = float(1).toVar();
  If(uVista.greaterThan(.5), () => {
    const tam = vec2(shadow.mapSize.x, shadow.mapSize.y), uv = shadowCoord.xy.toVar();
    const t = uv.mul(tam).sub(.5).fract().toVar();
    function leer(x, y) {
      let q = texture(depthTexture, vec2(x, y));
      if (depthTexture.isArrayTexture) q = q.depth(depthLayer);
      return q.compare(shadowCoord.z);
    }
    // El radio es fijo por cascada. Solo en la más próxima usamos cinco
    // pesos por eje (1, 2, 3, 2, 1). Agrupar texeles consecutivos permite
    // evaluar los 25 puntos con nueve lecturas bilineales de profundidad.
    if (shadow.radius > 2) {
      const x = t.mul(-2).add(3).toVar(), z = t.mul(2).add(1).toVar();
      const a = uv.sub(t.oneMinus().div(x).add(1).add(t).div(tam)).toVar();
      const b = uv.add(t.add(2).div(5).sub(t).div(tam)).toVar();
      const d = uv.add(t.div(z).add(2).sub(t).div(tam)).toVar();
      function fila(v) {
        return leer(a.x, v).mul(x.x).add(leer(b.x, v).mul(5)).add(leer(d.x, v).mul(z.x));
      }
      luz.assign(fila(a.y).mul(x.y).add(fila(b.y).mul(5)).add(fila(d.y).mul(z.y)).mul(1 / 81));
      return;
    }
    // Más lejos bastan tres pesos (p, 1−2p, p) y cuatro lecturas.
    const p = shadow.radius > 1.5 ? .30 : .25;
    const peso = t.mul(1 - 2 * p).add(p).toVar();
    const a = uv.sub(t.oneMinus().mul(p).div(peso.oneMinus()).add(t).div(tam)).toVar();
    const b = uv.add(t.mul(p).div(peso).add(t.oneMinus()).div(tam)).toVar();
    const filaA = mix(leer(a.x, a.y), leer(b.x, a.y), peso.x);
    const filaB = mix(leer(a.x, b.y), leer(b.x, b.y), peso.x);
    luz.assign(mix(filaA, filaB, peso.y));
  }).Else(() => {
    // Las cámaras del piloto conservan el filtro de Three.
    luz.assign(PCFShadowFilter({ depthTexture, shadowCoord, shadow, depthLayer }));
  });
  return luz;
});

class SombrasCascada extends THREE.ShadowBaseNode { // cada cascada es un cuadrado alrededor del foco: sirve para cualquier cámara
  constructor(luz, semis, tam) { super(luz); this.semis = semis; this.foco = new THREE.Vector3(); this.uFoco = uniform(this.foco); this.uFocoMovil = uniform(this.foco).setGroup(renderGroup); this.luces = []; this.nodos = []; this.tam = tam; this.listo = false; }
  _init() {
    this.listo = true;
    this.semis.forEach((h, i) => {
      const l = new THREE.Object3D(); l.target = new THREE.Object3D(); const s = this.light.shadow.clone(); s.mapSize.set(this.tam, this.tam);
      const c = s.camera; c.left = c.bottom = -h; c.right = c.top = h; c.near = 1; c.far = 900; c.updateProjectionMatrix(); s.bias = -.00006 - .00002 * i; s.normalBias = [.012, .05, .18, .5][i] * (H.el < 20 ? 1.8 : 1); s.radius = [2.2, 1.6, 1.2, 1][i];
      s.filterNode = filtroSuelo;
      l.shadow = s; l.isDirectionalLight = true; if (this.capas) c.layers.enable(this.capas); this.luces.push(l); const n = shadow(l, s); this.nodos.push(n);
    });
  }
  build(b) { b.addSequentialNode(this); return super.build(b); }
  setup(b) {
    if (!this.listo) this._init(b);
    return Fn(b => {
      // El centro cambia al mover el coche aunque el objeto receptor no
      // se mueva. El grupo de render lo actualiza también en suelos estáticos.
      this.setupShadowPosition(b); const d = positionWorld.sub(mix(this.uFoco, this.uFocoMovil, uVista)), ret = vec4(1).toVar(), m = max(max(d.x.abs(), d.y.abs()), d.z.abs()).toVar(); const n = this.semis.length;
      // Cada mapa se lee una sola vez. En una franja al final de su alcance
      // se mezcla con la cascada siguiente, sin dibujar otra pasada de sombra.
      // Las cámaras del piloto conservan los cortes originales (uVista = 0).
      for (let i = 0; i < n; i++) {
        const fin = this.semis[i] * .70;
        const previo = i ? this.semis[i - 1] * .70 : 0;
        const banda = Math.min(7, previo * .16);
        let dentro = m.lessThan(fin);
        if (i) dentro = dentro.and(m.greaterThanEqual(float(previo).sub(uVista.mul(banda))));
        If(dentro, () => {
          let luz = this.nodos[i];
          if (i === n - 1) luz = mix(luz, vec4(1), smoothstep(fin * .8, fin, m));
          if (i) luz = mix(ret, luz, smoothstep(previo - banda, previo, m));
          ret.assign(luz);
        });
      }
      return ret;
    })();
  }
  updateBefore() {
    const p = this.light.parent, d = SOL; const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), im = m.clone().invert();
    this.luces.forEach((l, i) => {
      if (!l.parent) p.add(l, l.target); const h = this.semis[i], tx = 2 * h / this.tam, c = this.foco.clone().applyMatrix4(im); c.x = Math.round(c.x / tx) * tx; c.y = Math.round(c.y / tx) * tx; c.z += 450; c.applyMatrix4(m);
      l.position.copy(c); l.target.position.copy(c).sub(d); l.updateMatrixWorld(); l.target.updateMatrixWorld();
    });
  }
}
const S3 = vec3(SOL.x, SOL.y, SOL.z), V = a => vec3(...a);
// uVista: 1 al dibujar para la persona, 0 para las cámaras del piloto, que a mediodía ven exactamente lo de siempre
export const uVista = uniform(1).setGroup(renderGroup);
const uBase = uniform(0).setGroup(renderGroup); // altura del coche: el velo es más denso abajo
const fase = d => { const c = max(dot(d, S3), 0).toVar(), c4 = c.mul(c).mul(c).mul(c).toVar(); return c4.mul(.5).add(c4.mul(c4).mul(c4).mul(.5)); }; // la calima devuelve la luz sobre todo hacia delante
const velo = d => mix(V(H.aire), V(H.haz), fase(d)); // color del aire mirando en la dirección d
const bajoSol = colorCielo => H.cenit ? d => { // cielo con sol bajo: aire calculado y nubes de la foto recoloreadas
  const e = d.y.max(0), f = colorCielo(d).toVar(), c = max(dot(d, S3), 0), l = max(f.r, max(f.g, f.b)), az = dot(vec2(d.x, d.z).div(length(vec2(d.x, d.z)).max(.001)), vec2(SOL.x, SOL.z).normalize()).mul(.5).add(.5);
  const aire = mix(V(H.cenit), mix(V(H.aire), V(H.haz).mul(.62), pow(az, 3)), exp(e.mul(-4.2))).add(V(H.haz).mul(pow(c, 10).mul(.30).add(pow(c, 90).mul(.8))));
  const nube = smoothstep(.34, .78, f.r.div(f.b.max(.001))).mul(smoothstep(.02, .10, e)), luz = smoothstep(.35, 2.3, l); return mix(aire, mix(V(H.nube[1]), V(H.nube[0]), luz.mul(pow(c, 3).mul(.7).add(.55))).add(V(H.haz).mul(pow(c, 24).mul(.5))), nube.mul(.9));
} : colorCielo;
export function crearCielo(render, escena, cal) {
  const cielo = bajoSol(colorCielo), medio = HORA === 'mediodia';
  const dir = positionLocal.normalize(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const horizonte = vec3(.66, .80, 1.0).mul(.92); const uExt = uniform(1);
  const brillo = pow(max(dot(dir, vec3(SOL.x, SOL.y, SOL.z)), 0), 900).mul(9), foto = cielo(dir).toVar();
  const ojo = mix(foto.mul(vec3(1.02, 1.05, 1.1)), horizonte, exp(dir.y.max(0).mul(-22)).mul(.75)).add(vec3(1, .93, .8).mul(brillo)); // la de siempre
  const vista = mix(medio ? foto.mul(vec3(1.30, 1.42, 1.62)).add(vec3(.02, .05, .10)) : foto, velo(dir), exp(dir.y.max(0).mul(medio ? -9 : -13)).mul(medio ? .88 : .92)).add(vec3(1, .93, .8).mul(V(H.haz).div(H.haz[0])).mul(medio ? brillo : pow(max(dot(dir, S3), 0), 2600).mul(HORA === 'tarde' ? 34 : 0)));
  m.colorNode = medio ? mix(ojo, vista, uVista) : vista;
  const esf = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); esf.scale.setScalar(9000); esf.frustumCulled = false; esf.renderOrder = -10; escena.add(esf);
  // luz de ambiente a partir del mismo cielo con un suelo ocre debajo
  const e = new THREE.Scene(), m2 = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); m2.colorNode = mix(V(H.suelo), cielo(dir).min(3.2), smoothstep(-.02, .03, dir.y));
  e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m2)); const pm = new THREE.PMREMGenerator(render); escena.environment = pm.fromScene(e, 0, .1, 100).texture; escena.environmentIntensity = 1.0;
  const sol = new THREE.DirectionalLight(...H.sol); const cO = new THREE.Color(H.sol[0]).multiplyScalar(H.sol[1]), cV = new THREE.Color(H.solV[0]).multiplyScalar(H.solV[1]), uSol = uniform(cV.clone()).setGroup(renderGroup); sol.colorNode = uSol; sol.position.copy(SOL).multiplyScalar(300); escena.add(sol, sol.target);
  let casc = null; if (cal.sombras) { sol.castShadow = true; sol.shadow.mapSize.set(cal.sombras, cal.sombras); casc = new SombrasCascada(sol, cal.cascadas || [16, 70, 300], cal.sombras); sol.shadow.shadowNode = casc; }
  // perspectiva aérea: más azul de lejos, más cálida hacia el sol
  const v = positionWorld.sub(cameraPosition), dist = length(v), nd = v.div(dist), haciaSol = pow(max(dot(nd, vec3(SOL.x, SOL.y, SOL.z)), 0), 4);
  const fO = float(1).sub(exp(dist.sub(40).max(0).mul(-1 / 5200))), cFO = mix(vec3(.60, .75, .98).mul(.86), vec3(1, .93, .82), haciaSol.mul(.5));
  // vista: capa de aire que pierde densidad con la altura (se integra a lo largo del rayo) y color según el ángulo con el sol
  const a = v.y.div(260).clamp(-1.5, 12).toVar(), capa = a.abs().lessThan(.004).select(float(1), float(1).sub(exp(a.negate())).div(a.abs().lessThan(.004).select(float(1), a))), alto = exp(cameraPosition.y.sub(uBase).max(0).div(-260)), fV = float(1).sub(exp(dist.sub(15).max(0).mul(capa).mul(alto).mul(-1 / H.vis))).mul(.94), cFV = velo(nd);
  escena.fogNode = medio ? fog(mix(cFO, cFV, uVista), mix(fO, fV, uVista)) : fog(cFV, fV);
  const mira = p => { uVista.value = p ? 1 : 0; uSol.value.copy(p ? cV : cO); escena.environmentIntensity = p ? H.amb : 1; }; mira(true);
  return { sol, esf, hora: HORA, H, persona: mira, congelar(b) { if (casc) for (const l of casc.luces) l.shadow.autoUpdate = !b; }, capas(k) { if (casc) { casc.capas = k; for (const l of casc.luces) l.shadow.camera.layers.enable(k); } }, seguir(p) { esf.position.copy(p); uBase.value = p.y; if (casc) casc.foco.copy(p); } };
}
