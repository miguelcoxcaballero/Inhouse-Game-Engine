// Terreno por parches de detalle variable y calzada con marcas viales dibujadas en el sombreador.
import * as THREE from 'three';
import { attribute, positionWorld, normalWorldGeometry, vec2, vec3, vec4, float, mix, step, smoothstep, abs, fwidth, fract, floor, max, min, sin, clamp, sign, dot, exp, uniform } from 'three/tsl';
import { T, ruido, capa, mezcla, normalDetalle, franja, matNodo, geo } from './base.js';
import { sstep, clamp as cl, lerp } from '../util.js';
import { DS } from '../road.js';

const EX = vec3(1, 0, 0), EZ = vec3(0, 0, 1);
function matSimple() { const m = matNodo(), p = positionWorld.xz, q = capa('monte', p.div(4.3)); m.colorNode = q.c.mul(1.2); m.roughnessNode = float(.95); return m; } // solo para pruebas largas sin GPU (?simple)
function matTerreno() {
  const m = matNodo(), p = positionWorld.xz, N = normalWorldGeometry, y = positionWorld.y;
  const r1 = ruido(p.div(420)), r2 = ruido(p.div(61)), r3 = ruido(p.div(9.3));
  const seca = capa('seca', p.div(2.7), .9), hier = capa('hierba', p.div(3.4), .9), tier = capa('tierra', p.div(3.9)), mont = capa('monte', p.div(4.3)), roca = capa('roca', p.div(6.5)), roca2 = capa('roca', p.div(31));
  hier.c = hier.c.mul(vec3(1.06, 1.12, .92)); seca.c = seca.c.mul(vec3(1.95, 1.8, 1.45)); mont.c = mont.c.mul(vec3(1.05, 1, .86));
  let q = mezcla(hier, seca, smoothstep(.40, .62, r1.r.mul(.6).add(r2.g.mul(.4))));
  q = mezcla(q, tier, smoothstep(.56, .72, r2.r.mul(.55).add(r3.g.mul(.3)).add(r1.b.mul(.25))));
  q = mezcla(q, mont, smoothstep(.55, .75, r1.g.mul(.65).add(r2.b.mul(.4))).mul(.85));
  const pend = float(1).sub(N.y).add(r2.a.sub(.5).mul(.10)); const rr = mezcla(roca, roca2, .5); rr.c = rr.c.mul(vec3(1.35, 1.32, 1.28)); q = mezcla(q, rr, smoothstep(.13, .27, pend));
  // manchas de matorral vistas de lejos: sustituyen a las plantas que ya no se dibujan
  const mat = smoothstep(.50, .60, r2.a.mul(.5).add(r3.b.mul(.5))).mul(smoothstep(.42, .30, pend.mul(1.2))); const lejos = smoothstep(260, 900, positionWorld.sub(vec3(0)).sub(uCam).length()); let c = mix(q.c, vec3(.052, .066, .030), mat.mul(lejos).mul(.75));
  // laderas lejanas: barrancos y crestas de relieve, estratos de caliza y pinar en las umbrías
  const e = .012, h1 = ruido(p.div(173)), h2 = ruido(p.div(47)), alt = (a, k) => a.r.mul(.6).add(a.b.mul(.4)), g1 = vec2(alt(ruido(p.div(173).add(vec2(e, 0)))), alt(ruido(p.div(173).add(vec2(0, e))))).sub(alt(h1)).mul(9), g2 = vec2(ruido(p.div(47).add(vec2(e, 0))).g, ruido(p.div(47).add(vec2(0, e))).g).sub(h2.g).mul(4.5), rel = g1.add(g2).negate().mul(lejos);
  const lad = smoothstep(.06, .20, pend).mul(lejos), est = sin(y.mul(.42).add(h1.g.mul(9)).add(h2.r.mul(3))).mul(.5).add(.5); c = mix(c, vec3(.36, .33, .28), lad.mul(smoothstep(.62, .92, est)).mul(smoothstep(.42, .62, h1.a)).mul(.75)); c = c.mul(mix(1, mix(.55, 1.12, smoothstep(.25, .65, alt(h1))), lad));
  const pinar = smoothstep(.47, .56, h1.b.mul(.5).add(h2.a.mul(.32)).add(r3.r.mul(.18)).add(N.z.mul(.12))).mul(lejos).mul(smoothstep(.62, .40, pend)); c = mix(c, vec3(.040, .054, .026), pinar.mul(.82));
  m.colorNode = c.mul(mix(.80, 1.18, r1.a)).mul(mix(.86, 1.1, r2.r)); m.roughnessNode = q.r.mul(.25).add(.74); m.normalNode = normalDetalle(q.n.mul(mix(1, .35, lejos)).add(rel), EX, EZ); m.aoNode = q.o; return m;
}
export const uCam = uniform(new THREE.Vector3());

export function terreno(road, grupo, simple = false, lejos = 6144) {
  const mat = simple ? matSimple() : matTerreno(); const n = 16, H = (x, z) => { const q = road.project(x, z), P = road.P[q.i], d = Math.max(q.d, Math.abs(q.u)) - (P.out + 1); const g = road.ground(x, z, q); return g - .5 * (1 - sstep(.3, 2.4, d)); };
  // distancia a la carretera con una rejilla gruesa
  const G = 64, R = Math.ceil(lejos / G), W = 2 * R, D = new Float32Array(W * W).fill(1e9);
  for (let i = 0; i < road.n; i += 8) { const cx = Math.floor(road.x[i] / G) + R, cz = Math.floor(road.z[i] / G) + R; for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) { const X = cx + a, Z = cz + b; if (X < 0 || Z < 0 || X >= W || Z >= W) continue; const d = Math.hypot((X - R + .5) * G - road.x[i], (Z - R + .5) * G - road.z[i]); const k = Z * W + X; if (d < D[k]) D[k] = d; } }
  const distancia = (x, z, l) => { const r = Math.hypot(x, z); let d = 1e9; const X = Math.floor(x / G) + R, Z = Math.floor(z / G) + R; if (X >= 0 && Z >= 0 && X < W && Z < W) d = D[Z * W + X]; if (d > 600) d = Math.max(600, Math.abs(r - 1420) - 200); return Math.max(0, d - l * .75); };
  const lotes = new Map(); let nv = 0;
  const parche = (x0, z0, l) => {
    const h = l / n, h2 = n + 3, Y = new Float32Array(h2 * h2); for (let j = 0; j < h2; j++) for (let i = 0; i < h2; i++) Y[j * h2 + i] = H(x0 + (i - 1) * h, z0 + (j - 1) * h);
    const cl = l <= 256 ? 512 : l * 2, k = l <= 256 ? Math.floor(x0 / 512) + ',' + Math.floor(z0 / 512) : 'g' + Math.floor(x0 / 2048) + ',' + Math.floor(z0 / 2048); let L = lotes.get(k); if (!L) lotes.set(k, L = { p: [], n: [], i: [] });
    const b = L.p.length / 3, w = n + 3; // con faldón en el anillo exterior para tapar juntas entre niveles
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const ii = cl_(i, 1, n + 1), jj = cl_(j, 1, n + 1), f = ii !== i || jj !== j, y = Y[jj * h2 + ii]; const a = Y[jj * h2 + ii - 1], c = Y[jj * h2 + ii + 1], d = Y[(jj - 1) * h2 + ii], e = Y[(jj + 1) * h2 + ii]; const nx = (a - c) / (2 * h), nz = (d - e) / (2 * h), q = 1 / Math.hypot(nx, 1, nz);
      L.p.push(x0 + (ii - 1) * h, y - (f ? h * .5 + .2 : 0), z0 + (jj - 1) * h); L.n.push(nx * q, q, nz * q);
    }
    for (let j = 0; j < w - 1; j++) for (let i = 0; i < w - 1; i++) { const a = b + j * w + i; L.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } nv += w * w;
  };
  const cl_ = (v, a, b) => v < a ? a : v > b ? b : v;
  const baja = (x, z, l) => { const d = distancia(x + l / 2, z + l / 2, l); if (l > 32 && d < (l <= 64 ? 26 : l <= 128 ? 70 : l <= 256 ? 190 : l <= 512 ? 420 : 1100)) { const h = l / 2; baja(x, z, h); baja(x + h, z, h); baja(x, z + h, h); baja(x + h, z + h, h); } else parche(x, z, l); };
  for (let z = -lejos; z < lejos; z += 2048) for (let x = -lejos; x < lejos; x += 2048) baja(x, z, 2048);
  for (const L of lotes.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setIndex(L.i); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.name = 'terreno'; grupo.add(o); }
  return nv;
}

// línea central: 0 = discontinua, 1 = continua, según visibilidad en curva
export function lineaCentral(road, i) { const P = road.P[i]; if (P.kind === 'S') return 0; let k = 0; for (let j = -10; j <= 10; j++) k = Math.max(k, Math.abs(road.k[(i + j * 3 + road.n) % road.n])); return k > .0062 ? 1 : 0; }

function matCalzada(s0) {
  const m = matNodo(), C = attribute('aC', 'vec2'), P = attribute('aP', 'vec4'), Q = attribute('aQ', 'vec4'), R = attribute('aR', 'vec4'), Tg = attribute('aT', 'vec2');
  const s = C.x, u = C.y, a = abs(u), fu = fwidth(u).max(.0005), fs = fwidth(s).max(.0005), p = vec2(u, s);
  const med = P.x, inner = P.y, div = P.z, edge = P.w, pave = Q.x, out = Q.y, city = Q.z, aut = Q.w, solida = step(.5, R.x), cebra = R.y, centro = step(med, .15), dos = smoothstep(1.2, 2.2, div.sub(inner));
  const r1 = ruido(p.div(vec2(37, 173))), r2 = ruido(p.div(vec2(11, 29))), r3 = ruido(p.div(2.1)), g1 = ruido(p.div(.52));
  // asfalto: dos mezclas, rodadas pulidas, parches y grietas selladas
  const nuevo = capa('asfalto', p.div(3.1), .85), viejo = capa('asfalto_viejo', p.div(4.4), .9); nuevo.c = nuevo.c.mul(vec3(.53, .51, .485)); viejo.c = max(viejo.c, vec3(.042, .043, .044)).mul(vec3(1.0, .98, .95));
  let as = mezcla(nuevo, viejo, smoothstep(.50, .66, r1.r.mul(.75).add(r2.g.mul(.25)).add(city.mul(.08)).sub(aut.mul(.22))).mul(.8));
  const c1 = div.add(edge).mul(.5), c2 = inner.add(div).mul(.5), rod = c => { const d = abs(a.sub(c)); return exp(d.sub(.78).pow(2).mul(-9)); };
  const rodada = max(rod(c1), rod(c2).mul(dos)); as.c = as.c.mul(mix(1, .80, rodada.mul(.8))).mul(mix(.86, 1.14, r1.g)).mul(mix(.93, 1.07, r2.b)); as.r = as.r.sub(rodada.mul(.10)); as.n = as.n.mul(mix(1, .6, rodada));
  const goteo = exp(a.sub(c1).pow(2).mul(-5)).add(exp(a.sub(c2).pow(2).mul(-5)).mul(dos)); as.c = as.c.mul(mix(1, .86, goteo.mul(r2.r)));
  { const cel = vec2(floor(s.div(23)), sign(u)), h = fract(sin(dot(cel, vec2(12.9898, 78.233))).mul(43758.545)), h2 = fract(h.mul(97.13)), ls = fract(s.div(23)).mul(23), l0 = h2.mul(9).add(2), an = h.mul(7).add(3); const du = a.sub(mix(c1, c1.sub(.8), h2)); const dentro = step(.80, h).mul(step(l0, ls)).mul(step(ls, l0.add(an))).mul(step(abs(du), mix(.85, 1.5, h2))); as.c = mix(as.c, as.c.mul(vec3(.62, .63, .66)), dentro); const borde = franja(abs(du), mix(.85, 1.5, h2), .035, fu).mul(step(.80, h)).mul(step(l0, ls)).mul(step(ls, l0.add(an))); as.c = mix(as.c, vec3(.018), borde.mul(.85)); as.r = mix(as.r, .55, borde); }
  { const on = r3.r.sub(.5).mul(.10).add(r2.a.sub(.5).mul(.7)); const j = franja(a, div.add(on.mul(.4)).add(.22), .03, fu).mul(smoothstep(.52, .6, r1.b)); as.c = mix(as.c, vec3(.02), j.mul(.8)); as.r = mix(as.r, .5, j); }
  { // tapas de registro de fundición en ciudad y manchas de aceite, siempre bajo la pintura
    const cel = floor(s.div(31)), h = fract(sin(cel.mul(12.9898).add(sign(u).mul(4.1))).mul(43758.545)), d = vec2(s.sub(cel.add(.2).add(h.mul(.6)).mul(31)), a.sub(mix(c1.sub(.55), c1.add(.35), h))).length(), t = step(.5, city).mul(step(.35, h)); as.c = mix(as.c, vec3(.045, .043, .040).mul(mix(.7, 1.25, step(.5, fract(d.mul(13))))), clamp(float(.31).sub(d).div(fu).add(.5), 0, 1).mul(t)); as.c = mix(as.c, vec3(.016), franja(d, .34, .05, fu).mul(t)); as.c = as.c.mul(mix(1, .70, smoothstep(.64, .74, r3.a.mul(.6).add(r2.b.mul(.4))).mul(goteo))); }
  // --- marcas viales
  const trazo = (per, on, desf = 0) => { const f = fract(s.add(desf).div(per)).mul(per); return clamp(min(f, float(on).sub(f)).div(fs).add(.5), 0, 1); };
  const dA = trazo(17, 5), dC = trazo(12.5, 3.5), dV = trazo(7.5, 2); const urb = step(.5, city), disc = mix(mix(dC, dA, step(.5, aut)), dV, urb);
  const wB = mix(.15, .20, aut), wD = mix(.12, .15, aut); const sep = franja(a, div, wD, fu).mul(smoothstep(3.05, 3.2, div.sub(inner))).mul(disc);
  const eje = mix(franja(u, 0, .12, fu).mul(disc), franja(a, .12, .10, fu), solida).mul(centro); const izq = franja(a, inner, wB, fu).mul(float(1).sub(centro)), der = franja(a, edge, wB, fu);
  const enCalz = step(a, edge), cb = step(abs(cebra), 2).mul(enCalz).mul(step(med, a)); const ceb = cb.mul(clamp(float(.25).sub(abs(fract(u).sub(.5))).div(fu).add(.5), 0, 1)); const det = franja(abs(cebra), 3.2, .4, fs).mul(enCalz).mul(step(med.add(.2), a)).mul(step(0, sign(u).mul(cebra).negate()));
  const junto = step(abs(cebra), 3.4); let marca = max(max(sep, eje), max(izq, der)).mul(float(1).sub(junto)); marca = max(marca, max(ceb, det));
  { const t = franja(fract(s.div(5.2)).mul(5.2), .1, .10, fs).mul(step(edge.add(.35), a)).mul(step(a, pave)).mul(urb); marca = max(marca, t.mul(float(1).sub(R.z))); }
  const gasto = smoothstep(.30, .52, g1.a.mul(.42).add(g1.b.mul(.25)).add(r3.g.mul(.22)).add(r2.r.mul(.22)).sub(rodada.mul(.05)).add(aut.mul(.05))); marca = marca.mul(mix(.50, 1, gasto)).mul(mix(.86, 1, r1.a));
  const blanco = mix(vec3(.60, .60, .57), vec3(.78, .78, .76), r3.b); let col = mix(as.c, blanco, marca), rug = mix(as.r, .52, marca), nor = as.n.mul(mix(1, .35, marca)), ao = as.o;
  // --- fuera de la calzada
  const acera = capa('baldosa', p.div(1.6), .9); acera.c = acera.c.mul(vec3(1.25, 1.27, 1.32)).mul(mix(.85, 1.1, r2.g)); const bord = capa('hormigon', p.div(1.3)); bord.c = bord.c.mul(vec3(3.2, 3.6, 3.9)).mul(mix(.8, 1.05, r3.r));
  { const q = max(abs(fract(s.sub(s0).div(10.4).add(.5)).sub(.5).mul(10.4)), abs(a.sub(pave.add(.95)))), al = step(q, .52), ma = step(q, .62); acera.c = mix(acera.c, bord.c.mul(.8), ma); acera.c = mix(acera.c, vec3(.075, .048, .030).mul(mix(.6, 1.3, g1.r)), al); acera.c = acera.c.mul(mix(1, .72, smoothstep(.58, .74, r3.a.mul(.5).add(r2.r.mul(.5))))); } // alcorques y suciedad de la acera
  const tier = capa('tierra', p.div(2.6)), hier = capa('seca', p.div(2.3)); hier.c = hier.c.mul(vec3(1.9, 1.75, 1.4)); const cuneta = mezcla(tier, hier, smoothstep(.35, .65, r2.g.add(smoothstep(0, 2, a.sub(out)).mul(.4)).sub(.1)));
  const poner = (q, t) => { col = mix(col, q.c, t); rug = mix(rug, q.r.mul(.3).add(.68), t); nor = mix(nor, q.n, t); ao = mix(ao, q.o, t); };
  const irr = r3.r.sub(.5).mul(.35).add(r2.g.sub(.5).mul(.3)); poner(cuneta, step(pave.add(irr.mul(float(1).sub(urb))), a).mul(max(float(1).sub(urb), step(out, a))));
  poner(acera, step(pave.add(.16), a).mul(step(a, out)).mul(urb).mul(float(1).sub(R.z))); poner(bord, step(pave.sub(.01), a).mul(step(a, pave.add(.16))).mul(urb).mul(float(1).sub(R.z)));
  poner(cuneta, step(a, med.sub(.16)).mul(float(1).sub(centro))); poner(bord, step(med.sub(.18), a).mul(step(a, med)).mul(float(1).sub(centro)).mul(max(urb, .0)));
  m.colorNode = col; m.roughnessNode = rug; m.aoNode = ao; const Bv = vec3(Tg.x, 0, Tg.y), Tv = vec3(Tg.y.negate(), 0, Tg.x); m.normalNode = normalDetalle(nor, Tv, Bv); return m;
}
export function calzada(road, grupo) {
  const mat = matCalzada(road.city[0] + 8), n = road.n, paso = 90;
  const cent = new Uint8Array(n); for (let i = 0; i < n; i++) cent[i] = lineaCentral(road, i); for (let p = 0; p < 2; p++) { let ini = 0; for (let i = 1; i <= n; i++) if (i === n || cent[i] !== cent[ini]) { if (i - ini < 30 && i < n && ini) for (let j = ini; j < i; j++) cent[j] = cent[ini - 1]; ini = i; } }
  road.central = cent; road.cebras = road.side.filter((_, i) => i % 3 === 1).map(s => s + 9);
  const cols = P => { const c = P.city, h = .14 * (P.sw > .5 ? 1 : P.sw / .5), hm = P.city > .5 && P.m > .3 ? .16 : 0; return [[0, hm, 0], [Math.max(0, P.m - .02), hm, 0], [P.m, 0, 0], [P.inner, 0, 0], [P.div, 0, 0], [P.edge, 0, 0], [P.edge + P.sh, 0, 0], [P.pave, 0, 0], [P.pave + .015, h, 1], [P.pave + .3, h, 1], [P.out, h, 1], [P.out + .05, h * .4, 1], [P.out + 1.3, -.06, 0], [P.out + 3.4, -.7 * (1 - .4 * c), 0]]; };
  for (let i0 = 0; i0 < n; i0 += paso) {
    const pos = [], aC = [], aP = [], aQ = [], aR = [], aT = [], idx = []; const i1 = Math.min(n, i0 + paso); let w = 0;
    for (let i = i0; i <= i1; i++) {
      const k = i % n, P = road.P[k], C = cols(P), lat = road.isSide(k * DS, .4) && P.city ? 1 : 0; let cb = 99; for (const z of road.cebras) { const d = i * DS - z; if (Math.abs(d) < Math.abs(cb)) cb = d; } cb = cl(cb, -30, 30);
      const fila = []; for (let j = C.length - 1; j >= 0; j--) fila.push([-C[j][0], C[j]]); for (let j = 1; j < C.length; j++) fila.push([C[j][0], C[j]]); w = fila.length;
      for (const [u, c] of fila) { let y = c[1]; if (c[2] && lat) y = 0; const x = road.x[k] - road.tz[k] * u, z = road.z[k] + road.tx[k] * u; pos.push(x, road.y[k] + y, z); aC.push(i * DS, u); aP.push(P.m, P.inner, P.div, P.edge); aQ.push(P.pave, P.out, P.city, P.aut); aR.push(cent[k], cb, lat, 0); aT.push(road.tx[k], road.tz[k]); }
    }
    for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = geo(pos, idx, { aC: [aC, 2], aP: [aP, 4], aQ: [aQ, 4], aR: [aR, 4], aT: [aT, 2] }); if (g.attributes.normal.getY(5) < 0) { for (let q = 0; q < idx.length; q += 3) { const t = idx[q]; idx[q] = idx[q + 1]; idx[q + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.castShadow = false; o.name = 'calzada'; grupo.add(o);
  }
}
