import {medidasBaliza} from './balizas.js';
import {ficha} from './catalogo.js';

// Metros. Las cotas del tomo II del RGC se expresan en milímetros.
// Los tamaños del primer cuadro son fijos o propios de un tipo de vía.
const fijas = new Map(), grandes = new Map(), convencionales = new Map();
function anotar(tabla,claves,w,h) {
  for (const id of claves.split(' ')) tabla.set('S-'+id,[w/1000,h/1000]);
}
anotar(fijas,'26a 26b 26c',600,1200);
anotar(fijas,'27',400,400);
anotar(fijas,'570 570a',600,600);
anotar(fijas,'571',600,800);
anotar(fijas,'572',400,600);
anotar(fijas,'573',400,800);
anotar(fijas,'574 574a 574b 574c 574d 574e 575',370,1800);
anotar(fijas,'910 960',500,500);
anotar(fijas,'920 930',1950,1925);
anotar(fijas,'940',2500,3500);
anotar(fijas,'970',750,500);
anotar(fijas,'980',600,600);
anotar(fijas,'980a 980b',1500,1500);
anotar(fijas,'990a 990b',1000,600);
anotar(fijas,'991a',2650,1750);
anotar(fijas,'991b',2950,1925);
anotar(fijas,'991c 991d 991e',1800,1225);
anotar(fijas,'991f',2700,1925);
anotar(fijas,'991g',2900,1650);
anotar(fijas,'992a',2900,2975);
anotar(fijas,'992b',2850,3500);
anotar(fijas,'992c',3950,4025);
anotar(fijas,'992d',3850,4550);
anotar(fijas,'992e',3950,3675);
anotar(fijas,'993',4000,2800);

// Fichas acotadas para autovía que admiten una reducción del 25 % fuera de ella.
anotar(grandes,'21',3650,3500);
anotar(grandes,'52f 52g',1500,1750);
anotar(grandes,'61a 61b 71a 71b',1800,1750);
anotar(grandes,'62a 62b 63b 63c 63d 72a 72b 73a 73b 260',2000,1750);
anotar(grandes,'63a',2300,1750);

// Formatos intermedios que conservan las proporciones al cambiar de carretera.
anotar(convencionales,'1 1a 1b 1c 2 2a 2b 2c 3 4 5 14a 14b 14c 14d 14e 14f 15b 15c 15d 16 19 20 34a 50a 50b 50c 52 52a 52b 52c 52d 52e 53 53a 53b 53c 60a 60b 70a 70b 900 950',900,1350);
anotar(convencionales,'9 10 12a 12b',1200,600);
anotar(convencionales,'11b 24 28 29 50d 50e 64a 64b 65a 65b 68 250',1350,900);
anotar(convencionales,'61c',1350,1400);
anotar(convencionales,'800 810 840',900,300);
anotar(convencionales,'820 821 830 880a 880b 880e 880f 890a 890b 890c 891 892',900,400);
anotar(convencionales,'860 880c 880d',900,600);
anotar(convencionales,'870a 870b',800,400);

function tipoVia(via) {
  const tipo=(typeof via==='object'?via.tipo:via)??'convencional';
  const id=tipo.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');
  if(['autovia','autopista'].includes(id))return 0;
  if(['convencional','arcen','conarcen','convencionalconarcen','multicarril'].includes(id))return 1;
  if(['sinarcen','convencionalsinarcen'].includes(id))return 2;
  if(['calle','urbana','viaurbana','poblado','ciudad'].includes(id))return 3;
  throw new RangeError('Tipo de vía desconocido: '+tipo);
}

function formato(c,n,i,k,datos) {
  if(c.startsWith('P-')||c==='R-1'){
    if(c.startsWith('P-')&&(n===9||n===10))return [.2,.95,'baliza'];
    if(c==='P-11'||c==='P-11a')return [1.048,c==='P-11'?.63:.96,'aspa'];
    const lado=[1.75,1.35,.9,.9][i];
    return [lado,lado*Math.sqrt(.75),c==='R-1'?'invertida':'triangulo'];
  }
  if(c.startsWith('R-')){
    if(n===2)return [k,k,'octogono'];
    if(n===3||n===4)return [k*Math.SQRT2,k*Math.SQRT2,'rombo'];
    if(n===6||c==='R-308e'||n===309||n===504)return [k,k,'rectangulo'];
    return [k,k,'circulo'];
  }
  if(fijas.has(c))return [...fijas.get(c),n===990?'salida':n>=574&&n<=575?'hito':'rectangulo'];
  if(grandes.has(c))return [...grandes.get(c).map(q=>q*(i===0?1:.75)),'rectangulo'];
  if(convencionales.has(c))return [...convencionales.get(c).map(q=>q*k/.9),'rectangulo'];
  if(n>=100&&n<=129)return [k,1.5*k,'rectangulo'];
  if(n>=200&&n<800){
    // Sin tamaño único en el RGC. La instalación puede suministrar las dos cotas
    // del proyecto o usar los ejemplos de leyenda de senales.html.
    const flecha=n>=300&&n<=347||n===380;
    const par=n<=203?[2,1.5]:flecha?[2.1,n===380?.7:.45]:
      [245,261,376,378,379].includes(n)?[2,1.95]:[220,230,348,350].includes(n)&&c.endsWith('a')?[2,1.6]:
      [267,352,530,531,532,533,560].includes(n)?[2,1.35]:n>=700?[2.4,.48]:n>=400&&n<500?[.8,.29]:
      n===500?[2,.9]:n===510||n===520||n===540||n===550?[2,.55]:[2,1.05];
    return [datos.ancho??par[0]*k/.9,datos.alto??par[1]*k/.9,flecha?'flecha':'rectangulo',true];
  }
  return [k,k,'rectangulo'];
}

// Altura libre desde el borde de la calzada o la acera, norma 8.1-IC
// apartados 3.4.3.1 y 4.4.3.1. El ancho del arcén puede cambiar esta altura.
export function medidas(codigo,via='convencional',datos={}) {
  const f=ficha(codigo),{codigo:c,externa}=f;
  if(c[0]==='B')return medidasBaliza(f,datos);
  if(externa)return null;
  const n=parseInt(c.slice(2)),i=tipoVia(via),k=[1.2,.9,.6,.6][i];
  const [ancho,alto,forma,variable=false]=formato(c,n,i,k,datos);
  if(![ancho,alto].every(x=>Number.isFinite(x)&&x>0&&x<50))throw new RangeError('Cotas de cartel incorrectas');
  let altura=[2,via.arcen<1.5?1.5:1.8,1.5,2.2][i];
  if(forma==='flecha')altura=2.2;
  if(forma==='hito')altura=0;
  if(/^S-57[0-3]/.test(c))altura=.7;
  if(c==='S-980')altura=2.2;
  const m={codigo:c,ancho,alto,altura,forma,variable,espesor:.022};
  if(forma==='circulo')m.diametro=ancho;
  if(forma==='triangulo'||forma==='invertida')m.lado=ancho;
  if(forma==='rombo')m.lado=k;
  return m;
}
