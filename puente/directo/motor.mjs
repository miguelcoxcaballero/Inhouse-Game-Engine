import { serie } from '../navegador/serie.mjs';
import { instalar, abrirWaze } from '../navegador/instalacion.mjs';
import { leerPaquete } from '../navegador/paquete.mjs';
import { controles, conectarGPS, diagnosticoGPS } from '../navegador/entrada.mjs';
import { DISCO } from './almacen.mjs';
import { dibujar } from './cuadros.mjs';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));
const compositor = './assets/virgl-5a655ceba950b72c/virgl.mjs';

// Android lee este ajuste antes de anunciar que ha terminado de arrancar.
// Solo afecta al dispositivo virtual del juego. En cuanto el servicio de
// ajustes confirma el valor, los siguientes sondeos vuelven a ser normales.
export function sondeoDeArranque(shell, integrado) {
  const arranque = 'id -u; getprop sys.boot_completed';
  const radio = '; if service check settings | grep -q ": found"; then ' +
    'if [ "$(settings get global bluetooth_on)" = 0 ] || settings put global bluetooth_on 0; ' +
    'then echo RADIO_LISTA; fi; fi';
  let pendiente = integrado;
  return async () => {
    const estado = await shell(pendiente ? arranque + radio : arranque, 25000).catch(() => '');
    if (/^RADIO_LISTA$/m.test(estado)) pendiente = false;
    return estado;
  };
}

// Configuración de arranque de la imagen android-wasm con el compositor
// kwdrm en WebGL2 o el framebuffer de Android en modo de compatibilidad.
// Se arranca el disco privado, sin restaurar una imagen de RAM ajena.
function parametros(gpu, ancho, alto, dpi) {
  const cmd = [
    // Un /dev nuevo en cada arranque evita reutilizar propiedades y nodos obsoletos
    // de Android al volver a abrir un disco con datos persistentes.
    'console=hvc0', 'root=/dev/wda', 'rw', 'init=/init', 'devtmpfs.mount=1',
    'test_power.battery_capacity=80', 'test_power.ac_online=off', '--',
    'androidboot.redroid_gpu_mode=' + (gpu ? 'host' : 'guest'),
    'androidboot.selinux=permissive', 'androidboot.console=hvc0',
    'androidboot.redroid_dpi=' + dpi, 'androidboot.redroid_width=' + ancho,
    'androidboot.redroid_height=' + alto,
  ];
  if (gpu) cmd.push('androidboot.redroid_gpu_node=/dev/dri/renderD128', 'androidboot.hardware=kwdrm');
  return cmd.join(' ');
}

export async function arrancar({ canvas, gpu, ancho, disco, internet, integrado = false }, eventos) {
  const sdk = integrado ? await import('./assets/web.mjs') : await import('./assets/web-B3CKuBQ_.js');
  if (!(await sdk.checkSupport()).ok) throw new Error('Actualiza Chrome o Edge de escritorio para ejecutar Android.');
  if (![360, 432, 540].includes(ancho)) throw new Error('Tamaño de pantalla desconocido.');
  const alto = ancho / 6 * 13, dpi = Math.round(ancho * 600 / 1440);
  canvas.width = ancho;
  canvas.height = alto;
  const consola = serie();
  let apagado = false, contesta = false, listo = false;
  eventos.fase('Encendiendo Android');
  const vm = await sdk.createKernel({
    worker: true, memoryMiB: 3072, cpus: 4, initrd: null,
    cmdline: parametros(gpu, ancho, alto, dpi),
    display: { width: ancho, height: alto },
    ...(gpu ? { gpu: true, gl: { module: new URL(integrado ? './assets/virgl.mjs' : compositor, import.meta.url), forwarder: false } } : {}),
    disks: [{ kind: 'http', url: new URL(disco, location.href).href, persist: DISCO }],
    vsock: true,
    ...(internet ? { net: { kind: 'net', backend: { kind: 'wisp', servers: [internet] } } } : {}),
    sound: { onChunk: eventos.audio }, soundIn: true, camera: true,
    bluetooth: { attach: new sdk.VirtualLeController({ central: new sdk.FakeGattCentral([]) }) },
    onOutput(b) { contesta = true; consola.salida(b); },
    onDiskError() { eventos.disco(); },
  });
  const shell = consola.unir(vm);
  const teclado = controles(vm, eventos.aviso);
  const gps = conectarGPS(vm, eventos.gps);
  let apagarPantalla, despertar, vigilar, abriendo = false, ausencias = 0, reintentos = 0;
  let siguiente = 0;
  const version = async () => {
    const salida = await shell('cmd package list packages --show-versioncode com.waze');
    return salida.match(/^package:com\.waze versionCode:(\d+)$/m)?.[1];
  };
  const encendida = async () => {
    const limite = performance.now() + 2100000;
    const leerArranque = sondeoDeArranque(shell, integrado);
    while (!apagado && performance.now() < limite) {
      await esperar(4000);
      if (apagado || !contesta) continue;
      const estado = await leerArranque();
      if (/^2000$/m.test(estado) && /^1$/m.test(estado)) {
        const sistema = await shell('getprop ro.build.version.release; getprop ro.product.cpu.abilist');
        if (/^16$/m.test(sistema) && /^arm64-v8a(?:,.*)?$/m.test(sistema)) return;
        throw new Error('El sistema no corresponde a Android 16 ARM64.');
      }
    }
    throw new Error('Android ha tardado demasiado. Prueba otro modo gráfico.');
  };

  async function comprobar() {
    if (apagado || abriendo) return;
    try {
      const texto = await shell('dumpsys activity activities | grep -m1 "ActivityRecord.*com.waze/"');
      if (apagado || abriendo) return;
      if (/ActivityRecord\{[^\n]*\bu\d+ com\.waze\//.test(texto)) {
        ausencias = 0;
        reintentos = 0;
        eventos.actividad(true);
      } else if (++ausencias >= 2 && performance.now() >= siguiente) {
        eventos.actividad(false);
        if (reintentos < 3) {
          reintentos++;
          await abrir(true);
        } else eventos.aviso('Waze se ha cerrado. Comprueba la red y pulsa Abrir Waze.');
      }
    } catch (e) {
      eventos.aviso(e.message);
    } finally {
      if (!apagado && !abriendo && !vigilar) vigilar = programar(15000);
    }
  }

  function programar(ms) {
    return setTimeout(() => { vigilar = null; comprobar(); }, ms);
  }

  async function abrir(automatico = false) {
    if (abriendo || apagado || !listo) return;
    abriendo = true;
    clearTimeout(vigilar);
    if (!automatico) reintentos = 0;
    siguiente = performance.now() + 50000 * (1 + reintentos);
    try {
      eventos.fase(automatico ? 'Volviendo a abrir Waze' : 'Abriendo Waze');
      await teclado.despertar();
      await abrirWaze(shell);
    } finally {
      abriendo = false;
      if (!apagado) vigilar = programar(900);
    }
  }

  async function paquete(archivo, reanudar = false) {
    // Si la pestaña se cerró entre la instalación y la confirmación, Android
    // ya puede tener la app. Una actualización deliberada se instala siempre.
    let codigo = archivo && reanudar ? await version() : null;
    const nueva = !!archivo && !codigo;
    if (nueva) {
      const partes = await leerPaquete(archivo, dpi);
      let ultimo = -1;
      await instalar(vm, shell, partes, f => {
        const p = Math.floor(f * 100);
        if (p === ultimo) return;
        ultimo = p;
        eventos.fase(p === 100 ? 'Verificando la firma en Android' : 'Instalando Waze', p);
      });
    }
    codigo ||= await version();
    if (!codigo) {
      eventos.falta();
      return;
    }
    // Solo tras sincronizar la instalación se puede retirar la copia temporal.
    await shell('sync', 120000);
    listo = true;
    eventos.instalado(codigo, nueva);
    await abrir();
  }

  // El cierre puede coincidir con una excepción del arranque. Ambos
  // caminos deben esperar al mismo stop antes de soltar el disco.
  let cierre;
  function apagar(guardar = true) {
    return cierre ??= detener(guardar);
  }

  async function detener(guardar) {
    apagado = true;
    clearTimeout(vigilar);
    clearInterval(despertar);
    gps.cerrar();
    apagarPantalla?.();
    if (guardar && listo) {
      await shell('sync', 60000).catch(() => eventos.disco());
    }
    await vm.stop();
  }

  try {
    // Aunque WebGL o el arranque de Android sigan pendientes, ya existe un
    // kernel que debe detenerse antes de confirmar el cierre al documento.
    eventos.puedeParar?.(apagar);
    if (gpu) {
      eventos.fase('Iniciando la aceleración gráfica');
      await vm.gl.load();
      if (apagado) throw new Error('Arranque cancelado.');
    }
    apagarPantalla = dibujar(vm, canvas, gpu, eventos.pintado, eventos.fallo);
    eventos.fase('Arrancando Android');
    await encendida();
    if (apagado) throw new Error('Arranque cancelado.');
    eventos.fase('Preparando el teléfono');
    // Si los ajustes no respondieron durante el arranque, aún se puede
    // apagar la radio aquí. El GPS del móvil no necesita Bluetooth.
    if (integrado) {
      await shell('if [ "$(settings get global bluetooth_on)" != 0 ]; then cmd bluetooth_manager disable; fi', 30000)
        .catch(() => eventos.aviso('Si Android muestra un error de Bluetooth, pulsa Atrás.'));
    }
    if (apagado) throw new Error('Arranque cancelado.');
    await teclado.despertar();
    if (apagado) throw new Error('Arranque cancelado.');
    despertar = setInterval(() => teclado.despertar(), 20000);
    // Ajustes de este Android virtual. No se cambian permisos de aplicaciones.
    await shell('cmd locale set-app-locales com.android.permissioncontroller --user 0 --locales es-ES; ' +
      'cmd locale set-app-locales com.android.launcher3 --user 0 --locales es-ES; ' +
      'settings put secure selected_input_method_subtype 816242702; ' +
      'settings put global window_animation_scale 0; settings put global transition_animation_scale 0; ' +
      'settings put global animator_duration_scale 0');
    return {
      gps, teclado, abrir, apagar, paquete,
      async comprobarGPS() {
        const texto = await shell('dumpsys location | grep -E "last location=Location|/com.waze: min/max" | head -12', 30000);
        return diagnosticoGPS(texto);
      },
    };
  } catch (e) {
    await apagar(false);
    throw e;
  }
}
