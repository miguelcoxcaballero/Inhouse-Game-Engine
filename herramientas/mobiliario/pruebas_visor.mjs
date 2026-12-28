import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Matrix4,Vector3} from '../../lib/three.core.js';
import {vistas,individual,pose,categorias} from './vistas.js';

const url=new URL('../../recursos/modelos/calle/catalogo.json',import.meta.url);
const {familias}=JSON.parse(await readFile(url,'utf8'));
const fichas=new Map(familias.map(f=>[f.id,f]));
const posicion=(e,t)=>new Vector3().setFromMatrixPosition(pose(e,t,new Matrix4()));

test('Los enlaces a escenas y modelos son únicos y existen los tres niveles',()=>{
  const todas=[...vistas,...familias.map(individual)];
  assert.equal(new Set(todas.map(v=>v.id)).size,todas.length);
  for(const v of todas){
    assert.ok(v.ancho>0&&v.fondo>0&&v.titulo);
    const cantidad=new Map();
    for(const e of v.lista){
      const f=fichas.get(e.id);
      assert.ok(f&&categorias[f.grupo],e.id);
      assert.equal(f.triangulos.length,3);
      assert.equal(Boolean(f.andar),Number.isFinite(e.velocidad));
      assert.ok(pose(e,0,new Matrix4()).elements.every(Number.isFinite));
      cantidad.set(e.id,(cantidad.get(e.id)||0)+1);
    }
    assert.ok(Math.max(...cantidad.values())<=24);
  }
});

test('El recorrido se cierra sin saltos y la persona mira en la dirección del movimiento',()=>{
  const frente=new Vector3(0,0,1);
  for(const v of vistas)for(const e of v.lista.filter(e=>e.ruta)){
    const periodo=(e.ruta.largo+Math.PI*e.ruta.radio)*2/e.velocidad;
    assert.ok(posicion(e,0).distanceTo(posicion(e,periodo))<1e-8);
    for(let i=0;i<256;i++){
      const t=periodo*i/256, m=pose(e,t,new Matrix4());
      const a=posicion(e,t), b=posicion(e,t+.001);
      assert.ok(Math.abs(a.distanceTo(b)*1000-e.velocidad)<.00001);
      assert.ok(b.sub(a).normalize().dot(frente.clone().transformDirection(m))>.9999);
      assert.ok(Math.abs(a.x)<v.ancho/2-.23&&Math.abs(a.z)<v.fondo/2-.23);
    }
  }
});

test('Los recorridos mantienen un margen entre personas y con el mobiliario',()=>{
  for(const v of vistas){
    const caminantes=v.lista.filter(e=>e.ruta);
    for(const e of caminantes){
      const periodo=(e.ruta.largo+Math.PI*e.ruta.radio)*2/e.velocidad;
      for(const otro of v.lista){
        if(otro===e)continue;
        const f=fichas.get(otro.id);
        const inversa=pose(otro,0,new Matrix4()).invert();
        let minima=Infinity;
        for(let i=0;i<512;i++){
          const t=periodo*i/512, pos=posicion(e,t);
          if(f.andar){
            minima=Math.min(minima,pos.distanceTo(posicion(otro,t)));
          }else{
            const [a,b]=f.limites[0];
            const {x,z}=pos.applyMatrix4(inversa);
            const d=Math.hypot(Math.max(0,a[0]-x,x-b[0]),Math.max(0,a[2]-z,z-b[2]));
            minima=Math.min(minima,d);
          }
        }
        assert.ok(minima>(f.andar ? .54 : .27),[v.id,e.id,otro.id,minima].join(' '));
      }
    }
  }
});

test('Casas de barrio enseña las 21 piezas adosadas sin exceder el límite de cada nivel',()=>{
  const muestra=vistas.find(v=>v.id==='viviendas');
  const ids=new Set(muestra.lista.map(e=>e.id));
  const piezas=familias.filter(f=>f.grupo==='fachadas');
  assert.equal(piezas.length,21);
  for(const f of piezas){
    assert.ok(ids.has(f.id),f.id);
    assert.equal(f.lugar,'fachada');
    assert.equal(f.anclaje,'muro');
    assert.equal(f.choque,null);
    assert.deepEqual(f.triangulos.map((n,j)=>n>0&&n<=[900,200,30][j]),[true,true,true]);
    for(const [a,b] of f.limites){
      assert.equal(a[1],0);
      assert.equal(a[2],.004);
      if(f.pasoX)assert.equal(b[0]-a[0],f.pasoX);
      if(f.pasoY)assert.equal(b[1],f.pasoY);
    }
  }
  for(const [x,paso] of [[-7.91,3],[2.72,3]]){
    const tramos=muestra.lista.filter(e=>e.id==='bajante'&&e.x===x);
    assert.deepEqual(tramos.map(e=>e.y),[0,paso,2*paso]);
  }
});
