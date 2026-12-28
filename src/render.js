// Renderizador y posproceso. WebGPU si está disponible; si no, WebGL2.
import * as THREE from 'three';
import { pass, mrt, output, normalView, vec2, vec3, vec4, float, uv, mix, smoothstep, length, screenUV, renderOutput, time, fract, sin, dot, screenCoordinate, uniform, builtinAOContext, sample } from 'three/tsl';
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
export class Imagen {
  constructor(render, escena, camara, cal) {
    this.r = render; if (cal.aTextura) this.rt = new THREE.RenderTarget(...cal.aTextura, { colorSpace: THREE.NoColorSpace }); const p = new THREE.RenderPipeline(render); this.p = p; p.outputColorTransform = false; const sp = pass(escena, camara, { samples: cal.msaa });
    if (cal.ao) { // oclusión calculada en una pasada previa de profundidad y aplicada solo a la luz ambiente
      const pre = pass(escena, camara, { samples: 0 }); pre.setMRT(mrt({ output: vec4(normalView.mul(.5).add(.5), 1) })); const tn = pre.getTextureNode(), n = sample(q => tn.sample(q).rgb.mul(2).sub(1).normalize()); this.ao = ao(pre.getTextureNode('depth'), n, camara); this.ao.resolutionScale = .5; this.ao.radius.value = .7; this.ao.scale.value = 1.25; this.ao.samples.value = 12; sp.contextNode = builtinAOContext(this.ao.getTextureNode().sample(screenUV).r.max(.05).min(1)); }
    let c = sp.getTextureNode(); c = vec4(c.rgb.max(0).min(60), 1); /* sin NaN ni infinitos: el resplandor los extendería */ if (cal.brillo) c = c.add(bloom(c, .16, .55, 1.6)); c = renderOutput(c);
    const g = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5); const v = smoothstep(1.05, .35, length(screenUV.sub(.5).mul(vec2(1.15, 1)))); let k = c.rgb; const l = dot(k, vec3(.2126, .7152, .0722)); k = mix(vec3(l), k, 1.22); k = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), .30); p.outputNode = vec4(k.mul(mix(.80, 1, v)).add(g.mul(.012)), 1);
  }
  dibujar() { if (this.rt) { const a = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.p.render(); this.r.setRenderTarget(a); } else this.p.render(); }
  async captura(w, h) { // para pruebas: dibuja a textura y devuelve RGBA con la fila 0 arriba
    this.rt ||= new THREE.RenderTarget(w, h, { colorSpace: THREE.NoColorSpace }); this.dibujar(); const d = await this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h); const gl = !this.r.backend.isWebGPUBackend, o = new Uint8Array(w * h * 4), fila = d.length === w * h * 4 ? w * 4 : Math.ceil(w * 4 / 256) * 256; for (let y = 0; y < h; y++) o.set(d.subarray((gl ? h - 1 - y : y) * fila, (gl ? h - 1 - y : y) * fila + w * 4), y * w * 4); return o; }
}
