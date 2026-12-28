// Modelos de coche procedurales: carrocería por secciones + atlas de proyección lateral/superior/frontal/trasera.
import * as THREE from 'three';
import { attribute, texture, uv, positionGeometry, mix, vec3, float, step, abs, max as tmax, length, vec2, smoothstep, floor, mod, fract, dFdx, dFdy, varying, select, sqrt } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, curve, sstep, rng } from './util.js';

export const SPECS = {
  // L largo, W ancho, H alto, wb batalla, fo voladizo delantero, r rueda; cowl/wsTop/roofEnd/rg = perfil del habitáculo (z desde el centro)
  compacto: { L: 4.36, W: 1.81, H: 1.447, wb: 2.67, fo: .92, r: .325, cowl: 1.02, wsTop: .24, roofEnd: -1.72, rg: -2.06, deckY: .97, hoodY: .93, noseY: .70, belt: .93, doors: [.80, -.22, -1.12], cls: 1 },
  utilitario: { L: 3.95, W: 1.73, H: 1.47, wb: 2.52, fo: .80, r: .30, cowl: 1.03, wsTop: .30, roofEnd: -1.60, rg: -1.88, deckY: .98, hoodY: .96, noseY: .74, belt: .95, kindAlto: 1, doors: [.80, -.20, -1.0], cls: 1 },
  berlina: { L: 4.72, W: 1.83, H: 1.44, wb: 2.80, fo: .90, r: .33, cowl: 1.02, wsTop: .20, roofEnd: -1.05, rg: -1.72, deckY: 1.05, tailY: 1.0, hoodY: .92, noseY: .70, belt: .93, doors: [.80, -.26, -1.2], cls: 1 },
  familiar: { L: 4.68, W: 1.82, H: 1.48, wb: 2.73, fo: .92, r: .325, cowl: 1.15, wsTop: .40, roofEnd: -2.0, rg: -2.25, deckY: .97, hoodY: .93, noseY: .72, belt: .94, doors: [.92, -.10, -1.05], cls: 1 },
  suv: { L: 4.45, W: 1.86, H: 1.66, wb: 2.66, fo: .92, r: .36, cowl: 1.05, wsTop: .36, roofEnd: -1.72, rg: -2.06, deckY: 1.12, hoodY: 1.08, noseY: .86, belt: 1.08, yb: .28, clad: 1, doors: [.84, -.18, -1.1], cls: 1 },
  furgoneta: { L: 5.4, W: 2.0, H: 2.35, wb: 3.3, fo: .95, r: .35, cowl: 1.95, wsTop: 1.25, roofEnd: -2.60, rg: -2.66, deckY: 1.2, hoodY: 1.12, noseY: .95, belt: 1.2, yb: .3, cargo: 1, wr: .84, doors: [1.72, .72], cls: 2 },
  autobus: { L: 12, W: 2.55, H: 3.1, wb: 6.0, fo: 2.7, r: .49, cowl: 5.94, wsTop: 5.72, roofEnd: -5.9, rg: -5.95, deckY: 1.35, hoodY: 1.15, noseY: 1.05, belt: 1.25, yb: .32, bus: 1, wr: 1.16, doors: [], cls: 2 },
  camion: { L: 5.9, W: 2.5, H: 3.55, wb: 3.7, fo: 1.4, r: .5, cowl: 2.88, wsTop: 2.55, roofEnd: .92, rg: .80, deckY: 1.1, hoodY: 1.45, noseY: 1.3, belt: 1.65, yb: .45, truck: 1, wr: 1.12, doors: [2.5, 1.35], cls: 2 },
};
function shape(p) {
  const h = p.L / 2, end = p.truck ? .78 : -h, H = p.H, tailY = p.tailY ?? p.deckY - .06, tall = p.bus || p.truck || p.cargo;
  const top = curve([[end, tall ? H - .12 : .60], ...(tall ? [[end + .04, H - .03]] : [[end + .03, tailY - .14], [end + .09, tailY]]),
    ...(tall ? [] : [[p.rg, p.deckY]]), [p.roofEnd - (tall ? -.05 : .0), H - (tall ? .01 : .085)], ...(tall ? [] : [[p.roofEnd + .14, H - .055]]), [lerp(p.roofEnd, p.wsTop, .62), H], [p.wsTop - .1, H - (tall ? .02 : .035)], [p.wsTop + .06, H - .10],
    [p.cowl, p.hoodY + .06], ...(p.bus || p.truck ? [] : [[p.cowl + .10, p.hoodY + .035], [lerp(p.cowl, h, .5), p.hoodY - .015], [h - .22, p.noseY + .10]]), [h - .07, p.noseY + .01], [h - .02, p.noseY - .06], [h, p.noseY - .15]].sort((a, b) => a[0] - b[0]).filter((k, i, a) => !i || k[0] - a[i - 1][0] > .008));
  const hw = p.W / 2, flat = tall;
  const wid = flat ? curve([[end, hw - .06], [end + .1, hw], [h - .35, hw], [h - .08, hw - .10], [h, hw - .26]])
    : curve([[-h, hw - .24], [-h + .05, hw - .13], [-h + .28, hw - .035], [-h + .8, hw], [0, hw - .006], [h - 1.0, hw], [h - .5, hw - .03], [h - .22, hw - .12], [h - .07, hw - .25], [h, hw - .42]]);
  const belt = z => Math.min(p.belt + (flat ? 0 : .035 * clamp(-z / h, 0, 1) - .03 * clamp(z / h, 0, 1)), top(z) - .045);
  const wr0 = p.wr ?? hw * .655;
  const roofW = z => { const g = clamp((top(z) - belt(z) - .08) / (p.H - p.belt - .1), 0, 1); return lerp(wid(z) - .20, wr0 + (hw * .84 - wr0) * (flat ? 0 : (1 - g) * .9), sstep(0, .25, g)); };
  const drop = z => flat ? .09 : lerp(.022, .062, sstep(.05, .4, top(z) - belt(z)));
  return { truck: p.truck, h, end, top, wid, belt, roofW, edge: z => top(z) - drop(z), yb: p.yb ?? .20 };
}
// Matrículas: un rótulo común con los 30 signos y la banda azul; cada instancia elige los suyos en el sombreador (aPlate = número, letras en base 20).
const LETRAS = 'BCDFGHJKLMNPRSTVWXYZ'; let _rot = null, _nMat = 0; const _mats = new WeakMap();
function rotulo() {
  if (_rot) return _rot; const c = document.createElement('canvas'); c.width = 576; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#f1f1ec'; g.fillRect(0, 0, 576, 512); g.fillStyle = '#0d0d0f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  [...'0123456789' + LETRAS].forEach((k, i) => { g.save(); g.translate(i % 8 * 72 + 36, (i >> 3) * 128 + 106); g.font = 'bold 118px "DIN Alternate","Bahnschrift","Liberation Sans",Arial,sans-serif'; g.scale(Math.min(1, 60 / g.measureText(k).width), 1); g.fillText(k, 0, 0); g.restore(); });
  g.fillStyle = '#0f3aa6'; g.fillRect(6 * 72, 3 * 128, 144, 128); g.fillStyle = '#ffd92e'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.ellipse(7 * 72 + 36 + Math.cos(a) * 21, 3 * 128 + 42 + Math.sin(a) * 21, 4.5, 4.5, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; g.font = 'bold 50px Arial,sans-serif'; g.textAlign = 'center'; g.fillText('E', 7 * 72 + 36, 3 * 128 + 116);
  _rot = new THREE.CanvasTexture(c); _rot.colorSpace = THREE.SRGBColorSpace; _rot.anisotropy = 8; return _rot;
}
function matricula(c) { let m = _mats.get(c); if (!m) { const r = rng(7919 * ++_nMat + 13); m = [r.int(0, 9999), r.int(0, 10) * 400 + r.int(0, 19) * 20 + r.int(0, 19), r()]; _mats.set(c, m); } return m; }
// téxeles lisos al pie del atlas para faros, pilotos y accesorios con volumen: [color, emisión]
const MU = { plast: ['#26282b'], negro: ['#0c0d0f'], cromo: ['#b4b9be'], rojo: ['#a80f15', '#f00'], ambar: ['#d0730f', '#0f0'], faro: ['#e3e9ee', '#00f'], galv: ['#85898d'], blanco: ['#e6e7e5'], espejo: ['#121a22'], catad: ['#c81a1a'] }, KU = Object.keys(MU), U = {}; KU.forEach((k, i) => U[k] = [(110 + i * 48) / 2048, 14 / 2048]);
const SZ = 2048, SH = 700, TH = 700, FH = 648;
function atlas(p, sh, size, ego) {
  const mk = (size) => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / SZ, size / SZ); return [c, g]; };
  const [c, g] = mk(Math.max(size, 2048)), [ce, e] = mk(size); const { L, W, H } = p, h = L / 2, hw = W / 2; e.fillStyle = '#000'; e.fillRect(0, 0, SZ, SZ);
  const kx = SZ / (L + .1), ky = SH / (H + .05), kt = TH / (W + .1), fx = 1024 / (W + .1), fy = FH / (H + .05);
  const inS = (q, f) => { q.save(); q.beginPath(); q.rect(0, 0, SZ, SH); q.clip(); q.transform(kx, 0, 0, -ky, SZ / 2, SH); f(q); q.restore(); };
  const inT = (q, f) => { q.save(); q.beginPath(); q.rect(0, SH, SZ, TH); q.clip(); q.transform(kx, 0, 0, kt, SZ / 2, SH + TH / 2); f(q); q.restore(); };
  const inF = (q, back, f) => { q.save(); q.beginPath(); q.rect(back ? 1024 : 0, SH + TH, 1024, FH); q.clip(); q.transform(fx, 0, 0, -fy, (back ? 1024 : 0) + 512, SH + TH + FH); f(q); q.restore(); };
  const poly = (q, pts, col) => { q.beginPath(); pts.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); q.closePath(); q.fillStyle = col; q.fill(); };
  const line = (q, pts, w = .008, col = 'rgba(8,8,10,.9)') => { q.beginPath(); pts.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); q.strokeStyle = col; q.lineWidth = w; q.lineJoin = 'round'; q.stroke(); };
  const rr = (q, x, y, w, hh, r, col) => { q.beginPath(); q.roundRect(x, y, w, hh, r); q.fillStyle = col; q.fill(); };
  const GL = '#0b0f13', BK = '#0c0d0f', PL = '#26282b', zf = h - p.fo, zr = zf - p.wb;
  // --- lateral
  inS(g, q => {
    const zA = p.cowl - .02, zC = p.cargo ? p.doors[1] + .06 : p.truck ? 1.35 : p.bus ? -5.6 : p.rg + (p.tailY ? .30 : .26);
    const win = (a, b, m) => { const T = [], B = []; for (let z = a; z <= b; z += .02) { const t = sh.edge(z) - m, bb = sh.belt(z) + m * .8; if (t > bb) { T.push([z, t]); B.push([z, bb]); } } if (T.length > 2) poly(q, T.concat(B.reverse()), m > .035 ? GL : BK); };
    win(zC - .05, zA, .022); win(zC, zA - .06, .045);
    for (let k = 0; k < p.doors.length; k++) { // juntas de puertas y montantes
      const z = p.doors[k], last = k === p.doors.length - 1 && !p.cargo && !p.truck; const lo = sh.yb + .10;
      if (k) line(q, [[z + .015, sh.belt(z) + .03], [z - .05, sh.edge(z - .05) - .03]], .085, BK);
      line(q, last ? [[z - .02, sh.belt(z)], [z - .01, .78], [z + .12, .60], [z + .20, lo]] : [[z, sh.belt(z)], [z + .02, .7], [z + .01, lo]]);
      line(q, [[z + .010, sh.belt(z) - .02], [z + .030, .7], [z + .020, lo + .02]], .005, 'rgba(255,255,255,.42)');
      if (k) { rr(q, z + .055, sh.belt(z) - .142, .20, .058, .026, 'rgba(0,0,0,.42)'); rr(q, z + .06, sh.belt(z) - .118, .19, .022, .011, p.cls === 1 && p.tailY ? '#b4b9be' : 'rgba(255,255,255,.5)'); line(q, [[z + .06, sh.belt(z) - .122], [z + .25, sh.belt(z) - .122]], .006, 'rgba(0,0,0,.8)'); }
    }
    if (p.doors.length) line(q, [[p.doors[0], sh.yb + .10], [p.doors.at(-1) + (p.cargo ? 0 : .2), sh.yb + .10]]);
    // nervio lateral y sombra bajo la cintura
    if (!p.bus && !p.truck) { line(q, [[zf - .45, .74], [0, .765], [zr + .1, .80], [-h + .1, .84]], .014, 'rgba(0,0,0,.40)'); line(q, [[zf - .45, .755], [0, .78], [zr + .1, .815], [-h + .1, .855]], .010, 'rgba(255,255,255,.40)');
      const lo = sh.yb + .22; line(q, [[zf - .5, lo], [0, lo + .02], [zr + .5, lo + .03]], .02, 'rgba(0,0,0,.38)'); line(q, [[zf - .5, lo + .018], [0, lo + .038], [zr + .5, lo + .048]], .010, 'rgba(255,255,255,.38)');
      line(q, [[h - .50, p.noseY + .06], [h - .52, p.noseY - .10], [zf + p.r + .07, p.noseY - .16]], .007); line(q, [[-h + .34, p.cargo ? .9 : p.deckY - .24], [-h + .36, .66], [zr - p.r - .07, .62]], .007); // paragolpes con aletas
      if (p.tailY) { const T = []; for (let z = zC; z < zA - .05; z += .06) T.push([z, sh.belt(z) + .012]); line(q, T, .014, '#a9aeb3'); } }
    { const d = q.createLinearGradient(0, sh.yb, 0, sh.yb + .42); d.addColorStop(0, 'rgba(74,66,56,.55)'); d.addColorStop(1, 'rgba(74,66,56,.12)'); q.fillStyle = d; q.fillRect(-h, sh.yb, L, .42); } // polvo de los bajos
    if (p.cargo) { line(q, [[-.9, .4], [-.9, H - .2]]); line(q, [[.62, H - .95], [-2.4, H - .95]], .02, 'rgba(0,0,0,.35)'); rr(q, -2.55, .62, 3.2, .12, .02, PL); }
    if (p.bus) { for (let z = -4.6; z < 5.2; z += 1.42) { line(q, [[z, 1.25], [z, 2.9]], .06, BK); line(q, [[z + .06, 2.35], [z + 1.36, 2.35]], .02, '#2c3034'); line(q, [[z, .36], [z, 1.2]], .008); } line(q, [[-6, 1.02], [6, 1.02]], .13, 'rgba(240,240,238,.95)'); line(q, [[-6, .72], [6, .72]], .012, 'rgba(0,0,0,.5)');
      for (const a of [4.28, -1.5]) { rr(q, a, .40, 1.26, 2.36, .04, '#26282b'); for (const b of [.05, .65]) { rr(q, a + b, .46, .56, 2.24, .05, GL); line(q, [[a + b + (b < .3 ? .50 : .06), .95], [a + b + (b < .3 ? .50 : .06), 1.75]], .028, '#d9a514'); } }
      rr(q, -5.7, .5, 1.1, .42, .03, '#26282b'); for (let k = 0; k < 6; k++) line(q, [[-5.66, .55 + k * .064], [-4.64, .55 + k * .064]], .014, BK); }
    if (p.truck) { rr(q, 1.0, .50, .28, 2.3, .02, 'rgba(0,0,0,.35)'); rr(q, 2.02, .47, .62, .10, .02, PL); line(q, [[1.35, 1.52], [2.5, 1.52]], .016, 'rgba(0,0,0,.45)'); }
    const cl = p.clad ? .16 : .07; poly(q, [[-h, sh.yb - .1], [h, sh.yb - .1], [h, sh.yb + cl], [-h, sh.yb + cl]], PL); // talonera
    for (const z of [zf, zr]) { q.beginPath(); q.arc(z, p.r + .01, p.r + (p.clad ? .12 : .075), 0, 7); q.fillStyle = p.clad ? PL : 'rgba(10,10,12,.92)'; q.fill(); }
    rr(q, zr - .15, .78, .17, .16, .03, 'rgba(0,0,0,.0)'); if (p.cls === 1) { q.beginPath(); q.roundRect(zr - .30, .77, .17, .16, .035); q.strokeStyle = 'rgba(8,8,10,.8)'; q.lineWidth = .006; q.stroke(); }
  });
  // --- superior
  inT(g, q => {
    const glass = (a, b, m) => { const l = [], r = []; for (let z = a; z <= b + 1e-3; z += (b - a) / 20) { const w = sh.roofW(z) - m; l.push([z, w]); r.push([z, -w]); } return l.concat(r.reverse()); };
    const ws = p.wsTop + .03; if (!p.bus && !p.truck) { poly(q, glass(ws - .03, p.cowl + .02, .0), BK); poly(q, glass(ws, p.cowl - .05, .045), GL); } else poly(q, glass(ws, h, -.2), GL);
    if (!p.cargo && !p.bus && !p.truck) { poly(q, glass(p.rg + .02, p.roofEnd + .02, .06), GL); }
    if (p.cls === 1 || p.cargo) { // capó
      line(q, [[p.cowl + .06, -sh.roofW(p.cowl) + .02], [h - .24, -(p.W / 2 - .33)], [h - .17, 0], [h - .24, p.W / 2 - .33], [p.cowl + .06, sh.roofW(p.cowl) - .02]], .008);
      for (const s of [-1, 1]) { line(q, [[p.cowl + .1, s * .52], [h - .28, s * .33]], .022, 'rgba(0,0,0,.36)'); line(q, [[p.cowl + .1, s * .545], [h - .28, s * .35]], .016, 'rgba(255,255,255,.28)'); }
      for (const s of [-1, 1]) line(q, [[p.cowl + .02, s * .15 - .1], [p.cowl - .06, s * .15 + .42]], .016, '#050505');
      if (p.L > 4.2 && !p.cargo) for (const s of [-1, 1]) line(q, [[p.wsTop - .1, s * (sh.roofW(-.4) - .05)], [p.roofEnd, s * (sh.roofW(-.4) - .06)]], .012, 'rgba(0,0,0,.6)');
    }
  });
  // --- frontal
  inF(g, false, q => {
    const y = p.noseY; if (p.bus || p.truck) { rr(q, -hw + .1, p.belt - .1, W - .2, H - p.belt - .25, .1, GL); rr(q, -hw + .25, .75, W - .5, p.truck ? .7 : .2, .05, PL); for (const s of [-1, 1]) rr(q, s * (hw - .36) - .20, .66, .40, .30, .06, '#0c0d0f'); if (p.truck) { for (let k = 0; k < 7; k++) line(q, [[-hw + .3, .80 + k * .09], [hw - .3, .80 + k * .09]], .022, '#4a4e52'); rr(q, -.16, 1.22, .32, .12, .03, '#b4b9be'); line(q, [[-hw, .66], [hw, .66]], .012); } for (const s of [-.55, .35]) line(q, [[s, p.belt - .06], [s + .75, p.belt + .10]], .022, '#050505'); rr(q, -.9, H - .42, 1.8, .24, .03, '#111'); if (p.bus) { q.save(); q.translate(0, H - .37); q.scale(1, -1); q.fillStyle = '#ffb000'; q.font = 'bold .17px Arial'; q.textAlign = 'center'; q.fillText('93 PASSEIG', 0, 0); q.restore(); } }
    else {
      rr(q, -hw, sh.yb - .1, W, .16, .02, PL); // labio
      const xg = p.cargo ? .62 : .50; line(q, [[-hw + .1, y - .135], [hw - .1, y - .135]], .007); rr(q, -xg, y - .125, 2 * xg, .125, .035, '#a9aeb3'); rr(q, -xg + .012, y - .115, 2 * xg - .024, .105, .028, BK); for (let k = 0; k < 4; k++) line(q, [[-xg + .02, y - .098 + k * .024], [xg - .02, y - .098 + k * .024]], .006, '#4b5055'); for (let x = -xg + .06; x < xg; x += .06) line(q, [[x, y - .112], [x, y - .014]], .004, '#33373b');
      q.beginPath(); q.arc(0, y - .062, .052, 0, 7); q.fillStyle = '#c3c8cc'; q.fill(); q.beginPath(); q.arc(0, y - .062, .040, 0, 7); q.fillStyle = '#3a3e43'; q.fill(); rr(q, -.026, y - .069, .052, .014, .004, '#d5d9dc');
      poly(q, [[-hw + .40, y - .20], [hw - .40, y - .20], [hw - .48, sh.yb + .07], [-hw + .48, sh.yb + .07]], BK); for (let k = 0; k < 6; k++) line(q, [[-hw + .49, sh.yb + .09 + k * .032], [hw - .49, sh.yb + .09 + k * .032]], .007, '#34383c');
      for (const s of [-1, 1]) { rr(q, s * (hw - .34) - .055, sh.yb + .10, .11, .11, .03, BK); q.beginPath(); q.arc(s * (hw - .34), sh.yb + .155, .040, 0, 7); q.fillStyle = '#8f979e'; q.fill(); q.beginPath(); q.arc(s * (hw - .34), sh.yb + .155, .026, 0, 7); q.fillStyle = '#e3e9ee'; q.fill(); }
    }
  });
  // --- trasera
  inF(g, true, q => {
    const y = p.cargo ? 1.1 : p.bus ? 1.0 : p.truck ? .9 : p.deckY - .10;
    if (p.cargo) { rr(q, -hw + .22, 1.45, hw - .26, .55, .05, GL); rr(q, .04, 1.45, hw - .26, .55, .05, GL); line(q, [[0, .4], [0, 2.25]], .014); line(q, [[-hw + .2, .5], [-hw + .2, 2.2], [hw - .2, 2.2], [hw - .2, .5]]); rr(q, .05, 1.12, .20, .06, .02, BK); } else if (p.bus) { rr(q, -hw + .3, 1.9, W - .6, .8, .08, GL); rr(q, -.30, 2.42, .6, .22, .02, '#050505'); q.save(); q.translate(0, 2.47); q.scale(1, -1); q.fillStyle = '#ffb000'; q.font = 'bold .17px Arial'; q.textAlign = 'center'; q.fillText('93', 0, 0); q.restore(); rr(q, -hw + .42, .92, W - .84, .72, .04, 'rgba(0,0,0,.45)'); for (let k = 0; k < 9; k++) line(q, [[-hw + .5, 1.0 + k * .07], [hw - .5, 1.0 + k * .07]], .024, '#15171a'); line(q, [[-hw + .1, 1.78], [hw - .1, 1.78]], .01); line(q, [[-hw + .1, .84], [hw - .1, .84]], .01); } else if (!p.tailY && !p.truck) { const a = p.deckY + .035, b = H - .13; poly(q, [[-hw * .80, a - .02], [hw * .80, a - .02], [hw * .66, b + .03], [-hw * .66, b + .03]], BK); poly(q, [[-hw * .76, a + .01], [hw * .76, a + .01], [hw * .62, b], [-hw * .62, b]], GL); line(q, [[-.02, a + .03], [.38, a + .07]], .018, '#050505'); }
    rr(q, -hw, sh.yb - .1, W, p.clad ? .34 : .24, .03, PL); rr(q, -.42, sh.yb - .02, .84, .05, .02, '#3a3d41'); if (p.cls === 1) { rr(q, -hw + .34, sh.yb + .02, .13, .055, .025, '#9da2a7'); rr(q, -hw + .35, sh.yb + .03, .11, .035, .017, '#060606'); }
    if (!p.cargo && !p.bus) { line(q, [[-hw + .26, p.deckY - .04], [-hw + .30, .55], [hw - .30, .55], [hw - .26, p.deckY - .04]]); rr(q, -.30, y - .20, .60, .165, .03, 'rgba(0,0,0,.45)'); line(q, [[-.28, y - .035], [.28, y - .035]], .016, '#b4b9be'); q.beginPath(); q.arc(0, y + .012, .036, 0, 7); q.fillStyle = '#c3c8cc'; q.fill(); }
    if (p.cls === 1) for (const s of [-1, 1]) rr(q, s * (hw - .30) - .09, .36, .18, .035, .01, '#c01a1a');
  });
  inF(e, true, q => { if (p.cls === 1 && !p.tailY) rr(q, -.16, H - .115, .32, .018, .005, '#f00'); });
  if (p.truck) { // el hueco del atlas tras la cabina lleva el lateral y las puertas del semirremolque
    const x1 = SZ / 2 + .68 * kx, y1 = SH + TH; g.clearRect(0, 0, x1 + 14, SH); g.clearRect(1024, y1, 1024, FH - 42);
    const caja = (x, y, w, a, m) => { g.fillStyle = '#e6e7e5'; g.fillRect(x, y, w, a); const d = g.createLinearGradient(0, y, 0, y + a); d.addColorStop(0, 'rgba(70,64,56,0)'); d.addColorStop(.7, 'rgba(70,64,56,.05)'); d.addColorStop(1, 'rgba(70,64,56,.34)'); g.fillStyle = d; g.fillRect(x, y, w, a); g.fillStyle = '#9a9ea2'; g.fillRect(x, y, w, m); g.fillRect(x, y + a - m, w, m); };
    caja(0, 0, x1 + 12, SH, 20); const w = x1; for (let i = 1; i < 18; i++) { g.fillStyle = 'rgba(60,62,66,.28)'; g.fillRect(i * w / 18, 20, 2, SH - 40); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(i * w / 18 + 2, 20, 1.5, SH - 40); }
    g.fillStyle = '#17508f'; g.beginPath(); g.moveTo(0, 470); g.lineTo(w * .62, 470); g.lineTo(w * .55, 560); g.lineTo(0, 560); g.fill(); g.fillStyle = '#e2571d'; g.beginPath(); g.moveTo(w * .635, 470); g.lineTo(w * .68, 470); g.lineTo(w * .61, 560); g.lineTo(w * .565, 560); g.fill();
    g.save(); g.translate(w * .47, 380); g.scale(.45, 1); g.fillStyle = '#17508f'; g.font = 'italic bold 190px Arial'; g.textAlign = 'center'; g.fillText('TRANSLEVANT', 0, 0); g.restore(); for (let x = 6; x < w; x += 62) { g.fillStyle = '#f0c419'; g.fillRect(x, SH - 44, 46, 13); }
    const X = x => 1024 + (x + 1.27) / 2.54 * 1024, Y = y => y1 + (3.825 - y) / 2.75 * (FH - 44); caja(1024, y1, 1024, FH - 42, 26); g.fillStyle = '#9a9ea2'; g.fillRect(1024, y1, 30, FH - 42); g.fillRect(2018, y1, 30, FH - 42); g.fillStyle = '#1b1d1f'; g.fillRect(X(0) - 4, y1 + 26, 8, FH - 94);
    for (const s of [-1, 1]) { for (const u of [.32, .88]) { const x = X(s * u); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 2, y1 + 12, 13, FH - 66); g.fillStyle = '#74797e'; g.fillRect(x - 6, y1 + 12, 12, FH - 66); g.fillStyle = '#3a3e42'; for (const v of [1.25, 2.0, 2.9, 3.65]) g.fillRect(x - 13, Y(v), 26, 13); g.fillRect(x - 6, Y(1.62), s * 78, 11); } g.fillStyle = '#5e6367'; for (const v of [1.4, 2.1, 2.8, 3.5]) g.fillRect(X(s * 1.21) - 20, Y(v), 40, 16); }
    for (let i = 0; i < 9; i++) { g.fillStyle = '#c81a1a'; for (const x of [1056, 1998]) g.fillRect(x, y1 + 34 + i * 61, 13, 44); } for (let x = 1064; x < 1990; x += 62) { g.fillStyle = '#c81a1a'; g.fillRect(x, y1 + 30, 46, 11); g.fillRect(x, y1 + FH - 84, 46, 11); }
  }
  KU.forEach((k, i) => { const x = 90 + i * 48; g.fillStyle = MU[k][0]; g.fillRect(x, SZ - 34, 44, 34); e.fillStyle = MU[k][1] || '#000'; e.fillRect(x, SZ - 34, 44, 34); });
  g.fillStyle = '#121315'; g.fillRect(SZ - 60, SZ - 60, 60, 60); // téxel negro para accesorios
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const te = new THREE.CanvasTexture(ce); for (const q of [t, te]) { q.generateMipmaps = true; q.minFilter = THREE.LinearMipmapLinearFilter; }
  const map = { side: (z, y) => [(z + (L + .1) / 2) / (L + .1), 1 - (SH - y * ky) / SZ], top: (z, x) => [(z + (L + .1) / 2) / (L + .1), 1 - (SH + TH / 2 + x * kt) / SZ], front: (x, y, b) => [((b ? 1536 : 512) + x * fx) / SZ, 1 - (SZ - y * fy) / SZ] };
  return { t, te, map };
}
function bodyGeo(p, sh, map, hi) {
  const zs = [], nz = hi === 1 || hi === true ? 120 : hi === 'bajo' ? 24 : 52; const { end, h } = sh; for (let i = 0; i <= nz; i++) { const t = i / nz; zs.push(lerp(end, h, .5 - .5 * Math.cos(Math.PI * t) * lerp(1, .82, 0))); }
  const J = hi === true ? 44 : hi === 'bajo' ? 11 : 22, pos = [], idx = []; const sect = z => {
    const w = sh.wid(z), b = sh.belt(z), e = sh.edge(z), T = sh.top(z), wr = sh.roofW(z), yb = sh.yb + (z > h - .4 ? .05 * (z - h + .4) / .4 : 0) + (z < end + .5 ? .10 * (end + .5 - z) / .5 : 0), g = sstep(.05, .35, e - b);
    const P = [[w - .10, yb], [w - .025, yb + .07], [w - .004, lerp(yb, b, .32)], [w, lerp(yb, b, .60)], [w - .014, b - .055], [lerp(w - .07, w - .058, g), b - .006], [lerp(w - .085, w - .072, g), b + .012 * g + .002], [lerp(wr + .06, wr + .035, g), e - .05 * g], [wr, lerp(e, e + .012, g)], [wr * .82, lerp(e, T, .55)], [wr * .45, T - .004], [0, T]];
    const out = []; let L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + 1); const m = P.length - 1;
    for (let j = 0; j <= J; j++) { const u = j / J * m, i = Math.min(m - 1, Math.floor(u)), t = u - i, a = P[Math.max(0, i - 1)], q = P[i], r = P[i + 1], s = P[Math.min(m, i + 2)], f = k => { const m0 = (r[k] - a[k]) * .28, m1 = (s[k] - q[k]) * .28, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * q[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * r[k] + (t3 - t2) * m1; }; out.push([f(0), f(1)]); } return out;
  };
  const row = 2 * J + 1; for (const z of zs) { const S = sect(z); for (let j = 0; j <= J; j++) pos.push(S[j][0], S[j][1], z); for (let j = J - 1; j >= 0; j--) pos.push(-S[j][0], S[j][1], z); }
  for (let i = 0; i < nz; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j, b = a + 1, c = a + row, d = c + 1; idx.push(a, b, c, b, d, c); }
  const capA = pos.length / 3; { let y = 0; for (let j = 0; j < row; j++) y += pos[j * 3 + 1]; pos.push(0, y / row, end); y = 0; for (let j = 0; j < row; j++) y += pos[(nz * row + j) * 3 + 1]; pos.push(0, y / row, h + .015); }
  for (let j = 0; j < row - 1; j++) { idx.push(capA, j + 1, j); idx.push(capA + 1, nz * row + j, nz * row + j + 1); } idx.push(capA, 0, row - 1, capA + 1, nz * row + row - 1, nz * row);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g = g.toNonIndexed(); const P = g.attributes.position, uvs = new Float32Array(P.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), cy = (A.y + B.y + C.y) / 3, cz = (A.z + B.z + C.z) / 3, cx = Math.abs(A.x + B.x + C.x) / 3;
    let k = 'side'; const zoneTop = cx < sh.roofW(cz) + .012 && cy > sh.belt(cz) + .0; if (n.z < -.70) k = 'rear'; else if (n.z > .72 && cz > h - .35) k = 'front'; else if (zoneTop || n.y > .75) k = 'top';
    if (sh.truck && k === 'rear') { uvs.fill(PAINT[0], i * 2, i * 2 + 6); continue; }
    [A, B, C].forEach((v, o) => { const q = k === 'side' ? map.side(v.z, v.y) : k === 'top' ? map.top(v.z, v.x) : map.front(k === 'rear' ? -v.x : v.x, v.y, k === 'rear'); uvs[(i + o) * 2] = q[0]; uvs[(i + o) * 2 + 1] = q[1]; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); return g;
}
const PAINT = [.002, .002], DARK = [1 - 25 / SZ, 25 / SZ];
function part(geo, x, y, z, u, rx = 0, ry = 0, rz = 0) { let g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = u[0]; a[i * 2 + 1] = u[1]; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; }
const box = (w, h, d, s = 1) => new THREE.BoxGeometry(w, h, d, s, s, s);
function egg(w, h, d, a = 14, b = 10) { const g = new THREE.SphereGeometry(.5, a, b); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, .55) / 2; P.setXYZ(i, f(P.getX(i)) * w, f(P.getY(i)) * h, f(P.getZ(i)) * d); } g.computeVertexNormals(); return g; }
// placa de matrícula: uv.x + 2 la distingue del resto en el sombreador
function placa(y, z, atras) { const g = new THREE.PlaneGeometry(.52, .11).toNonIndexed(); if (atras) g.rotateY(Math.PI); g.translate(0, y, z); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) + 2); return g; }
function remolque(p) { // caja del semirremolque con lateral y puertas del atlas
  const g = box(2.52, 2.75, 12.6).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, u = g.attributes.uv, um = (SZ / 2 + .68 * SZ / (p.L + .1)) / SZ; for (let i = 0; i < P.count; i++) { const x = P.getX(i), v = P.getY(i) / 2.75 + .5, z = P.getZ(i) / 12.6 + .5; if (Math.abs(N.getX(i)) > .5) u.setXY(i, (N.getX(i) > 0 ? 1 - z : z) * um + .001, 1 - (SH - 2 - v * (SH - 4)) / SZ); else if (N.getZ(i) < -.5) u.setXY(i, .5 + (.5 - x / 2.52) * .498 + .001, (44 + v * (FH - 46)) / SZ); else u.setXY(i, ...U.blanco); } g.translate(0, 2.45, -6.05); return g;
}
function wheelGeo(r, w, hi, steel) {
  const parts = [], col = (g, c, m) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); const k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const seg = hi === 'bajo' ? 9 : hi ? 48 : 20, rr = r * .665, tw = w / 2; const lathe = pts => { const g = new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), seg); g.rotateZ(-Math.PI / 2); return g; };
  col(lathe([[rr, -tw], [r - .03, -tw - .004], [r - .008, -tw + .02], [r, -tw + .045], [r, tw - .045], [r - .008, tw - .02], [r - .03, tw + .004], [rr, tw]]), '#121212');
  col(lathe([[rr * .93, tw - .05], [rr * .97, tw - .006], [rr + .004, tw + .002], [rr, tw - .02]]), steel ? '#777' : '#b9bdc2');
  col(lathe([[rr * .93, tw - .05], [rr * .9, 0], [0, -.02]]), '#1b1c1e');
  { const d = new THREE.CylinderGeometry(rr * .70, rr * .70, .02, seg); d.rotateZ(Math.PI / 2); d.translate(tw - .085, 0, 0); col(d, '#6e6e70'); }
  if (steel) { // disco de acero con ventanas y tuercas
    col(lathe([[rr * .92, tw - .055], [rr * .72, tw - .075], [rr * .50, tw - .02], [rr * .34, tw - .012], [rr * .30, tw + .02], [0, tw + .03]]), '#8f9397'); if (hi !== 'bajo') for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, s = new THREE.CircleGeometry(rr * .085, 7); s.rotateY(Math.PI / 2); s.translate(tw - .045, rr * .72, 0); s.rotateX(a); col(s, '#0b0b0c'); const t = new THREE.CircleGeometry(.018, 5); t.rotateY(Math.PI / 2); t.translate(tw - .008, rr * .42, 0); s.rotateX(0); t.rotateX(a + .39); col(t, '#3d4043'); }
  } else { const ns = hi === 'bajo' ? 5 : 10; for (let k = 0; k < ns; k++) { const pair = ns > 5 ? (k % 2 ? .17 : -.17) : 0, a = Math.floor(ns > 5 ? k / 2 : k) * Math.PI * 2 / 5, s = box(.03, rr * .80, ns > 5 ? .034 : .085); { const P = s.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) < 0) { P.setX(i, P.getX(i) + .014); P.setZ(i, P.getZ(i) * .8); } } s.translate(0, rr * .54, 0); s.rotateX(a + pair); s.translate(tw - .034, 0, 0); col(s, k % 2 ? '#b4b8bc' : '#c6cace'); }
    const c = new THREE.CylinderGeometry(rr * .17, rr * .24, .05, hi === 'bajo' ? 7 : 12); c.rotateZ(-Math.PI / 2); c.translate(tw - .024, 0, 0); col(c, '#8b8f94'); }
  const g = mergeGeometries(parts); return g;
}
export class Fleet { // un tipo de coche, con instancias
  constructor(kind, max, { ego = false, size = 1024, bajo = null } = {}) {
    const p = this.p = SPECS[kind]; this.kind = kind; this.max = max; const sh = shape(p), at = bajo ? bajo.at : atlas(p, sh, size, ego); this.at = at; const hi = bajo ? 'bajo' : ego, h = p.L / 2, hw = p.W / 2;
    const zf = h - p.fo, zr = zf - p.wb; this.zf = zf; this.zr = zr; const G = [bodyGeo(p, sh, at.map, hi)];
    const alt = p.truck ? 1.1 : sh.belt(0) - (p.cargo ? .30 : .12); G.push(part(box(p.W - .64, alt - sh.yb, (h - sh.end) - .7), 0, (sh.yb + alt) / 2 + .02, (h + sh.end) / 2, DARK));
    const lo = hi === 'bajo', eg = (w, h, d) => lo ? egg(w, h, d, 7, 5) : egg(w, h, d);
    if (p.cls === 1 || p.cargo) for (const s of [-1, 1]) { const mz = p.cowl - (p.cargo ? .28 : .36), my = sh.belt(mz) + .085, mx = s * (sh.wid(mz) + .075), k = p.cargo ? 1.6 : 1; G.push(part(eg(.20, .135 * k, .115), mx, my + (k - 1) * .06, mz, p.cargo ? U.plast : PAINT)); G.push(part(eg(.17, .11 * k, .02), mx, my + (k - 1) * .06, mz - .053, U.espejo)); if (!lo) { G.push(part(box(.10, .03, .06), mx - s * .10, my - .05, mz + .01, U.negro)); G.push(part(box(.11, .012, .012), mx + s * .025, my + .02, mz + .056, U.ambar)); } }
    if (p.cls === 1) { G.push(part(eg(.03, .05, .16), 0, sh.top(p.roofEnd + .30) + .012, p.roofEnd + .30, PAINT)); if (!p.tailY) G.push(part(eg(sh.roofW(p.roofEnd) * 2 - .02, .028, .22), 0, p.H - .092, p.roofEnd - .07, PAINT)); }
    if (p.cargo) for (const s of [-1, 1]) { const x = s * (hw - .115); G.push(part(box(.13, .52, .05), x, 1.16, -h - .012, U.negro)); G.push(part(eg(.11, .23, .06), x, 1.29, -h - .034, U.rojo)); G.push(part(eg(.11, .11, .06), x, 1.11, -h - .034, U.ambar)); G.push(part(eg(.11, .09, .05), x, .98, -h - .034, U.blanco)); }
    if (p.bus || p.truck) for (const s of [-1, 1]) { G.push(part(eg(.30, .17, .12), s * (hw - .37), .84, h - .01, U.faro)); G.push(part(eg(.30, .06, .08), s * (hw - .37), .71, h, U.ambar)); G.push(part(box(.05, .05, .34), s * (hw - .02), p.bus ? 2.72 : 2.62, h - .12, U.negro)); G.push(part(eg(.24, p.bus ? .42 : .74, .13), s * (hw + (p.bus ? .10 : .14)), p.bus ? 2.42 : 2.2, h - (p.bus ? -.02 : .30), U.plast)); G.push(part(box(.19, p.bus ? .34 : .62, .01), s * (hw + (p.bus ? .10 : .14)), p.bus ? 2.42 : 2.2, h - (p.bus ? -.02 : .30) - .066, U.espejo)); }
    if (p.bus) { G.push(part(box(1.7, .14, 2.6), 0, p.H - .075, -1.6, U.blanco)); for (const s of [-1, 1]) { const x = s * (hw - .17); G.push(part(box(.20, .66, .03), x, 1.34, -h - .008, U.negro)); G.push(part(eg(.17, .24, .07), x, 1.52, -h - .024, U.rojo)); G.push(part(eg(.17, .17, .07), x, 1.30, -h - .024, U.ambar)); G.push(part(eg(.17, .13, .07), x, 1.13, -h - .024, U.blanco)); G.push(part(box(.16, .05, .02), x, .52, -h - .008, U.catad)); } }
    if (p.truck) { // semirremolque: puertas, bastidor, barra antiempotramiento con pilotos, faldones y defensas laterales
      const zt = -12.35; G.push(remolque(p)); G.push(part(box(1.0, .30, 13.2), 0, .92, -5.4, U.plast)); G.push(part(box(2.46, .13, .10), 0, .60, zt + .10, U.galv)); G.push(part(box(2.46, .17, .06), 0, .985, zt + .04, U.plast)); G.push(part(box(.6, .5, 1.0), .85, .78, -1.0, U.galv)); G.push(part(box(.6, .5, 1.0), -.85, .78, -1.0, U.galv));
      for (const s of [-1, 1]) { G.push(part(box(.08, .42, .08), s * .55, .8, zt + .12, U.plast)); G.push(part(box(.50, .17, .06), s * .97, .83, zt + .05, U.negro)); G.push(part(eg(.20, .14, .06), s * 1.09, .83, zt + .012, U.rojo)); G.push(part(eg(.13, .14, .06), s * .915, .83, zt + .012, U.ambar)); G.push(part(eg(.08, .12, .05), s * .80, .83, zt + .012, U.blanco)); G.push(part(box(.36, .48, .02), s * 1.02, .52, -11.45, U.negro)); for (const y of [.62, .86]) G.push(part(box(.04, .12, 4.0), s * 1.22, y, -5.3, U.galv)); for (const z of [-7.1, -5.3, -3.5]) G.push(part(box(.05, .5, .07), s * 1.19, .82, z, U.plast)); }
      if (!lo) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) G.push(part(box(.02, .05, .09), s * 1.265, 1.10, -1.2 - k * 2.6, U.ambar)); }
    if (!ego) { const c1 = p.cls === 1; G.push(placa(p.bus ? .52 : p.truck ? .60 : p.noseY - .265, h + .022, false)); G.push(placa(c1 ? p.deckY - .235 : p.truck ? .60 : p.bus ? .68 : .72, (p.truck ? -12.30 : -h) - (c1 ? -.002 : .012), true)); }
    if (ego) { // equipo de visión: cámara delantera tras el retrovisor y cámara trasera sobre la matrícula
      const cz = p.wsTop + .17, cy = sh.top(cz) + .012, a = Math.atan2(sh.top(cz + .1) - sh.top(cz - .1), .2);
      G.push(part(box(.155, .022, .078), 0, cy, cz, DARK, -a)); for (const x of [-.045, .045]) G.push(part(new THREE.CylinderGeometry(.013, .013, .02, 16), x, cy + .014, cz + .004, [.5, .985], -a)); G.push(part(egg(.06, .035, .035), 0, p.deckY - .125, -h - .004, DARK));
    }
    const geo = this.geo = mergeGeometries(G); const plate = this.plate = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); plate.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aPlate', plate); const paint = this.paint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(.5), 3), state = this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    paint.setUsage(THREE.DynamicDrawUsage); state.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aPaint', paint); geo.setAttribute('aState', state);
    const m = ego ? new THREE.MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .04 }) : new THREE.MeshStandardNodeMaterial(); const tx = texture(at.t, uv()), em = texture(at.te, uv()), st = attribute('aState', 'vec4'), pg = positionGeometry;
    const cover0 = smoothstep(.15, .85, tx.a), blink = mix(st.z, st.y, step(0, pg.x)); // x>0 = izquierda del coche
    let col = mix(attribute('aPaint', 'vec3'), tx.rgb, cover0), rough = mix(float(ego ? .34 : .28), smoothstep(.0, .035, tx.b).mul(.5).add(.07), cover0), metal = mix(float(ego ? .45 : .25), float(0), cover0); const luz = tmax(em.r, tmax(em.g, em.b)); rough = mix(rough, float(.1), luz);
    let eR = em.r, eA = em.g, eF = em.b;
    if (p.cls === 1 || p.cargo) { // ópticas definidas en 3D sobre la chapa: contorno continuo entre caras, cerco oscuro, proyectores y guía de luz
      const ax = abs(pg.x), t = float(h).sub(pg.z), aa = float(.003), yc = t.mul(.33).add(p.noseY - .062), al = float(.058).mul(sqrt(clamp01(float(1).sub(t.div(.52))))), dF = tmax(abs(pg.y.sub(yc)).sub(al), float(hw - .56).sub(ax)), mF = smoothstep(aa, aa.negate(), dF).mul(step(t, .52));
      const foco = (tt, xx, r) => length(pg.sub(vec3(0)).mul(vec3(0, 1, 1)).add(vec3(ax, 0, 0)).sub(vec3(xx, p.noseY - .058 + tt * .33, h - tt))).div(r), f1 = foco(.05, p.cargo ? hw - .19 : hw - .29, .056), f2 = foco(.19, p.cargo ? hw - .06 : hw - .14, .052), fm = f1.min(f2), nuc = smoothstep(.62, .50, fm), aro = smoothstep(1.02, .92, fm).mul(smoothstep(.66, .78, fm)), guia = smoothstep(.007, .003, abs(pg.y.sub(yc).add(al).sub(.017))).mul(mF), inter = smoothstep(.30, .33, t).mul(smoothstep(-.012, -.016, dF)), borde = smoothstep(-.012, -.006, dF);
      let cF = mix(vec3(.028, .032, .038), vec3(.62, .66, .70), aro); cF = mix(cF, vec3(.80, .86, .92), nuc); cF = mix(cF, vec3(.60, .24, .04), inter); cF = mix(cF, vec3(.85, .9, .95), guia); cF = mix(cF, vec3(.012), borde); col = mix(col, cF, mF); rough = mix(rough, float(.06), mF); metal = mix(metal, aro.mul(.7), mF); eF = eF.add(mF.mul(nuc.add(guia.mul(.5)))); eA = eA.add(mF.mul(inter));
      if (!p.cargo) { const alto = p.clad || p.kindAlto, tr = pg.z.add(h), LR = alto ? .30 : .42, y0 = p.deckY - (alto ? .20 : .165), ar = float(alto ? .095 : .062).mul(sqrt(clamp01(float(1).sub(tr.div(LR))))), xi = hw - (alto ? .37 : .50), dR = tmax(abs(pg.y.sub(y0).sub(tr.mul(.06))).sub(ar), float(xi).sub(ax)), mR = smoothstep(aa, aa.negate(), dR).mul(step(tr, LR)), v = pg.y.sub(y0).sub(tr.mul(.06)).div(ar.add(1e-4)), am = smoothstep(-.22, -.30, v), bl = am.mul(smoothstep(xi + .13, xi + .12, ax)), led = smoothstep(.16, .08, abs(v.sub(.38))).add(smoothstep(.10, .04, abs(v.add(.10)))), bR = smoothstep(-.010, -.004, dR);
        let cR = mix(vec3(.20, .006, .010), vec3(.62, .02, .025), led.min(1)); cR = mix(cR, vec3(.52, .13, .02), am); cR = mix(cR, vec3(.72, .72, .72), bl); cR = mix(cR, vec3(.02, .004, .005), bR); col = mix(col, cR, mR); rough = mix(rough, float(.07), mR); metal = mix(metal, float(0), mR); eR = eR.add(mR.mul(led.min(1).mul(.8).add(.2)).mul(float(1).sub(am)).mul(float(1).sub(bR))); eA = eA.add(mR.mul(am).mul(float(1).sub(bl))); } }
    if (!ego) { // matrícula propia de cada vehículo
      const n = varying(attribute('aPlate', 'vec2')), w = uv(), esP = step(1.5, w.x), pu = w.x.sub(2), tt = pu.sub(.112).div(.872).mul(7.5), ls = step(4.25, tt), tc = clamp01(tt.sub(ls.mul(.5)).div(7)).mul(6.999), i = floor(tc), num = floor(n.x.add(.5)), let3 = floor(n.y.add(.5));
      const dg = (b, k) => mod(floor(b.div(k).add(1e-4)), k === 0 ? 1 : 10), lt = k => mod(floor(let3.div(k).add(1e-4)), 20).add(10); const sg = select(i.lessThan(.5), dg(num, 1000), select(i.lessThan(1.5), dg(num, 100), select(i.lessThan(2.5), dg(num, 10), select(i.lessThan(3.5), dg(num, 1), select(i.lessThan(4.5), lt(400), select(i.lessThan(5.5), lt(20), lt(1)))))));
      const banda = step(pu, .088), hueco = step(4, tt).mul(step(tt, 4.5)), cel = floor(select(banda.greaterThan(.5), float(31), sg).add(.5)), cx = select(banda.greaterThan(.5), pu.div(.088), fract(tc)), uvG = vec2(mod(cel, 8).add(cx).div(8), float(1).sub(floor(cel.div(8).add(1e-3)).add(1).sub(w.y).div(4))), gx = vec2(1 / 8 * 7.5 / .872, 1 / 4), gl = texture(rotulo(), uvG).grad(dFdx(w).mul(gx), dFdy(w).mul(gx)).rgb;
      const fuera = tmax(hueco, tmax(step(tt, 0), step(7.5, tt))).mul(float(1).sub(banda)), marco = tmax(step(.494, abs(pu.sub(.5))), step(.465, abs(w.y.sub(.5)))); const cP = mix(mix(gl, vec3(.87, .87, .83), fuera), vec3(.02), marco); col = mix(col, cP, esP); rough = mix(rough, float(.42), esP); metal = mix(metal, float(0), esP); eR = eR.mul(float(1).sub(esP)); eA = eA.mul(float(1).sub(esP)); eF = eF.mul(float(1).sub(esP)); }
    m.colorNode = col; m.roughnessNode = rough; m.metalnessNode = metal;
    m.emissiveNode = vec3(1, .03, .02).mul(eR).mul(st.x.mul(5).add(st.w.mul(.7))).add(vec3(1, .42, .02).mul(eA).mul(blink).mul(6)).add(vec3(1, .97, .9).mul(eF).mul(st.w.mul(4).add(.12)));
    const y = pg.y.sub(p.r + .01), arch = p.r + (p.clad ? .065 : .045), d = zc => length(vec2(pg.z.sub(zc), y)); m.opacityNode = tmax(step(arch, d(zf).min(d(zr))), step(abs(pg.x), hw - .31)); m.alphaTest = .5;
    this.body = new THREE.InstancedMesh(geo, m, max); this.body.castShadow = this.body.receiveShadow = true;
    const axles = p.truck ? [zf, zr - .3, -8.2, -9.5, -10.8] : [zf, zr]; this.axles = axles; const tw = p.cls === 2 && !p.cargo ? .3 : .205; this.wx = hw - tw / 2 - .035;
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 }); this.wheels = new THREE.InstancedMesh(wheelGeo(p.r, tw, hi, p.cls === 2), wm, max * axles.length * 2); this.wheels.castShadow = true;
    for (const q of [this.body, this.wheels]) { q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } this.count(0);
  }
  count(n) { this.n = n; this.body.count = n; this.wheels.count = n * this.axles.length * 2; this.body.visible = this.wheels.visible = n > 0; }
  addTo(s) { s.add(this.body, this.wheels); return this; }
  // la matrícula va unida al objeto Color del vehículo (o a clave, si se pasa): no cambia al moverse de instancia ni de nivel de detalle
  setColor(i, c, clave = c) { const m = matricula(clave); if (this.p.truck) c = CABINAS[Math.floor(m[2] * CABINAS.length)]; this.paint.setXYZ(i, c.r, c.g, c.b); this.plate.setXY(i, m[0], m[1]); this.paint.needsUpdate = this.plate.needsUpdate = true; }
  set(i, mat, roll, steer, brake, l, r, head, susp) {
    this.body.setMatrixAt(i, susp ? _m2.multiplyMatrices(mat, susp) : mat); this.state.setXYZW(i, brake, l, r, head); let k = i * this.axles.length * 2;
    for (let a = 0; a < this.axles.length; a++) for (const s of [1, -1]) { _e.set(s > 0 ? roll : -roll, (a ? 0 : steer) + (s > 0 ? 0 : Math.PI), 0, 'YXZ'); _m.makeRotationFromEuler(_e).setPosition(s * this.wx, this.p.r, this.axles[a]); _m.premultiply(mat); this.wheels.setMatrixAt(k++, _m); }
  }
  commit() { if (!this.n) return; const r = this.axles.length * 2; for (const [a, k] of [[this.body.instanceMatrix, 16], [this.wheels.instanceMatrix, 16 * r], [this.state, 4], [this.paint, 3], [this.plate, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } } // solo lo que se usa
}
const clamp01 = x => x.clamp(0, 1), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler();
const CABINAS = ['#e4e5e4', '#e4e5e4', '#8e1a1c', '#1c3f74', '#5a5f64', '#d9dad8', '#235a3c'].map(k => new THREE.Color(k));
// colores habituales del parque español
export const PAINTS = [['#e9eaea', 30], ['#1a1b1e', 14], ['#8b9095', 18], ['#54585d', 12], ['#a01c1f', 7], ['#1d3557', 8], ['#6c93b5', 4], ['#c9c2b2', 3], ['#2f4a3a', 2], ['#c8641c', 2]];
export function randomPaint(r) { let t = r() * 100; for (const [c, w] of PAINTS) if ((t -= w) < 0) return new THREE.Color(c); return new THREE.Color('#e9eaea'); }
