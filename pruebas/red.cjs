// Red de carril en el hilo real del piloto: se consulta cuando el detector no ve, y no cuando está apagada. node pruebas/red.cjs foto.rgba focal altura
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
(async () => {
  const raiz = path.join(__dirname, '..'), [, , foto, f, alt] = process.argv, tipos = { js: 'text/javascript', mjs: 'text/javascript', html: 'text/html', wasm: 'application/wasm' };
  const srv = http.createServer((q, p) => { const u = new URL(q.url, 'http://x').pathname; if (u === '/') { p.writeHead(200, { 'content-type': 'text/html' }); p.end('<!doctype html>'); return; } fs.readFile(u === '/foto' ? foto : path.join(raiz, decodeURIComponent(u)), (e, d) => { p.writeHead(e ? 404 : 200, { 'content-type': tipos[u.split('.').pop()] || 'application/octet-stream' }); p.end(d); }); }).listen(0); await new Promise(r => srv.once('listening', r));
  const b = await chromium.launch(), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`); let mal = 0;
  for (const red of [false, true]) for (const sinc of [true, false]) {
    const r = await p.evaluate(async ({ red, sinc, f, alt }) => {
      const px = new Uint8ClampedArray(await (await fetch('/foto')).arrayBuffer()), o = new Worker('/src/piloto/obrero.js', { type: 'module' }), M = [], esp = []; o.onmessage = ({ data: m }) => { M.push(m); esp.forEach(g => g()); }; const hasta = g => new Promise((s, n) => { const t = setTimeout(() => n(Error('sin respuesta')), 60000), h = () => { const m = M.find(g); if (m) { clearTimeout(t); s(m); } }; esp.push(h); h(); });
      const c = pos => ({ w: 640, h: 360, f, pos }); o.postMessage({ k: 'ini', sinc, modelo: '/recursos/modelos/vehiculos.onnx', red: red ? '/recursos/modelos/carril-real.onnx' : null, cams: { del: c([0, alt, .5]), tras: c([0, .6, -2.2]) } }); await hasta(m => m.k === 'detector'); if (red) await hasta(m => m.k === 'red');
      let ult; for (let i = 1; i <= 8; i++) { o.postMessage({ k: 'del', t: i * .1, px: px.slice() }); ult = await hasta(m => m.k === 'img' && Math.abs(m.t - i * .1) < 1e-6); if (!sinc) await new Promise(s => setTimeout(s, 150)); o.postMessage({ k: 'tic', t: i * .1, n: i, mandos: {} }); await hasta(m => m.k === 'ord' && m.n === i); }
      const ord = M.filter(m => m.k === 'ord'); o.terminate(); return { n: ult.nRed, ms: ult.msRed, msPiloto: ult.ms, ve: ord.map(m => !!m.L?.ok), claves: Object.keys(ord[0]).join(), fallos: M.filter(m => m.ok === false).map(m => m.e) };
    }, { red, sinc, f: +f, alt: +alt });
    const bien = !r.fallos.length && (red ? r.n > 0 && r.ve.at(-1) : r.n === 0); if (!bien) mal++; console.log(bien ? 'OK   ' : 'FALLO', red ? 'con red' : 'sin red', sinc ? 'a paso fijo' : 'en vivo    ', `consultas ${r.n}, ${r.ms.toFixed(1)} ms, ve carril en ${r.ve.filter(Boolean).length} de ${r.ve.length}`, r.fallos.join(' '), bien ? '' : r.claves);
  }
  await b.close(); srv.close(); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
