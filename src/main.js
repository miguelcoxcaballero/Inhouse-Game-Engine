// Arranque y bucle principal del simulador.
import { lugares } from './lugares.js';
import * as THREE from 'three';
import { Road } from './road.js';
import { Megane } from './megane.js';
import { sustituto } from './glb.js';
import { cargarTexturas, T } from './mundo/base.js';
import { crearCielo, SOL, HORA, HORAS, H as LUZ } from './mundo/cielo.js';
import { terreno, calzada, uCam } from './mundo/suelo.js';
import { equipar } from './mundo/via.js';
import { cargarLetra } from './mundo/obras.js';
import { ciudad } from './mundo/ciudad.js';
import { Vegetacion } from './mundo/plantas.js';
import { crearRender, Imagen, CALIDAD, Escalado } from './render.js';
import { Coche } from './fisica.js';
import { Entrada } from './entrada.js';
import { Camara } from './camara.js';
import { Sonido } from './sonido.js';
import { Sensores } from './sensores.js';
import { Puente } from './puente.js';
import { Camara360 } from './camara360/panel.js';
import { Trafico } from './trafico.js';
import { Interfaz } from './interfaz.js';
import { Movil } from './movil.js';
import { aGeo } from './geo.js';
import { comparar } from './comparar.js';
import { CAMARAS } from './sensores.js';
import { MandosTeclas } from './coche/mandos-teclas.js';
import { Espejos } from './coche/mandos-espejos.js';
import { Recorte } from './recorte.js';
import { Objetos } from './mundo/objetos.js';
import { Gente } from './mundo/peatones.js';
import { Siembra, sitioMapa, sitioCircuito } from './mundo/siembra.js';
const q = new URLSearchParams(location.search), $ = i => document.getElementById(i), carga = (t, f) => { $('fase').textContent = t; $('barra').style.width = f * 100 + '%'; return new Promise(r => setTimeout(r, 0)); };
const S = window.sim = { q, listo: false }; const errores = S.errores = []; addEventListener('error', e => errores.push(String(e.message))); addEventListener('unhandledrejection', e => errores.push(String(e.reason?.stack || e.reason)));
const tam = () => { const v = $('vista'); return [Math.max(2, v.clientWidth), Math.max(2, v.clientHeight)]; };
const climaObj = m => { if (!m) return { roca: [1.04, .98, .88] }; const { lat, lon } = m.base.P.aLL ? (([lat, lon]) => ({ lat, lon }))(m.base.P.aLL(0, 0)) : { lat: 40, lon: -3 }, humedo = lat > 42.9 && lon < -1.2 || lat > 41.9 && lon < -7.4; return { humedo, sequia: lat < 38.6 ? .72 : lat > 42.2 ? .35 : .6, roca: humedo ? [.86, .88, .86] : lat < 38.8 ? [1.08, .98, .84] : lon < -4 && lat < 41.5 ? [.95, .95, .93] : [1.1, 1.02, .90] }; }; // granito gris al oeste, caliza clara al este, tonos cálidos al sur
async function arrancar() {
  if (q.has('paso') && !q.has('panel')) document.body.classList.add('sinp'); const conMovil = q.has('movil') || !q.has('paso') && localStorage.getItem('movil') === '1'; document.body.classList.toggle('conm', conMovil);
  const semilla = +(q.get('semilla') || 7), nivel = q.get('calidad') || localStorage.getItem('calidad') || 'alta', cal = { ...(CALIDAD[nivel] || CALIDAD.alta) }; if (q.has('textura')) cal.aTextura = tam(); for (const k of ['ao', 'brillo', 'msaa', 'sombras', 'hierba', 'expo', 'rayos', 'movim']) if (q.has(k)) cal[k] = +q.get(k); await carga('Iniciando gráficos', .02);
  let texListas, yoAntes = null; const pMapa = q.get('mapa') === 'es' ? import('./mapa/modo.js').then(m => m.crear(q, carga, errores, new Promise(r => { texListas = r; }), cal)) : null; pMapa?.catch(() => { }); /* el mapa se descarga y construye en su worker mientras cargan las texturas */ const render = S.render = T.render = await crearRender(q); const gpu = S.gpu = render.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2'; $('vista').append(render.domElement); const dpr = Math.min(q.has('dpr') ? +q.get('dpr') : Math.min(devicePixelRatio, cal.dpr), 2); render.setPixelRatio(dpr); render.setSize(...tam());
  await cargarTexturas(f => { $('barra').style.width = 5 + f * 35 + '%'; }, false, q.has('aniso') ? +q.get('aniso') : cal.aniso, { render, lado: q.has('tex') ? +q.get('tex') : cal.tex || 2048 }); S.texturas = T.listas; texListas?.();
  // La carga del catálogo es independiente del terreno. Empezar con tiempo
  // permite sembrar las aceras antes de mostrar la primera imagen.
  const conObjetos = !(q.get('sin') || '').includes('objetos');
  const nGe = pMapa && q.has('gente') ? Math.min(64, +q.get('gente')) : 0;
  function preparaObjetos() {
    const obj = new Objetos(null, cal);
    obj.gente = nGe;
    S.objListos = obj.carga().catch(e => errores.push('objetos: ' + (e.stack || e)));
    return obj;
  }
  const anticipados = conObjetos && preparaObjetos();
  await carga('Trazando carretera', .42); if (pMapa) { await cargarLetra(); yoAntes = await sustituto('modelos/coche.glb') || new Megane({ tam: cal.dpr > 1 ? 4096 : 2048 }); await carga('Construyendo zona', .5); } const mapa = S.mapa = await pMapa; if (mapa?.casas?.M && LUZ.noche) mapa.casas.noche(LUZ.noche); const road = S.road = mapa ? mapa.red : new Road(semilla), escena = S.escena = new THREE.Scene(); const cielo = S.cielo = crearCielo(render, escena, cal);
  await cargarLetra(); await carga('Levantando terreno', .5); const mundo = new THREE.Group(); escena.add(mundo); const sin = (mapa ? 'terreno,calzada,via,ciudad,veg,aparcados' : q.get('sin') || '').split(','); if (mapa) mapa.mundo(escena); if (!sin.includes('terreno')) S.nv = terreno(road, mundo, q.has('simple')); if (!sin.includes('calzada')) calzada(road, mundo); await carga('Señales y biondas', .66); if (!sin.includes('via')) equipar(road, escena); await carga('Construyendo ciudad', .72); if (!sin.includes('ciudad')) ciudad(road, escena, cal); await carga('Plantando', .84); const veg = S.veg = mapa && !(q.get('sin') || '').includes('veg') ? mapa.vegetacion(escena, cal) : sin.includes('veg') ? { actualizar() { } } : new Vegetacion(road, escena, cal);
  if (conObjetos) {
    S.obj = anticipados.montar(escena);
    if (nGe) { S.gente = new Gente(mapa.red, nGe, { obst: (x, z, d) => S.obj.cerca(x, z, d) }); S.obj.and = S.gente.L; if (mapa.trafico) mapa.trafico.gente = S.gente.bloqueos; }
    if (mapa?.trafico?.sem) mapa.trafico.sem.obj = S.obj;
    S.siem = new Siembra(S.obj, mapa ? sitioMapa(mapa, S.obj, climaObj(mapa)) : sitioCircuito(road, S.obj), road.noise, climaObj(mapa));
  }
  const s0 = (q.has('s') ? +q.get('s') : .009) * road.L, coche = S.coche = mapa ? new mapa.Coche(road) : new Coche(road, s0, +(q.get('carril') || 2)); if (q.has('v')) coche.vx = +q.get('v') / 3.6;
  await carga('Montando el Megane', .9); const yo = S.yo = yoAntes || await sustituto('modelos/coche.glb') || new Megane({ tam: cal.dpr > 1 ? 4096 : 2048 }); escena.add(yo.grupo); yo.capa(1); cielo.capas(1); const sens = S.sens = new Sensores(render, escena, cielo, { muestras: q.has('ms') ? +q.get('ms') : 4, semilla });
  await carga('Poniendo tráfico', .92); const tra = S.tra = mapa ? mapa.trafico : new Trafico(road, escena, { n: q.has('trafico') ? +q.get('trafico') : 46, aparcados: !sin.includes('aparcados'), semilla });
  const ent = S.ent = new Entrada(render.domElement), cam = S.cam = new Camara(tam()[0] / tam()[1]), son = S.son = new Sonido(), img = S.img = new Imagen(render, escena, cam.c, cal); cam.c.layers.enable(1); const esc = S.esc = new Escalado(img, q.has('paso')); esc.veg = veg; if (q.has('cam')) cam.modo = +q.get('cam');
  const esp = S.esp = yo.u && !sin.includes('espejos') ? new Espejos(render, escena, cielo, yo, cal) : null; const rec = S.rec = q.has('sinrecorte') ? {  } : new Recorte(S, render, escena); if (rec.coche && yo.u) rec.coche(yo); img.esp = esp; const redim = () => { const [w, h] = tam(); cam.c.aspect = w / h; cam.c.updateProjectionMatrix(); render.setSize(w, h); }; addEventListener('resize', redim); const ui = S.ui = new Interfaz(CAMARAS); S.verdad = () => comparar(S);
  // Móvil: S.geo pasa el coche a latitud y longitud; un mapa real la sustituye. Si la simulación está parada (pestaña oculta), la velocidad es 0.
  S.geo = mapa ? c => mapa.geo(c) : aGeo; let tG = -1, hG = 0; const mov = S.movil = new Movil(() => { const g = S.geo(coche), n = performance.now(); if (S.t !== tG) { tG = S.t; hG = n; } return n - hG > 1000 ? { ...g, vel: 0 } : g; }, { puerto: +q.get('puente') || undefined }); mov.mostrar(conMovil);
  const M = S.M = new THREE.Matrix4(), susp = new THREE.Matrix4(), eu = new THREE.Euler(), luces = S.luces = { izq: 0, der: 0, on: 0, faros: LUZ.noche ? 1 : 0, t: 0 }; let acum = 0; const DT = 1 / 120;
  const sitio = lugares(document.body);
  const eventos = () => { for (const e of ent.sacar()) { if (mt.evento(e)) continue; if (e === 'KeyJ') sitio.abre(); else if (e === 'KeyV') { cam.modo = (cam.modo + 1) % 4; } else if (e === 'Digit3' || e === 'Numpad3') { if (c360?.ver() && document.body.classList.contains('sinp')) { document.body.classList.remove('sinp'); redim(); } } else if (e === 'KeyH') luces.faros = luces.faros ? 0 : 1; else if (e === 'ArrowLeft') { luces.izq = !luces.izq; luces.der = 0; luces.t = 0; pue.intermitente(luces.izq ? -1 : 0); } else if (e === 'ArrowRight') { luces.der = !luces.der; luces.izq = 0; luces.t = 0; pue.intermitente(luces.der ? 1 : 0); } else if (e === 'KeyR') { const f = road.surface(coche.x, coche.z, coche.hint); coche.colocar(f.s, 2, f.u < 0 ? -1 : 1); cam.yaw = cam.y = null; c360?.limpia(); if (S.auto) { S.auto = false; pue.activar(false, 'Coche recolocado: conduces tú'); } else di('Coche recolocado', 2); } else if (e === 'piloto') { if (!S.auto && coche.vx < -.6) { son.rechazo(); di('Detén el coche para activar el piloto'); } else pue.activar(!S.auto, 'Piloto desactivado'); } else if (e === 'fija+' || e === 'fija-') { if (S.auto) { pue.manda({ k: 'fija', d: e === 'fija+' ? 5 : -5 }); son.fija(e === 'fija+'); } } else if (e === 'F1') ui.verAyuda(); else if (e === 'KeyP') { if (!mapa) ui.cmp = !ui.cmp; } else if (e === 'Tab') { document.body.classList.toggle('sinp'); redim(); } else if (e === 'KeyM') { const si = document.body.classList.toggle('conm'); localStorage.setItem('movil', si ? '1' : '0'); mov.mostrar(si); redim(); } else if (e === 'KeyK') { const L = Object.keys(CALIDAD), n = L[(L.indexOf(nivel) + 1) % L.length]; localStorage.setItem('calidad', n); const u = new URL(location.href); u.searchParams.delete('calidad'); location.href = u; } else if (e === 'KeyO') { const L = Object.keys(HORAS), n = L[(L.indexOf(HORA) + 1) % L.length]; localStorage.setItem('hora', n); const u = new URL(location.href); u.searchParams.delete('hora'); location.href = u; } } };
  const pue = S.pue = new Puente(sens, q.has('paso')); const c360 = S.c360 = q.has('paso') && !q.has('panel') && !q.has('c360') ? null : new Camara360(document.getElementById('v360'), CAMARAS); pue.c360 = c360; if (q.has('c360')) c360.ver(true); S.t = 0; S.auto = false; S.msj = null; const di = (t, d = 3) => { S.msj = { t, hasta: S.t + d }; }, mt = S.mt = new MandosTeclas(S, di);
  S.avisos = () => { for (const e of pue.ev.splice(0)) { if (e.tipo === 'activado') { S.auto = true; coche.atras = false; son.activar(); di('Piloto activado'); if (luces.izq || luces.der) pue.intermitente(luces.izq ? -1 : 1); } else if (e.tipo === 'desactivado') { S.auto = false; son.desactivar(); di(e.texto || 'Piloto desactivado'); } else if (e.tipo === 'toma') { son.aviso(); di(e.texto, 5); } else if (e.tipo === 'limite') { } else if (e.tipo === 'rechazo') { son.rechazo(); di(e.texto); } else if (e.tipo === 'fin_cambio') { luces.izq = luces.der = 0; S.cambios = (S.cambios || 0) + (e.texto === 'Cambio completado'); di(e.texto); } else di(e.texto); } };
  // mezcla de mandos: la persona siempre manda; frenar o girar desactiva, acelerar solo lo anula mientras se pisa
  S.mandar = o => { if (S.auto && (o.frena || o.gira || o.mano)) { S.auto = false; ent.sinAtras = true; pue.activar(false, o.mano ? 'Freno de mano: conduces tú' : o.gira ? 'Has girado: conduces tú' : 'Has frenado: conduces tú'); } const p = pue.est; if (!S.auto || !p?.activo) return o; ent.dir = 0; return { ...o, automatico: true, dir: p.ord.dir, gas: o.acelera ? Math.max(o.gas, p.ord.gas) : p.ord.gas, freno: o.acelera ? 0 : p.ord.freno }; };
  S.fisica = (dt, o) => { acum = Math.min(acum + dt, .1); while (acum >= DT - 1e-9) { coche.paso(DT, o); acum -= DT; } S.t += dt; S.obj?.choca(coche, mapa ? mapa.red.ox : 0, mapa ? mapa.red.oz : 0); tra.paso(dt, coche); };
  S.probar = async (dt, tiempos) => { S.postura(); tra.dibujar(coche, luces.faros, S.t); if (S.gente) { cam.c.position.setFromMatrixPosition(S.Mc); S.objetos(0, 0); } await pue.pasoPrueba(S.t, coche, { acelera: false }, S.Mc, tiempos); S.avisos(); S.fisica(dt, S.mandar({ gas: 0, freno: 0, dir: 0, mano: 0 })); if (mapa) mapa.paso(coche); };
  S.mover = dt => { eventos(); const m = ent.paso(dt, coche); pue.tic(S.t, coche, { acelera: m.acelera }); S.avisos(); S.fisica(dt, S.orden = S.mandar(m)); if (mapa) mapa.paso(coche); };
  S.postura = () => { eu.set(-coche.pit0, Math.PI / 2 - coche.yaw, -coche.rol0, 'YXZ'); M.makeRotationFromEuler(eu).setPosition(coche.x, coche.y0, coche.z); eu.set(-(coche.pit - coche.pit0), 0, -(coche.rol - coche.rol0)); susp.makeRotationFromEuler(eu); susp.setPosition(0, coche.y - coche.y0, 0); S.Mc = M.clone().multiply(susp); yo.actualizar(M, susp, coche.rueda, -coche.dir); foco.set(coche.x, coche.y, coche.z); cielo.seguir(foco); rec.mat = true; }; const foco = new THREE.Vector3();
  const cruce = LUZ.noche ? new THREE.SpotLight('#ffe2b8', 420, 90, .55, .75, 2) : null, _f = new THREE.Vector3(); if (cruce) escena.add(cruce, cruce.target); // luz de cruce propia: solo existe si se elige el anochecer
  let tGe = null, tCi = -9; const yoG = {}, MG = { yo: yoG, coches: null, semaforo: (v, s, T) => mapa.trafico?.sem?.peaton(v, s, T) ?? null }, zanG = k => S.obj.piezas[k]?.anda?.zancada || 1.29; S.objetos = (ms = 1.2, min = 0) => { if (!S.obj?.listo) return; const ox = mapa ? mapa.red.ox : 0, oz = mapa ? mapa.red.oz : 0, p = cam.c.position; try { S.siem.paso(p.x + ox, p.z + oz, ms, min); if (S.gente && S.obj.Pe) { const X = coche.x + ox, Z = coche.z + oz; if (!S.obj.hayGente) { if (!S.obj.trayendo && Math.abs(S.t - tCi) > 2) { tCi = S.t; if (S.gente.ciudad(X, Z)) S.obj.trae().catch(e => console.warn('objetos: sin gente', e.message)); } } else { const dt = tGe === null ? 0 : S.t - tGe; if (tGe === null) S.gente.ini = Math.abs(coche.vx) < 1 || S.t < 8; tGe = S.t; Object.assign(yoG, { X, Z, ux: Math.cos(coche.yaw), uz: Math.sin(coche.yaw), v: coche.vx }); MG.coches = mapa.trafico?.v; if (S.siem.lista !== false && S.gente.paso(Math.max(0, dt), X, Z, zanG, MG)) S.obj.sucio = true; } } S.obj.actualizar(p, ox, oz); S.obj.camina(p); } catch (e) { errores.push('objetos: ' + e.stack); S.siem.paso = () => { }; } /* un fallo aquí no puede parar el juego */ };
  S.pintar = (dt, soloMapa = false) => {
    S.postura();
    if (soloMapa) {
      // Mantener el origen y los objetos de la vía. La malla de cada
      // vehículo y las luces 3D se actualizan de nuevo al salir del plano.
      tra.origen?.();
      if (tra.sem?.m) tra.sem.planta();
    } else tra.dibujar(coche, luces.faros, S.t);
    luces.t += dt; const pr = (luces.izq || luces.der) && luces.t % .72 < .38; if (pr !== luces.on) { luces.on = pr; son.tic(pr); }
    if (cruce) { cruce.intensity = luces.faros ? 420 : 0; cruce.position.set(0, .68, 2.05).applyMatrix4(S.Mc); cruce.target.position.copy(_f.set(-.4, -.55, 22).applyMatrix4(S.Mc)); }
    yo.luces(coche.freno > .02 || coche.mano > .5 ? 1 : 0, luces.faros, pr && luces.izq ? 1 : 0, pr && luces.der ? 1 : 0); mt.paso(dt); cam.actualizar(dt, coche, ent, S.Mc, road); uCam.value.copy(cam.c.position); cielo.esf.position.copy(cam.c.position); veg.mira?.(cam.c); veg.actualizar(cam.c.position, coche.info.s); S.objetos(); rec.mat = true; son.paso(coche, ent.k('KeyE'), cam.modo === 3); coche.choque = 0; img.coche = S.Mc;
    if (!soloMapa) { img.dibujar(dt); esp?.paso(cam.modo === 3, cam.c); }
  };
  await carga('Colocando objetos', .925);
  if (S.obj) {
    // Las mallas ya pueden haber llegado y estar preparando el atlas.
    // Darles margen aquí evita bloquearlas con la compilación del dibujo.
    // Con la red parada se puede entrar y el catálogo se incorpora al llegar.
    let limite;
    try {
      await Promise.race([
        S.objListos,
        new Promise(r => { limite = setTimeout(r, q.has('paso') ? 60000 : 6000); })
      ]);
    } finally { clearTimeout(limite); }
    S.objIni = true;
  }
  if (mapa?.casas) await mapa.casas.arranca(coche.x + mapa.red.ox, coche.z + mapa.red.oz);
  await carga('Compilando sombreadores', .93);
  // Solo durante la carga. En marcha se siguen repartiendo los trozos de
  // suelo y las casillas de objetos entre fotogramas.
  if (mapa) mapa.volcar(Infinity);
  // En el circuito, la suspensión se calcula al dar el primer paso de
  // física. Antes de ese instante la matriz del coche no es válida.
  if (mapa) {
    S.postura();
    cam.c.position.setFromMatrixPosition(S.Mc);
  } else cam.c.position.set(coche.x, coche.y, coche.z);
  // Vaciar solo la cola de las 149 casillas iniciales. Las que aún no
  // tienen suelo se recuperan cuando su tesela termine de montarse.
  S.objetos(0, Infinity);
  S.mover(DT);
  S.pintar(DT);
  // Mientras se compila la primera imagen pueden llegar la otra acera o
  // las mallas. Dar un turno al navegador sin esperar nuevas descargas.
  await carga('Preparando la calle', .97);
  let suelo = false;
  if (mapa) {
    const x = coche.x + mapa.red.ox, z = coche.z + mapa.red.oz;
    // Siete casillas de 24 m y la del centro. Una esquina puede caer en
    // otra tesela aunque el coche siga en la que se cargó al principio.
    for (const dx of [-192, 192]) for (const dz of [-192, 192]) {
      const t = mapa.zonas.get(mapa.base.P.tesela(x + dx, z + dz).join('_'));
      if (t && !t.lejana && (!t.puesto || t.falta)) suelo = true;
    }
    if (suelo) {
      mapa.volcar(Infinity);
      mapa.casas.paso(x, z);
      veg.actualizar(cam.c.position, coche.info.s, true);
    }
  }
  if (suelo || (S.obj?.listo && (!S.siem.H.size || S.siem.cola.length))) {
    S.objetos(0, Infinity);
    rec.mat = true;
    img.dibujar(DT);
  }
  // Compilar las vistas antes de dar el control. Estos dibujos no se
  // envían al piloto. El reloj y la posición GPS del coche quedan intactos.
  // WebGPU envía los dibujos a una cola. Adelantarlos aquí duplicaría
  // el trabajo de la primera vista sin liberar antes los mandos.
  if (!q.has('paso') && !render.backend.isWebGPUBackend) {
    await carga('Preparando las cámaras', .99);
    const centro = cielo.esf.position.clone(), destino = render.getRenderTarget();
    try {
      cielo.congelar(true);
      cielo.esf.position.setFromMatrixPosition(S.Mc);
      cielo.persona?.(false);
      sens.del.dibujar(escena, S.Mc, S.t);
      sens.tras.dibujar(escena, S.Mc, S.t);
    } catch (e) {
      // Un fallo de la preparación opcional no debe impedir la conducción.
      console.warn('Se volverá a dibujar la cámara en marcha.', e);
    } finally {
      render.setRenderTarget(destino);
      cielo.esf.position.copy(centro);
      cielo.persona?.(true);
      cielo.congelar(false);
      rec.mat = true;
    }
  }
  // Solo si se agotó el plazo del catálogo. Al llegar, repartir las
  // casillas entre varios turnos, aunque la gráfica tarde en dar imágenes.
  // Al cambiar de zona manda de nuevo el bucle normal de conducción.
  if (!q.has('paso') && S.obj && !S.siem.ini) {
    S.objListos.then(() => {
      if (!S.obj.listo) return;
      const p = cam.c.position;
      const x = p.x + (mapa?.red.ox || 0), z = p.z + (mapa?.red.oz || 0);
      let i, j;
      function avanzar() {
        if (document.hidden || (i !== undefined && (S.siem.pi !== i || S.siem.pj !== j))) return;
        try {
          S.siem.paso(x, z, 3.5, 1);
          i = S.siem.pi; j = S.siem.pj;
          if (S.siem.cola.length) setTimeout(avanzar, 5);
        } catch (e) { errores.push('objetos: ' + (e.stack || e)); }
      }
      avanzar();
    });
  }
  $('carga').remove(); S.listo = true; if (q.has('medir')) import('./medir.js').then(m => m.medir(S)).catch(e => errores.push('medir: ' + e.stack)); let ant = performance.now(), nf = 0, tf = ant;
  const graf = S.grafica = (() => { // qué gráfica dibuja de verdad: en portátiles el navegador puede coger la integrada
    const a = render.backend.device?.adapterInfo, g = render.backend.gl || ui.v.g; let t = ''; try { const e = g?.getExtension('WEBGL_debug_renderer_info'); t = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { }
    const n = (/ANGLE \([^,]+, (.+?) \(0x/.exec(t)?.[1] || t).replace(/ Direct3D.*|NVIDIA |GeForce | GPU$/g, '').trim(), w = [a?.vendor, a?.architecture].filter(Boolean).join(' '), igual = !a?.vendor || t.toLowerCase().includes(a.vendor); // la vista 3D del panel es WebGL y puede ir por otra gráfica
    return { n: igual ? n : w, lenta: /intel|llvmpipe|swiftshader|basic render|radeon\(tm\) graphics|radeon graphics/i.test(igual ? t : w) }; })();
  let js = 0; if (graf.lenta) di(`El navegador está usando ${graf.n || 'una gráfica lenta'}, no tu tarjeta dedicada. Cámbialo en Windows: Configuración, Pantalla, Gráficos, tu navegador, Alto rendimiento`, 14);
  if (!q.has('paso')) {
    // Solo se detiene si el conductor lo elige. Un fallo al cargar el
    // complemento del móvil no impide seguir usando la carretera.
    let ceder, ritmo, pausa = false, cargandoRitmo = false;
    let visor, cargandoVisor = false;
    function reiniciar(t) {
      ant = tf = t;
      nf = js = 0;
    }
    import('../puente/directo/pausa-usuario.mjs').then(({ pausaParaWaze }) => {
      ceder = pausaParaWaze(S, $('vista'), (activa, t) => {
        pausa = activa;
        ritmo?.pausa(t);
        reiniciar(t);
      });
    }).catch(() => console.warn('La pausa de Waze no está disponible en esta sesión.'));

    function dibujar() {
      const t = performance.now();
      if (ceder?.(t)) return;
      const dt = Math.min((t - ant) / 1000, .1);
      ant = t;
      if (ritmo) ritmo.mover(t, dt);
      else S.mover(dt);
      // En la vista 2D siguen activos los mandos, la física, el tráfico,
      // las colisiones y el sonido. Al salir se dibuja de nuevo en el acto.
      if (visor?.revisar()) {
        const panel = S.movil.dir;
        if (panel.puerto && (!panel.ultima || performance.timeOrigin+t-panel.ultima.t>=14)) panel.tick();
        S.pintar(dt,true);
        panel.plano.cuadro();
        return;
      }
      S.pintar(dt);
      esc.paso(dt);
      ui.paso(S, dt);
      c360?.paso(S.t, pue.est, luces.on && (luces.izq ? -1 : luces.der ? 1 : 0));
      const k = S.auto ? 1 : esc.ms > 20 ? 3 : 2;
      pue.camaras(S.Mc, S.t, ritmo?.frecuencia(k) ?? k);
      js += performance.now() - t;
      nf++;
      if (t - tf > 500) {
        $('fps').textContent = `${Math.round(nf * 1000 / (t - tf))} FPS · ${gpu} · ${graf.n} · ${nivel} ${Math.round(render.domElement.width * img.esc)}×${Math.round(render.domElement.height * img.esc)} · JS ${(js / nf).toFixed(1)} ms`;
        nf = js = 0;
        tf = t;
      }
    }

    render.setAnimationLoop(() => {
      if (visor?.revisar()) return dibujar();
      if (!cargandoVisor && (S.movil?.dir?.gps || S.movil?.dir?.marco || S.movil?.dir?.puerto)) {
        cargandoVisor = true;
        import('../puente/directo/vista-mapa.mjs').then(({ vistaMapa }) => {
          visor = vistaMapa(S,t => {
            ritmo?.pausa(t);
            reiniciar(t);
          }, () => pausa);
        }).catch(() => console.warn('Se mantiene el GPS lateral.'));
      }
      if (ritmo) return ritmo.cuadro();
      if (!cargandoRitmo && S.movil?.dir) {
        cargandoRitmo = true;
        import('../puente/directo/ritmo.mjs').then(({ ritmoDelMovil }) => {
          ritmo = ritmoDelMovil(S, dibujar, {
            reiniciar, enPausa: () => pausa || !!S.movil?.dir?.plano?.grande,
            resto: { leer: () => acum, vaciar: () => { acum = 0; } },
          });
        }).catch(() => console.warn('Se mantiene el ritmo normal del GPS.'));
      }
      dibujar();
    });
  }
}
arrancar().catch(e => { errores.push(String(e.stack || e)); console.error(e); $('fase').textContent = 'Error: ' + e.message; });
