// Banco óptico reproducible. Se carga solo bajo demanda. Nada de este archivo
// interviene en la representación de señales en el simulador ni en el piloto.
import * as T from 'three';
import {crearRender} from '../../src/render.js';
import {Senales} from '../../src/piloto/senales.js';
import {PLANTILLAS} from '../../src/piloto/plantillas.js';
import {Sensores,CAMARAS} from '../../src/sensores.js';
import {matNodo} from '../../src/mundo/base.js';
import {señalLimite,cil,pinta} from '../../src/mundo/via.js';
import {lote,catalogo,balizas,medidas,svg,senal,ficha,admiteObras} from '../../src/mundo/senales-es.js';

const limites=[30,40,50,60,70,80,90,100,110,120];
const motor=r=>r.backend.isWebGPUBackend?'WebGPU':'WebGL2';

function referencia(v,via) {
  // Misma composición, geometría, escala, altura y textura que en equipar()
  // de src/mundo/via.js. Se aísla del resto del mundo para repetir la toma.
  const k=via==='autovia'?1.33:1;
  const vc=matNodo({vertexColors:true,roughness:.6,metalness:.1});
  const m=matNodo({map:señalLimite(v),roughness:.38,alphaTest:.5});
  const a=new T.Mesh(cil(.04,.04,3.05,0,0,0,'#9aa0a4'),vc);
  const b=new T.Mesh(pinta(new T.CylinderGeometry(.45,.45,.02,32).rotateX(Math.PI/2),'#8d9296'),vc);
  const d=new T.Mesh(new T.CircleGeometry(.45*k,40),m);
  b.position.set(0,2.55,.045);b.scale.setScalar(k);
  d.position.set(0,2.55,.062);
  const g=new T.Group();
  g.add(a,b,d);g.rotation.y=Math.PI;
  g.liberar=()=>{
    g.removeFromParent();
    for(const o of g.children)o.geometry.dispose();
    m.map.dispose();m.dispose();vc.dispose();
  };
  return g;
}

export function resumir(datos,soloConPlantilla=false){
  const res={};
  for (const {via,modelo,distancia,v,lectura} of datos) {
    if(soloConPlantilla&&!(v in PLANTILLAS))continue;
    const id=[via,distancia,modelo].join(' ');
    const f=res[id]??={n:0,correctas:0,erroneas:0,sinLectura:0};
    f.n++;
    if(lectura===null)f.sinLectura++;
    else if(lectura===v)f.correctas++;
    else f.erroneas++;
    f.porcentaje=+(100*f.correctas/f.n).toFixed(1);
  }
  return res;
}

export async function comparar({gl=false,laterales=[3.2,4.2,5.1],cuadros=5,
  modelos=['actual','nueva'],progreso=()=>{},opciones={}}={}) {
  const r=await crearRender(new URLSearchParams(gl?'gl':''));
  const e=new T.Scene(),cielo={congelar(){},esf:{position:new T.Vector3()}};
  const sensor=new Sensores(r,e,cielo,{muestras:4});
  e.background=new T.Color('#83bfef');
  const sol=new T.DirectionalLight('#fff1dc',11.5);
  sol.position.set(45,76,-47);
  e.add(sol,new T.AmbientLight('#c4ddff',2));
  const datos=[],mt=new T.Matrix4(),backend=motor(r);
  try {
    for(const via of ['convencional','autovia'])for(const modelo of modelos) {
      // Las diez nuevas comparten geometría y material. Se sitúan a 100 m
      // una de otra en X, de modo que únicamente una esté en el encuadre.
      const nueva=modelo==='nueva';
      const atlas=nueva?lote(limites.map((v,i)=>({codigo:'R-301',via,
        datos:{v},giro:Math.PI,x:i*100})),opciones):null;
      for(const [i,v] of limites.entries()) {
        const o=atlas??referencia(v,via);
        e.add(o);
        for(const distancia of [15,25,40])for(const x of laterales) {
          o.position.set(-x-(nueva?i*100:0),0,distancia+CAMARAS.del.pos[2]+(nueva?.072:.062));
          const detector=new Senales(CAMARAS.del),votos=[];
          let lectura=null;
          for(let j=0;j<cuadros;j++) {
            // Pequeño movimiento subpíxel idéntico en ambas series.
            mt.makeTranslation(.029*j,(j%2)*.034,0);
            const {px}=await sensor.imagen('del',mt,j/24);
            const valor=detector.paso(px,j/24);
            if(lectura===null)lectura=valor;
            votos.push(detector.vistas.map(q=>({v:q.v,p:+q.p.toFixed(3),ancho:q.c[2]})));
          }
          datos.push({via,modelo,distancia,x,v,lectura,votos});
        }
        if(!nueva)o.liberar();
        else e.remove(o);
        progreso({backend,via,modelo,v,secuencias:datos.length});
      }
      atlas?.liberar();
    }
    return {backend,cuadros,datos,total:resumir(datos),conPlantilla:resumir(datos,true)};
  } finally {
    for(const o of [sensor.del,sensor.tras]){
      o.rt.dispose();o.hdr.dispose();o.q.material.dispose();
    }
    r.dispose();
  }
}

// Se dibuja un mosaico de 25 x 20 señales sin ocultaciones en un destino
// lineal. La lectura de un píxel espera a que la GPU acabe el lote.
export async function rendimiento({gl=false,cuadros=40,ancho=1920,alto=1080}={}) {
  const r=await crearRender(new URLSearchParams(gl?'gl':''));
  const rt=new T.RenderTarget(ancho,alto,{type:T.HalfFloatType});
  const e=new T.Scene(),aspecto=ancho/alto,altoVista=Math.max(68,77/aspecto);
  const c=new T.OrthographicCamera(-altoVista*aspecto,altoVista*aspecto,altoVista,-altoVista,.1,90);
  c.position.z=30;
  e.add(new T.AmbientLight('#ffffff',2.5));
  const fichas=[...catalogo.filter(f=>!f.externa),...balizas];
  const lista=Array.from({length:500},(_,i)=>({codigo:fichas[i%fichas.length].codigo,
    x:(i%25-12)*6,y:(9-Math.floor(i/25))*6.4}));
  const t0=performance.now(),o=lote(lista);
  const crearMs=performance.now()-t0;
  e.add(o);
  try {
    r.setRenderTarget(rt);
    r.info.autoReset=false;
    for(let i=0;i<4;i++)r.render(e,c);
    await r.readRenderTargetPixelsAsync(rt,0,0,1,1);
    r.info.reset();
    const t=performance.now();
    for(let i=0;i<cuadros;i++){
      c.position.x=.1*Math.sin(i/3);
      r.render(e,c);
    }
    await r.readRenderTargetPixelsAsync(rt,0,0,1,1);
    const ms=(performance.now()-t)/cuadros;
    return {backend:motor(r),ancho,alto,cuadros,...o.userData,crearMs:+crearMs.toFixed(2),
      vertices:o.geometry.attributes.position.count,
      bytesGeometria:[o.geometry.index,...Object.values(o.geometry.attributes)].reduce((s,a)=>s+a.array.byteLength,0),
      llamadas:r.info.render.drawCalls/cuadros,triangulos:r.info.render.triangles/cuadros,
      ms:+ms.toFixed(2),fps:+(1000/ms).toFixed(1)};
  } finally {
    r.setRenderTarget(null);
    o.liberar();rt.dispose();r.dispose();
  }
}

export function validar() {
  const todas=[...catalogo,...balizas];
  const codigos=new Set(todas.map(f=>f.codigo));
  const exigir=(condicion,texto)=>{if(!condicion)throw new Error(texto);};
  exigir(codigos.size===todas.length,'Hay códigos duplicados');
  const xml=new DOMParser();
  let dibujadas=0,externas=0,variantes=0,cotas=0;
  for(const f of todas) {
    const c=f.codigo;
    exigir(f.nombre&&f.grupo&&ficha(c)===f,c+' sin ficha');
    if(f.externa){
      exigir(svg(c)===null&&medidas(c)===null&&senal(c)===null,c+' reservado a carteles de destino');
      externas++;
      continue;
    }
    for(const via of ['autovía','convencional con arcén','sin arcén','calle']){
      const m=medidas(c,via);
      exigir(m.ancho>0&&m.alto>0&&m.altura>=0&&m.espesor>0,c+' sin dimensiones');
      cotas++;
    }
    const casos=admiteObras(c)?[{}, {obras:true}, {circunstancial:true}]:[{}];
    for(const d of casos){
      const contenido=svg(c,d),doc=xml.parseFromString(contenido,'image/svg+xml');
      exigir(!/NaN|undefined|Infinity/.test(contenido)&&doc.querySelector('path')&&
        !doc.querySelector('parsererror,script,image,foreignObject'),c+' sin SVG autónomo válido');
      variantes++;
    }
    const t=senal(c,{resolucion:96});
    exigir(t.isCanvasTexture&&Math.min(t.image.width,t.image.height)>0,c+' sin textura');
    t.dispose();dibujadas++;
  }
  for(let n=1;n<=34;n++)exigir(svg('P-'+n),'Falta la familia P-'+n);
  exigir(new Set(limites.map(v=>svg('R-301',{v}))).size===limites.length,'Límites duplicados');
  exigir(!svg('S-860',{texto:'<b>Texto & símbolo</b>'}).includes('<b>'),'Leyenda sin escapar');
  const vias=['autovia','convencional','sin arcen','calle'];
  vias.forEach((v,i)=>{
    const m=medidas('R-301',v);
    exigir(m.diametro===[1.2,.9,.6,.6][i]&&m.altura===[2,1.8,1.5,2.2][i],'Cotas de R-301 en '+v);
  });
  return {oficiales:catalogo.length,balizas:balizas.length,dibujadas,externas,variantes,cotas};
}
