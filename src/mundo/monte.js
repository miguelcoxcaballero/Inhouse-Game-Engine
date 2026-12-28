// El monte: lo que cubre las laderas a cualquier distancia. De cerca hay plantas de verdad (plantas.js); entre ellas y a lo lejos, copas y matas vistas desde arriba, roca que aflora, pedreras, cárcavas, sendas y parcelas. Común al circuito y al mapa de España.
import * as THREE from 'three';
import { vec2, vec3, float, mix, smoothstep, abs, floor, fract, max, min, sin, dot, positionWorld, cameraPosition, normalWorldGeometry, uniform } from 'three/tsl';
import { ruido, capa, mezcla, franja } from './base.js';
export const clima = uniform(new THREE.Vector2(.25, 0)); // x: 0 secano, 1 cornisa cantábrica
export const pon = (lat, lon, alto) => { const h = lat > 42.9 && lon < -1.2 || lat > 41.9 && lon < -7.4 ? 1 : lat > 42.2 && lon > 0 ? .7 : lat > 42.3 ? .55 : lat > 40.8 && lon > 1.2 ? .45 : lat < 38.6 ? .12 : .25; clima.value.set(Math.min(1, h + Math.max(0, alto - 900) / 2500), 0); };
const gris = (c, k) => mix(vec3(dot(c, vec3(.3, .59, .11))), c, k), con = capa;
export const distancia = () => positionWorld.sub(cameraPosition).length();
// El origen del mapa se mueve en múltiplos de 2048 m, así que todo tiene que repetirse ahí. Cada capa va girada con coeficientes enteros (i·x + j·z, i·z − j·x, partido por 2048): cumple eso y ninguna rejilla encaja con otra. Con 1024/256/64/16 rectos las calvas del campo salían en cuadrícula.
const giro = (p, i, j) => vec2(p.x.mul(i / 2048).add(p.y.mul(j / 2048)), p.y.mul(i / 2048).sub(p.x.mul(j / 2048)));
export function ruidosMonte(p) { const a = ruido(giro(p, 2, 1)), b = ruido(giro(p, 7, 3).add(.37)), w = b.rg.sub(.5).mul(.45), c = ruido(giro(p, 27, 17).add(w)), d = ruido(giro(p, 101, 79).add(.19).add(w.yx.mul(1.6))); return { a, b, c, d }; }
const cresta = v => float(1).sub(abs(v.sub(.5)).mul(5)).clamp(0, 1);
// q: suelo ya mezclado de cerca; bos, mat: cuánto arbolado y matorral hay de por sí (0..1); cul: cultivo; roc: roca declarada
export function monte(q, { p, bos, mat, cul = float(0), roc = float(0), libre = float(1), R = ruidosMonte(p), dist = distancia(), cerca = 1 }) {
  const N = normalWorldGeometry, y = positionWorld.y, { a, b, c, d } = R, pend = float(1).sub(N.y), umb = N.z.negate(), hum = clima.x, seco = float(1).sub(hum);
  // cárcavas y vaguadas: hondas donde hay pendiente; dentro queda tierra y matorral, y en las lomas asoma la roca
  const car = cresta(b.r).mul(.65).add(cresta(c.g).mul(.55)).clamp(0, 1), lad = smoothstep(.015, .10, pend), loma = smoothstep(.45, .75, a.b.mul(.5).add(b.a.mul(.5)));
  q.c = mix(q.c, q.c.mul(vec3(.72, .64, .55)), car.mul(lad).mul(.7)); q.o = q.o.mul(mix(1, .62, car.mul(lad)));
  // pedrera: canto suelto y claro al pie de la roca
  const ped = smoothstep(.055, .12, pend.add(c.b.sub(.5).mul(.10))).mul(smoothstep(.52, .64, b.g.mul(.6).add(c.a.mul(.4)))).mul(smoothstep(1, .3, bos));
  const pe = con('grava', p.div(4), 1.5); pe.c = gris(pe.c, .45).mul(vec3(1.05, .98, .86)); q = mezcla(q, pe, ped.mul(mix(.8, .3, smoothstep(.6, 1, hum))));
  // vegetación en masa: más en umbría y vaguada, menos en solana, roca y altura
  const alt = smoothstep(1500, 2100, y.add(c.r.sub(.5).mul(300))), base = umb.mul(lad).mul(1.5).add(car.mul(lad).mul(.3)).sub(loma.mul(.15)).sub(alt.mul(.9)).sub(smoothstep(.22, .42, pend).mul(mix(1.2, .25, hum))); /* en lo húmedo la vegetación agarra hasta en los taludes */
  const B = smoothstep(.40, .60, bos.add(base.mul(smoothstep(.05, .4, bos))).add(b.b.sub(.5).mul(.55)).add(c.b.sub(.5).mul(.5))).mul(smoothstep(.04, .16, bos)), M = smoothstep(.36, .60, mat.add(base.mul(.6)).add(c.r.sub(.5).mul(.8)).add(b.a.sub(.5).mul(.4))).mul(smoothstep(.04, .16, mat)).max(B.mul(.5));
  const m1 = con('matas', p.div(32), 1.3), m2 = con('matas', p.yx.div(128).add(.31), 1.1), c1 = con('copas', p.div(128), 1.5), c2 = con('copas', p.yx.div(512).add(.43), 1.0), lejos = smoothstep(500, 1800, dist);
  const verde = mix(vec3(1.02, .94, .80), vec3(.74, 1.02, .66), hum).mul(mix(.72, 1.22, c.g)).mul(mix(.80, 1.14, a.a)), jara = mix(verde, vec3(1.20, 1.02, .78), smoothstep(.45, .7, b.r).mul(seco));
  const ma = max(m1.a.mul(smoothstep(cerca ? 30 : 0, cerca ? 90 : 1, dist)).mul(mix(1, .8, lejos)), m2.a.mul(lejos.mul(.6).add(.25))).mul(M); q.c = mix(q.c, mix(m1.c, m2.c, lejos.mul(.7)).mul(jara).mul(.62), ma); q.n = mix(q.n, m1.n.add(m2.n.mul(.6)), ma); q.r = mix(q.r, .95, ma); q.o = mix(q.o, m1.o, ma);
  // el bosque de lejos: dos tamaños de copa, manchas de especies y claros; por debajo, sombra
  const pinar = smoothstep(.44, .56, a.g.mul(.55).add(b.g.mul(.45))), esp = mix(vec3(1.04, 1.02, .84), vec3(.66, .80, .62), pinar), sale = smoothstep(cerca ? 70 : 0, cerca ? 240 : 1, dist), ba = B.mul(sale).mul(mix(c1.a, max(c1.a, c2.a.mul(.85)), lejos)), som = B.mul(sale).mul(.65);
  q.c = mix(q.c, q.c.mul(vec3(.34, .33, .27)), som); q.c = mix(q.c, c1.c.mul(mix(vec3(1), c2.c.mul(6.5).clamp(.35, 1.9), lejos.mul(.75).add(.25))).mul(esp).mul(verde).mul(.60), ba); q.n = mix(q.n, c1.n.add(c2.n.mul(lejos)), ba); q.o = mix(q.o, c1.o.mul(mix(1, c2.o, lejos)), ba); q.r = mix(q.r, .96, ba);
  // senda o pista de tierra que serpentea por lo que no es bosque cerrado
  const se = smoothstep(.0085, .004, abs(b.g.sub(.5))).mul(smoothstep(.50, .56, a.r)).mul(libre).mul(smoothstep(.9, .2, B)).mul(smoothstep(.2, .1, pend)); q.c = mix(q.c, vec3(.30, .245, .175).mul(mix(.8, 1.12, d.r)), se.mul(.8)); q.n = q.n.mul(float(1).sub(se.mul(.7)));
  return { q, B, M, car, lad, loma, pend, ped, ma, ba };
}
// roca con dos escalas y estratos; asoma en lo empinado y en las lomas peladas. pr: coordenadas proyectadas según la pared
export function rocaMonte(q, { pr, R, pend, B, roc = float(0), k = 1, far = null }) {
  const { a, b, c, d } = R, y = positionWorld.y, r1 = con('roca', pr.div(8 * k), 1.5), r2 = con('roca', pr.yx.div(32 * k).add(.27), 1.5), est = sin(y.mul(.55).add(b.g.mul(14)).add(c.r.mul(5))).mul(.5).add(.5), caliza = smoothstep(.40, .60, a.r), hs = smoothstep(.6, 1, clima.x), tono = mix(mix(vec3(1.10, .92, .74), vec3(1.42, 1.38, 1.26), caliza), vec3(.66, .70, .64), hs.mul(.85)); /* en el Cantábrico la roca de los taludes es gris oscura y lleva verdín, no arena */
  const rr = { c: gris(mix(r1.c, r2.c, .45), .5).mul(tono).mul(mix(.62, 1.14, smoothstep(.1, .75, est).mul(.6).add(c.a.mul(.4)))).mul(mix(.75, 1.15, r2.o)), n: r1.n.mul(.8).add(r2.n), r: mix(r1.r, r2.r, .5), o: r1.o.mul(r2.o) }; rr.c = mix(rr.c, vec3(.075, .080, .045), smoothstep(mix(.55, .40, hs), mix(.72, .60, hs), d.g.mul(.5).add(c.b.mul(.5))).mul(mix(.55, .85, hs))); // liquen y hierba en las grietas
  const f = smoothstep(.13, .24, pend.add(d.b.sub(.5).mul(.10)).add(c.a.sub(.5).mul(.12)).add(b.a.sub(.5).mul(.08))).max(smoothstep(.62, .70, c.b.mul(.5).add(d.a.mul(.3)).add(b.r.mul(.2)).add(pend.mul(.9)).add(roc.mul(.3))).mul(smoothstep(.045, .11, pend.add(roc.mul(.1)))).mul(.85)).mul(float(1).sub(B.mul(.55))).mul(float(1).sub(clima.x.mul(mix(.5, .7, hs)))); return { q: mezcla(q, rr, f), f };
}
// parcelas de labor en lo llano: cada una con su tono (barbecho, rastrojo, cereal verde, olivar) y sus surcos
export function parcelas(q, { p, R, cul, dist }) {
  const w = p.add(vec2(R.b.r.sub(.5), R.b.g.sub(.5)).mul(46)), g = w.div(vec2(128, 256)), id = floor(g), h = ruido(id.mul(vec2(1 / 16, 1 / 8)).add(vec2(.031, .057)).mul(vec2(5, 3))), f = fract(g), bor = min(min(f.x, float(1).sub(f.x)).mul(128), min(f.y, float(1).sub(f.y)).mul(256)), hum = clima.x;
  const barb = vec3(.26, .185, .115), rast = vec3(.40, .33, .19), cer = mix(vec3(.17, .185, .075), vec3(.085, .135, .04), hum), t = mix(mix(barb, rast, smoothstep(.42, .48, h.r)), cer, smoothstep(.50, .56, h.g)), su = sin(mix(w.x, w.y, smoothstep(.49, .51, h.b)).mul(Math.PI * 2)).mul(.5).add(.5);
  const lin = smoothstep(4.5, 2, bor.add(R.d.r.sub(.5).mul(4))), li = R.c.g.mul(.5).add(R.d.g.mul(.5)); q.c = mix(q.c, t.mul(mix(.80, 1.12, R.c.r)).mul(mix(.88, 1.06, R.d.b)).mul(mix(1, mix(.80, 1.06, su), smoothstep(160, 40, dist))).mul(gris(q.c, 0).mul(3.2).add(.45).min(1.4)), cul.mul(.86)); q.c = mix(q.c, vec3(.075, .085, .038), lin.mul(cul).mul(smoothstep(.40, .55, li))); return q; // lindes con maleza
}
