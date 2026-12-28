// Modo «mapa de España» (?mapa=es&lat=..&lon=..): une el worker, la escena y la física. No toca el circuito inventado.
import * as THREE from 'three';
import { clamp } from '../util.js';
import { aGeo } from '../geo.js';
import { Mapa } from './nucleo.js';
import { Red, CocheMapa } from './coche.js';
import { Carriles } from './carriles.js';
import { lectorDibujo } from './superficie.js';
import * as MAT from './materiales.js';
import { VegetacionMapa } from './vegetacion.js';
import { rotular, soltar } from './rotulos.js';
export const ATRIBUCION = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · Altitud: MDT, CC BY 4.0 scne.es, vía <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a>';
const SALTO = 2048; // el origen se mueve en múltiplos de esto
const traficoNulo = { v: [], ap: [], paso() { }, dibujar() { }, hueco() { return null; } };
export async function crear(q, carga, errores) {
  const lat = clamp(+(q.get('lat') || 39.4699), 27, 44), lon = clamp(+(q.get('lon') || -.3763), -18.5, 4.6), base = new Mapa(lat, lon, null), red = new Red(base.terreno), W = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }), grupo = new THREE.Group(), cola = [], zonas = new Map(), D = { listas: 0 }; red.carriles = new Carriles(red); red.sup.dibujo = lectorDibujo(base.P, k => zonas.get(k)?.dib); let mats = null, avisa, falla, M = null; const primera = new Promise((r, f) => { avisa = r; falla = f; });
  const recibe = m => {
    if (m.k === 'datos') { for (const t of m.teselas) base.T.set(t.x + '_' + t.y, t); for (const v of m.vias) { const h = v.hu; v.hu = new Array(v.n).fill(null); v.h_ = h; red.sup.meteVia(v); red.carriles.mete(v); } for (const v of m.vias) { for (let i = 0; i < v.n; i++) if (v.h_[i * 2] >= 0) { const o = red.sup.vias.get(v.h_[i * 2]); if (o) v.hu[i] = { o, j: v.h_[i * 2 + 1] }; } delete v.h_; } for (const d of m.discos) { const v = red.sup.vias.get(d.v); if (v) red.sup.meteDisco({ ...d, v }); } D.est = m.est; }
    else if (m.k === 'tesela') { for (let i = 0; i < m.muros.length; i += 6) red.sup.meteMuro(m.muros.subarray(i, i + 6)); zonas.set(m.id, { trozos: m.trozos, mallas: [], puesto: false, plantas: m.plantas, uso: m.uso, dib: m.dib }); D.ms = m.ms; D.listas++; avisa(); }
    else if (m.k === 'senales') { const z = zonas.get(m.id); if (z) { z.sen = m.l; z.rot = false; for (const o of m.l) if (o.k === 'banderola' || o.k === 'portico') for (const u of o.k === 'portico' ? [o.u, -o.izq] : [o.u]) { const X = o.x - o.tz * u, Z = o.z + o.tx * u; red.sup.meteMuro([X - .2, Z, X + .2, Z, o.y - 1, o.y + 6]); red.sup.meteMuro([X, Z - .2, X, Z + .2, o.y - 1, o.y + 6]); } } D.sen = (D.sen || 0) + m.l.length; }
    else if (m.k === 'lejos') cola.push({ lejos: m }); else if (m.k === 'estado') { D.estado = m.t; const e = document.getElementById('mapaest'); if (e) e.textContent = m.t; if (!D.listas && m.t) carga(m.t, .5 + Math.random() * .1); } else if (m.k === 'error') { errores.push('mapa: ' + m.pila); if (!D.listas) falla(Error('No se ha podido cargar el mapa: ' + m.t)); }
  }; W.onmessage = ({ data }) => recibe(data); W.onerror = e => { errores.push('mapa: ' + e.message); falla(Error('mapa: ' + e.message)); }; W.postMessage({ k: 'ini', lat, lon }); await primera;
  const pie = document.createElement('div'); pie.id = 'atrib'; pie.innerHTML = '<span id="mapaest"></span>' + ATRIBUCION; document.getElementById('vista').append(pie);
  const malla = (g, k, x, z) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.p, 3)); if (g.n) b.setAttribute('normal', new THREE.BufferAttribute(g.n, 3, true)); for (const a in g.a) b.setAttribute(a, new THREE.BufferAttribute(g.a[a][1], g.a[a][0])); b.setIndex(new THREE.BufferAttribute(g.i, 1)); if (!g.n) b.computeVertexNormals(); const o = new THREE.Mesh(b, mats[k]); o.name = k; o.castShadow = k === 'hormigon' || k === 'metal' || k === 'edificio' || k === 'tunel'; o.receiveShadow = true; o.userData = { x, z }; o.position.set(x - red.ox, 0, z - red.oz); o.updateMatrixWorld(); grupo.add(o); return o; };
  M = { red, D, geo(c) { const [la, lo] = base.P.aLL(c.x + red.ox, c.z + red.oz); return { ...aGeo(c), lat: la, lon: lo, alt: c.y }; }, // posición real, para el móvil
    Coche: CocheMapa, trafico: traficoNulo, base, zonas, W, grupo, mundo(escena) { mats = { calzada: MAT.calzada(), acera: MAT.acera(), hormigon: MAT.hormigon(), metal: MAT.metal(), tunel: MAT.tunel(), terreno: MAT.terreno(), edificio: MAT.edificio(), lejos: MAT.lejos() }; escena.add(grupo); M.volcar(1e9); },
    vegetacion(escena, cal) { const v = M.veg = new VegetacionMapa(red, base, escena, cal); for (const [id, z] of zonas) if (z.puesto && !z.falta) v.zona(id, z.plantas, z.uso); return v; },
    volcar(n) { // sube a la gráfica unos pocos trozos por fotograma para que no haya tirones
      for (const [id, z] of zonas) if (!z.puesto && !z.lejana) { z.puesto = true; z.falta = 0; z.ver = (z.ver || 0) + 1; const R = []; for (const t of z.trozos) for (const k in t.M) { if (k === 'terreno') { z.falta++; cola.push({ z, k, t, id, ver: z.ver }); } else R.push({ z, k, t, ver: z.ver }); } cola.push(...R); }
      for (const [id, z] of zonas) if (z.puesto && z.sen && !z.rot) { z.rot = true; const [x, y] = base.P.esquina(...id.split('_').map(Number)), g = new THREE.Group(); g.name = 'senales'; g.userData = { x, z: y }; g.position.set(x - red.ox, 0, y - red.oz); grupo.add(g); z.mallas.push(g); for (const o of z.sen) cola.push({ z, g, o, x, y, ver: z.ver }); }
      while (n-- > 0 && cola.length) { const c = cola.shift(); if (c.o) { if (c.z.puesto && c.g.parent) { c.g.add(rotular(c.o, c.x, c.y)); c.g.updateMatrixWorld(true); } } else if (c.lejos) { const P = c.lejos.p, L = base.L * 1.4; for (let i = 0; i < P.length; i += 3) if (Math.max(Math.abs(P[i]), Math.abs(P[i + 2])) < L * 1.3) P[i + 1] -= 90; else P[i + 1] -= 6; malla({ p: P, i: c.lejos.i, a: {} }, 'lejos', 0, 0).name = 'lejos'; } else if (c.z.puesto && c.ver === c.z.ver) { c.z.mallas.push(malla(c.t.M[c.k], c.k, c.t.x, c.t.z)); if (c.id && !--c.z.falta) M.veg?.zona(c.id, c.z.plantas, c.z.uso); } /* las plantas, cuando ya está su suelo */ }
    },
    paso(coche) {
      M.volcar(2); D.t = (D.t || 0) + 1; if (D.t % 30 === 0) { const X = coche.x + red.ox, Z = coche.z + red.oz; W.postMessage({ k: 'pos', x: X, z: Z }); const [tx, ty] = base.P.tesela(X, Z); for (const [id, z] of zonas) { const [a, b] = id.split('_').map(Number), d = Math.max(Math.abs(a - tx), Math.abs(b - ty)); if (d > 2) { z.lejana = true; if (z.puesto) { M.veg?.quita(id); for (const o of z.mallas) { grupo.remove(o); o.isGroup ? soltar(o) : o.geometry.dispose(); } z.mallas = []; z.puesto = false; z.rot = false; } } else if (d <= 1 && z.lejana) z.lejana = false; } }
      if (Math.abs(coche.x) > SALTO * 1.2 || Math.abs(coche.z) > SALTO * 1.2) { const dx = Math.round(coche.x / SALTO) * SALTO, dz = Math.round(coche.z / SALTO) * SALTO; coche.x -= dx; coche.z -= dz; red.ox += dx; red.oz += dz; for (const o of grupo.children) { o.position.set(o.userData.x - red.ox, 0, o.userData.z - red.oz); o.updateMatrixWorld(); } }
    } }; return M;
}
