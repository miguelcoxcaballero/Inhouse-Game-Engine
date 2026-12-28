// Modelos de coche procedurales: carrocería por secciones + atlas de proyección lateral/superior/frontal/trasera.
import * as THREE from 'three';
import { attribute, texture, uv, positionGeometry, mix, vec3, float, step, abs, max as tmax, length, vec2, smoothstep } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, curve, sstep, rng } from './util.js';

export const SPECS = {
  // L largo, W ancho, H alto, wb batalla, fo voladizo delantero, r rueda; cowl/wsTop/roofEnd/rg = perfil del habitáculo (z desde el centro)
  compacto: { L: 4.36, W: 1.81, H: 1.447, wb: 2.67, fo: .92, r: .325, cowl: 1.02, wsTop: .24, roofEnd: -1.72, rg: -2.06, deckY: .97, hoodY: .93, noseY: .70, belt: .93, doors: [.80, -.22, -1.12], cls: 1 },
  utilitario: { L: 3.95, W: 1.73, H: 1.47, wb: 2.52, fo: .80, r: .30, cowl: 1.03, wsTop: .30, roofEnd: -1.60, rg: -1.88, deckY: .98, hoodY: .96, noseY: .74, belt: .95, doors: [.80, -.20, -1.0], cls: 1 },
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
  return { h, end, top, wid, belt, roofW, edge: z => top(z) - drop(z), yb: p.yb ?? .20 };
}
const SZ = 2048, SH = 700, TH = 700, FH = 648;
function atlas(p, sh, size, ego) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / SZ, size / SZ); return [c, g]; };
  const [c, g] = mk(), [ce, e] = mk(); const { L, W, H } = p, h = L / 2, hw = W / 2; e.fillStyle = '#000'; e.fillRect(0, 0, SZ, SZ);
  const kx = SZ / (L + .1), ky = SH / (H + .05), kt = TH / (W + .1), fx = 1024 / (W + .1), fy = FH / (H + .05);
  const inS = (q, f) => { q.save(); q.beginPath(); q.rect(0, 0, SZ, SH); q.clip(); q.transform(kx, 0, 0, -ky, SZ / 2, SH); f(q); q.restore(); };
  const inT = (q, f) => { q.save(); q.beginPath(); q.rect(0, SH, SZ, TH); q.clip(); q.transform(kx, 0, 0, kt, SZ / 2, SH + TH / 2); f(q); q.restore(); };
  const inF = (q, back, f) => { q.save(); q.beginPath(); q.rect(back ? 1024 : 0, SH + TH, 1024, FH); q.clip(); q.transform(fx, 0, 0, -fy, (back ? 1024 : 0) + 512, SH + TH + FH); f(q); q.restore(); };
  const poly = (q, pts, col) => { q.beginPath(); pts.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); q.closePath(); q.fillStyle = col; q.fill(); };
  const line = (q, pts, w = .008, col = 'rgba(8,8,10,.9)') => { q.beginPath(); pts.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); q.strokeStyle = col; q.lineWidth = w; q.lineJoin = 'round'; q.stroke(); };
  const rr = (q, x, y, w, hh, r, col) => { q.beginPath(); q.roundRect(x, y, w, hh, r); q.fillStyle = col; q.fill(); };
  const GL = '#0b0f13', BK = '#0c0d0f', PL = '#17181a', zf = h - p.fo, zr = zf - p.wb;
  // --- lateral
  inS(g, q => {
    const zA = p.cowl - .02, zC = p.cargo ? p.doors[1] + .06 : p.truck ? 1.35 : p.bus ? -5.6 : p.rg + (p.tailY ? .30 : .26);
    const win = (a, b, m) => { const T = [], B = []; for (let z = a; z <= b; z += .02) { const t = sh.edge(z) - m, bb = sh.belt(z) + m * .8; if (t > bb) { T.push([z, t]); B.push([z, bb]); } } if (T.length > 2) poly(q, T.concat(B.reverse()), m > .035 ? GL : BK); };
    win(zC - .05, zA, .022); win(zC, zA - .06, .045);
    for (let k = 0; k < p.doors.length; k++) { // juntas de puertas y montantes
      const z = p.doors[k], last = k === p.doors.length - 1 && !p.cargo && !p.truck; const lo = sh.yb + .10;
      if (k) line(q, [[z + .015, sh.belt(z) + .03], [z - .05, sh.edge(z - .05) - .03]], .085, BK);
      line(q, last ? [[z - .02, sh.belt(z)], [z - .01, .78], [z + .12, .60], [z + .20, lo]] : [[z, sh.belt(z)], [z + .02, .7], [z + .01, lo]]);
      if (k) rr(q, z + .07, sh.belt(z) - .125, .20, .032, .014, ego ? 'rgba(30,32,36,.55)' : 'rgba(20,20,22,.6)');
    }
    if (p.doors.length) line(q, [[p.doors[0], sh.yb + .10], [p.doors.at(-1) + (p.cargo ? 0 : .2), sh.yb + .10]]);
    // nervio lateral y sombra bajo la cintura
    if (!p.bus && !p.truck) { line(q, [[zf - .45, .74], [0, .765], [zr + .1, .80], [-h + .1, .84]], .012, 'rgba(0,0,0,.22)'); line(q, [[zf - .45, .755], [0, .78], [zr + .1, .815], [-h + .1, .855]], .010, 'rgba(255,255,255,.22)'); }
    if (p.cargo) { line(q, [[-.9, .4], [-.9, H - .2]]); line(q, [[.62, H - .95], [-2.4, H - .95]], .02, 'rgba(0,0,0,.35)'); rr(q, -2.55, .62, 3.2, .12, .02, PL); }
    if (p.bus) { for (let z = -4.6; z < 5.2; z += 1.42) line(q, [[z, 1.25], [z, 2.9]], .05, BK); rr(q, 3.0, .42, 1.2, 2.25, .05, GL); rr(q, -1.6, .42, 1.3, 2.25, .05, GL); line(q, [[-6, 1.02], [6, 1.02]], .16, 'rgba(255,255,255,.85)'); }
    const cl = p.clad ? .16 : .07; poly(q, [[-h, sh.yb - .1], [h, sh.yb - .1], [h, sh.yb + cl], [-h, sh.yb + cl]], PL); // talonera
    for (const z of [zf, zr]) { q.beginPath(); q.arc(z, p.r + .01, p.r + (p.clad ? .12 : .075), 0, 7); q.fillStyle = p.clad ? PL : 'rgba(10,10,12,.92)'; q.fill(); }
    // retorno de faros y pilotos
    if (!p.bus && !p.truck) { const y = p.noseY; poly(q, [[h - .05, y - .05], [h - .05, y + .05], [h - .55, y + .165], [h - .40, y + .03], [h - .2, y - .05]], '#cfd6dc'); poly(q, [[h - .16, y + .0], [h - .38, y + .09], [h - .33, y + .05], [h - .2, y - .02]], '#2a2f35'); const yt = p.cargo ? 1.1 : p.deckY - .10; poly(q, [[-h, yt - .13], [-h, yt + .06], [-h + .34, yt + .02], [-h + .22, yt - .09]], '#8d0f14'); }
    rr(q, zr - .15, .78, .17, .16, .03, 'rgba(0,0,0,.0)'); if (p.cls === 1) { q.beginPath(); q.roundRect(zr - .30, .77, .17, .16, .035); q.strokeStyle = 'rgba(8,8,10,.8)'; q.lineWidth = .006; q.stroke(); }
  });
  inS(e, q => { if (!p.bus && !p.truck) { const yt = p.cargo ? 1.1 : p.deckY - .10, y = p.noseY; poly(q, [[-h, yt - .10], [-h, yt + .05], [-h + .30, yt + .015], [-h + .20, yt - .07]], '#f00'); poly(q, [[-h, yt - .13], [-h, yt - .09], [-h + .2, yt - .06], [-h + .2, yt - .09]], '#0f0'); poly(q, [[h - .2, y - .05], [h - .4, y + .03], [h - .42, y + .055], [h - .2, y - .02]], '#0f0'); poly(q, [[h - .05, y - .03], [h - .05, y + .04], [h - .3, y + .1], [h - .3, y + .06]], '#00f'); } });
  // --- superior
  inT(g, q => {
    const glass = (a, b, m) => { const l = [], r = []; for (let z = a; z <= b + 1e-3; z += (b - a) / 20) { const w = sh.roofW(z) - m; l.push([z, w]); r.push([z, -w]); } return l.concat(r.reverse()); };
    const ws = p.wsTop + .03; if (!p.bus && !p.truck) { poly(q, glass(ws - .03, p.cowl + .02, .0), BK); poly(q, glass(ws, p.cowl - .05, .045), GL); } else poly(q, glass(ws, h, -.2), GL);
    if (!p.cargo && !p.bus && !p.truck) { poly(q, glass(p.rg + .02, p.roofEnd + .02, .06), GL); }
    if (p.cls === 1 || p.cargo) { // capó
      line(q, [[p.cowl + .06, -sh.roofW(p.cowl) + .02], [h - .24, -(p.W / 2 - .33)], [h - .17, 0], [h - .24, p.W / 2 - .33], [p.cowl + .06, sh.roofW(p.cowl) - .02]], .008);
      for (const s of [-1, 1]) { line(q, [[p.cowl + .1, s * .52], [h - .28, s * .33]], .022, 'rgba(0,0,0,.10)'); line(q, [[p.cowl + .1, s * .545], [h - .28, s * .35]], .016, 'rgba(255,255,255,.12)'); poly(q, [[h - .55, s * (hw - .02)], [h - .55, s * (hw - .13)], [h - .22, s * (hw - .36)], [h, s * (hw - .42)], [h, s * hw]], '#c3cad1'); }
      for (const s of [-1, 1]) line(q, [[p.cowl + .02, s * .15 - .1], [p.cowl - .06, s * .15 + .42]], .016, '#050505');
      if (p.L > 4.2 && !p.cargo) for (const s of [-1, 1]) line(q, [[p.wsTop - .1, s * (sh.roofW(-.4) - .05)], [p.roofEnd, s * (sh.roofW(-.4) - .06)]], .012, 'rgba(0,0,0,.6)');
    }
  });
  inT(e, q => { if (p.cls === 1 || p.cargo) for (const s of [-1, 1]) poly(q, [[h - .42, s * (hw - .06)], [h - .22, s * (hw - .30)], [h, s * (hw - .4)], [h, s * hw]], '#00f'); });
  const plate = (q, y) => { rr(q, -.265, y, .53, .115, .012, '#111'); rr(q, -.26, y + .004, .52, .107, .01, '#f2f2ee'); q.fillStyle = '#1238a8'; q.fillRect(-.26, y + .004, .045, .107); q.save(); q.translate(.02, y + .02); q.scale(1, -1); q.fillStyle = '#111'; q.font = 'bold .098px Arial'; q.textAlign = 'center'; q.fillText(ego ? '0120 MCC' : '4821 LKB', 0, 0); q.restore(); };
  // --- frontal
  inF(g, false, q => {
    const y = p.noseY; if (p.bus || p.truck) { rr(q, -hw + .1, p.belt - .1, W - .2, H - p.belt - .25, .1, GL); rr(q, -hw + .25, .75, W - .5, p.truck ? .7 : .2, .05, PL); for (const s of [-1, 1]) rr(q, s * (hw - .32) - .16, .72, .32, .16, .05, '#dfe5ea'); rr(q, -.9, H - .42, 1.8, .24, .03, '#111'); if (p.bus) { q.save(); q.translate(0, H - .37); q.scale(1, -1); q.fillStyle = '#ffb000'; q.font = 'bold .17px Arial'; q.textAlign = 'center'; q.fillText('93 PASSEIG', 0, 0); q.restore(); } }
    else {
      rr(q, -hw, sh.yb - .1, W, .16, .02, PL); // labio
      rr(q, -hw + .30, y - .115, W - .60, .10, .03, BK); for (let k = 0; k < 3; k++) line(q, [[-hw + .33, y - .095 + k * .03], [hw - .33, y - .095 + k * .03]], .006, 'rgba(170,176,182,.55)');
      poly(q, [[-hw + .34, y - .19], [hw - .34, y - .19], [hw - .44, sh.yb + .07], [-hw + .44, sh.yb + .07]], BK); for (let k = 0; k < 4; k++) line(q, [[-hw + .45, sh.yb + .10 + k * .045], [hw - .45, sh.yb + .10 + k * .045]], .006, 'rgba(90,94,98,.6)');
      for (const s of [-1, 1]) { poly(q, [[s * (hw - .30), y - .10], [s * (hw - .30), y + .02], [s * hw, y + .10], [s * hw, y - .06]], '#cfd6dc'); poly(q, [[s * (hw - .33), y - .085], [s * (hw - .33), y - .0], [s * (hw - .16), y + .03], [s * (hw - .16), y - .06]], '#39404a'); poly(q, [[s * (hw - .28), .30], [s * (hw - .28), .50], [s * (hw - .12), .47], [s * (hw - .14), .30]], BK); q.beginPath(); q.arc(s * (hw - .21), .385, .045, 0, 7); q.fillStyle = '#dfe5ea'; q.fill(); }
      plate(q, y - .32);
    }
  });
  inF(e, false, q => { const y = p.noseY; if (p.bus || p.truck) { for (const s of [-1, 1]) rr(q, s * (hw - .32) - .14, .74, .22, .12, .05, '#00f'); } else for (const s of [-1, 1]) { poly(q, [[s * (hw - .32), y - .08], [s * (hw - .32), y - .01], [s * (hw - .1), y + .03], [s * (hw - .1), y - .05]], '#00f'); poly(q, [[s * (hw - .28), y - .10], [s * (hw - .28), y - .08], [s * hw, y - .04], [s * hw, y - .06]], '#0f0'); } });
  // --- trasera
  inF(g, true, q => {
    const y = p.cargo ? 1.1 : p.bus ? 1.0 : p.truck ? .9 : p.deckY - .10;
    if (p.cargo) { rr(q, -hw + .22, 1.45, hw - .26, .55, .05, GL); rr(q, .04, 1.45, hw - .26, .55, .05, GL); line(q, [[0, .4], [0, 2.2]]); } else if (p.bus) rr(q, -hw + .3, 1.9, W - .6, .8, .08, GL); else if (!p.tailY && !p.truck) { const a = p.deckY + .035, b = H - .13; poly(q, [[-hw * .80, a - .02], [hw * .80, a - .02], [hw * .66, b + .03], [-hw * .66, b + .03]], BK); poly(q, [[-hw * .76, a + .01], [hw * .76, a + .01], [hw * .62, b], [-hw * .62, b]], GL); line(q, [[-.02, a + .03], [.38, a + .07]], .018, '#050505'); }
    rr(q, -hw, sh.yb - .1, W, p.clad ? .34 : .24, .03, PL); rr(q, -.42, sh.yb - .02, .84, .05, .02, '#2b2d30');
    if (!p.cargo && !p.bus) { line(q, [[-hw + .26, p.deckY - .04], [-hw + .30, .55], [hw - .30, .55], [hw - .26, p.deckY - .04]]); line(q, [[-.12, y - .02], [.12, y - .02]], .03, '#0a0a0a'); }
    for (const s of [-1, 1]) { if (p.cls === 1) { poly(q, [[s * hw, y - .13], [s * hw, y + .06], [s * (hw - .30), y + .045], [s * (hw - .42), y - .0], [s * (hw - .30), y - .07]], '#8d0f14'); poly(q, [[s * (hw - .08), y - .10], [s * (hw - .08), y - .075], [s * (hw - .30), y - .03], [s * (hw - .32), y - .05]], '#f3d7d0'); rr(q, s * (hw - .28) - .09, .36, .18, .03, .01, '#a01015'); } else { rr(q, s * (hw - .16) - .07, y - .2, .14, .5, .02, '#8d0f14'); } }
    plate(q, p.cls === 1 ? (p.tailY ? .66 : .60) : .62);
  });
  inF(e, true, q => { const y = p.cargo ? 1.1 : p.bus ? 1.0 : p.truck ? .9 : p.deckY - .10; for (const s of [-1, 1]) { if (p.cls === 1) { poly(q, [[s * hw, y - .06], [s * hw, y + .05], [s * (hw - .30), y + .035], [s * (hw - .40), y - .0]], '#f00'); poly(q, [[s * hw, y - .13], [s * hw, y - .07], [s * (hw - .3), y - .03], [s * (hw - .3), y - .065]], '#0f0'); } else { rr(q, s * (hw - .16) - .06, y, .12, .28, .02, '#f00'); rr(q, s * (hw - .16) - .06, y - .19, .12, .17, .02, '#0f0'); } } if (p.cls === 1 && !p.tailY) rr(q, -.16, H - .115, .32, .018, .005, '#f00'); });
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
    [A, B, C].forEach((v, o) => { const q = k === 'side' ? map.side(v.z, v.y) : k === 'top' ? map.top(v.z, v.x) : map.front(k === 'rear' ? -v.x : v.x, v.y, k === 'rear'); uvs[(i + o) * 2] = q[0]; uvs[(i + o) * 2 + 1] = q[1]; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); return g;
}
const PAINT = [.002, .002], DARK = [1 - 25 / SZ, 25 / SZ];
function part(geo, x, y, z, u, rx = 0, ry = 0, rz = 0) { let g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = u[0]; a[i * 2 + 1] = u[1]; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; }
const box = (w, h, d, s = 1) => new THREE.BoxGeometry(w, h, d, s, s, s);
function egg(w, h, d) { const g = new THREE.SphereGeometry(.5, 20, 14); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, .55) / 2; P.setXYZ(i, f(P.getX(i)) * w, f(P.getY(i)) * h, f(P.getZ(i)) * d); } g.computeVertexNormals(); return g; }
function wheelGeo(r, w, hi, steel) {
  const parts = [], col = (g, c, m) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); const k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const seg = hi === 'bajo' ? 9 : hi ? 48 : 20, rr = r * .665, tw = w / 2; const lathe = pts => { const g = new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(a[0], a[1])), seg); g.rotateZ(-Math.PI / 2); return g; };
  col(lathe([[rr, -tw], [r - .03, -tw - .004], [r - .008, -tw + .02], [r, -tw + .045], [r, tw - .045], [r - .008, tw - .02], [r - .03, tw + .004], [rr, tw]]), '#121212');
  col(lathe([[rr * .93, tw - .05], [rr * .97, tw - .006], [rr + .004, tw + .002], [rr, tw - .02]]), steel ? '#777' : '#b9bdc2');
  col(lathe([[rr * .93, tw - .05], [rr * .9, 0], [0, -.02]]), '#1b1c1e');
  { const d = new THREE.CylinderGeometry(rr * .70, rr * .70, .02, seg); d.rotateZ(Math.PI / 2); d.translate(tw - .085, 0, 0); col(d, '#6e6e70'); }
  hi = hi === true; const ns = hi ? 10 : 5; for (let k = 0; k < ns; k++) { const pair = hi ? (k % 2 ? .20 : -.20) : 0, a = Math.floor(hi ? k / 2 : k) * Math.PI * 2 / 5; const s = box(.028, rr * .80, hi ? .036 : .10); s.translate(0, rr * .54, 0); s.rotateX(a + pair); s.translate(tw - .03, 0, 0); col(s, steel ? '#8a8d90' : k % 2 || !hi ? '#c6cace' : '#b4b8bd'); }
  { const c = new THREE.CylinderGeometry(rr * .2, rr * .24, .05, 18); c.rotateZ(-Math.PI / 2); c.translate(tw - .03, 0, 0); col(c, '#9a9ea3'); }
  const g = mergeGeometries(parts); return g;
}
export class Fleet { // un tipo de coche, con instancias
  constructor(kind, max, { ego = false, size = 1024, bajo = null } = {}) {
    const p = this.p = SPECS[kind]; this.kind = kind; this.max = max; const sh = shape(p), at = bajo ? bajo.at : atlas(p, sh, size, ego); this.at = at; const hi = bajo ? 'bajo' : ego, h = p.L / 2, hw = p.W / 2;
    const zf = h - p.fo, zr = zf - p.wb; this.zf = zf; this.zr = zr; const G = [bodyGeo(p, sh, at.map, hi)];
    G.push(part(box(p.W - .42, (p.truck ? 1.1 : sh.belt(0) - .12) - sh.yb, (h - sh.end) - .7), 0, (sh.yb + (p.truck ? 1.1 : sh.belt(0) - .12)) / 2 + .02, (h + sh.end) / 2, DARK));
    if (p.cls === 1 || p.cargo) for (const s of [-1, 1]) { const mz = p.cowl - (p.cargo ? .28 : .36), my = sh.belt(mz) + .085, mx = s * (sh.wid(mz) + .075); G.push(part(egg(.20, .135, .115), mx, my, mz, PAINT)); G.push(part(egg(.17, .11, .02), mx, my, mz - .058, DARK)); G.push(part(box(.10, .03, .06), mx - s * .10, my - .05, mz + .01, DARK)); }
    if (p.cls === 1) { G.push(part(egg(.03, .05, .16), 0, sh.top(p.roofEnd + .30) + .012, p.roofEnd + .30, PAINT)); if (!p.tailY) G.push(part(egg(sh.roofW(p.roofEnd) * 2 - .02, .028, .22), 0, p.H - .092, p.roofEnd - .07, PAINT)); }
    if (p.truck) { G.push(part(box(2.52, 2.75, 12.6), 0, 2.45, -6.05, PAINT)); G.push(part(box(1.0, .35, 14), 0, .95, -5, DARK)); G.push(part(box(2.4, .5, 5), 0, .75, -5.0, DARK)); for (const s of [-1, 1]) G.push(part(box(.25, .55, .12), s * 1.42, 2.2, 2.6, DARK)); }
    if (ego) { // equipo de visión: cámara delantera tras el retrovisor y cámara trasera sobre la matrícula
      const cz = p.wsTop + .17, cy = sh.top(cz) + .012, a = Math.atan2(sh.top(cz + .1) - sh.top(cz - .1), .2);
      G.push(part(box(.155, .022, .078), 0, cy, cz, DARK, -a)); for (const x of [-.045, .045]) G.push(part(new THREE.CylinderGeometry(.013, .013, .02, 16), x, cy + .014, cz + .004, [.5, .985], -a)); G.push(part(egg(.06, .035, .035), 0, p.deckY - .125, -h - .004, DARK));
    }
    const geo = this.geo = mergeGeometries(G); const paint = this.paint = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(.5), 3), state = this.state = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    paint.setUsage(THREE.DynamicDrawUsage); state.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aPaint', paint); geo.setAttribute('aState', state);
    const m = ego ? new THREE.MeshPhysicalNodeMaterial({ clearcoat: 1, clearcoatRoughness: .04 }) : new THREE.MeshStandardNodeMaterial(); const tx = texture(at.t, uv()), em = texture(at.te, uv()), st = attribute('aState', 'vec4'), pg = positionGeometry;
    const cover = smoothstep(.15, .85, tx.a); m.colorNode = mix(attribute('aPaint', 'vec3'), tx.rgb, cover); m.roughnessNode = mix(float(ego ? .34 : .28), smoothstep(.0, .035, tx.b).mul(.5).add(.07), cover); m.metalnessNode = mix(float(ego ? .45 : .25), float(0), cover);
    const blink = mix(st.z, st.y, step(0, pg.x)); // x>0 = izquierda del coche
    m.emissiveNode = vec3(1, .03, .02).mul(em.r).mul(st.x.mul(5).add(st.w.mul(.7))).add(vec3(1, .42, .02).mul(em.g).mul(blink).mul(6)).add(vec3(1, .97, .9).mul(em.b).mul(st.w.mul(4).add(.25)));
    const y = pg.y.sub(p.r + .01), arch = p.r + (p.clad ? .065 : .045), d = zc => length(vec2(pg.z.sub(zc), y)); m.opacityNode = tmax(step(arch, d(zf).min(d(zr))), step(abs(pg.x), hw - .31)); m.alphaTest = .5;
    this.body = new THREE.InstancedMesh(geo, m, max); this.body.castShadow = this.body.receiveShadow = true;
    const axles = p.truck ? [zf, zr - .3, -8.2, -9.5, -10.8] : [zf, zr]; this.axles = axles; const tw = p.cls === 2 && !p.cargo ? .3 : .205; this.wx = hw - tw / 2 - .035;
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 }); this.wheels = new THREE.InstancedMesh(wheelGeo(p.r, tw, hi, p.cls === 2), wm, max * axles.length * 2); this.wheels.castShadow = true;
    for (const q of [this.body, this.wheels]) { q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } this.count(0);
  }
  count(n) { this.n = n; this.body.count = n; this.wheels.count = n * this.axles.length * 2; this.body.visible = this.wheels.visible = n > 0; }
  addTo(s) { s.add(this.body, this.wheels); return this; }
  setColor(i, c) { this.paint.setXYZ(i, c.r, c.g, c.b); this.paint.needsUpdate = true; }
  set(i, mat, roll, steer, brake, l, r, head, susp) {
    this.body.setMatrixAt(i, susp ? _m2.multiplyMatrices(mat, susp) : mat); this.state.setXYZW(i, brake, l, r, head); let k = i * this.axles.length * 2;
    for (let a = 0; a < this.axles.length; a++) for (const s of [1, -1]) { _e.set(s > 0 ? roll : -roll, (a ? 0 : steer) + (s > 0 ? 0 : Math.PI), 0, 'YXZ'); _m.makeRotationFromEuler(_e).setPosition(s * this.wx, this.p.r, this.axles[a]); _m.premultiply(mat); this.wheels.setMatrixAt(k++, _m); }
  }
  commit() { this.body.instanceMatrix.needsUpdate = this.wheels.instanceMatrix.needsUpdate = this.state.needsUpdate = true; }
}
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e = new THREE.Euler();
// colores habituales del parque español
export const PAINTS = [['#e9eaea', 30], ['#1a1b1e', 14], ['#8b9095', 18], ['#54585d', 12], ['#a01c1f', 7], ['#1d3557', 8], ['#6c93b5', 4], ['#c9c2b2', 3], ['#2f4a3a', 2], ['#c8641c', 2]];
export function randomPaint(r) { let t = r() * 100; for (const [c, w] of PAINTS) if ((t -= w) < 0) return new THREE.Color(c); return new THREE.Color('#e9eaea'); }
