// Uso con Playwright desde la raíz del proyecto.
// CHROMIUM=/usr/bin/chromium node pruebas/pintura.cjs gl|gpu|mesa
// El material de referencia usa filtrado lineal. Se comparan solo las caras
// de pintura con UV constantes, y por separado las que sí tienen dibujo.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function prueba(motor) {
  const T = await import('three');
  const { attribute, vec4, uv } = await import('three/tsl');
  const { Fleet, TIPOS, atlas, material } = await import('./src/flota.js');
  const forzar = motor !== 'gpu', ancho = 384, alto = 256;
  const r = new T.WebGPURenderer({ forceWebGL: forzar });
  await r.init();
  if (Boolean(r.backend.isWebGPUBackend) === forzar) throw new Error('Motor incorrecto');
  let dispositivo = 'WebGPU';
  if (forzar) {
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
    dispositivo = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    if (motor === 'mesa' && !/llvmpipe/i.test(dispositivo)) throw new Error(dispositivo);
  }
  r.setSize(ancho, alto);
  const destino = new T.RenderTarget(ancho, alto);
  r.setRenderTarget(destino);
  r.setClearColor(0x000000, 1);
  const escena = new T.Scene();
  const camara = new T.PerspectiveCamera(42, ancho/alto, .1, 200);
  const luz = new T.DirectionalLight(0xfff9ed, 2.1);
  luz.position.set(-4, 8, -5);
  escena.add(luz, new T.HemisphereLight(0xe4efff, 0xede6de, 2.2));
  const zonaBlanca = document.createElement('canvas');
  zonaBlanca.width = 205;
  zonaBlanca.height = 62;
  const ctx = zonaBlanca.getContext('2d');
  if (atlas.image.width !== 2048 || atlas.image.height !== 2048) throw new Error('Tamaño de atlas inesperado');
  ctx.drawImage(atlas.image, -1843, -1986);
  if (!ctx.getImageData(0,0,205,62).data.every(x => x===255)) throw new Error('El marcador ya no es blanco');
  const lineal = atlas.clone();
  lineal.anisotropy = 1;
  lineal.needsUpdate = true;
  const controles = [true, false].map(cerca => {
    const antes = material('chapa', cerca, atlas, true);
    const referencia = material('chapa', cerca, lineal, true);
    const zonas = material('chapa', cerca);
    const tag = attribute('_acabado', 'vec4').z.mul(255).round();
    const plana = uv().x.greaterThan(.9).and(uv().y.greaterThan(.97));
    zonas.outputNode = tag.equal(1).select(vec4(1,0,1,1),
      plana.select(vec4(0,0,0,1), vec4(0,1,0,1)));
    return { antes, referencia, zonas };
  });
  const pintar = async (mesh, mat) => {
    mesh.material = mat;
    r.render(escena, camara);
    return r.readRenderTargetPixelsAsync(destino, 0, 0, ancho, alto);
  };
  const matriz = new T.Matrix4(), pintura = new T.Color(0xf8f8f8);
  const resultados = [];
  for (const juego of [true, false]) for (const tipo of TIPOS) {
    const flota = new Fleet(tipo, 1, { juego, nivel:0 }).addTo(escena);
    flota.setColor(0,pintura);
    flota.set(0, matriz, .32, .06, 0, 0, 0, 0);
    flota.count(1);
    // En el camión, SPECS.L solo mide la cabeza tractora.
    const { H } = flota.p;
    const L = flota.p.truck ? 15.5 : flota.p.L;
    for (let nivel = 0; nivel < 3; nivel++) {
      flota.nivel = nivel;
      flota.commit();
      const { body, glass } = flota.niveles[nivel];
      glass.visible = false;
      const actual = body.material, c = controles[Number(nivel!==0)];
      const total = { tipo, juego, nivel, pintura:0, antes:0, despues:0, texturados:0, diferencias:0 };
      for (const signo of [-1,1]) {
        camara.position.set(.66*L, .82*H, signo*.98*L);
        camara.lookAt(0, H*.48, 0);
        const zona = await pintar(body, c.zonas);
        const referencia = await pintar(body,c.referencia);
        const antes = await pintar(body,c.antes);
        const despues = await pintar(body,actual);
        const dif = (a,b,i) => Math.max(Math.abs(a[i]-b[i]), Math.abs(a[i+1]-b[i+1]), Math.abs(a[i+2]-b[i+2]));
        for (let i=0; i<zona.length; i+=4) {
          if (zona[i]>220 && zona[i+2]>220 && zona[i+1]<30) {
            total.pintura++;
            if (dif(antes,referencia,i)>20) total.antes++;
            if (dif(despues,referencia,i)>20) total.despues++;
          } else if (zona[i+1]>220 && zona[i]<30 && zona[i+2]<30) {
            total.texturados++;
            if (dif(antes,despues,i)>2) total.diferencias++;
          }
        }
      }
      resultados.push(total);
    }
    flota.dispose();
  }
  destino.dispose();
  r.dispose();
  return { dispositivo, resultados };
}

async function principal() {
  const raiz = path.resolve(__dirname, '..');
  const motor = process.argv[2] || 'gl';
  assert.ok(['gl','gpu','mesa'].includes(motor));
  const args = motor==='mesa'
    ? ['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl-egl']
    : ['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
  const env = motor==='mesa' ? {...process.env, EGL_PLATFORM:'surfaceless', LIBGL_ALWAYS_SOFTWARE:'true',
    GALLIUM_DRIVER:'llvmpipe', LP_NUM_THREADS:'3'} : undefined;
  if (motor==='gpu') args.push('--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan,WebGPU','--use-vulkan=swiftshader');
  const navegador = await chromium.launch({executablePath:process.env.CHROMIUM || undefined, args, env});
  try {
    const pagina = await navegador.newPage();
    const index = await fs.readFile(path.join(raiz,'index.html'),'utf8');
    const mapa = index.match(/<script type="importmap">.*?<\/script>/s)[0];
    const errores = [];
    pagina.on('pageerror', e => errores.push(e.message));
    pagina.on('console', m => { if (m.type()==='error') errores.push(m.text().slice(0,200)); });
    await pagina.route('**/*', async ruta => {
      const u = new URL(ruta.request().url());
      if (u.origin!=='http://127.0.0.1' || u.pathname.includes('..')) return ruta.abort();
      if (u.pathname==='/') return ruta.fulfill({ contentType:'text/html', body:'<!doctype html>'+mapa+'<body>' });
      if (/^\/recursos\/modelos\/trafico\/\w+\.(?:glb|png)$/.test(u.pathname))
        return ruta.fulfill({ path:raiz+u.pathname });
      if (!/^\/(?:lib|src)\/[-\w/.]+\.js$/.test(u.pathname)) return ruta.fulfill({ status:404 });
      let body = await fs.readFile(raiz+u.pathname,'utf8');
      if (u.pathname==='/src/flota.js') {
        // Solo en el navegador de la prueba, permitir elegir la textura y
        // reproducir el muestreo previo sin mantener dos copias de la flota.
        body = body.replace('function material(tipo, cerca) {',
            'const original = atlas; function material(tipo, cerca, atlas=original, previo=false) {')
          .replace('const superficie = plana.select(', 'const superficie = previo ? texel : plana.select(');
        assert.ok(body.includes('previo ? texel'));
        body += '\nexport { material, atlas };\n';
      }
      return ruta.fulfill({ contentType:'text/javascript', body });
    });
    await pagina.goto('http://127.0.0.1/');
    const { dispositivo, resultados } = await pagina.evaluate(prueba, motor);
    console.log(dispositivo);
    assert.deepEqual(errores, []);
    assert.equal(resultados.length, 48);
    const total = { pintura:0, antes:0, despues:0, texturados:0, diferencias:0 };
    for (const resultado of resultados) {
      console.log(JSON.stringify(resultado));
      for (const k in total) total[k]+=resultado[k];
    }
    console.log('Suma', JSON.stringify(total));
    assert.ok(resultados.every(r => r.pintura>0 && r.despues===0));
    assert.ok(total.texturados>0 && total.diferencias===0);
  } finally { await navegador.close(); }
}

principal().catch(e => { console.error(e); process.exitCode = 1; });
