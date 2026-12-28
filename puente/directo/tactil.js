// Pantalla táctil de Android. El núcleo de android-wasm tiene un dispositivo
// multitáctil (el número 3), pero el SDK público de npm solo manda teclado,
// ratón y tableta. Aquí se le añade ese dispositivo al SDK ya comprobado por
// su huella: el protocolo es el multitáctil B de Linux, con diez dedos.
// Cada texto buscado debe aparecer una sola vez. Si no, no se carga nada.
'use strict';
{
  const enHilo = [
    ['class{enabled;probed=!1;mask=0;stats={delivered:0,dropped:0};',
      'class{enabled;probed=!1;mask=0;stats={delivered:0,dropped:0};#dedos=new Set;#ficha=0;#punto=[0,0];'],
    ['tabletWheel(e){return e=Math.round(e),this.tabletOpen?!e||this.#l(2,[2,8,e]):this.#c()}releaseAll(){',
      'tabletWheel(e){return e=Math.round(e),this.tabletOpen?!e||this.#l(2,[2,8,e]):this.#c()}' +
      'touchPos(e,t){this.#punto=[e,t]}' +
      'touchSlot(e,t){if(!(e>=0&&e<10))return!1;let n=[3,47,e],r=this.#dedos.size;' +
      'if(t){if(!(this.mask&8)||this.#e.length>=wo*4)return this.#c();' +
      'this.#dedos.has(e)||(this.#dedos.add(e),n.push(3,57,this.#ficha),this.#ficha=this.#ficha+1&65535);' +
      'let[i,a]=this.#punto;n.push(3,53,Math.min(Co,Math.max(0,Math.floor(i*32768))),3,54,Math.min(Co,Math.max(0,Math.floor(a*32768))))}' +
      'else{if(!this.#dedos.delete(e))return!1;n.push(3,57,-1)}' +
      'return!r&&this.#dedos.size&&n.push(1,330,1),r&&!this.#dedos.size&&n.push(1,330,0),this.#l(3,n)}' +
      'releaseAll(){for(let e of[...this.#dedos])this.touchSlot(e,!1);'],
    ['t&4&&(this.#i=[-1,-1]);try{this.#s?.(this.state)}',
      't&4&&(this.#i=[-1,-1]);if(t&8)for(let e of[...this.#dedos])this.touchSlot(e,!1);try{this.#s?.(this.state)}'],
    ['get state(){return{keyboard:this.keyboardOpen,mouse:this.mouseOpen,tablet:this.tabletOpen}}key(e,t){',
      'get state(){return{keyboard:this.keyboardOpen,mouse:this.mouseOpen,tablet:this.tabletOpen,touch:!!(this.mask&8)}}key(e,t){'],
    ['mask:+!!e.keyboard|(e.mouse?2:0)|(e.tablet?4:0)', 'mask:+!!e.keyboard|(e.mouse?2:0)|(e.tablet?4:0)|(e.touch?8:0)'],
    ['case ec.releaseAll:e.releaseAll()}}',
      'case ec.releaseAll:e.releaseAll();break;case 8:e.touchPos(n,r);break;case 9:e.touchSlot(n,!!r)}}'],
  ];
  const enPagina = [
    ['var RemoteEvdev = class {\n\tmask = 0;\n',
      'var RemoteEvdev = class {\n\tmask = 0;\n\t#dedos = new Set();\n' +
      '\tget touchOpen() { return !!(this.mask & 8); }\n' +
      '\ttouch(dedo, x, y, activo) {\n' +
      '\t\tif (!activo) {\n\t\t\tif (!this.#dedos.delete(dedo)) return false;\n\t\t\tthis.#queue(9, dedo, 0);\n\t\t\treturn true;\n\t\t}\n' +
      '\t\tif (!this.touchOpen) return false;\n' +
      '\t\tconst mueve = this.#dedos.has(dedo);\n\t\tthis.#dedos.add(dedo);\n' +
      '\t\tthis.#queue(8, x, y, mueve);\n\t\tthis.#queue(9, dedo, 1, mueve);\n\t\treturn true;\n\t}\n'],
    ['if (closed & 4) this.#tabletButtons.clear();\n',
      'if (closed & 4) this.#tabletButtons.clear();\n\t\tif (closed & 8) this.#dedos.clear();\n'],
  ];
  const cambios = {'web.mjs': enHilo, '_chunks/core.mjs': enPagina};
  self.conTactil = (clave, bytes) => {
    if (!cambios[clave]) return bytes;
    let texto = new TextDecoder().decode(bytes);
    for (const [antes, ahora] of cambios[clave]) {
      if (texto.split(antes).length !== 2) throw new Error('El SDK de Android ha cambiado: ' + clave);
      texto = texto.replace(antes, () => ahora);
    }
    return new TextEncoder().encode(texto);
  };
}
