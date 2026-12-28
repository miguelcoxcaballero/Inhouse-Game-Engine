// Escalado de resolución con tiempos simulados: node pruebas/escalado.mjs. Comprueba que baja cuando hace falta, que se queda quieto y que vuelve a subir.
import fs from 'fs';
const t = fs.readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), Escalado = Function(t.slice(t.indexOf('export class Escalado')).replace('export class', 'return class'))();
let mal = 0; const azar = (a => () => (a = a * 16807 % 2147483647) / 2147483647)(42);
// gpu(t) = ms de gráfica a resolución completa; cpu(t) = ms de procesador; hz = refresco de la pantalla
function prueba(n, { gpu, cpu = () => 4, hz = 60, seg = 240, ruido = .06, tirones = 0 }, ok) {
  const img = { esc: 1, escala(k) { this.esc = k; } }, e = new Escalado(img); let V = 1; e.veg = { detalle(k) { V = k; } }; const T = 1000 / hz, h = []; let s = 0, cam = 0, ult = 1, lentos = 0, nl = 0, plena = 0;
  while (s < seg) { let g = Math.max(cpu(s), gpu(s) * (.25 + .75 * img.esc ** 2) * (.9 + .1 * V)) * (1 + (azar() - .5) * ruido); if (azar() < tirones) g += 30; const dt = Math.max(1, Math.ceil(g / T - 1e-6)) * T; s += dt / 1000; e.paso(dt / 1000); if (img.esc !== ult) { cam++; h.push(s.toFixed(0) + 's:' + img.esc); ult = img.esc; } if (s > seg * .5) { nl++; lentos += dt > 17.6; plena += img.esc === 1; } }
  const r = { cam, fin: img.esc, lentos: lentos / nl, plena: plena / nl, veg: V }, b = ok(r); mal += !b; console.log(`${b ? 'OK  ' : 'MAL '} ${n}: acaba en ${r.fin}, vegetación ${r.veg}, ${cam} cambios (${h.slice(0, 14).join(' ')}), lentos en la segunda mitad ${(r.lentos * 100).toFixed(1)} %`);
}
prueba('sobra', { gpu: () => 9 }, r => r.fin === 1 && r.cam === 0);
prueba('justo por debajo (15,5 ms)', { gpu: () => 15.5 }, r => r.fin === 1 && r.cam === 0);
prueba('algo lento (18 ms)', { gpu: () => 18 }, r => r.cam <= 12 && r.lentos < .05);
prueba('lento (22 ms)', { gpu: () => 22 }, r => r.cam <= 14 && r.lentos < .05);
prueba('muy lento (30 ms)', { gpu: () => 30 }, r => r.cam <= 14 && r.lentos < .08);
prueba('pasa por una zona cargada y sale', { gpu: s => s > 40 && s < 90 ? 24 : 11 }, r => r.fin === 1 && r.cam <= 14);
prueba('límite de procesador (24 ms)', { gpu: () => 8, cpu: () => 24 }, r => r.plena > .9);
prueba('tirones sueltos', { gpu: () => 11, tirones: .02 }, r => r.fin === 1 && r.cam === 0);
prueba('pantalla de 144 Hz, 20 ms', { gpu: () => 20, hz: 144 }, r => r.cam <= 14 && r.lentos < .08);
process.exit(mal ? 1 : 0);
