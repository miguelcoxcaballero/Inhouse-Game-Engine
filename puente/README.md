# Waze en el móvil del simulador

Abre el [simulador con el móvil visible](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en Chrome o Edge de escritorio actualizado. Si aparece el selector de ciudad, elige primero dónde empezar. La tecla **M** muestra u oculta el móvil. Todo se maneja dentro de esa página y el modo web no necesita comandos ni una instalación en Windows.

- **Waze** ejecuta la aplicación Android original ARM64. La primera vez pulsa **Cargar Waze** y elige solo tu APK, APKM o XAPK completo. El archivo se lee en tu navegador. La página descarga Android automáticamente, lo verifica e instala Waze dentro del móvil. Deja varios GB de espacio físico libres después de la descarga. El navegador también debe permitir guardar datos del sitio y puede eliminarlos si se llena la unidad. [Cómo se conserva el móvil](directo/README.md).
- **GPS del coche** usa el mapa del simulador y funciona sin preparar ningún archivo. Pulsa **Destino** y toca una calle visible para ver la ruta y la distancia al próximo giro. La guía local es independiente de Waze. Puedes cambiar de pestaña dentro del móvil y conservar el destino.

En conducción manual, el botón de las cuatro esquinas amplía el GPS del coche. Sigues moviéndote con **W**, **A**, **S** y **D**. El dibujo de la carretera y las cámaras se detienen mientras ves el plano a pantalla completa. **Esc** o **Volver al 3D** recuperan la carretera. Si prefieres ver a la vez el juego y el móvil, puedes probar **Priorizar el GPS**. El 3D puede ir más lento con esta opción.

Para conducir con la aplicación a la vista, pulsa **Waze + GPS** cuando Android haya arrancado. El mapa del simulador ocupa la parte izquierda y el teléfono sigue abierto a la derecha. Se necesita una ventana de al menos 920 × 500, con el piloto y la cámara 360 desactivados. [Cómo volver a la carretera y conservar la sesión](directo/README.md#usar-waze-y-el-gps-juntos).

**Conexión de Waze.** El móvil de GitHub Pages arranca sin internet de forma predeterminada. Se puede abrir la aplicación y usar la pantalla táctil. El mapa de Waze, la búsqueda y el cálculo de rutas necesitan además conexión desde Android. La web admite una dirección de Cloudflare del propietario. El cuadro de conexión se puede dejar vacío para la prueba sin red. No introduzcas direcciones de terceros. [Pruebas realizadas y límites](PRUEBAS.md).

Si aparece **Continuar instalación**, el navegador aún conserva la copia temporal del paquete. **Comprobar teléfono** busca la app cuando quedó un disco sin confirmar. Mientras arranca Android puedes pulsar **Pausar juego**. Si quieres que se detenga también en las siguientes aperturas, marca **Pausar al abrir Waze si estoy parado**. Se guarda en ese navegador. Para volver a conducir pulsa **Reanudar**.

Cuando termines, pulsa **Apagar** en el teléfono y espera a que diga **Guardado**. Al volver con el mismo perfil y los datos del sitio intactos, pulsa **Abrir Waze**. Se conserva la instalación. Android debe arrancar de nuevo y, si falta parte de la base, la web la descarga.

Si ves el aviso rojo de que el navegador no permite guardar, el teléfono es temporal. En ese caso tendrás que elegir el paquete la próxima vez. Evita las ventanas privadas. Si falta espacio, libéralo fuera de los datos de este sitio para conservar las partidas y el teléfono.

Estas indicaciones corresponden al [móvil integrado en GitHub Pages](directo/INTEGRACION.md). Si tenías el juego abierto en una versión anterior, recarga la página con **Ctrl + F5** sin borrar los datos del sitio. El modo local que se explica a continuación es opcional.

## Opción local en Windows 11

Descomprime el ZIP y haz doble clic en **`puente\navegador.cmd`**. También puedes abrir PowerShell en la carpeta que contiene ese archivo y ejecutar lo siguiente.

```powershell
.\navegador.cmd
```

Si usas Git, estos comandos descargan solo la rama del puente y lo inician.

```powershell
git clone --single-branch --branch puente-waze https://github.com/miguelcoxcaballero/Inhouse-Game-Engine.git simulador
cd .\simulador\puente
.\navegador.cmd
```

1. **Prepara el equipo.** Usa Chrome o Edge de escritorio actualizado, deja al menos 5 GB libres y cierra las pestañas pesadas. Recomendamos 16 GB de RAM o más. El asistente ofrece instalar [Python 3.12 x64](https://www.python.org/downloads/windows/) con WinGet si falta. Instala dos bibliotecas en `.venv`. El modo navegador funciona sin Java, Android Studio ni hipervisor.
2. **Descarga Android una vez.** Lee las condiciones enlazadas en la consola y confirma la descarga de 4,73 GB desde [android-wasm.dev](https://android-wasm.dev/). Los archivos se guardan en `%LOCALAPPDATA%\PuenteWaze\web`. Se verifica cada SHA-256 antes de arrancar. Si la descarga se corta, vuelve a ejecutar el comando. Espera al mensaje con la URL antes de abrirla.
3. **Elige tu archivo.** Se abre [Android en este PC](http://127.0.0.1:8766/). Si tu navegador predeterminado es otro, cierra esa pestaña y pega la dirección en Chrome o Edge. Selecciona tu `.apkm` o `.xapk` completo de confianza y pulsa **Iniciar Waze**. El navegador lee la base y los tres APK de ARM64, pantalla y español directamente en memoria. El archivo queda en tu PC. La rama y el ZIP del proyecto solo contienen código y documentación.
4. **Configura Waze tú mismo.** El primer arranque puede llevar varios minutos, incluso con una pantalla negra entre el logotipo y la bienvenida. Si aparece «Give Waze access to your precise location», pulsa **Continue** para ver el diálogo de Android. Para que siga el coche, elige **Precisa** y **Mientras se usa la aplicación**. Los permisos, las condiciones y el acceso a la cuenta quedan en tus manos. Recomendamos usarlo sin cuenta. Desmarca **Compartir pantalla y controles** antes de introducir datos personales.
5. **Verifica la ruta.** Con la casilla de compartir activa, pulsa **Probar ruta** y luego **Iniciar ruta** en [la prueba local](http://127.0.0.1:8765/prueba.html). La izquierda muestra un esquema de 723 m por Valencia. La pantalla de la derecha procede de Android. En la pestaña del teléfono pulsa **Comprobar GPS en Android** dos veces con unos segundos de diferencia. Si la ruta se pausa al cambiar de pestaña, deja ambas ventanas a la vista. Comprueba también que se mueve el marcador del mapa de Waze.
6. **Conduce.** Cierra la prueba, mantén abiertos el teléfono y la consola y pulsa **Abrir simulador**. Permite el acceso a la red local solo en el sitio del simulador. Pulsa **M** si el móvil está oculto. Puedes tocarlo, deslizar el dedo, usar Atrás e Inicio o escribir una dirección después de tocar un campo en el móvil. Arranca un solo puente y usa una única fuente de GPS.
7. **Al terminar**, cierra la pestaña de Android y pulsa Ctrl+C en la consola. La máquina virtual es temporal. Al recargar hay que volver a elegir el paquete y configurar la app. La descarga de Android se conserva.

### Qué se ejecuta en cada lugar

| Modo | En la pestaña | En el PC | Recursos |
| --- | --- | --- | --- |
| `navegador.cmd` | Linux ARM64 y Android 16 AOSP en WebAssembly, Waze y los controles | Servicio Python para archivos locales, red de Android y transporte del móvil | En Cloud el proceso de la pestaña ocupó 5–6 GiB de RAM durante el uso y varios núcleos al iniciar. |
| `instalar.cmd` y `arrancar.cmd` | El panel interactivo del simulador o la prueba local | Emulador oficial de Android 14 con Google APIs, Waze y el puente Python | AVD configurado con 4 GiB y 4 CPU virtuales, más el consumo del proceso anfitrión. Requiere WHPX en Windows. |
| `arrancar.cmd --falso` | El mismo panel o la prueba local | Puente Python con dibujo de diagnóstico | Sin máquina virtual. |

La versión web ejecuta el código ARM64 de Waze intacto dentro de Android. El navegador necesita aislamiento de origen, `SharedArrayBuffer`, WebAssembly con JSPI y Memory64, y `OffscreenCanvas`. Solo el enlace con el puerto explícito del puente muestra el móvil mediante el protocolo v1. El servidor local del teléfono añade los encabezados COOP y COEP y le da acceso al disco de Android. El paquete se instala mediante el gestor de Android. La consola interna usa el usuario normal `shell` con UID 2000. El GPS entra por el dispositivo GNSS virtual.

**Contadores.** «Waze abierto» indica que Android conserva una actividad de la aplicación, incluso si está en segundo plano. «Enviadas al GPS» cuenta escrituras en el dispositivo virtual, incluida la posición inicial parada de Valencia. «Comprobar GPS en Android» consulta la última posición que ve el sistema y el mayor contador acumulado de entregas a `com.waze` entre sus proveedores. Las posiciones pueden repetirse o tener retraso. El contador puede seguir mostrando entregas anteriores al cerrar la app. Solo el mapa permite comprobar la navegación.

**Cómo interpretar dos lecturas del GPS.** Con el coche en marcha pulsa «Comprobar GPS en Android», espera unos segundos y vuelve a pulsar. El cambio del contador indica cuántas entregas adicionales registró el sistema entre consultas. Si se reinicia, usa la siguiente lectura como referencia. El panel calcula la distancia entre la ubicación de Android y la posición del coche que llegó antes de pulsar. Como los relojes y las actualizaciones son independientes, el coche puede recorrer varios metros mientras llega la respuesta. Esta distancia no mide la precisión del GPS.

Si la ruta se desconecta o deja de enviar marcas de tiempo nuevas durante 1,9 segundos, aparece «En espera». El puente conserva la última posición a 0 km/h y el panel omite la comparación de distancia hasta que vuelva la señal. Un coche parado que sigue enviando muestras figura como «Detenido». Al desactivar el uso compartido se oculta la lectura y se borra la referencia del contador.

**Opciones.** Puedes usar `.\navegador.cmd --preparar` para dejar los recursos listos, `.\navegador.cmd --sin-abrir` para abrir la dirección a mano y `.\navegador.cmd --sin-red` para aislar Android de Internet tras preparar los recursos. Sin red, el mapa no se puede descargar. Define `$env:PUENTE_HOME` antes de arrancar si prefieres otra carpeta.

### Si falla la pestaña

- **No aparece la página.** Espera a que termine la verificación. Comprueba que están libres los puertos 8765, 8766 y 8767. Usa exactamente `http://127.0.0.1:8766/`. Cierra otras pestañas del teléfono. Si tu navegador no admite JSPI, actualiza Chrome o Edge.
- **No carga el mapa.** Comprueba la red y los permisos. AOSP carece de Google Play Services. Un proxy que sustituya certificados, servicios de Google obligatorios o cambios en los servidores de Waze pueden impedir la carga. No desactives la validación TLS. Si ocurre, prueba el emulador oficial del apartado siguiente.
- **Pantalla negra o congelada.** Espera unos minutos tras el primer arranque, sobre todo al abrir permisos. Si Android responde, pulsa **Abrir Waze**. Si la pestaña se ha cerrado, vuelve a abrir la URL local y selecciona el paquete. Revisa el ahorro de memoria del navegador si descarta la pestaña al conducir. Si se detuvo el servicio, prueba `.\navegador.cmd --sin-abrir` con el teléfono aún abierto.
- **El móvil roba rendimiento al juego.** Baja la calidad del simulador y compara el rendimiento con y sin móvil. El emulador oficial aprovecha la virtualización de la CPU del PC y puede ser preferible para jugar con una RTX 3070. El consumo en tu equipo depende también de la CPU, del controlador y de la RAM. No se han medido 60 FPS en esa tarjeta.

## Alternativa con el emulador oficial en Windows 11 x64

Cierra el modo navegador antes de pasar al emulador oficial. El panel del simulador y la prueba local funcionan igual en ambos modos.

1. Activa la virtualización Intel VT-x o AMD-V en el firmware. En el Administrador de tareas, entra en **Rendimiento → CPU** y comprueba que la virtualización está habilitada.
2. En **Activar o desactivar las características de Windows**, marca **Plataforma de hipervisor de Windows** (Windows Hypervisor Platform) y reinicia si Windows lo solicita. La RTX 3070 acelera el dibujo. La CPU necesita su propio hipervisor.
3. Deja unos 15 GB libres para el SDK, la imagen y los datos. Mantén el APKM fuera del repositorio. Abre PowerShell en la carpeta `puente` que descargaste al principio.

```powershell
.\instalar.cmd
```

El instalador usa Python 3.12 x64 y Java (recomendado JDK 21). Si faltan, ofrece instalarlos con WinGet. Si no tienes WinGet, instala [Python 3.12 con su lanzador](https://www.python.org/downloads/windows/) y [Temurin 21](https://adoptium.net/temurin/releases/?version=21), y abre una consola nueva. Si tienes varias versiones de Java, apunta `JAVA_HOME` al JDK 21.

Lee la [licencia del SDK](https://developer.android.com/studio/terms) antes de responder. El instalador pregunta antes de descargar Android. Si `sdkmanager` vuelve a mostrar condiciones, responde tú en la consola. No se envían respuestas automáticas a sus licencias. Crea un entorno Python en `.venv` y guarda el SDK y los AVD en `%LOCALAPPDATA%\PuenteWaze`. No necesitas Android Studio. Puedes cambiar la carpeta con `$env:PUENTE_HOME` antes de instalar y de arrancar.

La selección inicial es Android 14 x86_64 con Google APIs. El instalador comprueba la traducción ARM64 cuando la imagen publica esa información. El puente vuelve a comprobarla al arrancar.

### Abrir Waze en el emulador oficial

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

## Probar sin Android

```powershell
.\instalar.cmd --falso
.\arrancar.cmd --falso
```

Abre la misma [página local](http://127.0.0.1:8765/prueba.html). La pantalla lleva el rótulo **MODO FALSO** y muestra coordenadas, velocidad, rumbo, contador JPEG y último toque. Simula ambos indicadores activos para que el panel pueda probar el protocolo. No instala Android ni abre Waze.

## Permiso de red y privacidad del puente opcional

En el modo integrado no se piden permisos de red local. Si un marcador antiguo incluye `?puente=8765` o `&puente=8765`, elige **Usar Waze en esta web**. El simulador elimina el puerto de la dirección y mantiene el escenario y el teléfono en la misma pestaña. Para cambiar el marcador, guarda la dirección nueva.

Solo **Conectar al programa local** inicia la conexión con un programa instalado en el ordenador. Si eliges [el puente opcional](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1&puente=8765), Chrome o Edge pueden pedir permiso para buscar dispositivos o conectarse a la **red local**. Comprueba el origen y permite ese acceso solo para el sitio del simulador. Si lo denegaste, abre el icono de permisos junto a la dirección, cambia **Acceso a la red local** y recarga. Si una política de empresa bloquea el acceso, usa la prueba local. No desactives la seguridad del navegador ni abras puertos del router.

- Solo se aceptan los orígenes `https://miguelcoxcaballero.github.io`, `http://localhost` y `http://127.0.0.1` (HTTP local con puerto opcional). Abre la página por HTTP. Un archivo `file://` carece del origen necesario.
- El origen incluye todo el dominio, sin distinguir rutas. Mientras el puente está activo, otras páginas de esos orígenes pueden ver la pantalla e interactuar con Android si estás compartiendo. Usa un dispositivo dedicado y cierra las pestañas innecesarias, especialmente al iniciar sesión. Detén el puente al terminar.
- La página no necesita la ubicación del PC. Waze y Google pueden recibir las coordenadas del emulador según sus propias condiciones. No publiques avisos de tráfico ficticios. El puente no guarda el vídeo ni registra textos o credenciales. El emulador del navegador selecciona el teclado físico español dentro de la sesión. Convierte el texto a pulsaciones, incluidas las tildes y la ñ. Espera a ver el cursor en el campo antes de enviar el texto. Si un carácter no es compatible, utiliza el teclado de Android. En el AVD se utiliza el portapapeles de Android y la tecla fija de pegar. El emulador puede sincronizar el portapapeles con el PC.
- El cliente web no puede mandar órdenes de consola ni ADB. En el modo oficial, el puente verifica el nombre y el puerto del AVD y toma el token local de gRPC de su registro de ejecución. No expongas ADB ni gRPC a otras máquinas.

- La página del teléfono se sirve en `127.0.0.1:8766`. El canal privado de vídeo, controles y red en `127.0.0.1:8767` requiere el origen del teléfono y una clave temporal. La red virtual usa Wisp v1 y limita los destinos TCP a servicios de Waze, Google y comprobaciones de conectividad de Android. La lista se encuentra en [red.py](navegador/red.py). El puente deja el cifrado TLS entre Android y el servidor. Si el equipo utiliza un proxy, debe admitir CONNECT sin credenciales.
- La casilla **Compartir** afecta al panel y a la prueba local. Al desactivarla se interrumpen el vídeo y las entradas remotas, se sueltan los dedos y el móvil queda parado en la última posición. No desconecta de Internet a las aplicaciones de Android.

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

- **Vídeo.** Cada mensaje binario contiene un JPEG completo, normalmente de 540 × 1170 píxeles. La resolución del estado corresponde al móvil. El objetivo es de 20 a 30 imágenes por segundo. El estado del Android web indica 1440 × 3120 y el del AVD 1080 × 2340. El ritmo real depende de la GPU, el hipervisor y la carga. Hay como máximo un envío pendiente de pong y una imagen reemplazable por cliente. El navegador gestiona el pong de WebSocket sin mensajes JSON adicionales. El puente espera hasta 75 segundos para el saludo y la confirmación de imagen si el navegador está compilando la escena. Este margen de conexión es independiente de la parada del GPS. El cliente de prueba conserva solo la última imagen pendiente de decodificar.
- **GPS.** Envía unas diez muestras por segundo en grados decimales, altitud en metros, velocidad en m/s, rumbo horario desde el norte y tiempo en ms. El puente entrega la última posición al GNSS de Android web o a `setGps` del AVD hasta cuatro veces por segundo. Tras desconectar o pasar 1,5 s sin datos, se mantiene esa posición con velocidad cero. La última pestaña que envía GPS tiene el control. Cierra la prueba al conducir en el simulador.
- **Entrada.** Normaliza `x,y` de 0 a 1 desde la esquina superior izquierda del vídeo, excluyendo los márgenes. Mantén el mismo identificador desde `baja` hasta `sube`. Se admiten hasta diez dedos. El texto se limita a 1024 bytes UTF-8 imprimibles. Una secuencia inválida o un mensaje desconocido cierra la conexión con 1008. Al reconectar vuelve a mandar el saludo.
- **Trayecto de prueba.** Unos 723 m por Carrer del Taquígraf Martí y Gran Via del Marqués del Túria. El cliente calcula distancias y rumbos sobre la polilínea y reduce velocidad antes del giro y de la llegada. Geometría de [OSRM](https://project-osrm.org/) con datos [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). La prueba no descarga mapas para el esquema.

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

## Diagnóstico del emulador oficial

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

Ejecuta la batería de pruebas desde esta carpeta. Si usas el modo web, instala también las dependencias del emulador oficial para sus pruebas unitarias. No hace falta descargar el SDK.

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r requirements.txt
.\.venv\Scripts\python.exe -m unittest discover -s pruebas -v
```

Las pruebas usan sockets reales de loopback y dispositivos de prueba. Para las pruebas del navegador, el lector del paquete, el mapa y el adaptador GPS ejecuta `node --test pruebas/arranque.test.mjs pruebas/espera.test.mjs pruebas/prioridad.test.mjs pruebas/reloj.test.mjs pruebas/gps.test.mjs pruebas/navegador.test.mjs pruebas/publico.test.mjs pruebas/directo.test.mjs` con Node 24. Node no es necesario para arrancar el puente.

**Comprobación de la portada pública para el equipo de desarrollo.** La prueba opcional abre Chromium con un perfil temporal vacío, cierra el selector inicial de ciudad y abre el móvil con **M** si hace falta. Se detiene en **Cargar Waze**. Falla si detecta el botón de Windows, la conexión al puente, otra pestaña o una descarga del sistema antes de elegir la app. Para repetirla desde esta carpeta en Windows con un entorno de Python de pruebas, ejecuta los siguientes comandos.

```powershell
.\.venv\Scripts\python.exe -m pip install "playwright>=1.48,<2"
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe pruebas\portada.py
.\.venv\Scripts\python.exe pruebas\portada.py --movil --corte
```

`--movil` entra directamente con el móvil abierto y `--corte` interrumpe la primera petición del módulo y pulsa **Reintentar**. La opción `--captura` guarda una imagen de la pantalla en la carpeta local `capturas`. Para una máquina de pruebas sin GPU, `--software` activa SwiftShader y la calidad baja. La variable de entorno `CHROMIUM` permite usar un navegador ya instalado. Estas herramientas son para las pruebas de publicación. Para conducir basta con visitar la página.

En el modo web usa **Comprobar GPS en Android**. Para comprobar el emulador oficial, deja la ruta en marcha con la pestaña visible y ejecuta en otra consola de PowerShell desde `puente` lo siguiente.

```powershell
.\.venv\Scripts\python.exe comprobar.py
```

Durante seis segundos comprueba el proceso de Waze, cuenta JPEG y compara dos lecturas del GPS del emulador sin guardar coordenadas. Comprueba por separado la reacción del mapa a la ruta y los toques. Este diagnóstico no acepta permisos ni condiciones.

Las bibliotecas Python están fijadas en `requirements.txt`. El instalador verifica por SHA-256 las herramientas de consola 19.0 y utiliza el canal estable de Google para el emulador, ADB y la imagen x86_64 de la API elegida. `mensajes.proto` recoge solo los campos de la API del SDK que utiliza el puente. El módulo generado se incluye para evitar dependencias de compilación.

En Linux x86_64 con KVM, JDK 21 y Python 3.12 se puede crear `.venv` con `python3 -m venv .venv`, instalar `.venv/bin/python -m pip install -r requirements.txt` y ejecutar `.venv/bin/python instalar.py` y `.venv/bin/python servidor.py --waze "/ruta/archivo.apkm"`. La carpeta predeterminada es `~/PuenteWaze`.
