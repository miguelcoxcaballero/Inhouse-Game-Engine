// Desgaste del firme común al circuito y al mapa: grietas, piel de cocodrilo, parches, tapas, aceite, polvo y hojas en el borde. Todo va por debajo de la pintura y siempre más oscuro que ella: el piloto lee las líneas por imagen.
import { texture, vec2, vec3, float, mix, step, smoothstep, abs, fract, floor, sin, sign, dot, clamp, max, exp } from 'three/tsl';
import { T, capa, franja } from './base.js';
export const roto = p => { const i = T.capa.desgaste, q = texture(T.normal, p.div(12.8)).depth(i); return { grieta: q.x, coco: q.y, mancha: q.z, hoja: q.w, tono: texture(T.color, p.div(12.8)).depth(i).rgb }; };
// más contraste en el árido sin tocar la media: el tono del firme, y con él el contraste de las líneas, queda igual
export const arido = (c, media) => max(c.sub(media).mul(1.7).add(media), c.mul(.35));
const azar = v => fract(sin(dot(v, vec2(12.9898, 78.233))).mul(43758.545));
// p mundo, s y u a lo largo y a lo ancho, e distancia al borde de la calzada (metros), rod rodada 0..1, eje distancia al centro del carril, urb 1 en ciudad, r1 r2 r3 ruidos de grande a pequeño
export function gasta(as, { p, s, u, e, rod, eje, urb, r1, r2, r3, fu, limpio = float(0), parches = true }) {
  const d = roto(p), viejo = smoothstep(.40, .62, r1.g.mul(.55).add(r2.b.mul(.45))).mul(float(1).sub(limpio.mul(.8))), goteo = exp(eje.mul(eje).mul(-5));
  if (parches) { // zanjas y parches rectangulares, con junta sellada de betún
    const cel = vec2(floor(s.div(23)), sign(u)), h = azar(cel), h2 = fract(h.mul(97.13)), ls = fract(s.div(23)).mul(23), l0 = h2.mul(9).add(2), l1 = l0.add(h.mul(7).add(2.4)), w = mix(.55, 1.35, h2), du = abs(abs(u).sub(mix(1.35, 2.3, h2))), hay = step(mix(float(.80), .52, urb), h).mul(step(l0, ls)).mul(step(ls, l1)), den = hay.mul(step(du, w));
    as.c = mix(as.c, as.c.mul(mix(vec3(.62, .63, .66), vec3(.80, .80, .81), h2)), den); const bo = max(franja(du, w, .035, fu), franja(ls, l0, .035, fu).add(franja(ls, l1, .035, fu)).mul(step(du, w))).mul(hay).clamp(0, 1); as.c = mix(as.c, vec3(.018), bo.mul(.8)); as.r = mix(as.r, .55, bo);
    const c2 = floor(s.div(31)), g = fract(sin(c2.mul(12.9898).add(sign(u).mul(4.1))).mul(43758.545)), q = vec2(s.sub(c2.add(.2).add(g.mul(.6)).mul(31)), abs(u).sub(mix(1.2, 2.2, g))), l = q.length(), t = urb.mul(step(.35, g)), dib = step(.42, max(abs(fract(q.x.mul(11)).sub(.5)), abs(fract(q.y.mul(11)).sub(.5)))); // tapa de fundición con dibujo en rejilla y su cerco de hormigón
    const cer = clamp(float(.43).sub(l).div(fu).add(.5), 0, 1).mul(t), tap = clamp(float(.31).sub(l).div(fu).add(.5), 0, 1).mul(t); as.c = mix(as.c, vec3(.075, .072, .068).mul(mix(.8, 1.1, r3.r)), cer); as.c = mix(as.c, vec3(.050, .046, .042).mul(mix(1.25, .62, dib)), tap); as.r = mix(as.r, .46, tap); as.c = mix(as.c, vec3(.012), franja(l, .33, .035, fu).mul(t)); as.n = as.n.mul(float(1).sub(cer.mul(.8)));
  }
  const gr = d.grieta.mul(viejo), co = d.coco.mul(smoothstep(.60, .72, r2.r.mul(.6).add(r1.b.mul(.4)))).mul(rod.mul(.6).add(.4)).mul(float(1).sub(limpio)); as.c = as.c.mul(float(1).sub(gr.mul(.70))).mul(float(1).sub(co.mul(.42))); as.o = as.o.mul(float(1).sub(gr.mul(.6)));
  const ac = d.mancha.mul(goteo.mul(.75).add(.25)).mul(mix(.5, 1, urb)); as.c = as.c.mul(float(1).sub(ac.mul(.42))); as.r = as.r.sub(ac.mul(.16));
  const pol = smoothstep(1.3, -.1, e.add(r3.g.sub(.5).mul(.9)).add(r2.g.sub(.5).mul(.8))); as.c = mix(as.c, vec3(.150, .134, .108).mul(mix(.7, 1.15, r3.r)), pol.mul(.55)); as.r = mix(as.r, .95, pol.mul(.6)); // polvo que se acumula donde no pisan las ruedas
  const hj = d.hoja.mul(smoothstep(.9, .1, e.add(r2.b.sub(.45).mul(1.3)))).mul(urb.mul(.85).add(.15)); as.c = mix(as.c, d.tono.mul(.80), hj.mul(.92)); as.r = mix(as.r, .9, hj); return as;
}
// Acera: baldosa hidráulica gris de 20 cm y, por barrios, la rojiza; con mugre, hojas y piezas repuestas
export function losa(p, r1, r2, r3) {
  const a = capa('acera', p.div(2), 1), b = capa('baldosa', p.div(1.6), .9), z = smoothstep(.70, .72, r1.r), d = roto(p.yx.add(3.7)); const q = { c: mix(a.c.mul(1.08), b.c.mul(vec3(1.12, 1.16, 1.24)), z), n: mix(a.n, b.n, z), r: mix(a.r, b.r, z), o: mix(a.o, b.o, z) };
  q.c = q.c.mul(mix(.76, 1.10, r2.g)).mul(mix(1, .80, smoothstep(.52, .74, r3.a.mul(.5).add(r2.r.mul(.5))))).mul(float(1).sub(d.mancha.mul(.30))).mul(float(1).sub(d.grieta.mul(.45).mul(smoothstep(.45, .6, r2.b)))); q.c = mix(q.c, d.tono.mul(.7), d.hoja.mul(smoothstep(.50, .66, r2.a)).mul(.9)); return q;
}
