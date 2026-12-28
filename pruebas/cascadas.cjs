// node pruebas/cascadas.cjs [gl|gpu]. Igual que coste.cjs, necesita Playwright.
// Compara el cambio de mapa de sombras sobre los mismos píxeles. Las luces
// permanecen quietas. Se mueve únicamente el centro que decide la cascada.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function prueba(gl) {
  const T = await import('three');
  const { SOL, SombrasCascada, uVista } = await import('./src/mundo/cielo.js');
  const w = 256, h = 144;
  const r = new T.WebGPURenderer({ forceWebGL: gl });
  await r.init();
  if (Boolean(r.backend.isWebGPUBackend) === gl) throw new Error('No se pudo usar el motor solicitado');
  r.setSize(w, h);
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const escena = new T.Scene();
  const camara = new T.OrthographicCamera(-3.2, 3.2, 1.8, -1.8, .1, 80);
  camara.position.set(0, 8, .01);
  camara.lookAt(0, 0, 0);
  const sol = new T.DirectionalLight(0xfffaf0, 3.8);
  sol.position.copy(SOL).multiplyScalar(300);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  escena.add(sol, sol.target);
  const c = new SombrasCascada(sol, [14, 60, 300], 1024);
  sol.shadow.shadowNode = c;
  const suelo = new T.Mesh(new T.PlaneGeometry(25, 25), new T.MeshStandardNodeMaterial({ color: 0xaaaaaa }));
  suelo.rotation.x = -Math.PI * .5;
  suelo.receiveShadow = true;
  escena.add(suelo, new T.HemisphereLight(0xfafafa, 0x353544, .3));
  for (let k = 0; k < 15; k++) {
    const alto = .55 + (k % 4) * .33;
    const o = new T.Mesh(new T.BoxGeometry(.045 + k * .012, alto, .3), new T.MeshStandardNodeMaterial({ color: 0x8c5338 }));
    o.position.set(-2.8 + k * .43, alto / 2, .27 + Math.sin(k * 1.65) * 1.1);
    o.castShadow = true;
    escena.add(o);
  }
  const destino = new T.RenderTarget(w, h);
  r.setRenderTarget(destino);
  // Para comparar el fundido con un corte a la misma distancia, en este
  // banco las dos vistas reciben la posición en cada render. En producción
  // el grupo de actualización de los sensores no cambia.
  const centro = c.foco.clone();
  c.uFoco.value = c.uFocoMovil.value = centro;
  c.uFoco.setGroup(uVista.groupNode);
  async function leer() {
    r.render(escena, camara);
    return r.readRenderTargetPixelsAsync(destino, 0, 0, w, h);
  }
  await leer();
  await leer();
  for (const l of c.luces) l.shadow.autoUpdate = false;
  const series = [];
  for (const vista of [0, 1]) {
    uVista.value = vista;
    let anterior, suma = 0, pico = 0, bruscos = 0;
    for (let i = 0; i < 32; i++) {
      centro.x = 7.05 + i * .15;
      const actual = await leer();
      if (anterior) for (let j = 0; j < actual.length; j += 4) {
        const d = Math.abs(actual[j] - anterior[j]);
        suma += d;
        pico = Math.max(pico, d);
        if (d > 45) bruscos++;
      }
      anterior = actual;
    }
    series.push({ media: suma / (31 * w * h), pico, bruscos });
  }
  const mapas = c.luces.length;
  destino.dispose();
  r.dispose();
  return { corte: series[0], fundido: series[1], mapas };
}

async function principal() {
  const raiz = path.resolve(__dirname, '..');
  const motor = process.argv[2] || 'gl';
  assert.ok(['gl', 'gpu'].includes(motor));
  const args = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'];
  if (motor === 'gpu') args.push('--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan,WebGPU', '--use-vulkan=swiftshader');
  const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args });
  try {
    const pagina = await navegador.newPage();
    const inicio = await fs.readFile(path.join(raiz, 'index.html'), 'utf8');
    const mapa = inicio.match(/<script type="importmap">.*?<\/script>/s)[0];
    const errores = [];
    pagina.on('pageerror', e => errores.push(e.message));
    await pagina.route('**/*', async ruta => {
      const u = new URL(ruta.request().url());
      if (u.origin !== 'http://127.0.0.1') return ruta.abort();
      if (u.pathname === '/') return ruta.fulfill({ contentType: 'text/html', body: '<!doctype html>' + mapa + '<body>' });
      if (!/^\/(?:lib|src)\/[-\w/\.]+\.js$/.test(u.pathname) || u.pathname.includes('..')) return ruta.fulfill({ status: 404 });
      let body = await fs.readFile(raiz + u.pathname, 'utf8');
      if (u.pathname === '/src/mundo/cielo.js') body = body.replace('class SombrasCascada extends', 'export class SombrasCascada extends');
      return ruta.fulfill({ contentType: 'text/javascript', body });
    });
    await pagina.goto('http://127.0.0.1/');
    const datos = await pagina.evaluate(prueba, motor === 'gl');
    console.log(motor, datos);
    assert.deepEqual(errores, []);
    assert.equal(datos.mapas, 3);
    assert.ok(datos.corte.bruscos > 0 && datos.fundido.media > 0);
    assert.ok(datos.fundido.pico < datos.corte.pico / 2);
    assert.ok(datos.fundido.bruscos < datos.corte.bruscos / 10);
  } finally { await navegador.close(); }
}

principal().catch(e => { console.error(e); process.exitCode = 1; });
