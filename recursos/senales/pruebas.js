// Página de diagnóstico opcional, activada mediante senales.html?pruebas.
import {validar,rendimiento,comparar} from './banco.js';

const gl=new URLSearchParams(location.search).has('gl');
const panel=document.createElement('details');
panel.open=true;panel.id='pruebas';
panel.innerHTML='<summary>Pruebas del catálogo</summary>'+
  '<p>La comparativa del piloto procesa 1.800 fotogramas. Puede tardar varios minutos en equipos sin aceleración.</p>'+
  '<div><button>Comprobar fichas</button><button>Medir 500 señales</button><button>Probar piloto</button></div>'+
  '<pre role="status"></pre><a hidden>Guardar resultados en JSON</a>';
document.querySelector('.indice').prepend(panel);
const botones=[...panel.querySelectorAll('button')],res=panel.querySelector('pre'),a=panel.querySelector('a');
async function ejecutar(tarea) {
  botones.forEach(b=>b.disabled=true);
  a.hidden=true;
  if(a.href)URL.revokeObjectURL(a.href);
  res.textContent='Preparando la prueba…';
  try {
    await new Promise(ok=>requestAnimationFrame(ok));
    const progreso=({backend,via,modelo,secuencias})=>{
      res.textContent=[backend,via,modelo,secuencias+' / 360'].join(' · ');
    };
    const r=await tarea({gl,progreso});
    if(r.total){
      res.textContent=r.backend+' · Aciertos sobre 30 secuencias por grupo\n'+
        Object.entries(r.total).map(([id,f])=>id+' · '+f.porcentaje+' % · '+f.erroneas+' erróneas').join('\n');
    }else if(r.llamadas){
      res.textContent=r.backend+' · '+r.ancho+' × '+r.alto+' · '+r.cuadros+' fotogramas\n'+
        r.cantidad+' señales · '+r.llamadas+' llamadas por cuadro · '+r.triangulos+' triángulos\n'+
        'Atlas de '+r.lado+' × '+r.lado+' · '+r.celdas+' celdas\n'+
        r.ms+' ms por cuadro · '+r.fps+' FPS en la escena aislada';
    }else {
      res.textContent=r.oficiales+' fichas oficiales + '+r.balizas+' balizas\n'+
        r.dibujadas+' con dibujo propio · '+r.externas+' reservadas\n'+
        r.variantes+' variantes SVG · '+r.cotas+' comprobaciones de medidas';
    }
    const blob=new Blob([JSON.stringify(r,null,2)],{type:'application/json'});
    a.href=URL.createObjectURL(blob);
    a.download='senales-'+tarea.name+(r.backend?'-'+r.backend:'')+'.json';
    a.hidden=false;
  }catch(e){
    res.textContent='No se completó la prueba. '+e.message;
    console.error(e);
  }finally{
    botones.forEach(b=>b.disabled=false);
  }
}
[validar,rendimiento,comparar].forEach((fn,i)=>botones[i].onclick=()=>ejecutar(fn));
