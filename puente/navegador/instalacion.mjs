const CMD = 'cmd package ';
const PERFIL = 'com.waze';
const DESTINO = '-a android.intent.action.MAIN -c android.intent.category.LAUNCHER';
const PUERTO = 7071;

function comprobar(respuesta, paso) {
  if (!/^Success\b/m.test(respuesta)) {
    const motivo = respuesta.match(/INSTALL_[A-Z_]+/)?.[0];
    throw new Error('Android no pudo ' + paso + (motivo ? ' (' + motivo + ').' : '.'));
  }
}

async function copiar(vm, consola, numero, parte, progreso) {
  const trozo = await parte.leer();
  const tam = trozo.byteLength;
  if (tam !== parte.tam || !['base', 'arm64', 'pantalla', 'es'].includes(parte.id)) {
    throw new Error('El APK no coincide con el índice.');
  }
  let enviado = 0;
  let error;
  let conectado = false;
  const canal = vm.vsock.listen(PUERTO, async enlace => {
    const salida = enlace.writable.getWriter();
    if (conectado) return salida.close().catch(() => {});
    conectado = true;
    try {
      while (enviado < tam) {
        const fin = Math.min(tam, enviado + 65536);
        await salida.write(trozo.subarray(enviado, fin));
        enviado = fin;
        progreso(enviado);
      }
      await salida.close();
    } catch (e) {
      error = e;
      await salida.abort().catch(() => {});
    }
  });
  try {
    // Android Package Manager lee directamente del tubo. No se guarda ninguna
    // copia de la descarga ni se conceden permisos en nombre del usuario.
    const salida = await consola('/vendor/bin/kwvsget ' + PUERTO + ' | ' + CMD
      + 'install-write -S ' + tam + ' ' + numero + ' ' + parte.id + '.apk -', 600000);
    comprobar(salida, 'instalar ' + parte.id);
    if (error || enviado !== tam) throw new Error('Transferencia incompleta de ' + parte.id + '.');
  } finally {
    canal.close();
  }
}

export async function instalar(vm, consola, partes, progreso) {
  const total = partes.reduce((suma, p) => suma + p.tam, 0);
  const ids = partes.map(p => p.id).join(',');
  if (!Number.isSafeInteger(total) || total < 1 ||
      !['base', 'base,arm64,pantalla,es'].includes(ids) || partes.some(p =>
        !Number.isSafeInteger(p.tam) || p.tam < 1 || p.tam > 512 * 1024 ** 2)) {
    throw new Error('Se necesita el APK de Waze o sus cuatro componentes.');
  }
  const inicio = await consola(CMD + 'install-create -r --user 0 --pkg ' + PERFIL + ' -S ' + total);
  const numero = inicio.match(/Success: created install session \[(\d+)\]/)?.[1];
  if (!numero) throw new Error('Android no pudo iniciar la instalación.');
  try {
    let enviados = 0;
    for (const parte of partes) {
      await copiar(vm, consola, numero, parte, n => progreso((enviados + n) / total));
      enviados += parte.tam;
    }
    const salida = await consola(CMD + 'install-commit ' + numero, 600000);
    comprobar(salida, 'confirmar la instalación de Waze');
  } catch (e) {
    await consola(CMD + 'install-abandon ' + numero).catch(() => {});
    throw e;
  }
  await consola('cmd locale set-app-locales com.waze --user 0 --locales es-ES');
}

export async function abrirWaze(consola) {
  const salida = await consola(CMD + 'resolve-activity --brief ' + DESTINO + ' -p ' + PERFIL);
  const componente = salida.match(/^com\.waze\/(?:com\.waze)?\.[a-zA-Z0-9_.]+$/m)?.[0];
  if (!componente) throw new Error('Android no encuentra la actividad de inicio de Waze.');
  const arranque = await consola('am start -n ' + componente + ' ' + DESTINO);
  if (/^Error|Exception|^Failure/m.test(arranque)) throw new Error('Android no pudo abrir Waze.');
}
