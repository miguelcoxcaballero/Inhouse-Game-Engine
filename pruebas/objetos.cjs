// CHROMIUM=/usr/bin/chromium node pruebas/objetos.cjs mesa|gl|gpu
// El segundo argumento selecciona el radio de cámara en unidades del modelo.
// La tercera opción (--todos) añade los modelos de terreno y las hojas.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function prueba({ motor, radio, todos }) {
  const T = await import('three');
  const { T: mapas } = await import('./src/mundo/base.js');
  const { Objetos } = await import('./src/mundo/objetos.js');
  const { Objetos: Antes } = await import('./src/mundo/anterior.js');
  const { Objetos: Referencia } = await import('./src/mundo/plana.js');
  mapas.ruido = new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);
  mapas.ruido.needsUpdate = true;

  const r = new T.WebGPURenderer({ forceWebGL:motor!=='gpu', alpha:true });
  await r.init();
  if (Boolean(r.backend.isWebGPUBackend)!==(motor==='gpu')) throw Error('Motor incorrecto');
  let dispositivo = 'WebGPU';
  if(motor!=='gpu') {
    const gl=r.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info');
    dispositivo=info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    if(motor==='mesa' && !/llvmpipe/i.test(dispositivo)) throw Error(dispositivo);
  }
  const tam = 256;
  r.setSize(tam,tam);
  const destino = new T.RenderTarget(tam,tam,{colorSpace:T.SRGBColorSpace});
  r.setRenderTarget(destino);
  r.setClearColor(0,0);
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(42,1,.005,5000);
  const sol = new T.DirectionalLight(0xfff0d7,2.4);
  sol.position.set(-5,9,3);
  escena.add(sol,new T.HemisphereLight(0xe4efff,0xf5ebdf,1.8));

  // Importa la colección completa. Cargar solo el mobiliario cambia los
  // números de capa, ocultando problemas al leer las últimas del conjunto.
  const ficha = await (await fetch('recursos/modelos/calle/catalogo.json')).json();
  const ids = ficha.familias.filter(f=>!f.andar).map(f=>f.id);
  const o = new Objetos(escena,{aniso:8,lod:1});
  await o.carga();
  if (!o.listo || ids.some(id=>!o.piezas[id])) throw Error('Faltan modelos de la calle');
  // El valor exacto es constante en cada triángulo. Verificarlo antes de
  // usar el entero del vértice, sin interpolar, como referencia.
  const V=o.V.image.data, I=o.I.image.data, capas=new Set();
  let triangulos=0, mezclas=0;
  const capa = k => V[8*I[k]+6]%256;
  for(let i=0;i<o.tri*3;i+=3) {
    if(I[i]===I[i+1] || I[i]===I[i+2] || I[i+1]===I[i+2]) continue;
    const c=capa(i);
    if (!Number.isInteger(c)||c>=o.capas||c<0) throw Error('Capa fuera del atlas');
    if(c!==capa(i+1) || c!==capa(i+2)) mezclas++;
    capas.add(c);
    triangulos++;
  }
  if(mezclas || !triangulos) throw Error(JSON.stringify({triangulos,mezclas}));
  const materiales=[[o.mS,o.mH]];
  for(const clase of [Antes,Referencia]) {
    clase.prototype.materiales.call(o);
    materiales.push([o.mS,o.mH]);
  }

  const modelos=todos ? Object.keys(o.piezas) : ids;
  const resultados=[];
  const poner=(obj,k,v)=>{ obj[k]=v; };
  for (const id of modelos) {
    const f=o.piezas[id];
    if (!f.r || !f.n.every(k=>k?.length)) throw Error('Malla incompleta '+id);
    const fila={id,vistas:0,pixeles:0,cambiosAntes:0,cambiosAhora:0,antes20:0,ahora20:0,antesAlfa:0,ahoraAlfa:0};
    for (const n of [0,1,2]) for(let lado=0;lado<4;lado++) {
      const a=.21+lado*Math.PI/2,d=radio*f.r;
      camara.position.set(d*Math.sin(a),f.cy+d*.14,d*Math.cos(a));
      camara.lookAt(0,f.cy,0);
      camara.updateMatrixWorld(true);
      o.siembra('pieza',[{p:id,x:0,y:0,z:0}]);
      o.actualizar({x:0,y:f.cy,z:Math.max(.1,f.r)});
      const k=f.hoja?1:0;
      if (o.gr[k].length!==3 || o.n!==1) throw Error('Falta '+id);
      o.gr[k][2]=n;
      o.pasada('vista',()=>true,0,poner);
      const malla=o.malla('vista')[k], imagenes=[];
      for (const par of materiales) {
        malla.material=par[k];
        r.render(escena,camara);
        imagenes.push(await r.readRenderTargetPixelsAsync(destino,0,0,tam,tam));
      }
      const [ahora,antes,ref]=imagenes;
      if (ref.length!==tam*tam*4) throw Error('Lectura incompleta');
      for (let i=0;i<ref.length;i+=4) {
        if (!ref[i+3] && !ahora[i+3] && !antes[i+3]) continue;
        fila.pixeles++;
        fila.antesAlfa+=antes[i+3]!==ref[i+3];
        fila.ahoraAlfa+=ahora[i+3]!==ref[i+3];
        const maximo=im=>Math.max(Math.abs(im[i]-ref[i]),Math.abs(im[i+1]-ref[i+1]),Math.abs(im[i+2]-ref[i+2]));
        const x=maximo(antes),y=maximo(ahora);
        fila.cambiosAntes+=x>0;
        fila.cambiosAhora+=y>0;
        fila.antes20+=x>=20;
        fila.ahora20+=y>=20;
      }
      fila.vistas++;
    }
    resultados.push(fila);
  }
  return {dispositivo,capas:o.capas,usadas:capas.size,triangulos,mezclas,resultados};
}

async function principal() {
  const raiz=path.resolve(__dirname,'..');
  const [motor='gl',escala='3.25',opcion='']=process.argv.slice(2);
  assert(['gl','mesa','gpu'].includes(motor));
  assert(['','--todos'].includes(opcion));
  const radio=Number(escala);
  assert(radio>2 && radio<35);
  const args=motor==='mesa' ? ['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl-egl']
    : ['--enable-unsafe-swiftshader','--use-angle=swiftshader'];
  const env=motor==='mesa' ? {...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'true',
    GALLIUM_DRIVER:'llvmpipe',LP_NUM_THREADS:'3'} : undefined;
  if(motor==='gpu') args.push('--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-features=Vulkan,WebGPU','--use-vulkan=swiftshader');
  const b=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args,env});
  try {
    const p=await b.newPage(), errores=[];
    const html=(await fs.readFile(raiz+'/index.html','utf8')).match(/<script type="importmap">.*?<\/script>/s)[0];
    // Congelar la ráfaga a un segundo para los tres dibujos. Si el reloj
    // avanza entre lecturas, la silueta se mueve aunque la textura sea igual.
    const fuente=await fs.readFile(raiz+'/src/mundo/objetos.js','utf8');
    assert.equal(fuente.split('time.mul(').length,3);
    const original=fuente.replaceAll('time.mul(','float(1.0).mul(');
    const donde='capa = int(vE.z.round())';
    assert.equal(original.split(donde).length,2,'Actualizar el control de la capa antes de comparar');
    const alternativas={
      '/src/mundo/objetos.js':original,
      '/src/mundo/anterior.js':original.replace(donde,'capa = int(vE.z.add(.5))'),
      '/src/mundo/plana.js':original.replace(donde,"capa = varying(int(e.z.add(o2.w.max(0)).round())).setInterpolation('flat')"),
    };
    p.on('pageerror',e=>errores.push(e.message));
    p.on('console',m=>{ if(m.type()==='error') errores.push(m.text().slice(0,200)); });
    await p.route('**/*',async ruta=>{
      const u=new URL(ruta.request().url()), archivo=u.pathname;
      if(u.origin!=='http://127.0.0.1'|| archivo.includes('..')) return ruta.abort();
      if(archivo==='/') return ruta.fulfill({ contentType:'text/html', body:'<!doctype html>'+html+'<body>' });
      if(alternativas[archivo]) return ruta.fulfill({body:alternativas[archivo],contentType:'text/javascript'});
      if(/^\/recursos\/(?:modelos\/calle|objetos)\/[-_a-z0-9]+\.(?:webp|json|glb)$/.test(archivo))
        return ruta.fulfill({path:raiz+archivo});
      if(!/^\/(?:lib|src)\/[-\w/.]+\.js$/.test(archivo)) return ruta.fulfill({status:404});
      return ruta.fulfill({path:raiz+archivo,contentType:'text/javascript'});
    });
    await p.goto('http://127.0.0.1/');
    const {resultados,...base}=await p.evaluate(prueba,{motor,radio,todos:opcion==='--todos'});
    assert.deepEqual(errores,[]);
    const totales={};
    for (const x of resultados) {
      console.log(JSON.stringify(x));
      assert.equal(x.vistas,12,x.id);
      for(const k of Object.keys(x).slice(1)) totales[k]=(totales[k]||0)+x[k];
    }
    console.log(JSON.stringify({...base,motor,radio,modelos:resultados.length,...totales}));
    assert(totales.pixeles>1000);
    assert.equal(totales.ahora20,0);
    assert.equal(totales.ahoraAlfa,0);
  } finally { await b.close(); }
}
principal().catch(e=>{ console.error(e);process.exitCode=1; });
