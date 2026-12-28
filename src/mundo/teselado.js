// Rompe la repetición de las texturas escaneadas. Común a carretera, aceras, muros, monte y edificios.
//   tesela('asfalto', p)                      suelos y enfoscados: dos tomas con distinto desplazamiento que se funden según el propio dibujo; en casi todos los píxeles basta una lectura
//   tesela('acera', p, { piezas: 10 })        baldosa y ladrillo: el desplazamiento es de piezas enteras, así las juntas siempre casan. piezas = cuántas hay por lado de la textura (número o vec2)
//   tesela('asfalto', p, { peso })            no lee nada donde peso es 0: para mezclar materiales pagando solo el que se ve
//   macro(pm), pieza(pm, lado), paralaje(...) variación en metros de mundo, tono por pieza y relieve de cerca
// p va en vueltas de textura (metros / lado). En el mapa, el lado en metros debe ser potencia de 2 (.5, 1, 2, 4...): el origen se mueve en múltiplos de 2048 m y así no salta nada.
import { Fn, If, texture, vec2, vec3, vec4, mat3, float, mix, step, smoothstep, floor, fract, sin, dot, abs, dFdx, dFdy, select, clamp, max, positionWorld, cameraPosition } from 'three/tsl';
import { T, capa, altura, ruido } from './base.js';
const az2 = i => fract(sin(vec2(i.mul(12.9898).add(1.7), i.mul(78.233).add(4.1))).mul(43758.5453));
export const azar = v => fract(sin(dot(v, vec2(12.9898, 78.233))).mul(43758.545));
export function tesela(k, p0, { nk = 1, piezas = 0, peso = null, escala = 1 / 16, canal = 'r' } = {}) {
  const p = vec2(p0).toVar(), gx = dFdx(p).toVar(), gy = dFdy(p).toVar();
  const m = Fn(() => {
    const C = vec4(0).toVar(), N = vec2(0).toVar();
    const lee = () => {
      const v = texture(T.ruido, p.mul(escala)).grad(gx.mul(escala), gy.mul(escala))[canal].mul(9).toVar(), i = floor(v), f = fract(v), d = x => { const o = az2(x); return piezas ? floor(o.mul(piezas)).div(piezas) : o; }, da = d(i), db = d(i.add(1)), b = step(.5, f), uno = q => { const e = capa(k, q, 1, gx, gy); return [vec4(e.c, e.r), e.n]; };
      const [c1, n1] = uno(p.add(mix(da, db, b))); C.assign(c1); N.assign(n1);
      If(abs(f.sub(.5)).lessThan(.22), () => { const [c2, n2] = uno(p.add(mix(db, da, b))), l = vec3(.33), t = smoothstep(-.17, .17, f.sub(.5).mul(b.mul(2).sub(1)).negate().add(dot(c2.rgb.sub(c1.rgb), l).mul(.9))); /* funde por el dibujo: asoma antes lo claro (árido, pieza) que la junta */ C.assign(mix(c1, c2, t)); N.assign(mix(n1, n2, t)); });
    };
    if (peso) If(peso.greaterThan(.004), lee); else lee(); return mat3(C.rgb, vec3(C.a, N), vec3(0));
  })().toVar();
  const a = m.element(0), b = m.element(1), n = b.yz; return { c: a.xyz, r: b.x, n: n.mul(nk), o: float(1).sub(n.dot(n).mul(.6)).max(.4), a: float(1) };
}
// Manchas de decenas de metros: c multiplica el color (media 1), r se suma a la rugosidad, h es un ruido suelto 0..1
export const macro = (pm, f = 1) => { const a = ruido(pm.div(64)), b = ruido(pm.yx.div(16).add(.37)); return { c: mix(vec3(1), vec3(.80, .795, .785), a.g.mul(.6).add(b.r.mul(.4)).sub(.5).mul(2 * f)).mul(mix(vec3(1), vec3(1.05, 1, .93), a.b.sub(.5).mul(2 * f))), r: b.g.sub(.5).mul(.14 * f), h: b.b }; };
// Tono propio de cada pieza de lado x lado metros (repuestas, de otra partida); no salta al mover el origen si 64 piezas dividen a 2048 m
export const pieza = (pm, lado, f = 1) => { const i = floor(fract(pm.div(lado * 64)).mul(64).add(.0005)), h = azar(i); return mix(1, mix(.84, 1.13, fract(h.mul(7.13))), f).mul(mix(1, .74, step(.965, h).mul(f))); };
// Relieve de cerca: corre p según la altura y el ángulo de visión, con una sola lectura. Tv, Bv, Nv: base de la superficie en mundo; lado: metros por vuelta; hondo: metros de hondura
export function paralaje(k, p, Tv, Bv, Nv, lado, hondo = .03, lejos = 14) { const V = cameraPosition.sub(positionWorld), d = V.length(), g = V.div(d), h = altura(k, p), f = smoothstep(lejos, lejos * .5, d); return p.add(vec2(g.dot(Tv), g.dot(Bv)).div(g.dot(Nv).max(.28)).mul(h.sub(1)).mul(f.mul(hondo / lado))); }
