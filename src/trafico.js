// Tráfico con las leyes de Forja: IDM para la distancia, MOBIL para adelantar. Dos sentidos, coches aparcados y choques.
import * as THREE from 'three';
import { Fleet, SPECS, randomPaint } from './cars.js';
import { CONDUCTOR, idm, mobil } from './piloto/control.js';
import { rng, clamp, lerp, sstep, wrapPi } from './util.js';
const TIPOS = [['utilitario', 30], ['berlina', 20], ['familiar', 12], ['suv', 22], ['furgoneta', 10], ['autobus', 3], ['camion', 5]], ROJO = new THREE.Color('#b3261e');
const largo = t => t === 'camion' ? 15.3 : SPECS[t].L, VENT = 620;
export class Trafico {
  constructor(road, escena, { n = 46, aparcados = true, semilla = 1 } = {}) {
    this.road = road; const r = this.r = rng(semilla * 131 + 9); this.flotas = {}; for (const [t] of TIPOS) { const g = t === 'autobus' || t === 'camion', f = this.flotas[t] = new Fleet(t, g ? 14 : 40, { size: 1024 }).addTo(escena); this.flotas[t + '_'] = new Fleet(t, g ? 14 : 72, { bajo: f }).addTo(escena); } // cerca y lejos
    this.v = []; for (let i = 0; i < n; i++) this.nacer((i / n) * 2 * VENT - VENT + r.range(-6, 6), i % 5 < 3 ? 1 : -1, true);
    this.ap = []; if (aparcados) for (let i = 0; i < road.n; i++) { const s = i * 2, P = road.P[i]; if (P.pk < 2 || i % 3) continue; for (const d of [1, -1]) { if (r() < .34 || road.isSide(s, 5.5) || road.cebras.some(z => Math.abs(z - s) < 7)) continue; let t = this.tipo(); if (t === 'autobus' || t === 'camion') t = 'suv'; const u = d * (P.edge + P.sh + 1.12 + r.range(-.08, .1)); this.ap.push({ t, s, u, d, col: randomPaint(r), dy: r.range(-.03, .03) + (r() < .2 ? Math.PI : 0), L: SPECS[t].L, W: SPECS[t].W }); } }
    { const o = []; const ult = {}; for (const a of this.ap) { const k = a.d; if (ult[k] && a.s - ult[k].s < (a.L + ult[k].L) / 2 + .8) continue; ult[k] = a; o.push(a); } this.ap = o; for (const a of o) { const p = road.at(a.s, a.u); a.x = p.x; a.z = p.z; a.y = p.y; a.yaw = Math.atan2(p.tz * a.d, p.tx * a.d) + a.dy; } }
    this.m = new THREE.Matrix4(); this.e = new THREE.Euler(); this.id = 0;
  }
  tipo() { let t = this.r() * 102; for (const [k, w] of TIPOS) if ((t -= w) < 0) return k; return 'berlina'; }
  nacer(ds, d, ini) { // ds: distancia al coche propio; s0 se resuelve al avanzar
    const r = this.r, t = this.tipo(), gr = t === 'camion' || t === 'autobus', c = { t, d, ds, s: null, ca: !gr && r() < .38 ? 1 : 2, u: null, v: null, a: 0, dir: 0, roll: r() * 6, L: largo(t), W: SPECS[t].W, col: t === 'autobus' ? ROJO : t === 'camion' || t === 'furgoneta' ? new THREE.Color('#e4e5e4') : randomPaint(r), p: { ...CONDUCTOR, a: gr ? .9 : r.range(1.3, 2.1), b: r.range(1.7, 2.4), T: r.range(1.0, 1.7), s0: r.range(1.8, 2.8) }, f: gr ? r.range(.72, .82) : r.range(.84, 1.10), par: 0, tCambio: r.range(0, 4), id: this.id = (this.id || 0) + 1 }; this.v.push(c); return c;
  }
  limite(s, d) { let m = null, b = 1e9; for (const q of this.road.signs) if (q.d === d) { const k = this.road.wrap(d > 0 ? s - q.s : q.s - s); if (k < b) { b = k; m = q.v; } } return m; }
  vLibre(c) { const R = this.road, k0 = R.idx(c.s); let v = this.limite(c.s, c.d) / 3.6 * c.f; for (let j = 0; j < 40; j += 4) { const k = Math.abs(R.k[(k0 + c.d * j + R.n * 2) % R.n]); if (k > .001) { const q = Math.sqrt(2.1 / k); v = Math.min(v, Math.sqrt(q * q + 2 * 1.2 * j * 2)); } } return Math.max(v, 4); }
  dos(s) { return this.road.prof(s).w2 > 3; }
  // yo: coche propio como un vehículo más
  paso(dt, yo) {
    const R = this.road, L = this.v; if (!dt) return; const q = yo.info, dy = Math.cos(yo.yaw - Math.atan2(q.tz, q.tx)) >= 0 ? 1 : -1; const ego = this.ego = { ego: true, s: q.s, u: q.u, d: Math.sign(q.u) || 1, v: Math.max(0, yo.vx * (dy === (Math.sign(q.u) || 1) ? 1 : -1)), L: 4.4, W: 1.7 };
    for (const c of L) { if (c.s === null) { c.s = R.wrap(ego.s + c.ds); if (!this.dos(c.s)) c.ca = 2; c.u = R.laneU(c.s, c.ca, c.d); c.v = this.vLibre(c) * .85; } const e = R.delta(ego.s, c.s); if (Math.abs(e) > VENT + 25) { // reaparece en el otro extremo del radio de tráfico, donde haya hueco
        const lado = e > 0 ? -1 : 1, s = R.wrap(ego.s + lado * (VENT - 5)); if (L.every(o => o === c || o.s === null || o.d !== c.d || Math.abs(R.delta(s, o.s)) > 26)) { c.s = s; c.ca = this.dos(s) ? c.ca : 2; c.u = R.laneU(s, c.ca, c.d); c.v = this.vLibre(c) * .9; c.par = 0; c.obj = null; } else { c.fuera = true; } } else c.fuera = false; }
    // índice por sentido
    const T = { 1: [], '-1': [] }; for (const c of L) if (!c.fuera) T[c.d].push(c); T[ego.d].push(ego); const du = (a, b) => a.d * R.delta(a.s, b.s);
    const ocupa = (o, u) => Math.abs(o.u - u) < (o.W + 1.75) / 2 + (o.ego ? .7 : .15); /* a medio cambiar de carril, el coche propio ocupa los dos */ const vecinos = (c, u) => { let del = null, gd = 1e9, atr = null, ga = 1e9; for (const o of T[c.d]) { if (o === c || !(ocupa(o, u) || (o.obj !== undefined && o.obj !== null && Math.abs(R.laneU(o.s, o.obj, o.d) - u) < 1))) continue; const g = du(c, o); if (g >= 0) { if (g < gd) { gd = g; del = o; } } else if (-g < ga) { ga = -g; atr = o; } } return { del, hd: gd - (del ? (del.L + c.L) / 2 : 0), atr, ha: ga - (atr ? (atr.L + c.L) / 2 : 0) }; };
    for (const c of L) {
      if (c.fuera) continue; const v0 = this.vLibre(c), uAct = c.obj ? R.laneU(c.s, c.obj, c.d) : c.u, n = vecinos(c, c.u), A = (h, o) => idm(c.p, c.v, v0, o ? Math.max(h, .1) : null, o ? o.v : 0); let a = A(n.hd, n.del); if (c.obj) { const m = vecinos(c, uAct); a = Math.min(a, A(m.hd, m.del)); }
      // vehículos que invaden el carril desde el otro sentido (por ejemplo, el coche propio)
      if (ego.d !== c.d && ocupa(ego, c.u)) { const g = du(c, ego); if (g > 0 && g < 60) a = Math.min(a, idm(c.p, c.v, v0, g - 5, 0)); }
      // de dos carriles a uno: el de la izquierda se incorpora
      let gF = 1e9; if (this.dos(c.s)) for (let g = 0; g <= 600; g += 12) if (!this.dos(R.wrap(c.s + c.d * g))) { gF = g; break; } // lo que queda de carril izquierdo
      const fin = c.ca === 1 && gF < 600; if (fin && !c.obj) { const q = Math.max(gF - 7, .3), f = c.v * c.v / 2 / q; if (f > 1.6 || gF < 8) a = Math.min(a, -Math.max(f, gF < 8 ? 2 : 0)); if (gF < 350) { const m = vecinos(c, R.laneU(c.s, 2, c.d)); if (m.del) a = Math.min(a, Math.max(-1.8, idm(c.p, c.v, v0, Math.max(m.hd, .5), Math.max(m.del.v, 1)))); } } // acompasa la velocidad a la del hueco y solo frena del todo si no le queda carril
      if (c.ca === 2 && !c.obj && gF < 350) { /* cremallera: deja entrar a uno del carril que se acaba */ let m = null, gm = 1e9; for (const o of T[c.d]) { if (o === c || o.ego || o.ca !== 1 || o.obj || !this.dos(o.s)) continue; const g = du(c, o); if (g > 0 && g < gm) { gm = g; m = o; } } if (m && gm < 55 && !(n.del && n.hd + (n.del.L + c.L) / 2 < gm)) a = Math.min(a, Math.max(-1.8, idm(c.p, c.v, v0, Math.max(gm - (m.L + c.L) / 2, .5), Math.max(m.v, 1.5)))); } if (ego.d === c.d) { const g = du(c, ego) - (4.4 + c.L) / 2, d2 = Math.abs(ego.u - c.u); if (du(c, ego) > 0 && g < 40 && d2 < 2.95 && !this.dos(ego.s)) a = Math.min(a, g < 1.5 ? (c.v > ego.v - 3 ? -3 : -.8) : Math.max(-6, A(g, ego))); }
      c.tCambio -= dt; if (!c.obj && c.tCambio < 0 && this.dos(c.s) && (c.v > 2 || fin)) { c.tCambio = fin ? .5 : 1.2; const o = c.ca === 1 ? 2 : 1, u = R.laneU(c.s, o, c.d); if (o === 2 || (gF > 600 && c.t !== 'camion')) { const m = vecinos(c, u), nueva = A(m.hd, m.del), f = (x, h, l) => x ? idm(x.p || CONDUCTOR, x.v, Math.max(x.v, 8), Math.max(h, .1), l) : 0, at = m.atr ? [f(m.atr, m.ha + c.L + Math.min(m.hd, 60), m.del ? m.del.v : m.atr.v), f(m.atr, m.ha, c.v)] : null, av = n.atr ? [f(n.atr, n.ha, c.v), f(n.atr, n.ha + c.L + Math.min(n.hd, 60), n.del ? n.del.v : n.atr.v)] : null; const pr = 1 - clamp(gF / 400, 0, 1), sitio = (h, dv) => h > lerp(5, 2.2, pr) + Math.max(0, dv) * lerp(2.2, 1.3, pr); if (fin ? sitio(m.hd, c.v - (m.del ? m.del.v : c.v)) && sitio(m.ha, (m.atr ? m.atr.v : c.v) - c.v) : m.hd > 5 && m.ha > 5 && mobil(c.p, [a, nueva], at, av, o === 2 ? .35 : -.15)) { c.obj = o; c.tC = 0; } } }
      // paradas del autobús y, de vez en cuando, alguien que se detiene un momento
      if (c.par > 0) { c.par -= dt; a = Math.min(a, -2.2); } else if (R.prof(c.s).city > .6 && this.r() < dt * (c.t === 'autobus' ? 1 / 45 : 1 / 260)) c.par = this.r.range(5, 11);
      c.a = lerp(c.a, a, Math.min(1, dt * 6)); if (a < -4) c.a = a; const vn = Math.max(0, c.v + c.a * dt); c.s = R.wrap(c.s + c.d * (c.v + vn) / 2 * dt); c.roll += vn * dt / SPECS[c.t].r; c.v = vn;
      const u0 = c.u; if (c.obj) { c.tC += dt * clamp(c.v / 2.5, .1, 1); const u = R.laneU(c.s, c.obj, c.d), ini = R.laneU(c.s, c.ca, c.d), t = clamp((c.tC - 1) / 3.6, 0, 1); c.u = lerp(ini, u, t * t * (3 - 2 * t)); if (t >= 1) { c.ca = c.obj; c.obj = null; c.tCambio = 5; } } else { if (!this.dos(c.s) && c.ca === 1 && R.prof(c.s).w2 < 1) c.ca = 2; const u = R.laneU(c.s, c.ca, c.d); c.u += clamp(u - c.u, -1.2 * dt, 1.2 * dt); } if (ego.d === c.d && Math.abs(du(c, ego)) < (4.4 + c.L) / 2 + 1 && Math.abs(c.u - ego.u) < (c.W + 1.7) / 2 + .9 && Math.abs(c.u - ego.u) < Math.abs(u0 - ego.u)) c.u = u0; /* no se echa encima del coche propio */ c.vu = (c.u - u0) / dt;
    }
    this.chocar(dt, yo, ego);
  }
  chocar(dt, yo) { // cajas orientadas en planta contra el coche propio
    const R = this.road, ct = Math.cos(yo.yaw), st = Math.sin(yo.yaw), A = { x: yo.x, z: yo.z, a: 2.18, b: .85, ux: ct, uz: st }; this.dmin = 99; const prueba = (x, z, yaw, L, W, vel, c) => {
      const B = { x, z, a: L / 2, b: W / 2, ux: Math.cos(yaw), uz: Math.sin(yaw) }, dx = A.x - B.x, dz = A.z - B.z; let pen = 1e9, nx = 0, nz = 0; for (const [ex, ez] of [[A.ux, A.uz], [-A.uz, A.ux], [B.ux, B.uz], [-B.uz, B.ux]]) { const pr = q => q.a * Math.abs(q.ux * ex + q.uz * ez) + q.b * Math.abs(-q.uz * ex + q.ux * ez), d = dx * ex + dz * ez, o = pr(A) + pr(B) - Math.abs(d); if (o <= 0) return; if (o < pen) { pen = o; const s = Math.sign(d) || 1; nx = ex * s; nz = ez * s; } }
      yo.x += nx * pen; yo.z += nz * pen; const f = yo.impulso(nx, nz, .12, .2, vel[0], vel[1], .62); if (f > 0) { this.golpes = (this.golpes || 0) + 1; if (c) { const e = -(nx * B.ux + nz * B.uz); c.v = Math.max(0, c.v + e * f * .5); c.par = 4; } } };
    for (const c of this.v) { if (c.s === null || c.fuera || Math.abs(R.delta(yo.info.s, c.s)) > 22) continue; const p = this.pose(c); prueba(p.x, p.z, p.yaw, c.L, c.W, [Math.cos(p.yaw) * c.v, Math.sin(p.yaw) * c.v], c); } for (const a of this.ap) if (Math.abs(a.s - yo.info.s) < 8) prueba(a.x, a.z, a.yaw, a.L, a.W, [0, 0], null);
  }
  pose(c) { const R = this.road, larg = c.t === 'camion', off = larg ? 4.7 : 0, p = R.at(c.s + c.d * off * 0, c.u), g = c.v > .5 ? Math.atan2(c.vu || 0, c.v * c.d) : 0; let yaw = Math.atan2(p.tz * c.d, p.tx * c.d); if (c.v > .5) yaw += Math.atan2((c.vu || 0) * c.d, Math.max(c.v, 3)); return { x: p.x, z: p.z, y: p.y, yaw, grade: p.grade * c.d }; }
  dibujar(yo, faros, t) {
    const n = {}; for (const k in this.flotas) n[k] = 0; const F = this.flotas, sIn = t % .72 < .38 ? 1 : 0; const pon = (c, p, l, r, fr) => { const k = c.t + (Math.hypot(p.x - yo.x, p.z - yo.z) > 34 ? '_' : ''), f = F[k]; if (n[k] >= f.max) return; this.e.set(-Math.atan(p.grade || 0) - clamp(c.a || 0, -5, 3) * .004, Math.PI / 2 - p.yaw, 0, 'YXZ'); this.m.makeRotationFromEuler(this.e).setPosition(p.x, p.y, p.z); const i = n[k]++; f.set(i, this.m, c.roll || 0, 0, fr, l, r, c.v !== undefined ? faros : 0); f.setColor(i, c.col, c); };
    for (const c of this.v) { if (c.s === null || c.fuera) continue; const iz = c.obj === 1 ? 1 : 0, de = c.obj === 2 ? 1 : 0; pon(c, this.pose(c), iz * sIn, de * sIn, c.a < -.5 || c.v < .2 ? 1 : 0); } const s = yo.info.s; for (const a of this.ap) if (Math.abs(this.road.delta(s, a.s)) < 210) pon(a, a, 0, 0, 0);
    for (const k in F) { F[k].count(n[k]); F[k].commit(); }
  }
  // distancia real al de delante en el mismo carril; solo para medir en las pruebas
  hueco(yo) { let g = null; for (const c of this.v) { if (c.s === null || c.fuera || c.d !== (Math.sign(yo.info.u) || 1) || Math.abs(c.u - yo.info.u) > (c.W + 1.7) / 2) continue; const d = c.d * this.road.delta(yo.info.s, c.s) - (c.L + 4.4) / 2; if (d > -2 && (g === null || d < g.d)) g = { d, v: c.v, id: c.id }; } return g; }
}
