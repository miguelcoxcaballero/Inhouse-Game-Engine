// Una GPU real no necesita este cambio. Solo ante un rasterizador por CPU
// se puede dejar libre la gráfica al crear el segundo contexto de WebGL.
export function crearPrioridad(sim, avisar) {
  const software = /swiftshader|llvmpipe|lavapipe|basic render/i.test(sim.grafica?.n || '');
  let intento, inicio = 0, esperando = false;
  function continuar(t) {
    if (!esperando) return;
    esperando = false;
    avisar(false, t);
  }
  function ceder(t) {
    if (!software) return false;
    const m = sim.movil?.dir;
    const fase = m?.estado?.[0];
    const creando = m?.puerto && (fase === 'Iniciando' || fase === 'Encendiendo Android' ||
      fase === 'Iniciando la aceleración gráfica');
    const manual = m?.activo && !m.gps && !sim.auto && !sim.pue?.est?.activo;
    if (esperando && (!creando || !manual || m.puerto !== intento || t < inicio || t - inicio >= 20000)) {
      continuar(t);
    }
    // El canal es nuevo en cada arranque. No pausar al regresar al teléfono
    // ni repetir la pausa aunque tarde más de los veinte segundos previstos.
    if (creando && intento !== m.puerto) {
      intento = m.puerto;
      inicio = t;
      if (manual) {
        esperando = true;
        avisar(true,t);
      }
    }
    return esperando;
  }
  ceder.continuar = () => continuar(performance.now());
  return ceder;
}

export function prioridadDeAndroid(sim, vista, observar) {
  let cartel;
  const ceder = crearPrioridad(sim, (si,t) => {
    observar?.(si,t);
    if (!si) {
      cartel?.remove();
      cartel = null;
      removeEventListener('keydown', tecla);
      return;
    }
    cartel = document.createElement('div');
    cartel.setAttribute('role','status');
    cartel.style.cssText = 'position:absolute;bottom:15%;left:50%;transform:translateX(-50%);' +
      'width:max-content;max-width:94%;box-sizing:border-box;z-index:11;background:#152337f2;' +
      'color:white;font:500 14px/1.35 system-ui;padding:12px 16px;border-radius:14px;' +
      'display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:center;text-align:center';
    const mensaje = document.createElement('span');
    mensaje.textContent = 'Pausa breve para iniciar la pantalla de Android';
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.style.cssText = 'background:#fff;color:#152337;cursor:pointer;font:600 14px system-ui;' +
      'padding:9px 14px;border:0;border-radius:9px;white-space:nowrap';
    boton.textContent = 'Reanudar';
    boton.onclick = ceder.continuar;
    cartel.append(mensaje,boton);
    vista.appendChild(cartel);
    addEventListener('keydown', tecla);
  });
  function tecla(e) {
    if (['Escape','KeyM','KeyW','KeyS','KeyA','KeyD','Space'].includes(e.code)) ceder.continuar();
  }
  return ceder;
}
