// Cielo fotografiado (CC0), sol, sombras en cascada centradas en el coche y niebla de distancia.
import * as THREE from 'three';
import { texture, uniform, vec2, vec3, vec4, float, positionLocal, positionWorld, cameraPosition, atan, asin, mix, smoothstep, exp, pow, dot, max, min, Fn, If, shadow, renderGroup, fog, shadowPositionWorld, length } from 'three/tsl';
import { T } from './base.js';
const EL = 47.9 * Math.PI / 180, AZ = (0.59497 - .5) * Math.PI * 2;
export const SOL = new THREE.Vector3(Math.cos(EL) * Math.cos(AZ), Math.sin(EL), Math.cos(EL) * Math.sin(AZ));
const colorCielo = d => { const u = atan(d.z, d.x).div(Math.PI * 2).add(.5), e = asin(d.y.clamp(-1, 1)), v = float(1).sub(float(Math.PI / 2).sub(e).div(Math.PI * 1060 / 2048)); return texture(T.cielo, vec2(u, v.clamp(.002, .998))).rgb.pow(2.2).mul(5); };

class SombrasCascada extends THREE.ShadowBaseNode { // cada cascada es un cuadrado alrededor del foco: sirve para cualquier cámara
  constructor(luz, semis, tam) { super(luz); this.semis = semis; this.foco = new THREE.Vector3(); this.uFoco = uniform(this.foco); this.luces = []; this.nodos = []; this.tam = tam; this.listo = false; }
  _init() {
    this.listo = true;
    this.semis.forEach((h, i) => {
      const l = new THREE.Object3D(); l.target = new THREE.Object3D(); const s = this.light.shadow.clone(); s.mapSize.set(this.tam, this.tam);
      const c = s.camera; c.left = c.bottom = -h; c.right = c.top = h; c.near = 1; c.far = 900; c.updateProjectionMatrix(); s.bias = -.00006 - .00002 * i; s.normalBias = [.012, .05, .18, .5][i]; s.radius = [2.2, 1.6, 1.2, 1][i];
      l.shadow = s; l.isDirectionalLight = true; if (this.capas) c.layers.enable(this.capas); this.luces.push(l); const n = shadow(l, s); this.nodos.push(n);
    });
  }
  build(b) { b.addSequentialNode(this); return super.build(b); }
  setup(b) {
    if (!this.listo) this._init(b);
    return Fn(b => {
      this.setupShadowPosition(b); const d = positionWorld.sub(this.uFoco), ret = vec4(1).toVar(), m = max(max(d.x.abs(), d.y.abs()), d.z.abs()).toVar(); const n = this.semis.length;
      const poner = i => { const lim = this.semis[i] * .70; if (i === n - 1) { If(m.lessThan(lim), () => { ret.assign(mix(this.nodos[i], vec4(1), smoothstep(lim * .8, lim, m))); }); } else If(m.lessThan(lim), () => { ret.assign(this.nodos[i]); }).Else(() => poner(i + 1)); };
      poner(0); return ret;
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
export function crearCielo(render, escena, cal) {
  const dir = positionLocal.normalize(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const horizonte = vec3(.66, .80, 1.0).mul(.92); const uExt = uniform(1);
  const brillo = pow(max(dot(dir, vec3(SOL.x, SOL.y, SOL.z)), 0), 900).mul(9); m.colorNode = mix(colorCielo(dir).mul(vec3(1.02, 1.05, 1.1)), horizonte, exp(dir.y.max(0).mul(-22)).mul(.75)).add(vec3(1, .93, .8).mul(brillo));
  const esf = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); esf.scale.setScalar(9000); esf.frustumCulled = false; esf.renderOrder = -10; escena.add(esf);
  // luz de ambiente a partir del mismo cielo con un suelo ocre debajo
  const e = new THREE.Scene(), m2 = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }); m2.colorNode = mix(vec3(.50, .43, .33), colorCielo(dir).min(3.2), smoothstep(-.02, .03, dir.y));
  e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), m2)); const pm = new THREE.PMREMGenerator(render); escena.environment = pm.fromScene(e, 0, .1, 100).texture; escena.environmentIntensity = 1.0;
  const sol = new THREE.DirectionalLight('#fff1dc', 11.5); sol.position.copy(SOL).multiplyScalar(300); escena.add(sol, sol.target);
  let casc = null; if (cal.sombras) { sol.castShadow = true; sol.shadow.mapSize.set(cal.sombras, cal.sombras); casc = new SombrasCascada(sol, cal.cascadas || [16, 70, 300], cal.sombras); sol.shadow.shadowNode = casc; }
  // perspectiva aérea: más azul de lejos, más cálida hacia el sol
  const v = positionWorld.sub(cameraPosition), dist = length(v), nd = v.div(dist), haciaSol = pow(max(dot(nd, vec3(SOL.x, SOL.y, SOL.z)), 0), 4);
  const f = float(1).sub(exp(dist.sub(40).max(0).mul(-1 / 5200))); escena.fogNode = fog(mix(vec3(.60, .75, .98).mul(.86), vec3(1, .93, .82), haciaSol.mul(.5)), f);
  return { sol, esf, congelar(b) { if (casc) for (const l of casc.luces) l.shadow.autoUpdate = !b; }, capas(k) { if (casc) { casc.capas = k; for (const l of casc.luces) l.shadow.camera.layers.enable(k); } }, seguir(p) { esf.position.copy(p); if (casc) casc.foco.copy(p); } };
}
