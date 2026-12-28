// Selector de lugar: empieza en cualquier punto del mapa real de España o vuelve al circuito. Tecla J o botón.
const L = `Madrid, M-30 y M-40 norte|40.4968|-3.6460
Madrid, Castellana|40.4460|-3.6920
Valencia|39.4699|-0.3763
Barcelona|41.3925|2.1404
Sevilla|37.3826|-5.9731
Zaragoza|41.6488|-0.8891
Málaga|36.7213|-4.4214
Murcia|37.9922|-1.1307
Palma|39.5696|2.6502
Las Palmas de Gran Canaria|28.1235|-15.4363
Santa Cruz de Tenerife|28.4636|-16.2518
Bilbao|43.2630|-2.9350
Alicante|38.3452|-0.4810
Córdoba|37.8882|-4.7794
Valladolid|41.6523|-4.7245
Vigo|42.2406|-8.7207
Gijón|43.5322|-5.6611
Oviedo|43.3619|-5.8494
A Coruña|43.3623|-8.4115
Vitoria|42.8467|-2.6716
Granada|37.1773|-3.5986
San Sebastián|43.3183|-1.9812
Santander|43.4623|-3.8099
Pamplona|42.8125|-1.6458
Almería|36.8340|-2.4637
Burgos|42.3439|-3.6969
Salamanca|40.9701|-5.6635
Albacete|38.9943|-1.8585
Huelva|37.2614|-6.9447
Logroño|42.4627|-2.4450
Badajoz|38.8794|-6.9707
León|42.5987|-5.5671
Cádiz|36.5271|-6.2886
Tarragona|41.1189|1.2445
Lleida|41.6176|0.6200
Girona|41.9794|2.8214
Castellón de la Plana|39.9864|-0.0513
Jaén|37.7796|-3.7849
Ourense|42.3358|-7.8639
Lugo|43.0097|-7.5568
Pontevedra|42.4310|-8.6444
Santiago de Compostela|42.8782|-8.5448
Cáceres|39.4753|-6.3724
Mérida|38.9161|-6.3437
Toledo|39.8628|-4.0273
Ciudad Real|38.9848|-3.9274
Cuenca|40.0704|-2.1374
Guadalajara|40.6330|-3.1668
Segovia|40.9429|-4.1088
Ávila|40.6567|-4.6818
Zamora|41.5033|-5.7446
Palencia|42.0096|-4.5288
Soria|41.7666|-2.4790
Teruel|40.3456|-1.1065
Huesca|42.1362|-0.4087
Ceuta|35.8894|-5.3213
Melilla|35.2923|-2.9381`.split('\n').map(l => { const [n, la, lo] = l.split('|'); return { n, la: +la, lo: +lo }; });
const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function lugares(vista) {
  const q = new URLSearchParams(location.search), b = document.createElement('button'), d = document.createElement('dialog'); b.id = 'lugar'; b.type = 'button'; b.tabIndex = -1; b.textContent = q.get('mapa') === 'es' ? 'Cambiar de lugar' : 'Conducir por España'; d.id = 'lugares';
  d.innerHTML = '<form method="dialog"><h2>¿Dónde empiezas?</h2><input id="lbus" type="text" autocomplete="off" spellcheck="false" placeholder="Ciudad o coordenadas: 40.4168, -3.7038" aria-label="Ciudad o coordenadas"><ul id="llis"></ul><p>Mapa real con tráfico. El piloto se activa donde ve las líneas del carril; en calles sin líneas no entra. Aquí no ve los semáforos ni elige ruta en los cruces: ahí conduces tú.</p><menu><button type="button" id="lcir">Ir al circuito</button><button type="submit">Cerrar</button></menu></form>';
  vista.append(b); document.body.append(d); const bus = d.querySelector('#lbus'), lis = d.querySelector('#llis'); let V = [];
  const ir = p => { const n = new URLSearchParams(location.search); for (const k of ['s', 'v', 'carril', 'mapa', 'lat', 'lon', 'circuito']) n.delete(k); if (p) { n.set('mapa', 'es'); n.set('lat', p.la); n.set('lon', p.lo); } else n.set('circuito', ''); location.search = n; };
  const pinta = () => {
    const t = llano(bus.value.trim()), c = t.match(/^(-?\d+(?:[.]\d+)?)[\s,;]+(-?\d+(?:[.]\d+)?)$/); V = c ? [{ n: 'Ir a ' + c[1] + ', ' + c[2], la: +c[1], lo: +c[2] }] : L.filter(p => llano(p.n).includes(t));
    if (c && !(V[0].la > 27 && V[0].la < 44 && V[0].lo > -18.5 && V[0].lo < 4.6)) V = []; lis.replaceChildren(...V.map(p => { const li = document.createElement('li'), a = document.createElement('button'); a.type = 'button'; a.textContent = p.n; a.onclick = () => ir(p); li.append(a); return li; })); if (!V.length) { const li = document.createElement('li'); li.textContent = c ? 'Esas coordenadas quedan fuera de España' : 'Sin resultados. Prueba con coordenadas.'; lis.append(li); }
  };
  const abre = () => { if (d.open) return; document.exitPointerLock?.(); bus.value = ''; pinta(); d.showModal(); bus.focus(); };
  bus.oninput = pinta; for (const e of ['keydown', 'keyup']) d.addEventListener(e, x => x.stopPropagation()); bus.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (V.length) ir(V[0]); } });
  d.querySelector('#lcir').onclick = () => ir(null); b.onclick = abre; { const q = new URLSearchParams(location.search); if (!['mapa', 'circuito', 's', 'paso', 'semilla'].some(k => q.has(k))) abre(); } /* sin nada elegido, lo primero es preguntar dónde */ return { abre, abierto: () => d.open };
}
