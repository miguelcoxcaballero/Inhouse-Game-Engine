// Lado del simulador: convierte el mundo en lo ÚNICO que recibe el piloto: dos imágenes y un GPS con ruido.
import * as THREE from 'three';
import { texture, uv, vec2, vec3, vec4, renderOutput, fract, sin, dot, screenCoordinate, uniform } from 'three/tsl';
import { rng, wrapPi } from './util.js';
export const CAMARAS = { // lo que se sabe de cada cámara por su montaje y calibración
  // la delantera tiene 1280×720 píxeles: se entrega entera a la mitad y, debajo, el centro (512×288) sin reducir, para ver de lejos
  del: { w: 640, h: 360, fovV: 42, pos: [0, 1.262, .50], atras: false, fino: { w: 512, h: 288, k: 2 } },
  tras: { w: 640, h: 360, fovV: 66, pos: [0, .60, -2.235], atras: true },
};
for (const c of Object.values(CAMARAS)) c.f = c.h / 2 / Math.tan(c.fovV * Math.PI / 360);
class Ojo {
  constructor(render, c, muestras) {
    this.r = render; this.c = c; this.cam = new THREE.PerspectiveCamera(c.fovV, c.w / c.h, .1, 12000); this.cam.layers.set(0);
    const F = c.fino, k = F?.k || 1; this.alto = c.h + (F?.h || 0); this.hdr = new THREE.RenderTarget(c.w * k, c.h * k, { type: THREE.HalfFloatType, samples: F ? 0 : muestras }); /* al reducirla a la mitad salen 4 muestras por píxel */ this.rt = new THREE.RenderTarget(c.w, this.alto, { colorSpace: THREE.NoColorSpace, depthBuffer: false });
    this.t = uniform(0); const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); const g = fract(sin(dot(screenCoordinate.xy.add(this.t.mul(17.3)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5); let U = uv(); if (F) { const a = c.h / this.alto, y = U.y /* 0 arriba */, cx = U.x.mul(c.w).sub(F.w / 2).div(c.w * k).add(.5), cy = y.sub(a).mul(this.alto).sub(F.h / 2).div(c.h * k).add(.5); U = y.lessThan(a).select(vec2(U.x, y.div(a)), vec2(cx, cy)); }
    m.fragmentNode = vec4(renderOutput(vec4(texture(this.hdr.texture, U).rgb.max(0).min(60), 1), THREE.AgXToneMapping, THREE.SRGBColorSpace).rgb.add(g.mul(.022)), 1); this.q = new THREE.QuadMesh(m); // con ruido de sensor
  }
  dibujar(escena, M, t) {
    const [x, y, z] = this.c.pos, c = this.cam, R = this.r, a = R.getRenderTarget(); c.matrixAutoUpdate = false; c.matrix.makeRotationY(this.c.atras ? 0 : Math.PI).setPosition(x, y, z).premultiply(M); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrixWorldAutoUpdate = false; this.t.value = t % 10;
    R.setRenderTarget(this.hdr); R.render(escena, c); R.setRenderTarget(this.rt); this.q.render(R); R.setRenderTarget(a);
  }
  async leer() { // fila 0 arriba en ambos motores
    const w = this.c.w, h = this.alto, d = await this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h), gl = !this.r.backend.isWebGPUBackend, fila = d.length === w * h * 4 ? w * 4 : Math.ceil(w / 64) * 256; if (!gl && fila === w * 4) return new Uint8ClampedArray(d.buffer, d.byteOffset, w * h * 4);
    const o = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) { const k = (gl ? h - 1 - y : y) * fila; o.set(d.subarray(k, k + w * 4), y * w * 4); } return o;
  }
}
// GPS a 10 Hz: error blanco, deriva lenta y 150 ms de retardo
export class GPS {
  constructor(semilla = 1) { this.r = rng(semilla * 77 + 5); this.b = [this.r.gauss() * 1.2, this.r.gauss() * 1.2]; this.cola = []; this.t = -1; this.ult = null; }
  paso(t, coche) {
    if (t - this.t >= .0999) { this.t = t; const g = () => this.r.gauss(), [X, Z] = coche.velMundo(), v = Math.hypot(X, Z); this.b = this.b.map(b => b * .998 + g() * .08); this.cola.push({ sale: t + .15, d: { t, x: coche.x + (coche.road.ox || 0) + this.b[0] + g() * .25, z: coche.z + (coche.road.oz || 0) + this.b[1] + g() * .25, v: Math.abs(v + g() * .10), rumbo: v > 1 ? wrapPi(Math.atan2(Z, X) + g() * .10 / Math.max(v, 1)) : null } }); }
    let n = null; while (this.cola.length && this.cola[0].sale <= t) n = this.cola.shift().d; if (n) this.ult = n; return n;
  }
}
export class Sensores {
  constructor(render, escena, cielo, { muestras = 4, semilla = 1 } = {}) { this.escena = escena; this.cielo = cielo; this.del = new Ojo(render, CAMARAS.del, muestras); this.tras = new Ojo(render, CAMARAS.tras, muestras); this.gps = new GPS(semilla); this.v = new THREE.Vector3(); }
  // cual: 'del' | 'tras'. Las sombras ya dibujadas en este instante se reutilizan
  async imagen(cual, M, t, sombrasHechas = true) { const o = this[cual]; this.cielo.congelar(sombrasHechas); this.cielo.esf.position.setFromMatrixPosition(M); this.cielo.persona?.(false); try { o.dibujar(this.escena, M, t); } finally { this.cielo.persona?.(true); } this.cielo.congelar(false); return { t, w: o.c.w, h: o.c.h, px: await o.leer() }; }
}
