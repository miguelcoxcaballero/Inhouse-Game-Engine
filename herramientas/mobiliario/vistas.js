const PI = Math.PI;
const sitio = (id, x=0, z=0, giro=0, y=0) => ({id,x,y,z,giro});
const persona = (n, x, z, giro=0, tono=0xffffff) => ({
  ...sitio('peaton_'+String(n).padStart(2,'0'),x,z,giro), velocidad:0, fase:0, tono
});
const camino = (n,x,z,rumbo,largo,radio,velocidad,fase,tono) => ({
  ...persona(n,x,z,rumbo,tono), velocidad,fase, ruta:{largo,radio}
});
const mesa = (x,z,angulo) => [
  sitio('mesa',x,z),
  ...[0,1,2,3].map(i=>{
    const a=angulo+i*PI/2;
    return sitio('silla',x+.64*Math.sin(a),z+.64*Math.cos(a),a+PI);
  })
];

export const categorias = {
  acera:'Acera y recogida', ciudad:'Ciudad', terraza:'Terraza', obras:'Obras',
  carretera:'Carretera y campo', peatones:'Peatones', fachadas:'Fachadas'
};

// La pared frontal está en z = -0,43. El punto de anclaje en cada ficha
// se sitúa en ese plano o en el canto de la losa cuando forma una barandilla.
function viviendas(){
  const z=-.43;
  const muro=(id,x,y)=>sitio(id,x,z,0,y);
  const barras=(id,x,y)=>[
    ...Array.from({length:8},(_,i)=>sitio(id,x+(i-3.5)*.5,z+.896,0,y)),
    ...[-1,1].flatMap(s=>[0,1].map(i=>sitio(id,x+1.978*s,z+.20+i*.5,s*PI/2,y)))
  ];
  return {
    id:'viviendas',titulo:'Casas de barrio',simbolo:'edificio',
    ancho:17.2, fondo:7.2, modo:'acera', borde:2.05, angulo:-.31, altura:.15, alto:11.5,
    lista:[
      muro('portal',-6.46,0),muro('garaje',-.79,0),muro('portal',1.73,0),muro('portal',5.38,0),
      muro('contadores',-5.01,.85),muro('farol',-5.07,2.14),muro('farol',4.04,2.18),
      muro('clima',-3.50,2.24),muro('clima_grande',7.05,2.08),
      ...[-7.91,2.72].flatMap(x=>[0,3,6].map(y=>muro('bajante',x,y))),
      ...barras('forja_ondas',-5.34,3.2), ...barras('forja_aros',-5.34,6.2),
      ...barras('antepecho',.06,3.2),
      muro('toldo_verde',-6.66,4.933),muro('toldo_verde_recogido',-4.02,5.483),
      muro('toldo_rayas',-4.02,7.951),muro('toldo_rayas_recogido',-6.66,8.503),
      ...[4.36,5.36,6.36].flatMap(x=>[3.29,5.99].map(y=>muro('galeria',x,y))),
      muro('persiana',-1.20,7.054),muro('tendedero',-1.20,6.245),
      muro('mallorquina',.342,7.053),muro('mallorquina',2.141,7.053),
      muro('parabolica',3.31,7.70),sitio('antena',.66,-1.34,0,9.20),
      sitio('chimenea',-5.99,-1.62,0,9.12),sitio('chimenea',6.83,-2.14,0,9.077),
      sitio('banco',-3.66,.125),sitio('papelera',-2.49,1.52),
      ...[-7.67,-4.40,2.91,5.82,7.48].map(x=>sitio('bolardo',x,1.896)),
      persona(3,-5.75,.802,1.13),persona(8,1.912,.474,-2.91),
      persona(2,4.88,1.367,-1.59)
    ]
  };
}

export const vistas = [
  {
    id:'parada', titulo:'Parada de autobús', simbolo:'bus',
    ancho:10.4, fondo:6.5, borde:1.04, modo:'bus', angulo:-.43, altura:.38,
    lista:[
      sitio('marquesina',-.43,-1.34), sitio('farola_clasica',3.97,-1.41),
      sitio('papelera',1.80,-.98), sitio('banco',2.92,-1.83,-.06),
      sitio('buzon',-3.90,-1.01,.22), sitio('horquilla',-2.92,-1.77,1.35),
      sitio('horquilla',-3.60,-1.91,1.35),
      persona(5,-.87,-.83,-.43), persona(4,.36,-.75,.41),
      persona(3,3.54,-.74,-.87), persona(8,-2.61,-.87,.61),
      camino(2,0,.24,PI/2,8.35,.355,1.24,.15),
      camino(1,0,.24,PI/2,8.35,.355,1.24,.605)
    ]
  },
  {
    id:'terraza', titulo:'Terraza de barrio', simbolo:'cafe',
    ancho:11.2, fondo:7.6, borde:2.86, modo:'acera', angulo:.48, altura:.40,
    lista:[
      sitio('quiosco',-3.27,-1.83,.21), sitio('farola_clasica',4.69,-2.64),
      ...mesa(3.21,-.37,.33), ...mesa(.66,-.42,-.45),
      sitio('sombrilla',2.97,-1.55), sitio('sombrilla',.3,-1.72),
      sitio('papelera',-4.68,.22), sitio('bolardo',-4.84,2.52),
      sitio('bolardo',-1.6,2.52), sitio('bolardo',1.6,2.52), sitio('bolardo',4.84,2.52),
      persona(3,-2.8,-.09,-2.75), persona(6,-1.94,.18,-2.35),
      persona(9,4.49,-.40,-1.51),
      camino(10,0,1.53,PI/2,9,.39,1.13,.22), camino(1,0,1.53,PI/2,9,.39,1.13,.6)
    ]
  },
  {
    id:'cruce', titulo:'Paso de peatones', simbolo:'andar',
    ancho:10.8, fondo:9, modo:'paso', angulo:.34, altura:.52,
    lista:[
      sitio('semaforo',2.20,-2.95,.62), sitio('semaforo',-2.20,2.98,-2.26),
      sitio('parquimetro',4.44,3.55,-.9), sitio('armario',-4.48,-3.78),
      ...[-4.82,-3.54,3.54,4.82].flatMap(x=>[sitio('bolardo',x,2.81),sitio('bolardo',x,-2.81)]),
      camino(9,-.85,0,0,6.7,.405,1.15,.124),
      camino(10,-.85,0,0,6.7,.405,1.15,.795),
      camino(6,.83,0,0,6.7,.405,1.36,.282),
      camino(4,.83,0,0,6.7,.405,1.36,.64),
      persona(5,2.90,3.18,-2.03), persona(2,-2.94,-3.44,1.35)
    ]
  },
  {
    id:'obra', titulo:'Obras en la calzada', simbolo:'obras',
    ancho:10.5, fondo:6.8, borde:-1.19, modo:'obra', angulo:-.56, altura:.41,
    lista:[
      sitio('contenedor_obra',1.95,-.04,.02,-.11), sitio('armario',-4.43,-3.02),
      sitio('valla_obra',-3.12,-.86,.01,-.11), sitio('valla_obra',-.98,-.89,.01,-.11),
      sitio('valla_obra',-1.51,.40,1.57,-.11),
      ...[-2.20,-.11,1.98].map(x=>sitio('new_jersey',x,1.8,0,-.11)),
      ...[-4,-2.85,-1.65,-.45,.75,1.95,3.15,4.35].map((x,i)=>sitio('cono',x,i?2.71:1.77,.57*i,-.11)),
      {...persona(7,-.47,.21,-.76),y:-.11}, {...persona(7,4.14,.77,-1.96,0xffd5a5),y:-.11},
      camino(8,0,-2.09,PI/2,7,.38,1.18,.23)
    ]
  },
  {
    id:'recogida', titulo:'Punto de reciclaje', simbolo:'reciclar',
    ancho:10.7, fondo:5.7, borde:1.64, modo:'acera', angulo:.34, altura:.31,
    lista:[
      sitio('contenedor_gris',-3.32,-.56), sitio('contenedor_marron',-1.85,-.56),
      sitio('contenedor_amarillo',-.40,-.56), sitio('contenedor_azul',1.30,-.56),
      sitio('iglu_verde',3.03,-.52), sitio('papelera',4.48,-.35),
      camino(9,0,.96,PI/2,8.41,.335,1.3,.092), persona(3,-4.47,-.02,1.20)
    ]
  },
  {
    id:'arcen', titulo:'Arcén de carretera', simbolo:'via',
    ancho:12, fondo:7.3, modo:'arcen', angulo:.48, altura:.36,
    lista:[
      ...[-4,0,4].map(x=>sitio('bionda',x,-.05)), sitio('sos',-4.64,-.91),
      sitio('panel_curva',.19,-1.74), sitio('panel_curva',3.88,-1.74),
      sitio('hito',5.31,.43), sitio('hito',-2.79,.43),
      ...[-4.5,-1.5,1.5,4.5].map(x=>sitio('valla_cinegetica',x,-3.28))
    ]
  },
  {
    id:'campo', titulo:'Camino rural', simbolo:'campo',
    ancho:13, fondo:8, modo:'campo', angulo:-.48, altura:.41,
    lista:[
      sitio('caseta',1.87,-.76,-.28),sitio('paca',-2.83,-1.34,.74),
      sitio('paca',-4.48,-1.43,.57),sitio('paca',-3.48,.29,1.73),
      sitio('coto',-1.41,1.97,-.24),sitio('muro',-4.92,2.31,.06),
      sitio('muro',-1.94,2.13,PI+.06),sitio('muro',4.89,2.28,-.14),
      sitio('muro',5.87,.50,PI/2),sitio('muro',5.87,-2.50,PI/2),
      persona(7,.25,1.41,-.49)
    ]
  },
  {
    id:'grupo', titulo:'Los diez peatones', simbolo:'personas',
    ancho:10, fondo:3.26, modo:'plaza', angulo:-.23, altura:.16,
    lista:Array.from({length:10},(_,i)=>({
      ...persona(i+1,(i-4.5)*.87,(i%3)*.33-.31,.28*Math.sin(i*1.73)-.14),
      fase:(i*.33)%1, velocidad:[1.34,1.19,0,1.25,1.05,1.31,0,1.2,1.4,1.03][i]
    }))
  },
  viviendas()
];

export function individual(ficha){
  const [a,h,b]=ficha.metros;
  const [min,max]=ficha.limites[0];
  const elemento=sitio(ficha.id,-(min[0]+max[0])/2,-(min[2]+max[2])/2);
  if(ficha.andar) Object.assign(elemento,{velocidad:1.30,fase:.12,tono:0xffffff});
  return {id:ficha.id,titulo:ficha.titulo,ficha,lista:[elemento],modo:'pieza',
          ancho:a,fondo:b,alto:h,angulo:ficha.andar ? -.57 : -.65,altura:ficha.andar ? .12 : .26};
}

// Un recorrido cerrado de dos rectas y dos semicircunferencias. La tangente
// fija el rumbo de los pies y el avance se calcula en metros recorridos.
export function pose(e, t, matriz){
  let x=e.x,z=e.z,giro=e.giro;
  if(e.ruta){
    const {largo:l,radio:r}=e.ruta;
    const c=PI*r, longitud=2*(l+c);
    const s=(e.fase*longitud+t*e.velocidad)%longitud;
    const signo=s<l+c?1:-1;
    const d=s<l+c?s:s-l-c;
    const a=Math.max(0,d-l)/r;
    const u=(d<=l?d-l/2:l/2+r*Math.sin(a))*signo;
    const v=-Math.cos(a)*r*signo;
    x+=Math.sin(giro)*u+Math.cos(giro)*v;
    z+=Math.cos(giro)*u-Math.sin(giro)*v;
    giro+=a+(signo<0?PI:0);
  }
  return matriz.makeRotationY(giro).setPosition(x,e.y,z);
}
