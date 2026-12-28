import {Trazo,B} from './trazo.js';
import {medidas} from './medidas.js';
import {generales} from './generales.js';
import {carriles} from './carriles.js';
import {servicios} from './servicios.js';
import {paneles} from './paneles.js';
import {auxiliares} from './emergencia.js';
import {avisos} from './control.js';
import {orientacion} from './orientacion.js';
import {localizacion} from './localizacion.js';

export function indicacion(c,datos={},fondo=B) {
  const m=medidas(c,'convencional');
  if(!m)return null;
  const g=new Trazo(100,100*m.alto/m.ancho);
  const n=parseInt(c.slice(2)),l=c.slice(2+String(n).length);
  if(n<50)generales(g,n,l,datos);
  else if(n<100)carriles(g,n,l,datos,fondo);
  else if(n<200)servicios(g,n,l,datos);
  else if(n<400)orientacion(g,n,l,datos);
  else if(n<800)localizacion(g,n,l,datos);
  else if(n>=800&&n<900)paneles(g,n,l,datos);
  else if(n>=900&&n<=990)auxiliares(g,n,l,datos);
  else if(n>=991)avisos(g,n,l,datos);
  else throw new RangeError('Señal de indicación sin trazar: '+c);
  if(m.variable&&(datos.alto!==undefined||datos.ancho!==undefined)){
    const v=medidas(c,'convencional',datos);
    const a=new Trazo(100,100*v.alto/v.ancho);
    a.grupo(0,0,1,a.h/g.h).piezas.push(...g.piezas);
    return a;
  }
  return g;
}
