# Puente local para Waze y el simulador

El navegador recibe la pantalla de Android y envía la posición del coche, toques, dos teclas y texto. El emulador oficial ejecuta la aplicación Android sin modificar. El puente se ejecuta en el mismo PC que el navegador y solo escucha en `127.0.0.1:8765`.

`prueba.html` es un cliente independiente. Esta rama deja intactos el panel del simulador, el piloto y GitHub Pages. Para ver el móvil dentro del simulador hace falta que su panel use el protocolo de abajo.

## Windows 11 x64

1. Activa la virtualización Intel VT-x o AMD-V en el firmware. En el Administrador de tareas, entra en **Rendimiento → CPU** y comprueba que la virtualización está habilitada.
2. En **Activar o desactivar las características de Windows**, marca **Plataforma de hipervisor de Windows** (Windows Hypervisor Platform) y reinicia si Windows lo solicita. La RTX 3070 acelera el dibujo. La CPU necesita su propio hipervisor.
3. Deja unos 15 GB libres para el SDK, la imagen y los datos. Mantén el APKM fuera del repositorio. Usa PowerShell en una carpeta donde quieras descargar el proyecto.

```powershell
git clone --single-branch --branch puente-waze https://github.com/miguelcoxcaballero/Inhouse-Game-Engine.git simulador
cd .\simulador\puente
.\instalar.cmd
```

Si tienes el ZIP del puente, extráelo y abre PowerShell directamente en la carpeta que contiene `instalar.cmd`. En ese caso omite Git y ejecuta solo `.\instalar.cmd`.

El instalador usa Python 3.12 x64 y Java (recomendado JDK 21). Si faltan, ofrece instalarlos con WinGet. Si no tienes WinGet, instala [Python 3.12 con su lanzador](https://www.python.org/downloads/windows/) y [Temurin 21](https://adoptium.net/temurin/releases/?version=21), y abre una consola nueva. Si tienes varias versiones de Java, apunta `JAVA_HOME` al JDK 21.

Lee la [licencia del SDK](https://developer.android.com/studio/terms) antes de responder. El instalador pregunta antes de descargar Android. Si `sdkmanager` vuelve a mostrar condiciones, responde tú en la consola. No se envían respuestas automáticas a sus licencias. Crea un entorno Python en `.venv` y guarda el SDK y los AVD en `%LOCALAPPDATA%\PuenteWaze`. No necesitas Android Studio. Puedes cambiar la carpeta con `$env:PUENTE_HOME` antes de instalar y de arrancar.

La selección inicial es Android 14 x86_64 con Google APIs. El instalador comprueba la traducción ARM64 cuando la imagen publica esa información. El puente vuelve a comprobarla al arrancar.

## Abrir Waze

Si conservas el nombre original en Descargas, usa este comando en la misma carpeta.

```powershell
.\arrancar.cmd --waze "$env:USERPROFILE\Downloads\com.waze_5.30.5.0-1030763_2arch_6dpi_25lang_d101dd9bcd9a8c0fc6060252e06ccd8a_apkmirror.com.apkm" --ventana
```

También vale `.\arrancar.cmd --waze "C:\ruta\al\archivo.apkm"`. Las comillas permiten espacios. El primer arranque puede tardar varios minutos. La app se instala con `adb install-multiple -r` usando la base y los splits de ARM64, densidad más próxima a la pantalla y español. Se extraen en un directorio temporal que se elimina al terminar. También se admite un XAPK de `com.waze` con los mismos cuatro componentes. Usa solo archivos de confianza. No necesitas descomprimirlos.

- **Primera vez.** Con `--ventana`, completa tú en Android los permisos, las condiciones y, si quieres, el inicio de sesión. Para navegar, selecciona ubicación precisa mientras usas la aplicación. No escribas contraseñas en la página de prueba ni en esta consola. Android puede conservar tu sesión en el dispositivo virtual.
- **Siguientes veces.** Cierra el puente con Ctrl+C y ejecuta `.\arrancar.cmd` para usar la instalación existente sin ventana. Si ya hay otro AVD en el puerto reservado, ciérralo antes. El puente intenta apagar al salir el emulador que él mismo ha iniciado.
- **Google Play.** Para usar la tienda, cierra el puente y el emulador, ejecuta `.\instalar.cmd --play` y después `.\arrancar.cmd --play --ventana`. Completa a mano la instalación de Waze. La tienda puede ofrecer otra versión. Si Waze ya está instalado se abre directamente. Para volver al dispositivo anterior, repite `.\instalar.cmd` sin opciones.
- **Comprobación.** Abre [la prueba local](http://127.0.0.1:8765/prueba.html) en Chrome o Edge en ese PC. Espera al vídeo, toca el mapa y pulsa **Iniciar ruta**. Debes ver que el teléfono responde y que la ubicación de Waze acompaña al recorrido por Valencia. Un indicador verde solo informa de que el proceso se está ejecutando. Comprueba visualmente la posición. Puedes pausar y volver a empezar. Al ocultar la pestaña se pausa la ruta.

En la página de prueba, el dibujo de la izquierda es un esquema del recorrido. A la derecha se ve la pantalla enviada por el puente. Para enviar una dirección, toca el campo de búsqueda de Android y luego usa **Enviar texto**. La app puede bloquear capturas de pantallas sensibles.

### Probar sin Android

```powershell
.\instalar.cmd --falso
.\arrancar.cmd --falso
```

Abre la misma [página local](http://127.0.0.1:8765/prueba.html). La pantalla lleva el rótulo **MODO FALSO** y muestra coordenadas, velocidad, rumbo, contador JPEG y último toque. Simula ambos indicadores activos para que el panel pueda probar el protocolo. No instala Android ni abre Waze.

## Permiso de red local y privacidad

Al conectar desde [GitHub Pages](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/), Chrome o Edge pueden pedir permiso para buscar dispositivos o conectarse a la **red local**. Comprueba el origen y permite ese acceso solo para el sitio del simulador. Si lo denegaste, abre el icono de permisos junto a la dirección, cambia **Acceso a la red local** y recarga. Si una política de empresa bloquea el acceso, usa la prueba local. No desactives la seguridad del navegador ni abras puertos del router.

- Solo se aceptan los orígenes `https://miguelcoxcaballero.github.io`, `http://localhost` y `http://127.0.0.1` (HTTP local con puerto opcional). Abre la página por HTTP. Un archivo `file://` carece del origen necesario.
- El origen incluye todo el dominio, sin distinguir rutas. Mientras el puente está activo, otras páginas de esos orígenes pueden ver la pantalla e interactuar con el AVD. Usa un dispositivo dedicado y cierra las pestañas innecesarias, especialmente al iniciar sesión. Detén el puente al terminar.
- La página no necesita la ubicación del PC. Waze y Google pueden recibir las coordenadas del emulador según sus propias condiciones. No publiques avisos de tráfico ficticios. El puente no guarda el vídeo ni registra textos o credenciales. El envío de texto utiliza el portapapeles de Android y la tecla fija de pegar. El emulador puede sincronizar el portapapeles con el PC.
- El cliente web no puede mandar órdenes de consola ni ADB. El puente verifica el nombre y el puerto del AVD y toma el token local de gRPC de su registro de ejecución. No expongas ADB ni gRPC a otras máquinas.

## Integración del panel

Conecta a `ws://127.0.0.1:8765` y manda primero el saludo. Cada línea del ejemplo es **un mensaje de texto JSON independiente**.

```jsonl
{"k":"hola","version":1}
{"k":"gps","lat":39.47,"lon":-0.376,"alt":15,"vel":27.8,"rumbo":184.5,"t":123456}
{"k":"toque","fase":"baja","x":0.5,"y":0.5,"id":0}
{"k":"toque","fase":"mueve","x":0.55,"y":0.45,"id":0}
{"k":"toque","fase":"sube","x":0.55,"y":0.45,"id":0}
{"k":"tecla","v":"atras"}
{"k":"tecla","v":"inicio"}
{"k":"texto","v":"Calle Colón, Valencia"}
```

El puente contesta al conectar y cuando cambia el estado.

```json
{"k":"estado","emulador":true,"waze":true,"ancho":1080,"alto":2340,"error":null}
```

- **Vídeo.** Cada mensaje binario contiene un JPEG completo, normalmente de 540 × 1170 píxeles. La resolución del estado corresponde al móvil. El objetivo es 25 fps. El ritmo real depende de la GPU, el hipervisor y la carga. Hay como máximo un envío pendiente de pong y una imagen reemplazable por cliente. El navegador gestiona el pong de WebSocket sin mensajes JSON adicionales. El cliente de prueba conserva solo la última imagen pendiente de decodificar.
- **GPS.** Envía unas diez muestras por segundo en grados decimales, altitud en metros, velocidad en m/s, rumbo horario desde el norte y tiempo en ms. Se entrega la última posición a `setGps` hasta cuatro veces por segundo. Tras desconectar o pasar 1,5 s sin datos, se mantiene esa posición con velocidad cero. La última pestaña que envía GPS tiene el control. Cierra la prueba al conducir en el simulador.
- **Entrada.** Normaliza `x,y` de 0 a 1 desde la esquina superior izquierda del vídeo, excluyendo los márgenes. Mantén el mismo identificador desde `baja` hasta `sube`. Se admiten hasta diez dedos. El texto se limita a 1024 bytes UTF-8 imprimibles. Una secuencia inválida o un mensaje desconocido cierra la conexión con 1008. Al reconectar vuelve a mandar el saludo.
- **Trayecto de prueba.** Unos 724 m por Carrer del Taquígraf Martí y Gran Via del Marqués del Túria. El cliente calcula distancias y rumbos sobre la polilínea y reduce velocidad antes del giro y de la llegada. Geometría de [OSRM](https://project-osrm.org/) con datos [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). La prueba no descarga mapas para el esquema.

### GPS del circuito ficticio

En la rama de partida, `src/sensores.js` entrega `x,z` en metros, `v` en m/s, `rumbo` en radianes desde +x y `t` en segundos. El módulo opcional `gps.mjs` convierte esas muestras. Crea el conversor una sola vez por recorrido.

```js
import { crearGPS } from './puente/gps.mjs';
const convertir = crearGPS({lat: 39.47, lon: -0.376, alt: 15, giro: 0});

function actualizarPanel(ws, sim) {
  if (ws.readyState !== WebSocket.OPEN) return;
  const mensaje = convertir(sim.sens?.gps?.ult);
  if (mensaje) ws.send(JSON.stringify(mensaje));
}
```

Usa esta función después del saludo. El conversor ancla la primera muestra a Valencia. Por defecto +x apunta al este y +z al sur. El parámetro `giro` rota el plano en grados horarios. Sin rumbo nuevo se conserva el anterior. Esta proyección no convierte el circuito procedural en calles reales. Waze puede ajustar el coche a otra vía. Si el simulador ya proporciona latitud y longitud, envía sus datos directamente.

## Diagnóstico

| Síntoma | Qué comprobar |
| --- | --- |
| El emulador se cierra | Comprueba WHPX y virtualización. Ejecuta `& "$env:LOCALAPPDATA\PuenteWaze\sdk\emulator\emulator.exe" -accel-check`. |
| Pantalla negra o fallo de GPU | Actualiza el controlador de NVIDIA. Prueba `.\arrancar.cmd --software --ventana`. Cambia la GPU virtual y sigue necesitando el hipervisor en Windows. |
| ADB no conecta | El AVD usa `emulator-5584`. Comprueba `& "$env:LOCALAPPDATA\PuenteWaze\sdk\platform-tools\adb.exe" devices`. Cierra el AVD que ocupe ese puerto y reinicia el puente. |
| Error de gRPC | Comprueba que 8554 está disponible. Deja que el puente inicie el AVD con autenticación. No compartas archivos `pid_*.ini`. |
| Puerto 8765 ocupado | Detén la otra instancia con Ctrl+C. El cliente y el puente deben ejecutarse en el mismo PC. |
| Falta un split o hay error de firma | Usa un paquete completo de una sola versión. No mezcles APK de distintos orígenes. Ante `INSTALL_FAILED_VERSION_DOWNGRADE`, usa la versión ya instalada o un AVD nuevo. |
| No aparece ARM64 o Waze se cierra | Con el puente detenido, prueba `.\instalar.cmd --api 34` (Google APIs) o `.\instalar.cmd --api 34 --play`. La opción `--api 35` selecciona Android 15. Cada combinación crea o reutiliza un AVD independiente. Vuelve a lanzar con tu APKM. |
| Waze no sigue el coche | Revisa la ubicación precisa y la conexión a Internet dentro del AVD. Inicia la ruta de prueba con la pestaña visible. Desactiva otras fuentes de GPS y comprueba que la app no sigue en la bienvenida. |

## Pruebas reproducibles

Ejecuta la batería de pruebas desde esta carpeta. Funciona incluso si solo instalaste el modo falso.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s pruebas -v
```

Las pruebas usan sockets reales de loopback y dispositivos de prueba. Para el adaptador opcional puedes ejecutar `node --test pruebas/gps.test.mjs` con Node 22 o superior. Node no es necesario para arrancar el puente.

Para comprobar un móvil real del puente, deja la ruta en marcha con la pestaña visible y ejecuta en otra consola de PowerShell desde `puente` lo siguiente.

```powershell
.\.venv\Scripts\python.exe comprobar.py
```

Durante seis segundos comprueba el proceso de Waze, cuenta JPEG y compara dos lecturas del GPS del emulador sin guardar coordenadas. Comprueba por separado la reacción del mapa a la ruta y los toques. Este diagnóstico no acepta permisos ni condiciones.

Las bibliotecas Python están fijadas en `requirements.txt`. El instalador verifica por SHA-256 las herramientas de consola 19.0 y utiliza el canal estable de Google para el emulador, ADB y la imagen x86_64 de la API elegida. `mensajes.proto` recoge solo los campos de la API del SDK que utiliza el puente. El módulo generado se incluye para evitar dependencias de compilación.

En Linux x86_64 con KVM, JDK 21 y Python 3.12 se puede crear `.venv` con `python3 -m venv .venv`, instalar `.venv/bin/python -m pip install -r requirements.txt` y ejecutar `.venv/bin/python instalar.py` y `.venv/bin/python servidor.py --waze "/ruta/archivo.apkm"`. La carpeta predeterminada es `~/PuenteWaze`.
