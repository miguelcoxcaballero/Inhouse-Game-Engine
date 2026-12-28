// Tráfico solo, sin gráficos: cuántos coches se paran donde se acaba el carril izquierdo. node pruebas/embudo.mjs [segundos]
import { registerHooks } from 'node:module';
const LIB = { three: 'three.webgpu.js', 'three/webgpu': 'three.webgpu.js', 'three/tsl': 'three.tsl.js' }; registerHooks({ resolve(e, c, sig) { return LIB[e] ? { url: new URL('../lib/' + LIB[e], import.meta.url).href, shortCircuit: true } : e.startsWith('three/addons/') ? { url: new URL('../lib/addons/' + e.slice(13), import.meta.url).href, shortCircuit: true } : sig(e, c); } });
const nada=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='width'||k==='height'?1024:nada(),apply:()=>nada(),set:()=>true});globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>nada()}),createElementNS:()=>nada()};
const { Road } = await import('../src/road.js'), { Trafico } = await import('../src/trafico.js');
const T = +(process.argv[2] || 150); let par = 0, tot = 0, fren = 0, sol = 0, pasan = 0;
for (const sem of [2, 3, 5, 7, 21, 33]) {
  const R = new Road(sem); R.cebras = []; const tr = new Trafico(R, { add() {} }, { semilla: sem, n: 46 }), s0 = .33 * R.L; let fin = s0; while (R.prof(fin).w2 > 3 && fin < .42 * R.L) fin += 5;
  let p = 0, k = 0, f = 0; const s = R.wrap(fin - 250), q = R.at(s, R.laneU(s, 2)), yo = { x: q.x + 60, z: q.z + 60, yaw: Math.atan2(q.tz, q.tx), vx: 0, info: { s, u: 60, tx: q.tx, tz: q.tz } }; const antes = new Map();
  for (let t = 0; t < T; t += 1 / 30) {
    tr.paso(1 / 30, yo); const c = tr.v.filter(v => v.s !== null && !v.fuera && v.d === 1 && v.s > fin - 350 && v.s < fin + 120);
    for (const v of c) { k++; if (v.v < 1) p++; if (v.a < -4) f++; const a = antes.get(v); if (a !== undefined && a < fin && v.s >= fin) pasan++; }
    antes.clear(); for (const v of c) antes.set(v, v.s);
    if (Math.round(t * 30) % 15 === 0) for (const a of c) for (const b of c) if (a !== b && b.s > a.s && b.s - a.s < (a.L + b.L) / 2 - .3 && Math.abs(a.u - b.u) < (a.W + b.W) / 2 - .2) sol++;
  }
  par += p; tot += k; fren += f; console.log(`semilla ${sem}: parados ${(100 * p / k).toFixed(1)} % del tiempo-coche, frenada fuerte ${(100 * f / k).toFixed(1)} %`);
}
console.log(`total: parados ${(100 * par / tot).toFixed(1)} %, frenadas >4 m/s² ${(100 * fren / tot).toFixed(1)} %, solapes ${sol}, pasan ${pasan}`);
