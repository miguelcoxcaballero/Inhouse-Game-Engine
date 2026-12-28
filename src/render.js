// Renderizador y posproceso. WebGPU si está disponible; si no, WebGL2.
import * as THREE from 'three';
import { pass, mrt, output, normalView, vec2, vec3, vec4, float, uv, mix, smoothstep, length, screenUV, renderOutput, dot, screenCoordinate, uniform, builtinAOContext, sample, screenSize, min, max, texture, If, Fn, exp, log, interleavedGradientNoise } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { SOL, H, HORA } from './mundo/cielo.js';
// expo: exposición automática; rayos: haces de contraluz; movim: desenfoque de movimiento. Solo afectan a la vista: las cámaras del piloto tienen su propio revelado (sensores.js)
export const CALIDAD = {
  baja: { sombras: 1024, cascadas: [16, 80], ao: 0, brillo: 0, expo: 0, rayos: 0, movim: 0, msaa: 0, dpr: 1, lod: .55, hierba: 1, fondo: 1, aniso: 2, tex: 1024, gente: 0 },
  media: { sombras: 2048, cascadas: [16, 70, 300], ao: 0, brillo: 1, expo: 1, rayos: 0, movim: 0, msaa: 4, dpr: 1, lod: .8, hierba: 3, fondo: 1, aniso: 4, tex: 1024, gente: 20 },
  alta: { sombras: 2048, cascadas: [14, 60, 300], ao: 1, brillo: 1, expo: 1, rayos: 1, movim: 1, msaa: 4, dpr: 1.25, lod: 1, hierba: 4, fondo: 1, aniso: 8, tex: 2048, gente: 40 },
  ultra: { sombras: 4096, cascadas: [14, 60, 340], ao: 1, brillo: 1, expo: 1, rayos: 1, movim: 1, msaa: 4, dpr: 1.5, lod: 1.4, hierba: 5, fondo: 1, aniso: 16, tex: 2048, gente: 40 },
};
export async function crearRender(q) {
  const r = new THREE.WebGPURenderer({ antialias: false, forceWebGL: q.has('gl'), powerPreference: 'high-performance', outputBufferType: THREE.HalfFloatType }); r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = .62; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; await r.init(); return r;
}
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), _d = new THREE.Vector3();
const PREVIA = 70; // metros hasta los que se calcula la oclusión: más allá no se aprecia y así la pasada previa descarta casi todo
export class Imagen {
  constructor(render, escena, camara, cal) {
    this.r = render; this.cam = camara; this.escena = escena; this.esc = 1; this.nf = 0; this.uPx = uniform(1); this.msaa = cal.msaa; if (cal.aTextura) this.rt = new THREE.RenderTarget(...cal.aTextura, { colorSpace: THREE.NoColorSpace }); const p = new THREE.RenderPipeline(render); this.p = p; p.outputColorTransform = false; const sp = this.sp = pass(escena, camara, { samples: cal.msaa });
    if (cal.ao) { // oclusión calculada en una pasada previa de profundidad (media resolución, solo lo cercano) y aplicada solo a la luz ambiente
      const cp = this.cp = camara.clone(); cp.matrixAutoUpdate = cp.matrixWorldAutoUpdate = false; const pre = this.pre = pass(escena, cp, { samples: 0 }); pre.transparent = false; const up = pre.updateBefore.bind(pre); pre.updateBefore = fr => { if (this.conAo === false && this.aoN++ > 2) return; const L = this.casc?.luces || [], a = L.map(l => l.shadow.autoUpdate); for (const l of L) l.shadow.autoUpdate = false; up(fr); L.forEach((l, i) => { l.shadow.autoUpdate = a[i]; }); }; /* three redibuja las sombras por cámara: aquí no hacen falta y saldrían dos veces */ pre.setResolutionScale(.5); pre.setMRT(mrt({ output: vec4(normalView.mul(.5).add(.5), 1) })); const tn = pre.getTextureNode(), n = sample(q => tn.sample(q).rgb.mul(2).sub(1).normalize()); this.ao = ao(pre.getTextureNode('depth'), n, cp); this.ao.resolutionScale = .5; this.ao.radius.value = 1.2; this.ao.scale.value = 1.2; this.ao.samples.value = 12; { const ua = this.ao.updateBefore.bind(this.ao); this.ao.updateBefore = fr => { if (this.conAo === false && this.aoN > 3) return; return ua(fr); }; } /* apagada: se queda en blanco y no se vuelve a dibujar */ sp.contextNode = builtinAOContext((() => { const t = this.ao.getTextureNode(), e = vec2(2.6).div(screenSize).mul(this.uPx), q = (x, y) => t.sample(screenUV.add(e.mul(vec2(x, y)))).r; return q(-.4, -1).add(q(1, -.4)).add(q(.4, 1)).add(q(-1, .4)).mul(.25); })().max(.18).min(1)) /* cuatro lecturas giradas: quitan el grano de la oclusión */; }
    // nitidez: realce limitado al rango de los cuatro vecinos, en escala comprimida, así no hace halos ni con el sol en la chapa
    const tx = sp.getTextureNode(), pf = cal.rayos || cal.movim ? sp.getTextureNode('depth') : null, px = vec2(1).div(screenSize).mul(this.uPx), f = v => { const a = v.rgb.max(0).min(60); /* sin NaN ni infinitos: el resplandor los extendería */ return a.div(a.add(1)); }, q = (x, y) => f(tx.sample(screenUV.add(px.mul(vec2(x, y))))).toVar(), o = f(tx.sample(screenUV)).toVar(), [n1, n2, n3, n4] = [q(1, 0), q(-1, 0), q(0, 1), q(0, -1)];
    const nit = o.add(o.mul(4).sub(n1).sub(n2).sub(n3).sub(n4).mul(.085)).clamp(min(o, min(min(n1, n2), min(n3, n4))), max(o, max(max(n1, n2), max(n3, n4)))).min(.984); let c = vec4(nit.div(float(1).sub(nit)).mul(1.1), 1);
    if (cal.movim) { // desenfoque por el giro y avance de la cámara: 7 muestras y solo donde el píxel se mueve; el coche propio, que va con ella, queda nítido
      this.uAnt = uniform(new THREE.Matrix4()); this.uCoche = uniform(new THREE.Matrix4()); this.uMov = uniform(0); const gl = !render.backend.isWebGPUBackend, cN = c; c = Fn(() => { const z = pf.sample(screenUV).r, ndc = vec4(screenUV.x.mul(2).sub(1), float(1).sub(screenUV.y.mul(2)), gl ? z.mul(2).sub(1) : z, 1).toVar();
      const an = this.uAnt.mul(ndc).toVar(), lo = this.uCoche.mul(ndc).toVar(), l = lo.xyz.div(lo.w).sub(vec3(0, .84, -.08)).abs(), mio = l.x.lessThan(1.05).and(l.y.lessThan(.80)).and(l.z.lessThan(2.4)), ua = vec2(an.x.div(an.w).mul(.5).add(.5), float(.5).sub(an.y.div(an.w).mul(.5))); const v = ua.sub(screenUV).mul(this.uMov).toVar(), n = length(v).toVar(), mx = .022; v.mulAssign(min(1, float(mx).div(n.max(1e-5)))); const col = cN.toVar();
      If(n.mul(screenSize.y).greaterThan(1.2).and(mio.not()), () => { const j = interleavedGradientNoise(screenCoordinate.xy).sub(.5), su = vec3(0).toVar(); for (let i = 0; i < 7; i++) su.addAssign(f(tx.sample(screenUV.add(v.mul(j.add(i - 3).div(7)))))); su.divAssign(7); col.assign(vec4(mix(cN.rgb, su.div(float(1).sub(su.min(.984))).mul(1.1), smoothstep(1.2, 3, n.mul(screenSize.y))), 1)); }); return col; })(); }
    if (cal.brillo) c = c.add(bloom(vec4(tx.rgb.max(0).min(60), 1), HORA === 'mediodia' ? .13 : .2, .62, HORA === 'anochecer' ? 1 : 1.9));
    if (cal.rayos && H.solV[1] > 2) c = c.add(vec4(this.haces(sp, render), 0));
    if (cal.expo) c = vec4(c.rgb.mul(this.medidor(sp)), 1); c = renderOutput(c);
    // Trama fija de menos de un nivel de 8 bits para evitar destellos sobre zonas lisas.
    const g = interleavedGradientNoise(screenCoordinate.xy).sub(.5); const v = smoothstep(1.05, .35, length(screenUV.sub(.5).mul(vec2(1.15, 1)))); let k = c.rgb; const l = dot(k, vec3(.2126, .7152, .0722)); k = mix(vec3(l), k, 1.16); k = mix(k, k.mul(k).mul(float(3).sub(k.mul(2))), smoothstep(.04, .45, l).mul(.42)); k = k.mul(mix(vec3(.965, .995, 1.05), vec3(1.02, 1.003, .975), smoothstep(.10, .70, l))); /* sombras algo frías, altas algo cálidas */ p.outputNode = vec4(k.mul(mix(.86, 1, v)).add(g.mul(.0035)), 1);
  }
  // Exposición automática: 48 muestras del fotograma en un píxel que se mezcla consigo mismo (adaptación), con corrección parcial y topes para que una calle en sombra siga pareciendo en sombra
  medidor(sp) {
    const rt = this.rtE = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }), t = texture(sp.getTexture('output')), m = new THREE.NodeMaterial(); this.uK = uniform(1); let s = float(0), w = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { const u = (x + .5) / 8, v = (y + .5) / 6, p = Math.exp(-((u - .5) ** 2) * 5 - ((v - .56) ** 2) * 7); w += p; s = s.add(log(dot(t.sample(vec2(u, v)).rgb.max(0).min(12), vec3(.2126, .7152, .0722)).add(.004)).mul(p)); }
    const e = exp(s.div(w).sub(Math.log(H.solV[1] > 2 ? .40 : .16)).mul(-.38)).clamp(.72, 1.45); m.fragmentNode = vec4(e, e, e, this.uK); m.transparent = true; m.depthTest = m.depthWrite = false; this.qE = new THREE.QuadMesh(m); this.nE = 0;
    // El primer dibujo todavía no tiene una lectura de luminancia. El rango
    // normal del medidor es [.72, 1.45]. El cero inicial usa exposición neutra.
    const lectura = texture(rt.texture).sample(vec2(.5)).r;
    return lectura.lessThan(.5).select(float(1), lectura);
  }
  // Haces: cielo visible alrededor del sol, corrido hacia él; a un cuarto de resolución por lado y del fotograma anterior
  haces(sp, render) {
    const rt = this.rtH = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), z = texture(sp.getTexture('depth')), m = new THREE.NodeMaterial(), S = this.uSolP = uniform(new THREE.Vector3(.5, .5, 0)), as = this.uAsp = uniform(1.78), j = interleavedGradientNoise(screenCoordinate.xy), u = uv(), d = S.xy.sub(u), s = float(0).toVar();
    const N = 16; let q = s; for (let i = 0; i < N; i++) { const p = u.add(d.mul(j.add(i).div(N).mul(.85))), en = p.sub(.5).abs(), r = length(p.sub(S.xy).mul(vec2(as, 1))); q = q.add(z.sample(p.clamp(.002, .998)).r.greaterThan(.9999993).select(float(1), float(0)).mul(max(en.x, en.y).lessThan(.5).select(float(1), float(.35))).mul(exp(r.mul(-3.2))).mul(1 - i / N * .5)); }
    m.fragmentNode = vec4(vec3(...H.haz).mul(q.div(N)).mul(S.z), 1); m.depthTest = m.depthWrite = false; this.qH = new THREE.QuadMesh(m); this.vS = new THREE.Vector3(); return texture(rt.texture).sample(screenUV).rgb;
  }
  // extras = false apaga lo que se dibuja aparte (lo usa ?medir); por debajo del 75 % de resolución, haces y desenfoque se apagan solos
  despues(dt) { // pasadas pequeñas con lo recién dibujado, para el fotograma siguiente
    const R = this.r, a = R.getRenderTarget(), ac = R.autoClear, cam = this.cam;
    if (this.qE && this.extras !== false) { R.autoClear = false; this.uK.value = this.nE++ < 2 ? 1 : 1 - Math.exp(-dt * 1.6); R.setRenderTarget(this.rtE); this.qE.render(R); R.autoClear = ac; }
    if (this.qH) { const p = this.vS.copy(cam.position).addScaledVector(SOL, 5000).project(cam), de = SOL.dot(cam.getWorldDirection(_d)); const f = de > 0 ? Math.min(1, de * 1.6) * Math.max(0, 1 - Math.max(0, Math.hypot(p.x, p.y) - 1.2) / .9) : 0, on = f > .01 && this.esc > .75 && this.extras !== false; if (on || this.hOn) { const w = Math.max(2, this.sp.renderTarget.width >> 2), h = Math.max(2, this.sp.renderTarget.height >> 2); if (this.rtH.width !== w || this.rtH.height !== h) this.rtH.setSize(w, h); this.uSolP.value.set(p.x * .5 + .5, .5 - p.y * .5, on ? f * (HORA === 'mediodia' ? .28 : .62) : 0); this.uAsp.value = cam.aspect; R.setRenderTarget(this.rtH); this.qH.render(R); } this.hOn = on; }
    R.setRenderTarget(a);
  }
  movimiento(dt) { // matrices en doble precisión: del píxel actual al del fotograma anterior y al coche
    const c = this.cam, vp = _a.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), iv = _b.copy(vp).invert(), hay = this.vpA; this.vpA ||= new THREE.Matrix4(); this.uAnt.value.multiplyMatrices(this.vpA, iv); if (this.coche) this.uCoche.value.copy(this.coche).invert().multiply(iv); const salto = !hay || this.pA.distanceToSquared(c.position) > 25; this.uMov.value = salto || this.esc < .75 || this.extras === false ? 0 : .45 * Math.min(1.4, (1 / 60) / Math.max(dt, .004)); this.vpA.copy(vp); (this.pA ||= new THREE.Vector3()).copy(c.position); // obturador abierto el 45 % de un fotograma de 60
  }
  escala(k) { if (k === this.esc) return; this.esc = k; this.sp.setResolutionScale(k); this.uPx.value = 1 / k; if (this.pre) { this.pre.setResolutionScale(.5 * k); this.ao.resolutionScale = .5 * k; } } // resolución interna; la salida sigue a la nativa
  // lo que baja además de la resolución (escalones de Escalado). Nada de esto recompila sombreadores salvo quitar el suavizado de bordes, que es el último recurso
  ajusta({ esp = 1, casc = 1, ao = 1, msaa = 1 }) {
    if (this.esp) this.esp.cada = esp; this.kCasc = casc; if (this.pre && this.conAo !== !!ao) { this.conAo = !!ao; this.ao.scale.value = ao ? 1.2 : 0; this.aoN = 0; }
    if (this.sin !== !msaa && (this.sin || !msaa)) { this.sin = !msaa; this.sp.options.samples = msaa ? this.msaa : 0; this.sp.renderTarget.samples = this.sp.options.samples; this.sp.renderTarget.dispose(); this.p.needsUpdate = true; if (this.qH) this.qH.material.needsUpdate = true; /* leen la profundidad: su tipo cambia con el suavizado */ const M = new Set(); this.escena.traverse(o => { if (o.material?.alphaToCoverage || o.material?.a2c) M.add(o.material); }); for (const m of M) { m.a2c = true; m.alphaToCoverage = !!msaa; m.needsUpdate = true; } }
  }
  sombras() { // la cascada lejana se redibuja una de cada tres veces; mapa y matriz se quedan juntos, así que no se despega nada
    const L = this.casc ||= this.escena.children.find(o => o.isDirectionalLight && o.shadow?.shadowNode)?.shadow.shadowNode; if (!L?.luces?.length) return; const f = L.foco, u = this.fU ||= new THREE.Vector3(1e9, 0, 0), n = L.luces.length - 1, k = this.kCasc || 1, toca = n < 1 || this.nf % (3 * k) === 0 || u.distanceToSquared(f) > 64 * k; for (let i = 0; i <= n; i++) L.luces[i].shadow.autoUpdate = i < n ? i === 0 || k === 1 || (this.nf + 1) % Math.min(k, 3) === 0 : toca; if (toca) u.copy(f); this.nf++;
  }
  dibujar(dt = 1 / 60) {
    const t0 = performance.now(); this.sombras(); if (this.uAnt) { this.cam.updateMatrixWorld(); this.movimiento(dt); } if (this.cp) { const a = this.cp, b = this.cam; a.fov = b.fov; a.aspect = b.aspect; a.near = .3; a.far = PREVIA; a.layers.mask = b.layers.mask; a.updateProjectionMatrix(); b.updateMatrixWorld(); a.matrix.copy(b.matrixWorld); a.matrixWorld.copy(b.matrixWorld); a.matrixWorldInverse.copy(b.matrixWorldInverse); }
    if (this.rt) { const a = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.p.render(); this.r.setRenderTarget(a); } else this.p.render(); this.despues(dt); this.js = performance.now() - t0 + (this.esp?.ult || 0);
  }
  async captura(w, h) { // para pruebas: dibuja a textura y devuelve RGBA con la fila 0 arriba
    this.rt ||= new THREE.RenderTarget(w, h, { colorSpace: THREE.NoColorSpace }); this.dibujar(); const d = await this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, w, h); const gl = !this.r.backend.isWebGPUBackend, o = new Uint8Array(w * h * 4), fila = d.length === w * h * 4 ? w * 4 : Math.ceil(w * 4 / 256) * 256; for (let y = 0; y < h; y++) o.set(d.subarray((gl ? h - 1 - y : y) * fila, (gl ? h - 1 - y : y) * fila + w * 4), y * w * 4); return o; }
}
// Calidad dinámica: se llama una vez por fotograma con dt en segundos. Dos escaleras según quién frene: la gráfica (primero resolución, luego lo que menos se nota) o el JavaScript (menos dibujos, misma resolución).
// Con sincronía vertical a 60 Hz un fotograma dura 16,7 ms aunque sobre tiempo: eso no cuenta como lento, y para subir se prueba cada vez más tarde si la prueba falla.
// r: resolución; veg: distancia del detalle de la vegetación; esp: un espejo cada n fotogramas; casc: n veces menos sombras lejanas; ao: oclusión; msaa; c: coste aproximado respecto al completo, para saltar varios escalones de golpe
export const GRAFICA = [{ r: 1, c: 1 }, { r: .9, c: .86 }, { r: .8, c: .73 }, { r: .72, veg: .75, c: .64 }, { r: .65, veg: .55, esp: 2, c: .55 }, { r: .65, veg: .55, esp: 3, casc: 2, c: .48 }, { r: .65, veg: .5, esp: 3, casc: 2, ao: 0, c: .42 }, { r: .57, veg: .45, esp: 3, casc: 3, ao: 0, c: .34 }, { r: .5, veg: .4, esp: 3, casc: 4, ao: 0, c: .28 }, { r: .5, veg: .35, esp: 3, casc: 4, ao: 0, msaa: 0, c: .2 }];
export const PROCESADOR = [{ r: 1, c: 1 }, { r: 1, veg: .8, esp: 2, c: .88 }, { r: 1, veg: .7, esp: 3, casc: 2, c: .78 }, { r: 1, veg: .55, esp: 3, casc: 2, ao: 0, c: .66 }, { r: 1, veg: .45, esp: 3, casc: 4, ao: 0, c: .55 }];
export class Escalado {
  constructor(img, quieto = false) { this.img = img; this.quieto = quieto; this.P = GRAFICA; this.i = 0; this.d = []; this.j = []; this.t = 0; this.espera = 6; this.subio = -99; this.desde = 0; this.ms = 0; this.antes = null; this.rinde = -99; this.pausa = 30; this.veg = null; }
  pon(i, P = this.P) { this.P = P; this.i = i; const e = P[i]; this.img.ajusta?.(e); this.img.escala(e.r); this.veg?.detalle?.(e.veg || 1); this.d.length = this.j.length = 0; this.desde = this.t; }
  paso(dt) {
    if (this.quieto || !(dt > 0)) return; this.t += dt; if (this.t < 3 || this.t - this.desde < .25 && this.i) return; /* arranque, y lo que tarda en asentarse un cambio */ this.d.push(dt * 1000); this.j.push(this.img.js || 0); const n = this.d.length; this.suma = n === 1 ? dt : this.suma + dt; if (n < 45 && !(n >= 12 && this.suma / n > .030)) return; // muy mal: se decide en un segundo
    const med = L => { L.sort((a, b) => a - b); const a = L.slice(Math.ceil(n * .09), Math.floor(n * .91)); return a.reduce((x, y) => x + y, 0) / a.length; }, m = this.ms = med(this.d), js = med(this.j), rapido = this.d[n * .1 | 0]; this.d = []; this.j = []; const lento = m > 17.6 || (m > 15 && rapido < 14.5); // sin los extremos: un tirón suelto no cuenta
    if (lento) {
      if (this.t < this.rinde) return; if (this.t - this.subio < 5) this.espera = Math.min(this.espera * 2, 120); if (this.i === 0) { this.antes = m; this.P = js > 13 && js > m * .55 ? PROCESADOR : GRAFICA; }
      const P = this.P, u = P.length - 1; if (this.i === u) { if (this.antes && m > this.antes * .95) { this.rinde = this.t + this.pausa; this.pausa = Math.min(this.pausa * 2, 480); this.antes = null; this.pon(0); } return; } // ni en el último escalón ayuda: el límite es otro. Antes no se sabe: con sincronía vertical, de 33 ms se pasa de golpe a 16
      let i = this.i + 1; const meta = P[this.i].c * 16 / Math.max(16, m < 36 ? m - 12 : m); while (i < u && P[i].c > meta) i++; this.pon(i);
    } else if (this.i && this.t - this.desde > (m < 12 ? 3 : this.espera)) { this.subio = this.t; this.pon(this.i - 1); }
  }
}
