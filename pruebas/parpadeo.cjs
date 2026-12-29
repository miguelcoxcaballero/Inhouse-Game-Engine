// node pruebas/parpadeo.cjs [gl|gpu|mesa]
// Requiere Playwright y Chromium. Las dos escenas solo leen recursos del juego.
// Se comparan el material anterior y el nuevo con los mismos objetos y cámara.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function prueba(motor) {
  const T = await import('three');
  const { T: materiales, texRuido } = await import('./src/mundo/base.js');
  const { SOL, uVista, SombrasCascada } = await import('./src/mundo/cielo.js');
  const { uCam } = await import('./src/mundo/suelo.js');
  const { matHoja, E, DE_CALLE, A2C, mallasPlanta } = await import('./src/mundo/plantas.js');
  const { rng } = await import('./src/util.js');
  const w = 512, h = 256;
  const r = new T.WebGPURenderer({ forceWebGL: motor !== 'gpu' });
  await r.init();
  if (!!r.backend.isWebGPUBackend !== (motor === 'gpu')) throw Error('Motor incorrecto');
  r.setSize(w, h);
  r.toneMapping = T.NoToneMapping;
  const crear = samples => new T.RenderTarget(w, h, {
    samples, type:T.UnsignedByteType, format:T.RGBAFormat, colorSpace:T.LinearSRGBColorSpace
  });
  const a = crear(4), b = crear(0);
  let escena, cam;
  async function leer(destino, vista, paso) {
    uVista.value = vista;
    cam.setViewOffset(w, h, paso, 0, w, h);
    cam.updateMatrixWorld(true);
    r.setRenderTarget(destino);
    r.render(escena, cam);
    const d = await r.readRenderTargetPixelsAsync(destino, 0, 0, w, h);
    if (d.byteLength !== w*h*4) throw Error('Tamaño de imagen inesperado');
    return new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice();
  }

  function comparar(x, y) {
    let n = 0;
    for (let i=0; i<x.length; i+=4) if (x[i]!==y[i] || x[i+1]!==y[i+1] || x[i+2]!==y[i+2]) n++;
    return n;
  }
  function cambios(fotos, desplazamiento, salto) {
    const brillo = (d, i) => .2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
    let n = 0;
    for (let k=1; k<fotos.length; k++) {
      const x = fotos[k-1], y = fotos[k];
      for (let j=0; j<h; j++) for (let i=0; i<w-desplazamiento; i++) {
        const pos = (j*w+i)*4;
        if (Math.abs(brillo(x, pos+4*desplazamiento)-brillo(y, pos))>salto) n++;
      }
    }
    return n;
  }

  // Los bordes de las hojas deben moverse sin que aparezcan destellos.
  // El material se reutiliza al apagar el MSAA y al volver a encenderlo.
  const cargador = new T.TextureLoader().setPath('./recursos/tex/');
  const [color, normal] = await Promise.all(['follaje.webp','follaje_n.webp'].map(s=>cargador.loadAsync(s)));
  color.colorSpace = T.SRGBColorSpace;
  color.anisotropy = normal.anisotropy = 4;
  materiales.ruido = texRuido();
  escena = new T.Scene();
  escena.background = new T.Color(0x94b9d8);
  const sol = new T.DirectionalLight(0xfff9f2,3.8);
  sol.position.copy(SOL).multiplyScalar(260);
  escena.add(sol, sol.target, new T.HemisphereLight(0xe4f1ff,0xd4c7af,1.22));
  cam = new T.PerspectiveCamera(52,w/h,.1,220);
  cam.position.set(0,5.4,17);
  uCam.value.copy(cam.position);
  const especies = {...E, ...DE_CALLE}, azar = rng(3911);
  A2C.v = true;
  const actual = matHoja(color,2048,normal), anterior = matHoja(color,2048,normal,true);
  const hojas = ['jacaranda','platanoG','encina'].map((nombre,i) => {
    const p = mallasPlanta(nombre,azar,especies);
    const o = new T.InstancedMesh(p.a.h,actual,1);
    o.setColorAt(0, i ? new T.Color(1,1,1) : new T.Color(.62,.66,1.55));
    o.setMatrixAt(0,new T.Matrix4().makeRotationY(.2+i*.73)
      .setPosition((i-1)*9,5.4-especies[nombre].copa[1],0));
    o.userData.fe = 121; o.frustumCulled = false;
    escena.add(o);
    return o;
  });
  async function medirHoja(m) {
    for (const o of hojas) o.material = m;
    const sensor = await leer(a,0,.375);
    const fotos = [];
    for (let i=0; i<=8; i++) fotos.push(await leer(a,1,i/8));
    const sinMuestras = await leer(b,0,.375);
    m.alphaToCoverage = false; m.needsUpdate = true;
    const baja = await leer(b,0,.375), bajaVista = await leer(b,1,.375);
    m.alphaToCoverage = true; m.needsUpdate = true;
    const vuelta = await leer(a,0,.375);
    return {saltos:cambios(fotos,0,25), camaras:[sensor,sinMuestras,baja,bajaVista,vuelta]};
  }
  const antes = await medirHoja(anterior), despues = await medirHoja(actual);
  const copas = {antes:antes.saltos, despues:despues.saltos,
    cambios:antes.camaras.map((f,k)=>comparar(f,despues.camaras[k]))};

  // Solo proyectamos las barras sobre el suelo. Congelamos los mapas de
  // sombras tras el primer dibujo completo. Al mover la cámara un píxel
  // deben coincidir los puntos que observan la misma posición del suelo.
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const ancho = 7, alto = ancho*h/w;
  cam = new T.OrthographicCamera(-ancho/2,ancho/2,alto/2,-alto/2,.1,80);
  cam.position.set(0,20,0);
  cam.up.set(0,0,-1);
  cam.lookAt(0,0,0);
  async function sombra(previo, foco) {
    escena = new T.Scene();
    const luz = new T.DirectionalLight(0xfffaf0,4.2);
    luz.position.copy(SOL).multiplyScalar(300);
    luz.castShadow = true;
    escena.add(luz,luz.target);
    const c = new SombrasCascada(luz,[16,70,300],1024);
    c.previo = previo;
    c.capas = 3;
    c.foco.set(foco,0,0);
    luz.shadow.shadowNode = c;
    const suelo = new T.Mesh(new T.PlaneGeometry(90,90),
      new T.MeshStandardNodeMaterial({color:0xb4b4b4,roughness:1}));
    suelo.rotation.x = -Math.PI*.5;
    suelo.receiveShadow = true;
    escena.add(suelo,new T.HemisphereLight(0xfafafa,0x353544,.38));
    const metal = new T.MeshStandardNodeMaterial();
    for (let i=0; i<17; i++) {
      const barra = new T.Mesh(new T.BoxGeometry((i%5+1)*ancho*.008,.035,alto*.8),metal);
      barra.position.set((i-8)*ancho*.055+SOL.x/SOL.y,1,SOL.z/SOL.y);
      barra.rotation.y = .04+.12*(i%2);
      barra.castShadow = true;
      barra.layers.set(3);
      escena.add(barra);
    }
    await leer(b,1,0); await leer(b,1,0);
    for (const l of c.luces) l.shadow.autoUpdate = false;
    const imagenes = [];
    for (const paso of [0,1,2]) imagenes.push(await leer(b,1,paso));
    const sensor = await leer(b,0,.375);
    const media = imagenes[0].reduce((s,v,i) => i%4===0 ? s+v : s,0)/(w*h);
    return {saltos:cambios(imagenes,1,10),sensor,media};
  }
  const sombras = [];
  for (const foco of [0,20,80]) {
    const v = await sombra(true,foco), n = await sombra(false,foco);
    sombras.push({foco, antes:v.saltos, despues:n.saltos,
      cambios:comparar(v.sensor,n.sensor), media:[v.media,n.media]});
  }
  return {copas,sombras};
}

async function principal() {
  const raiz = path.resolve(__dirname,'..');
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
      if (/^\/recursos\/tex\/follaje(?:_n)?\.webp$/.test(u.pathname))
        return ruta.fulfill({ path:raiz+u.pathname, contentType:'image/webp' });
      if (!/^\/(?:lib|src)\/[-\w/.]+\.js$/.test(u.pathname)) return ruta.fulfill({ status:404 });
      let body = await fs.readFile(raiz+u.pathname,'utf8');
      if (u.pathname==='/src/mundo/base.js') body+='\nexport { texRuido };\n';
      if (u.pathname==='/src/mundo/cielo.js') {
        body = body.replace('class SombrasCascada extends','export class SombrasCascada extends')
          .replace('s.filterNode = filtroSuelo;', 'if (!this.previo) s.filterNode = filtroSuelo;');
        assert.ok(body.includes('if (!this.previo)'));
      }
      if (u.pathname==='/src/mundo/plantas.js') {
        // Mantener exactamente la misma ráfaga de viento en ambas series.
        body = body.replaceAll('time.mul(','float(1.0).mul(')
          .replace('function matHoja(tex, tam, rel) {','function matHoja(tex, tam, rel, previo = false) {')
          .replace('if (m.alphaToCoverage)', 'if (!previo && m.alphaToCoverage)');
        assert.ok(body.includes('if (!previo && m.alphaToCoverage)'));
        body += '\nexport { matHoja, E };\n';
      }
      return ruta.fulfill({ contentType:'text/javascript', body });
    });
    await pagina.goto('http://127.0.0.1/');
    const {copas,sombras} = await pagina.evaluate(prueba,motor);
    console.log(motor,JSON.stringify({copas,sombras}));
    assert.deepEqual(errores,[]);
    assert.deepEqual(copas.cambios,[0,0,0,0,0]);
    assert.ok(copas.antes>0 && copas.despues<copas.antes*.95);
    for (const s of sombras) {
      assert.equal(s.cambios,0);
      assert.ok(s.antes>100 && s.despues<s.antes*.2);
      assert.ok(Math.abs(s.media[0]-s.media[1])<3);
    }
  } finally { await navegador.close(); }
}

principal().catch(e=>{ console.error(e); process.exitCode = 1; });
