import { abrirWaze, instalar } from './instalacion.mjs';
import { conectarGPS, controles, diagnosticoGPS } from './entrada.mjs';
import { dibujar } from './pantalla.mjs';

const esperar = ms => new Promise(ok => setTimeout(ok, ms));

// Consola serie interna y no privilegiada. Solo los módulos locales de arranque
// y del instalador pueden escribir operaciones fijas. El WS no tiene acceso.
function serie() {
  let cola = Promise.resolve(), texto = '';
  const decodificar = new TextDecoder();
  return {
    salida(bytes) {
      texto = (texto + decodificar.decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
        { stream: true })).slice(-65536);
    },
    unir(vm) {
      return (operacion, limite = 90000) => {
        const ejecutar = async () => {
          texto = '';
          const id = crypto.randomUUID().slice(-12);
          const inicio = 'P' + id, fin = 'F' + id;
          // Se separan las dos mitades de los marcadores para no confundirlos con el eco.
          await vm.write("echo P''" + id + '; ' + operacion + "; echo F''" + id + '\n');
          const plazo = performance.now() + limite;
          do {
            const a = texto.indexOf(inicio), b = texto.indexOf(fin);
            if (a !== -1 && b > a) return texto.slice(a + inicio.length, b).replaceAll('\r', '').trim();
            await esperar(100);
          } while (performance.now() < plazo);
          throw new Error('Android ha tardado demasiado en responder. Reinicia la pestaña.');
        };
        const pendiente = cola.then(ejecutar);
        cola = pendiente.catch(() => {});
        return pendiente;
      };
    }
  };
}

async function memoria(sdk, sesion, progreso) {
  const archivo = await fetch(sesion.memoria);
  if (!archivo.ok || Number(archivo.headers.get('Content-Length')) !== sesion.comprimido) {
    throw new Error('La imagen de arranque no está completa. Repite navegador.cmd.');
  }
  const bytes = new Uint8Array(sesion.bytes);
  let recibidos = 0, anterior = -1;
  for await (const parte of archivo.body.pipeThrough(new DecompressionStream('gzip'))) {
    if (recibidos + parte.length > bytes.length) throw new Error('Imagen de Android incompatible.');
    bytes.set(parte, recibidos);
    recibidos += parte.length;
    const porcentaje = Math.floor(recibidos * 100 / bytes.length);
    if (porcentaje !== anterior) progreso(anterior = porcentaje);
  }
  if (recibidos !== bytes.length) throw new Error('Se interrumpió la carga de Android.');
  return sdk.decodeSnapshot(bytes);
}

export function compatible() {
  return globalThis.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'
    && typeof WebAssembly.Suspending === 'function' && typeof OffscreenCanvas !== 'undefined'
    && typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function';
}

export async function arrancar(sesion, canvas, enlace, pantalla) {
  if (!compatible()) throw new Error('Abre la URL local en Chrome o Edge de escritorio actualizado.');
  const sdk = await import('/assets/web-B3CKuBQ_.js');
  if (!(await sdk.checkSupport()).ok) throw new Error('Falta soporte para WebAssembly JSPI o Memory64.');
  const con = serie();
  const audio = sdk.createAudioOut({ muted: true, holdSeconds: 2 });
  const snap = await memoria(sdk, sesion, p => pantalla.fase('Cargando Android', 5 + p * .3));
  pantalla.fase('Iniciando la máquina virtual', 36);
  // Es el mismo disco verificado por SHA-256, servido ahora desde el PC.
  const [disco] = snap.disks;
  const sufijo = ' ' + sesion.longitud + ' ' + sesion.etag;
  if (snap.disks.length !== 1 || disco.identity !== 'base ' + sesion.origen + sufijo || disco.gen !== 0) {
    throw new Error('El disco y la memoria de Android pertenecen a versiones diferentes.');
  }
  const url = new URL(sesion.disco, location.href).href;
  disco.name = url + sufijo;
  disco.identity = 'base ' + disco.name;
  const vm = await sdk.createKernel({
    worker: true, cpus: snap.cpus, restore: snap, transferRestore: true,
    display: { width: 1440, height: 3120 }, vsock: true,
    sound: audio, soundIn: true, camera: true,
    bluetooth: { attach: new sdk.VirtualLeController({ central: new sdk.FakeGattCentral([]) }) },
    net: { kind: 'net', backend: { kind: 'wisp', servers: [enlace.internet || 'ws://127.0.0.1:8767/sin-red'] } },
    disks: [{ kind: 'http', url }], onOutput: con.salida
  });
  const consola = con.unir(vm);
  const gps = conectarGPS(vm, pantalla.gps);
  const teclado = controles(vm, pantalla.aviso);
  teclado.enlazar(canvas);
  const dejarVideo = dibujar(canvas, vm, enlace, pantalla.pintado, pantalla.fallo);
  await teclado.despertar();
  const despertar = setInterval(() => teclado.despertar(), 20000);
  let cerrado = false, instalado = false, vigilando = false;
  let abriendo = false, visto = false, ausencias = 0, reintentos = 0, proximo = 0, reloj;
  function cerrar() {
    cerrado = true;
    clearTimeout(reloj);
    clearInterval(despertar);
    gps.cerrar();
    dejarVideo();
    audio.close().catch(() => {});
    vm.stop();
  }
  const maquina = {
    gps, teclado, cerrar,
    sonido(activo) {
      audio.muted = !activo;
      if (activo) audio.resume();
    },
    async instalar(partes) {
      pantalla.fase('Instalando los cuatro APK', 53);
      await instalar(vm, consola, partes, f => pantalla.fase(f < 1 ? 'Instalando los cuatro APK' :
        'Verificando la instalación', 53 + f * 30));
      const info = await consola('cmd package list packages --show-versioncode com.waze');
      const version = info.match(/^package:com\.waze versionCode:(\d+)$/m)?.[1];
      if (!version) throw new Error('El paquete instalado no corresponde a com.waze.');
      instalado = true;
      pantalla.instalado(version);
      await maquina.abrir();
    },
    async abrir(automatico = false) {
      if (!instalado || abriendo || cerrado) return;
      abriendo = true;
      clearTimeout(reloj);
      if (!automatico) reintentos = 0;
      proximo = performance.now() + 30000;
      ausencias = 0;
      try {
        pantalla.fase('Abriendo Waze', 90);
        await teclado.despertar();
        await abrirWaze(consola);
      } finally {
        abriendo = false;
        programar(800);
      }
    },
    async comprobarGPS() {
      const datos = await consola('dumpsys location | grep -E "last location=Location|/com.waze: min/max" | head -12', 20000);
      return diagnosticoGPS(datos);
    }
  };
  function programar(ms) {
    if (cerrado) return;
    clearTimeout(reloj);
    reloj = setTimeout(vigilar, ms);
  }
  async function vigilar() {
    if (vigilando || abriendo) return;
    vigilando = true;
    try {
      // Un proceso puede seguir en caché mucho después de cerrar su última ventana.
      const tareas = await consola('dumpsys activity activities | grep -m1 "ActivityRecord.*com.waze/"');
      if (abriendo || cerrado) return;
      if (/ActivityRecord\{[^\n]*\bu\d+ com\.waze\//.test(tareas)) {
        ausencias = 0;
        visto = true;
        pantalla.estado(true, null);
      } else if (++ausencias >= 2 && performance.now() >= proximo) {
        const aviso = visto ? 'Waze se ha cerrado.' : 'No se ha abierto Waze.';
        pantalla.estado(false, aviso + ' Reintentando…');
        await maquina.abrir(true);
        reintentos++;
        proximo = performance.now() + Math.min(300000, 15000 * 2 ** Math.min(reintentos, 5));
      } else if (ausencias >= 2 && visto) {
        pantalla.estado(false, 'Waze está cerrado. Comprueba la red o pulsa Abrir Waze.');
      }
    } catch (e) {
      pantalla.estado(false, e.message);
    } finally {
      vigilando = false;
      programar(6500);
    }
  }
  try {
    pantalla.fase('Comprobando Android', 45);
    const id = await consola('id -u; getprop ro.build.version.release; getprop ro.product.cpu.abilist; getprop sys.boot_completed');
    if (!/^2000\n16\narm64-v8a(?:,.*)?\n1$/m.test(id)) {
      throw new Error('Se esperaba Android 16 con ARM64 y una consola normal sin root.');
    }
    await consola('cmd locale set-app-locales com.android.permissioncontroller --user 0 --locales es-ES');
    await consola('cmd locale set-app-locales com.android.launcher3 --user 0 --locales es-ES');
    // El idioma de las actividades no cambia el teclado físico. 816242702
    // corresponde al subtipo es de LatinIME en la imagen verificada.
    const idioma = await consola('settings put secure selected_input_method_subtype 816242702; settings get secure selected_input_method_subtype');
    if (!/^816242702$/m.test(idioma)) throw new Error('No se pudo seleccionar el teclado español de Android.');
    return maquina;
  } catch (e) {
    cerrar();
    throw e;
  }
}
