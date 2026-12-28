// Lo que pisa el coche en el navegador (con el worker de por medio) tiene que ser la calzada: en cada punto del eje de las vías cargadas, altura finita y a la cota de la vía o de otra que pase por ahí.
// Uso: PORT=8123 node pruebas/suelo-mapa.cjs lat,lon [lat,lon…]
const { chromium } = require('playwright');
(async () => {
  let mal = 0; for (const s of process.argv.slice(2)) {
    const [lat, lon] = s.split(','), b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.setDefaultTimeout(200000); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(`http://localhost:${process.env.PORT || 8123}/index.html?gl&paso&mapa=es&lat=${lat}&lon=${lon}&calidad=baja&aniso=1&dpr=.5&simple&sombras=512&ms=1`); await p.waitForFunction('window.sim?.listo');
    const r = await p.evaluate(() => { const R = sim.mapa.red, S = R.sup, V = [...S.vias.values()]; let n = 0, nan = 0, caido = 0, peor = 0, donde = null; for (const v of V) for (let i = 1; i < v.n - 1; i++) { n++; const o = S.busca(v.x[i], v.z[i], v.y[i]); if (!Number.isFinite(o.y)) { nan++; donde ||= [v.id, i]; continue; } const d = Math.abs(v.y[i] - o.y); if (d > .5 || o.off) { caido++; if (d > peor) { peor = +d.toFixed(2); donde = [v.id, i, Math.round(v.x[i] - R.ox), Math.round(v.z[i] - R.oz)]; } } } return { vias: V.length, n, nan, caido, peor, donde }; }).catch(e => ({ error: e.message.slice(0, 300) }));
    const ok = !r.error && r.n > 100 && !r.nan && !r.caido; if (!ok) mal++; console.log(ok ? 'OK   ' : 'FALLO', s, JSON.stringify(r)); await b.close();
  } process.exit(mal ? 1 : 0);
})();
