// Escalado de resolución con tiempos simulados: node pruebas/escalado.mjs. Comprueba que baja cuando hace falta, que se queda quieto y que vuelve a subir.
import fs from 'fs';
const t = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), Escalado = Function(t.slice(t.indexOf('export const GRAFICA')).replaceAll('export const', 'const').replace('export class', 'return class'))();
let mal = 0; const azar = (a => () => (a = a * 16807 % 2147483647) / 2147483647)(42);
// gpu(t) = ms de gráfica a resolución completa; cpu(t) = ms de procesador; hz = refresco de la pantalla
function prueba(n, { gpu, cpu = () => 4, hz = 60, seg = 240, duro = 0, jsv = 1, ruido = .06, tirones = 0 }, ok) {
  const img = { esc: 1, js: 4, e: { c: 1 }, escala(k) { this.esc = k; }, ajusta(e) { this.e = e; } }, e = new Escalado(img); let V = 1; e.veg = { detalle(k) { V = k; } }; const T = 1000 / hz, h = []; let listo = null, s = 0, cam = 0, ult = '10/0', lentos = 0, nl = 0, plena = 0;
  while (s < seg) { const x = img.e, w = gpu(s) * (.25 + .75 * img.esc ** 2) * (.9 + .1 * V) * (x.esp > 1 ? .95 : 1) * (x.casc > 1 ? .93 : 1) * (x.ao === 0 ? .92 : 1) * (x.msaa === 0 ? .75 : 1), z = cpu(s) * (duro ? 1 : 1 - .06 * ((x.esp || 1) - 1) - .05 * (Math.min(x.casc || 1, 3) - 1) - (x.ao === 0 ? .12 : 0) - .1 * (1 - V)); img.js = jsv ? z : 4; let g = Math.max(z, w) * (1 + (azar() - .5) * ruido); if (azar() < tirones) g += 30; const dt = Math.max(1, Math.ceil(g / T - 1e-6)) * T; s += dt / 1000; e.paso(dt / 1000); const id = e.P.length + '/' + e.i; if (id !== ult) { cam++; h.push(s.toFixed(1) + 's:' + e.i + (e.P.length < 8 ? 'js' : '')); ult = id; } if (listo === null && dt < 17.6 && s > 3) listo = s; if (s > seg * .5) { nl++; lentos += dt > 17.6; plena += img.esc === 1; } }
  const r = { cam, fin: img.esc, listo, lentos: lentos / nl, plena: plena / nl, veg: V }, b = ok(r); mal += !b; console.log(`${b ? 'OK  ' : 'MAL '} ${n}: acaba en ${r.fin}, vegetación ${r.veg}, ${cam} cambios (${h.slice(0, 14).join(' ')}), primer fotograma a 60 a los ${r.listo?.toFixed(1)} s, lentos en la segunda mitad ${(r.lentos * 100).toFixed(1)} %`);
}
prueba('sobra', { gpu: () => 9 }, r => r.fin === 1 && r.cam === 0);
prueba('justo por debajo (15,5 ms)', { gpu: () => 15.5 }, r => r.fin === 1 && r.cam === 0);
prueba('algo lento (18 ms)', { gpu: () => 18 }, r => r.cam <= 14 && r.lentos < .05);
prueba('lento (22 ms)', { gpu: () => 22 }, r => r.cam <= 14 && r.lentos < .05);
prueba('muy lento (30 ms)', { gpu: () => 30 }, r => r.cam <= 14 && r.lentos < .08);
prueba('pasa por una zona cargada y sale', { gpu: s => s > 40 && s < 90 ? 24 : 11 }, r => r.fin === 1 && r.cam <= 14);
prueba('a 10 FPS por la gráfica (100 ms)', { gpu: () => 75 }, r => r.listo < 9);
prueba('45 ms de gráfica', { gpu: () => 45 }, r => r.listo < 7 && r.lentos < .08);
prueba('JavaScript a 24 ms', { gpu: () => 8, cpu: () => 24 }, r => r.fin === 1);
prueba('JavaScript a 20 ms', { gpu: () => 8, cpu: () => 20 }, r => r.fin === 1 && r.lentos < .1);
prueba('límite ajeno (24 ms, no baja con nada)', { gpu: () => 8, cpu: () => 24, duro: 1, jsv: 0 }, r => r.plena > .9);
prueba('tirones sueltos', { gpu: () => 11, tirones: .02 }, r => r.fin === 1 && r.cam === 0);
prueba('pantalla de 144 Hz, 20 ms', { gpu: () => 20, hz: 144 }, r => r.cam <= 14 && r.lentos < .08);
process.exit(mal ? 1 : 0);
