// Renderizador y posproceso. WebGPU si está disponible; si no, WebGL2.
import * as THREE from 'three';
import { pass, mrt, output, normalView, vec2, vec3, vec4, float, uv, mix, smoothstep, length, screenUV, renderOutput, time, fract, sin, dot, screenCoordinate, uniform, builtinAOContext, sample, screenSize, min, max } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
export const CALIDAD = {
  baja: { sombras: 1024, cascadas: [16, 80], ao: 0, brillo: 0, msaa: 0, dpr: 1, lod: .55, hierba: 1, fondo: 1, aniso: 2 },
  media: { sombras: 2048, cascadas: [16, 70, 300], ao: 0, brillo: 1, msaa: 4, dpr: 1, lod: .8, hierba: 3, fondo: 1, aniso: 4 },
  alta: { sombras: 2048, cascadas: [14, 60, 300], ao: 1, brillo: 1, msaa: 4, dpr: 1.25, lod: 1, hierba: 4, fondo: 1, aniso: 8 },
  ultra: { sombras: 4096, cascadas: [14, 60, 340], ao: 1, brillo: 1, msaa: 4, dpr: 1.5, lod: 1.4, hierba: 5, fondo: 1, aniso: 16 },
};
export async function crearRender(q) {
  const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL: q.has('gl'), powerPreference: 'high-performance', outputBufferType: THREE.HalfFloatType }); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = .62; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; await r.init(); return r;
}
const PREVIA = 70; // metros hasta los que se calcula la oclusión: más allá no se aprecia y así la pasada previa descarta casi todo
export class Imagen {
  constructor(render, escena, camara, cal) {
    this.r = render; this.cam = camara; this.escena = escena; this.esc = 1; this.nf = 0; this.uPx = uniform(1); if (cal.aTextura) this.rt = new THREE.RenderTarget(...cal.aTextura, { colorSpace: THREE.NoColorSpace }); const p = new THREE.RenderPipeline(render); this.p = p; p.outputColorTransform = false; const sp = this.sp = pass(escena, camara, { samples: cal.msaa });
    if (cal.ao) { // oclusión calculada en una pasada previa de profundidad (media resolución, solo lo cercano) y aplicada solo a la luz ambiente
      const cp = this.cp = camara.clone(); cp.matrixAutoUpdate = cp.matrixWorldAutoUpdate = false; const pre = this.pre = pass(escena, cp, { samples: 0 }); pre.transparent = false; const up = pre.updateBefore.bind(pre); pre.updateBefore = fr => { const L = this.casc?.luces || [], a = L.map(l => l.shadow.autoUpdate); for (const l of L) l.shadow.autoUpdate = false; up(fr); L.forEach((l, i) => { l.shadow.autoUpdate = a[i]; }); }; /* three redibuja las sombras por cámara: aquí no hacen falta y saldrían dos veces */ pre.setResolutionScale(.5); pre.setMRT(mrt({ output: vec4(normalView.mul(.5).add(.5), 1) })); const tn = pre.getTextureNode(), n = sample(q => tn.sample(q).rgb.mul(2).sub(1).normalize()); this.ao = ao(pre.getTextureNode('depth'), n, cp); this.ao.resolutionScale = .5; this.ao.radius.value = .8; this.ao.scale.value = 1.2; this.ao.samples.value = 12; sp.contextNode = builtinAOContext(this.ao.getTextureNode().sample(screenUV).r.max(.18).min(1)); }
    // nitidez: realce limitado al rango de los cuatro vecinos, en escala comprimida, así no hace halos ni con el sol en la chapa
    const tx = sp.getTextureNode(), px = vec2(1).div(screenSize).mul(this.uPx), f = v => { const a = v.rgb.max(0).min(60); /* sin NaN ni infinitos: el resplandor los extendería */ return a.div(a.add(1)); }, q = (x, y) => f(tx.sample(screenUV.add(px.mul(vec2(x, y))))).toVar(), o = f(tx.sample(screenUV)).toVar(), [n1, n2, n3, n4] = [q(1, 0), q(-1, 0), q(0, 1), q(0, -1)];
    const nit = o.add(o.mul(4).sub(n1).sub(n2).sub(n3).sub(n4).mul(.2)).clamp(min(o, min(min(n1, n2), min(n3, n4))), max(o, max(max(n1, n2), max(n3, n4)))).min(.984); let c = vec4(nit.div(float(1).sub(nit)).mul(1.1), 1); if (cal.brillo) c = c.add(bloom(vec4(tx.rgb.max(0).min(60), 1), .12, .5, 1.8)); c = renderOutput(c);
    // revelado: contraste solo en medios y altas (las sombras conservan detalle), color contenido, viñeta leve y grano
    const g = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5); const v = smoothstep(1.05, .35, length(screenUV.sub(.5).mul(vec2(1.15, 1)))); let k = c.rgb; const l = dot(k, vec3(.2126, .7152, .0722)); k = mix(vec3(l), k, 1.16); k = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), smoothstep(.04, .45, l).mul(.34)); p.outputNode = vec4(k.mul(mix(.88, 1, v)).add(g.mul(.01)), 1);
  }
  escala(k) { if (k === this.esc) return; this.esc = k; this.sp.setResolutionScale(k); this.uPx.value = 1 / k; if (this.pre) { this.pre.setResolutionScale(.5 * k); this.ao.resolutionScale = .5 * k; } } // resolución interna; la salida sigue a la nativa
  sombras() { // la cascada lejana se redibuja una de cada tres veces; mapa y matriz se quedan juntos, así que no se despega nada
    const L = this.casc ||= this.escena.children.find(o => o.isDirectionalLight && o.shadow?.shadowNode)?.shadow.shadowNode; if (!L?.luces?.length) return; const f = L.foco, u = this.fU ||= new THREE.Vector3(1e9, 0, 0), n = L.luces.length - 1, toca = n < 1 || this.nf % 3 === 0 || u.distanceToSquared(f) > 64; for (let i = 0; i <= n; i++) L.luces[i].shadow.autoUpdate = i < n || toca; if (toca) u.copy(f); this.nf++;
  }
  dibujar() {
    this.sombras(); if (this.cp) { const a = this.cp, b = this.cam; a.fov = b.fov; a.aspect = b.aspect; a.near = .3; a.far = PREVIA; a.layers.mask = b.layers.mask; a.updateProjectionMatrix(); b.updateMatrixWorld(); a.matrix.copy(b.matrixWorld); a.matrixWorld.copy(b.matrixWorld); a.matrixWorldInverse.copy(b.matrixWorldInverse); }
    if (this.rt) { const a = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.p.render(); this.r.setRenderTarget(a); } else this.p.render();
  }
  async captura(w, h) { // para pruebas: dibuja a textura y devuelve RGBA con la fila 0 arriba
    this.rt ||= new THREE.RenderTarget(w, h, { colorSpace: THREE.NoColorSpace }); this.dibujar(); const d = await this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h); const gl = !this.r.backend.isWebGPUBackend, o = new Uint8Array(w * h * 4), fila = d.length === w * h * 4 ? w * 4 : Math.ceil(w * 4 / 256) * 256; for (let y = 0; y < h; y++) o.set(d.subarray((gl ? h - 1 - y : y) * fila, (gl ? h - 1 - y : y) * fila + w * 4), y * w * 4); return o; }
}
// Resolución dinámica: se llama una vez por fotograma con dt en segundos. Baja un escalón si no se llega a 60 y sube con calma.
// Con sincronía vertical a 60 Hz un fotograma dura 16,7 ms aunque sobre tiempo: eso no cuenta como lento, y para subir se prueba cada vez más tarde si la prueba falla.
export class Escalado {
  constructor(img, quieto = false) { this.img = img; this.quieto = quieto; this.P = [1, .9, .8, .72, .65]; this.i = 0; this.d = []; this.t = 0; this.espera = 6; this.subio = -99; this.desde = 0; this.ms = 0; this.antes = null; this.cpu = -99; this.pausa = 30; this.V = [1, 1, 1, .75, .55]; this.veg = null; } // V: distancia del detalle de la vegetación en cada escalón
  pon(i) { this.i = i; this.img.escala(this.P[i]); this.veg?.detalle?.(this.V[i]); this.d.length = 0; this.desde = this.t; }
  paso(dt) {
    if (this.quieto || !(dt > 0)) return; this.t += dt; if (this.t < 3) return; /* arranque */ this.d.push(dt * 1000); if (this.d.length < 45) return;
    const o = this.d.sort((a, b) => a - b), a = o.slice(4, 41), m = this.ms = a.reduce((x, y) => x + y, 0) / a.length, rapido = o[4]; this.d = []; const lento = m > 17.6 || (m > 15 && rapido < 14.5); // sin los extremos: un tirón suelto no cuenta
    if (lento) {
      if (this.t < this.cpu) return; if (this.t - this.subio < 5) this.espera = Math.min(this.espera * 2, 120); if (this.i === 0) this.antes = m;
      if (this.i === this.P.length - 1 && this.antes && m > this.antes * .95) { this.cpu = this.t + this.pausa; this.pausa = Math.min(this.pausa * 2, 480); this.antes = null; this.pon(0); return; } // ni en el último escalón ayuda: el límite no es la gráfica. Antes no se sabe: con sincronía vertical, de 33 ms se pasa de golpe a 16
      if (this.i < this.P.length - 1) this.pon(this.i + 1);
    } else if (this.i && this.t - this.desde > (m < 12 ? 3 : this.espera)) { this.subio = this.t; this.pon(this.i - 1); }
  }
}
