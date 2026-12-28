// Renault Megane Classic 1.6 16V RXE, 1999 (berlina de cuatro puertas, fase II).
// Medidas de ficha: 4,400 x 1,699 x 1,420 m, batalla 2,580, vías 1,450/1,432, ruedas 185/60 R15.
// La carrocería es un sólido implícito (F = 0) cuyas siluetas salen de las vistas lateral, planta, frontal y trasera.
import * as THREE from 'three';
import { abs, min, positionGeometry, positionView, vec2, vec3, float, mix, max, smoothstep, uniform, Fn, length, normalView, positionViewDirection, dot, pow, sin, pmremTexture, positionWorld, vertexColor, hash, frontFacing } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp } from './util.js';
import { ZD, ZT, RR, F } from './coche/forma.js';
import { FA, PI } from './coche/contornos.js';
import { cabina } from './coche/cabina.js';
import { Mandos } from './coche/mandos.js';
import { opticas } from './coche/opticas.js';
import { accesorios, rotulos, bajos } from './coche/exterior.js';
import { hacerRuedas } from './coche/ruedas.js';
export { ZD, ZT, RR, F };
// La chapa (paneles con juntas, molduras, burletes, lunas y parrilla) sale ya mallada de herramientas/megane/carro.mjs; aquí solo se le ponen materiales.
const CHAPA = {}; { const g = (await new GLTFLoader().loadAsync(new URL('../recursos/modelos/megane/carro.glb', import.meta.url).href)).scene; g.traverse(o => { if (o.isMesh) CHAPA[o.name] = o.geometry; }); }
// Reflejos creíbles sin sondas: el cielo real del entorno, más una franja irregular de árboles y casas en el horizonte y un asfalto que se oscurece bajo el coche. Vale para la laca y para los cristales.
const entorno = (m, k = 1, ks = 1) => { const base = m.setupEnvironment; m.setupEnvironment = function (b) {
  const e = base.call(this, b); if (!e || !e.envNode) return e; const cielo = e.envNode.isTextureNode ? pmremTexture(e.envNode.value) : e.envNode, cieloK = cielo.mul(k);
  e.envNode = Fn(b => { const d = b.context.getUV(null, b), niv = b.context.getTextureLevel(null), w = niv.mul(.6).add(.010), h = d.xz.div(length(d.xz).add(1e-4)), f = positionWorld.xz.mul(.045), a = sin(h.x.mul(9).add(h.y.mul(5)).add(f.x)).mul(.030).add(sin(h.x.mul(23).sub(h.y.mul(17)).add(f.y.mul(2))).mul(.020)).add(sin(h.x.mul(61).add(h.y.mul(47))).mul(.010)).add(.085);
    const suelo = mix(vec3(.32, .315, .305), vec3(.13, .126, .12), smoothstep(-.02, -.55, d.y)).mul(ks), monte = vec3(.085, .090, .072), bajo = mix(suelo, monte, smoothstep(w.mul(-1).sub(.015), w, d.y)); return mix(cieloK, bajo, smoothstep(a.add(w), a.sub(w), d.y)); })(); return e; }; return m; };
// chapa: escamas metálicas granates bajo una laca lisa; de frente más vino, de canto casi negra
const laca = (pint, extra = {}) => { const m = entorno(new THREE.MeshPhysicalNodeMaterial({ metalness: .70, roughness: .40, clearcoat: 1, clearcoatRoughness: .02, ...extra }), 1.6, .80); m.colorNode = pint; return m; };
export class Megane {
  constructor({ color = '#451a1e' } = {}) {
    const g = this.grupo = new THREE.Group(); this.u = { freno: uniform(0), luz: uniform(0), izq: uniform(0), der: uniform(0), pintura: uniform(new THREE.Color(color)) };
    const ao = vertexColor().r, cor = max(dot(normalView, positionViewDirection), 0), con = (m, aoN = ao) => { m.aoNode = aoN; return entorno(m); }, pon = (k, m, sombra) => { const o = new THREE.Mesh(CHAPA[k], m); o.name = k; o.receiveShadow = true; o.castShadow = !!sombra; g.add(o); return o; };
    // laca: escamas finas que chispean de cerca, más vino de frente y casi negra de canto
    const grano = hash(positionGeometry.xy.add(positionGeometry.zz.mul(1.7)).mul(2600).floor().dot(vec2(1, 517))), escama = mix(grano, .5, smoothstep(1.5, 5, positionView.z.negate())), U = this.u, tono = c => mix(c.mul(.50), c.mul(1.08), pow(cor, 1.4)).mul(escama.mul(.30).add(.85)).mul(mix(.5, 1, ao));
    this.pint = laca(tono(U.pintura)); this.pint.aoNode = null; const pin = laca(tono(U.pintura)); pin.aoNode = ao; this.pint.colorNode = mix(U.pintura.mul(.50), U.pintura.mul(1.08), pow(cor, 1.4)); this.pintD = laca(this.pint.colorNode, { side: THREE.DoubleSide }); pon('pintura', pin);
    const veta = hash(positionGeometry.mul(900).floor().dot(vec3(1, 57, 997))), pla = this.mat('#2d3236', .52); pla.colorNode = vec3(.026, .031, .036).mul(veta.mul(.10).add(.95)).mul(mix(.4, 1, ao)); pla.roughnessNode = veta.mul(.05).add(.48); pon('plastico', con(pla));
    const mate = (c, r, e) => new THREE.MeshPhysicalNodeMaterial({ color: c, roughness: r, specularIntensity: e }); pon('goma', con(mate('#040405', .6, .35))); pon('lama', con(mate('#070809', .7, .28))); pon('cromo', con(this.mat('#d3d7da', .09, 1))); pon('negro', this.mat('#020203', 1, 0, { side: THREE.DoubleSide })); pon('bajos', con(this.mat('#0b0b0c', .92)));
    const fo = this.mat('#2b2c2e', 1, 0, { side: THREE.DoubleSide }); fo.colorNode = mix(vec3(.030, .031, .033), vec3(.001), frontFacing.select(float(1), float(0))); fo.envMapIntensity = 1; pon('forro', fo, true); const cen = con(new THREE.MeshPhysicalNodeMaterial({ color: '#030304', side: THREE.DoubleSide, roughness: .30, clearcoat: 1, clearcoatRoughness: .015 }), float(1)); pon('cenefa', cen);
    // lunas: el reflejo se suma entero y la opacidad solo es el tinte (por eso la mezcla propia)
    const v = entorno(new THREE.MeshPhysicalNodeMaterial({ transparent: true, side: THREE.FrontSide, roughness: .012, metalness: 0, ior: 2.4, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 1.6);
    v.colorNode = vec3(.004, .010, .008); v.opacityNode = max(float(.60), pow(float(1).sub(cor), 5).mul(.85).add(.05)); const cri = pon('cristal', v); cri.renderOrder = 3; cri.receiveShadow = false; this.cristal = cri; this.geoCristal = CHAPA.cristal;
    // penumbra de contacto: el cielo que tapan los bajos y, casi negra, la huella de cada neumático; va pegada al suelo, no a la suspensión
    { const p = positionGeometry.xz, caja = (cx, cz, hx, hz, r) => { const q = abs(p.sub(vec2(cx, cz))).sub(vec2(hx - r, hz - r)); return length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r); }, so = new THREE.MeshBasicNodeMaterial({ color: 0, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); let luz = float(1).sub(smoothstep(.55, -.50, caja(0, -.02, .80, 2.12, .35)).mul(.86));
      for (const [vx, z] of [[.725, ZD], [.716, ZT]]) for (const s of [1, -1]) luz = luz.mul(float(1).sub(smoothstep(.15, -.01, caja(s * vx, z, .088, .085, .03)).mul(.88))); so.opacityNode = float(1).sub(luz); const o = this.contacto = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 5.6).rotateX(-Math.PI / 2), so); o.name = 'contacto'; o.renderOrder = -1; o.matrixAutoUpdate = false; g.add(o); o.matrix.makeTranslation(0, .012, 0); }
    this.huecos = true; this.contornos = { FA, PI };
    cabina(this, g); this.mandos = new Mandos(this, g); bajos(this, g); opticas(this, g); accesorios(this, g); rotulos(this, g); this.ruedas = hacerRuedas(this, g);
  }
  mat(c, r = .6, m = 0, e = {}) { return new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m, ...e }); }
  // M: matriz del chasis en el suelo; S: movimiento de la suspensión; h: altura del suelo relativa por rueda
  actualizar(M, S, giro, dir, h) { const g = this.grupo; g.matrixAutoUpdate = false; g.matrix.copy(M).multiply(S); g.matrixWorldNeedsUpdate = true; const inv = new THREE.Matrix4().copy(S).invert(), v = new THREE.Vector3(); this.contacto.matrix.makeTranslation(0, .012, 0).premultiply(inv); this.contacto.matrixWorldNeedsUpdate = true; this.ruedas.forEach((r, i) => { v.set(r.s * (r.del ? .725 : .716), RR + (h ? clamp(h[i], -.06, .06) : 0), r.z).applyMatrix4(inv); r.e.position.copy(v); r.e.rotation.y = r.del ? dir : 0; r.gi.rotation.x = r.s > 0 ? giro : -giro; }); }
  luces(freno, luz, izq, der) { this.u.freno.value = freno; this.u.luz.value = luz; this.u.izq.value = izq; this.u.der.value = der; }
  capa(n) { this.grupo.traverse(o => o.layers.set(n)); return this; }
}
