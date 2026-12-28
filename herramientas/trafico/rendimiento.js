// La página de prueba no sustituye el modelo. Identifica qué clase recibió el
// simulador para que también se pueda medir la versión original en otro puerto.
const $ = id => document.getElementById(id);
const q = new URLSearchParams(location.search);
const perfil = q.get('flota') === 'estudio' ? 'estudio' : 'juego';
const nombre = perfil === 'juego' ? 'Juego' : 'Estudio';
$('perfil').textContent = nombre;
const visor = $('visor'), marco = document.querySelector('iframe');
const numero = v => v.toFixed(2).replace('.', ',');
const estado = t => { $('estado').textContent = t; };
let salir = null, informe = null;
// Cuenta las instancias enviadas por Fleet antes del recorte de la GPU.
// La carrocería, el vidrio y las ruedas contribuyen a la geometría, pero
// solo la primera incrementa el número de vehículos. Excluye el coche propio.
function carga(flotas) {
  let vehiculos = 0, mallas = 0, triangulos = 0;
  const niveles = [0, 0, 0], vistos = new Set();
  for (const f of Object.values(flotas)) {
    if (f.grupo) {
      if (vistos.has(f.grupo)) continue;
      vistos.add(f.grupo);
    }
    const lotes = f.niveles || [{ body: f.body, partes: [f.body, f.wheels] }];
    for (const [i, lote] of lotes.entries()) {
      if (!lote.body.visible || !lote.body.count) continue;
      vehiculos += lote.body.count;
      if (f.niveles) niveles[i] += lote.body.count;
      for (const pieza of lote.partes) {
        if (!pieza.visible || !pieza.count) continue;
        const geo = pieza.geometry;
        const indices = geo.index?.count ?? geo.getAttribute('position').count;
        triangulos += indices / 3 * pieza.count;
        ++mallas;
      }
    }
  }
  return { vehiculos, mallas, triangulos, niveles: niveles.some(Boolean) ? niveles : null };
}
function escalar() {
  marco.style.transform = 'scale(' + visor.clientWidth / Number(marco.width) + ')';
}
new ResizeObserver(escalar).observe(visor);
function medir() {
  const ancho = +$('ancho').value, alto = ancho * 9 / 16;
  const calidad = $('calidad').value, segundos = +$('duracion').value;
  const parametros = new URLSearchParams({ dpr: 1, semilla: 2026, trafico: 46, v: 90, s: .034, calidad });
  parametros.set('flota', perfil);
  if ($('motor').value === 'gl') parametros.set('gl', '');
  $('opciones').disabled = $('descargar').disabled = $('comprobar').disabled = $('dibujar').disabled = true;
  $('barra').value = 0;
  $('trafico').textContent = '';
  for (const id of ['activo', 'version', 'fps', 'p50', 'p95']) $(id).textContent = '—';
  informe = null;
  estado('Arrancando el simulador…');
  marco.width = ancho;
  marco.height = alto;
  visor.hidden = false;
  escalar();
  let inicioCarga = performance.now(), fin = false, cargado = false;
  const parar = mensaje => {
    fin = true;
    salir = null;
    marco.contentWindow.sim?.render?.setAnimationLoop(null);
    $('opciones').disabled = $('comprobar').disabled = $('dibujar').disabled = false;
    $('descargar').disabled = !informe;
    estado(mensaje);
  };
  salir = parar;
  marco.onload = () => { cargado = true; };
  marco.src = '../../?' + parametros;
  function pendiente() {
    if (fin) return;
    const sim = cargado && marco.contentWindow.sim;
    if (sim?.errores?.length) return parar('El simulador devolvió un error. ' + sim.errores[0]);
    if (performance.now() - inicioCarga > 240000) return parar('Se agotó el tiempo de arranque.');
    if (!sim?.listo) return setTimeout(pendiente, 150);
    const nueva = Object.values(sim.tra.flotas).every(f => f.niveles?.length === 3);
    const flota = nueva ? nombre : 'Original';
    $('version').textContent = flota;
    $('activo').textContent = sim.gpu;
    // El panel del conductor reserva una franja lateral. Ocultarlo únicamente
    // en este marco hace que la resolución elegida corresponda al lienzo 3D.
    marco.contentDocument.body.classList.add('sinp');
    marco.contentDocument.body.classList.remove('conm');
    const win = marco.contentWindow;
    win.dispatchEvent(new win.Event('resize'));
    sim.esc.quieto = true;
    sim.esc.pon(0);
    const lienzo = sim.render.domElement;
    if (lienzo.width !== ancho || lienzo.height !== alto)
      return parar('El tamaño real del lienzo difiere de la resolución elegida. Revisa el zoom de la ventana.');
    const inicial = carga(sim.tra.flotas);
    const intervalos = [], calentamiento = performance.now() + 5000;
    let inicio = null, ultimo = null;
    estado('Calentando el motor gráfico…');
    const pintar = sim.pintar;
    sim.pintar = dt => {
      pintar(dt);
      const ahora = performance.now();
      if (fin || ahora < calentamiento) return;
      if (sim.errores.length) return parar('El simulador devolvió un error. ' + sim.errores[0]);
      if (inicio === null) {
        inicio = ultimo = ahora;
        estado('Midiendo los fotogramas del simulador…');
        return;
      }
      intervalos.push(ahora - ultimo);
      ultimo = ahora;
      const tiempo = (ahora - inicio) / 1000;
      const fps = intervalos.length / tiempo;
      $('barra').value = tiempo / segundos;
      if (intervalos.length % 15 === 0) $('fps').textContent = numero(fps);
      if (tiempo < segundos) return;
      const orden = [...intervalos].sort((a, b) => a - b);
      const cuantil = p => orden[Math.ceil(orden.length * p) - 1];
      const final = carga(sim.tra.flotas);
      informe = {
        flota, motor: sim.gpu, ancho, alto, calidad, parametros: Object.fromEntries(parametros),
        escala: 1, calentamientoS: 5, tiempoS: tiempo, fps, p50ms: cuantil(.5), p95ms: cuantil(.95),
        intervalosMs: intervalos, trafico: { inicial, final }
      };
      $('trafico').textContent = 'Al terminar, la flota envió ' + final.vehiculos + ' vehículos en ' +
        final.mallas + ' mallas con ' + final.triangulos.toLocaleString('es-ES') +
        ' triángulos antes del recorte. Estas cifras excluyen tu coche y los pases de sombras.';
      $('fps').textContent = numero(fps);
      $('p50').textContent = numero(informe.p50ms) + ' ms';
      $('p95').textContent = numero(informe.p95ms) + ' ms';
      sim.pintar = pintar;
      parar(intervalos.length + ' intervalos medidos en ' + numero(tiempo) + ' s.' +
        (intervalos.length < 60 ? ' Muestra corta. Para una cifra estable, usa una duración mayor.' : ''));
    };
  }
  pendiente();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && salir) salir('Prueba interrumpida al ocultar la pestaña. Repite con la ventana visible.');
});
if (q.has('gl')) $('motor').value = 'gl';
const vuelta = new URLSearchParams({ flota: perfil });
for (const clave of ['gl', 'tipo', 'nivel']) if (q.has(clave)) vuelta.set(clave, q.get(clave));
document.querySelector('a').search = vuelta;
$('iniciar').onclick = medir;
$('comprobar').onclick = async () => {
  $('opciones').disabled = $('comprobar').disabled = $('dibujar').disabled = true;
  $('cpu').textContent = 'Comprobando los ocho modelos y las actualizaciones de tráfico…';
  try {
    const { comprobar } = await import('./comprobar.js');
    const r = comprobar();
    $('cpu').textContent = r.tipos + ' modelos correctos. Flota activa «' + r.flota + '». ' +
      r.muestras + ' actualizaciones con un tiempo medio de ' + numero(r.mediaMs) + ' ms, una mediana de ' +
      numero(r.p50ms) + ' ms y un percentil 95 de ' + numero(r.p95ms) + ' ms. Media de ' +
      numero(r.vehiculosMedios) + ' vehículos por actualización. ' +
      'Los intervalos menores que la resolución del reloj pueden figurar como cero.';
  } catch (e) {
    $('cpu').textContent = 'Falló la prueba. ' + e.message;
    console.error(e);
  } finally {
    $('opciones').disabled = $('comprobar').disabled = $('dibujar').disabled = false;
  }
};
$('descargar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(informe)], { type: 'application/json' }));
  a.download = 'rendimiento-' + informe.flota.toLowerCase() + '-' + informe.motor + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('dibujar').onclick = async () => {
  $('opciones').disabled = $('comprobar').disabled = $('dibujar').disabled = true;
  $('dibujo').textContent = 'Dibujando los tres niveles de cada modelo…';
  try {
    const { comprobarDibujo } = await import('./comprobar.js');
    const r = await comprobarDibujo($('motor').value === 'gl');
    const maximo = Math.max(...r.resultados.map(m => m.llamadas));
    $('dibujo').textContent = r.motor + ' · ' + r.resultados.length + ' modelos · ' +
      r.materiales + ' materiales compartidos · ' + maximo + ' llamadas por modelo con los tres niveles activos. ' +
      'La escena vacía empleó ' + r.fondo.llamadas + ' y el máximo total fue de ' +
      Math.max(...r.resultados.map(m => m.totales)) + '.';
  } catch (e) {
    $('dibujo').textContent = 'Falló la prueba. ' + e.message;
    console.error(e);
  } finally {
    $('opciones').disabled = $('comprobar').disabled = $('dibujar').disabled = false;
  }
};
