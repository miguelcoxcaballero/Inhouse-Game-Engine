const dibujos={
  foto:'M4 6.5h3L9 4h6l2 2.5h3q2 0 2 2V18q0 2-2 2H4q-2 0-2-2V8.5q0-2 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  ampliar:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  reducir:'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
  catalogo:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  lupa:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  centrar:'M2.5 9V4.5q0-2 2-2H9m6 0h4.5q2 0 2 2V9m0 6v4.5q0 2-2 2H15m-6 0H4.5q-2 0-2-2V15M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  mas:'M5 12h14M12 5v14',menos:'M5 12h14',
  orbita:'M7 17c-9-2-6-10 5-10s15 8 5 10m0-3-3 3 3 3M5 15l3 2-4 2M12 3v10',
  pausa:'M8 5v14m8-14v14',play:'M6 4v16l13-8Z',
  sol:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  tarde:'M2 16h20M6 20h12M6 16a6 6 0 1 1 12 0M3 8l2 2m14 0 2-2M12 3v3',
  luna:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  bus:'M8 4h16q4 0 4 4v14q0 3-3 3H7q-3 0-3-3V8q0-4 4-4Z M4 17h24M4 9h24M8 21h2m12 0h2M8 26v2h3v-2m10 0v2h3v-2M12 6.5h8',
  edificio:'M3 28h26M6 28V5h20v23M4 5h24M9 10h4v4H9zM19 10h4v4h-4zM10 19h12v9m-6-9v9',
  cafe:'M4 12h19v5a9.5 8.5 0 0 1-19 0Z M23 14h2a4 4 0 0 1 0 8h-3M4 28h23M10 8c-3-3 2-4 0-7m7 7c-3-3 2-4 0-7',
  andar:'M21 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM10 28l4-9 2-9-6 3-2 5m8-8 4 6 5 1m-11 0 6 5 2 7M3 29h3m20 0h3',
  obras:'M3 10h26v12H3zm0 9 7-9m-3 12 9-12m-2 12 9-12m-2 12 8-10M7 22v6m18-6v6M6 10V7a2 2 0 0 1 4 0v3m12 0V7a2 2 0 0 1 4 0v3',
  reciclar:'M5 9h22m-19 0 2 19h12l2-19M12 9V5h8v4m-7 5 1 9m5-9-1 9',
  via:'M3 28 11 4m18 24L21 4m-5 24v-6m0-5v-4m0-4V6',
  campo:'M3 15 16 4l13 11m-23-2v15h20V13M12 28V18h8v10m-5-16h2',
  personas:'M14 9a4 4 0 1 1-8 0 4 4 0 1 1 8 0Zm12 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 26v-3a8 7 0 1 1 16 0v3H2Zm17-9a8 7 0 0 1 11 6v3h-8'
};

export function icono(el,nombre,grande=false){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox',grande?'0 0 32 32':'0 0 24 24');
  svg.setAttribute('fill',nombre==='play'?'currentColor':'none');
  svg.setAttribute('stroke','currentColor');
  svg.setAttribute('stroke-width',nombre==='pausa'?'4':'1.8');
  svg.setAttribute('stroke-linecap',nombre==='pausa'?'butt':'round');
  svg.setAttribute('stroke-linejoin','round');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',dibujos[nombre]);
  svg.append(path);
  el.querySelector('svg')?.remove();
  el.prepend(svg);
}
