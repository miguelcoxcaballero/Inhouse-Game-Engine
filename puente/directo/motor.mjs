import { serie } from '../navegador/serie.mjs';
import { instalar, abrirWaze } from '../navegador/instalacion.mjs';
import { leerPaquete } from '../navegador/paquete.mjs';
import { controles, conectarGPS, diagnosticoGPS } from '../navegador/entrada.mjs';
import { DISCO } from './almacen.mjs';
import { dibujar } from './cuadros.mjs';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));
const compositor = './assets/virgl-5a655ceba950b72c/virgl.mjs';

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

// La imagen trae un wifi simulado y apagado. Su red abierta es la que sale
// por el relevo. Android la recuerda, pero no siempre se une al arrancar.
export async function conectarWifi(shell, pausa = esperar) {
  const unido = async () => /Wifi is connected to "Home-WiFi-5G"/.test(await shell('cmd wifi status', 30000));
  if (await unido()) return;
  await shell('cmd wifi set-wifi-enabled enabled', 30000);
  for (let i = 0; i < 6; i++) {
    await pausa(3000);
    if (await unido()) return;
    await shell('cmd wifi connect-network Home-WiFi-5G open', 30000);
  }
  await pausa(3000);
  if (!await unido()) throw new Error('Sin wifi');
}

export async function arrancar({ canvas, gpu, ancho, disco, internet, integrado = false, guardar = true, memoria = 3072 }, eventos) {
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
    worker: true, memoryMiB: memoria, cpus: 4, initrd: null,
    cmdline: parametros(gpu, ancho, alto, dpi),
    display: { width: ancho, height: alto },
    ...(gpu ? { gpu: true, gl: { module: new URL(integrado ? './assets/virgl.mjs' : compositor, import.meta.url), forwarder: false } } : {}),
    disks: [{ kind: 'http', url: new URL(disco, location.href).href, persist: guardar ? DISCO : undefined }],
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
    while (!apagado && performance.now() < limite) {
      await esperar(4000);
      if (!contesta) continue;
      const estado = await shell('id -u; getprop sys.boot_completed', 25000).catch(() => '');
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

  async function paquete(archivo) {
    if (archivo) {
      const partes = await leerPaquete(archivo, dpi);
      let ultimo = -1;
      await instalar(vm, shell, partes, f => {
        const p = Math.floor(f * 100);
        if (p === ultimo) return;
        ultimo = p;
        eventos.fase(p === 100 ? 'Verificando la firma en Android' : 'Instalando Waze', p);
      });
    }
    const codigo = await version();
    if (!codigo) {
      eventos.falta();
      return;
    }
    // El disco incluye las aplicaciones y sus datos. No se guarda una copia
    // del paquete de entrada ni se vuelve a llamar al instalador al continuar.
    await shell('sync', 120000);
    listo = true;
    eventos.instalado(codigo, !!archivo);
    await abrir();
  }

  async function apagar(guardar = true) {
    if (apagado) return;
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
    if (gpu) {
      eventos.fase('Iniciando la aceleración gráfica');
      await vm.gl.load();
    }
    apagarPantalla = dibujar(vm, canvas, gpu, eventos.pintado, eventos.fallo);
    eventos.fase('Arrancando Android');
    await encendida();
    eventos.fase('Preparando el teléfono');
    // El receptor virtual no necesita la radio Bluetooth. Algunos inicios
    // de esta imagen intentan activar un perfil no implementado por el
    // controlador virtual y muestran un diálogo de error sobre Waze.
    if (integrado) {
      await shell('if [ "$(settings get global bluetooth_on)" != 0 ]; then cmd bluetooth_manager disable; fi', 30000)
        .catch(() => eventos.aviso('Si Android muestra un error de Bluetooth, pulsa Atrás.'));
    }
    if (internet) await conectarWifi(shell).catch(() => eventos.aviso('Android no se ha conectado a internet. Apágalo y vuelve a abrir Waze.'));
    await teclado.despertar();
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
