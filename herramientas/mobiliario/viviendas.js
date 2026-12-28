// Soporte de exposición del visor. Las únicas piezas destinadas al simulador
// son las mallas del catálogo. Los muros ayudan a comprobar su montaje.
export function viviendas(bloque){
  const cara=-.43;
  const caja=(x,y,z,w,h,d,c)=>bloque(x,y,cara+z,w,h,d,c);
  const fondo=2.54;
  const cal=0xe6d6b7, piedra=0xb6aaa0, pizarra=0x6a6360;
  // Las líneas de imposta continúan a través del paño. No duplicar
  // caras de las ventanas con el plano principal de la pared.
  function casa(x,w,h,revoco,bajo){
    caja(x,h/2,-fondo/2,w,h,fondo,revoco);
    caja(x,1.486,-fondo/2+.001,w-.003,2.972,fondo+.002,bajo);
    caja(x,.112,.014,w,.224,.028,piedra);
    for(const y of [3.00,h-.169,h-.053]){
      caja(x,y,-1.23,w,.078,2.765,cal);
    }
    caja(x,h-.272,.021,w,.069,.061,piedra);
    caja(x,h+.04,-1.246,w+.044,.08,2.842,pizarra);
  }
  casa(-5.34,5.32,9.04,0xdba56a,0xc0ad96);
  casa(.06,5.46,9.12,0xe6d8b8,0xb6aaa0);
  casa(5.36,5.12,8.997,0xb96c4b,0xc99c82);
  // Marcos de huecos, jambas, persianilla interior, reflejo de la calle
  // en la parte baja y largueros de carpintería.
  function hueco(x,y,w,h,marco,vidrio,partido=true){
    caja(x,y+h/2,.017,w+.151,h+.14,.042,cal);
    caja(x,y+h/2,.052,w+.044,h+.027,.039,marco);
    caja(x,y+h/2,.078,w-.071,h-.102,.018,vidrio);
    caja(x,y-.025,.083,w+.22,.071,.215,0xd3c3a9);
    caja(x,y+h-.264,.097,w-.025,.039,.037,marco);
    if(partido)caja(x,y+h/2,.103,.045,h-.026,.042,marco);
    caja(x,y+h*.236,.092,w-.041,.048,.034,marco);
  }
  function balcon(x,y){
    caja(x,y-.085,.519,4.24,.17,1.064,0xc9b89d);
    caja(x,y-.027,.521,4.265,.051,1.088,0xeedbc0);
    for(const s of [-1,1]){
      caja(x+s*1.72,y-.236,.193,.233,.195,.395,piedra);
    }
  }
  for(const [j,y] of [3.2,6.2].entries()){
    balcon(-5.34,y);
    hueco(-6.66,y+.069,1.36,2.082,0x76513b,j?0x687883:0x53646d);
    hueco(-4.02,y+.069,1.32,2.091,0x805642,j?0x536067:0x687883);
  }
  balcon(.06,3.2);
  hueco(-.99,3.273,1.34,2.134,0xefe9d4,0x586776);
  hueco(1.11,3.273,1.34,2.134,0xefe9d4,0x607382);
  // Hasta el cerramiento de la persiana. Los modelos no atraviesan la carpintería.
  caja(-1.20,7.789,.009,1.107,1.481,.018,0x45535c);
  caja(-1.20,7.471,.026,.046,.78,.021,cal);
  caja(-1.20,7.024,.049,1.359,.061,.163,cal);
  hueco(1.24,7.11,1.151,1.36,0x575944,0x586979);
  for(const y of [3.217,5.923,8.731]){
    caja(5.36,y,.379,3.146,.10,.828,cal);
  }
  for(const x of [-3.61,3.61,7.04]){
    hueco(x,.458,1.152,1.417,0x826b52,0x716757);
    for(let i=0;i<8;i++){
      caja(x-.547+i*.156,1.166,.152,.017,1.538,.018,0x43403b);
    }
    caja(x,1.559,.158,1.249,.021,.018,0x43403b);
  }
}
