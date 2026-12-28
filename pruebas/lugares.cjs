// Selector de lugar: abrir con J, filtrar, coordenadas, fuera de España y viaje. Uso: PORT=8123 node pruebas/lugares.cjs
const { chromium } = require('playwright'), P = process.env.PORT || 8123; let mal = 0; const ok = (b, t) => { console.log(b ? 'OK   ' : 'MAL  ', t); if (!b) mal++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), err = []; p.on('pageerror', e => err.push(e.message));
  await p.goto(`http://localhost:${P}/index.html?gl&paso&calidad=baja&aniso=1&dpr=1&simple`); await p.waitForFunction('window.sim?.listo', null, { timeout: 70000 });
  await p.keyboard.down('j'); await p.waitForTimeout(400); await p.evaluate('sim.mover(.016)'); await p.keyboard.up('j'); await p.waitForTimeout(300); ok(await p.evaluate('!!document.querySelector("dialog[open]")'), 'J abre el selector');
  const n = () => p.evaluate('[...document.querySelectorAll("#llis li")].map(l=>l.textContent)');
  ok((await n()).length === 57, 'la lista sale entera'); await p.fill('#lbus', 'malag'); ok((await n()).join() === 'Málaga', 'busca sin tildes');
  await p.fill('#lbus', '48.85, 2.35'); ok(/fuera de España/.test((await n())[0]), 'rechaza París'); await p.fill('#lbus', 'wasd'); ok(await p.evaluate('Math.abs(sim.coche?.v||0)<.01'), 'escribir no mueve el coche');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  await p.fill('#lbus', 'Toledo'); await Promise.all([p.waitForURL(/mapa=es/), p.keyboard.press('Enter')]); const u = new URL(p.url()); ok(u.searchParams.get('lat') === '39.8628' && u.searchParams.get('gl') !== null, 'Intro lleva a Toledo y conserva los ajustes');
  await p.goto(`http://localhost:${P}/index.html?gl&calidad=baja&aniso=1&dpr=1&simple`); await p.waitForFunction('document.querySelector("dialog[open]")', null, { timeout: 60000 }).then(() => ok(true, 'al abrir la web sin elegir, pregunta el lugar'), () => ok(false, 'al abrir la web sin elegir, pregunta el lugar')); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  ok(!err.length, 'sin errores de página ' + err.join('|').slice(0, 200)); await b.close(); process.exit(mal ? 1 : 0);
})();
