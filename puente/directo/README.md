# El móvil integrado en GitHub Pages

[Abre el simulador](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) en una ventana normal de Chrome o Edge de escritorio actualizado. El juego es la única página. La tecla **M** controla el panel de la derecha. Hay dos pestañas dentro de ese panel.

## GPS del coche

Funciona sin instalar ni descargar Android. La posición proviene del coche del juego. En España se dibujan las calles cargadas con datos de OpenStreetMap. Al acercar el mapa se ven contornos de edificios y, cuando hay datos de la zona, colores diferentes para el agua, los parques, los campos y las zonas urbanas. El teléfono reutiliza el mapa del simulador y no solicita teselas adicionales. En el circuito se ve su trazado. El rastro azul representa el recorrido que se acaba de hacer. Los botones acercan y alejan el plano o fijan el norte. Este GPS es independiente de Waze.

### Seguir una ruta del juego

1. Pulsa **Destino** y elige una calle del mapa. Con el teclado, usa las flechas para colocar el cursor, **Mayús** para afinar, **Enter** para confirmar y **Esc** para cancelar.
2. Conduce siguiendo la línea azul. La guía indica los giros y la distancia restante y busca otro recorrido si te desvías. Solo conoce las calles y los sentidos que tiene cargados el juego. Prueba a acercar el mapa o a elegir un destino más próximo si no encuentra camino.
3. En el circuito, selecciona un punto de la pista que quede por delante. El recorrido sigue el sentido del coche.
4. Si necesitas más espacio, usa el botón de las cuatro esquinas. **Esc** o **Volver al 3D** cierran la vista. Cuando estás eligiendo destino, el primer **Esc** cancela la selección. **M** oculta todo el móvil. La ruta permanece al alternar las vistas. **Cancelar** quita el destino.

En el mapa ampliado, el conductor sigue controlando el coche con **W**, **A**, **S** y **D**. El movimiento, el tráfico y las colisiones continúan. Los pequeños vehículos marcan la posición de los coches cercanos del simulador. Se detienen el dibujo 3D y las cámaras mientras el mapa cubre la ventana. La ampliación solo se ofrece al conducir a mano con el mapa disponible y la cámara 360 cerrada. La guía no envía instrucciones al piloto.

En la vista lateral puedes elegir **Priorizar el GPS** con la guía del juego o con el móvil Android en marcha. El valor cuenta dibujos terminados del plano o mensajes enviados al teléfono. El número de imágenes que cambia en pantalla y las lecturas que hace Waze pueden ser inferiores. El ajuste se inicia desactivado porque puede reducir la fluidez de la carretera. [Mediciones del móvil y el mapa](../PRUEBAS.md).

## Waze

1. En la web pública, pulsa **Cargar Waze**. Elige solo tu APK universal con biblioteca ARM64, tu APKM o tu XAPK completo. El archivo `base.apk` suelto de un paquete dividido carece de piezas necesarias.
2. El navegador descarga y verifica las partes de Android que faltan. La base comprimida ronda 837 MB y el núcleo añade unos 6 MB. Se leen de la rama `android-base` de este repositorio. Durante la primera instalación se han medido hasta 1,3 GiB de almacenamiento del sitio. Deja varios GB libres en la unidad además de ese espacio. Si se corta una descarga, se reintenta automáticamente. Si aparece un error, vuelve a pulsar el botón. Los bloques verificados que quepan en el almacenamiento del sitio se conservan aunque cierres la página. Cuando hay espacio, el navegador también guarda una copia temporal de tu APK hasta confirmar la instalación.
3. El móvil arranca, instala la app y la abre. Puede tardar varios minutos. Puedes pulsar **Conducir con GPS** para conducir con el plano del simulador mientras esperas, seguir en 3D o pulsar **Pausar juego** para que el móvil disponga de más recursos. Pulsa **Reanudar** para volver al volante. Si se bloquea el arranque y aparece **Detener y volver**, puedes usar ese botón para regresar al móvil sin recargar el juego. La pantalla predeterminada usa WebGL 2 a 360 × 780, con opciones a 432 × 936 o 540 × 1170. Para reducir la espera, deja **Con la gráfica** y 360 × 780. Si la pestaña se cerró inesperadamente, el siguiente intento utiliza un gigabyte menos de memoria para Android.
4. Si Waze pide condiciones o permisos, decide personalmente. El móvil usa los datos simulados del coche. La web no solicita el GPS del PC. No uses cuentas personales en este entorno de pruebas.
5. Pulsa **Apagar** para guardar. Si el móvil indica **Guardado**, en visitas posteriores pulsa **Abrir Waze** en el mismo sitio y perfil del navegador. Se comprueba la instalación al iniciar y solo se usa el instalador si eliges otro paquete. **Poner otro APK** permite sustituirlo por una versión con la misma firma.
6. Si necesitas liberar espacio, abre **Opciones de Android** y pulsa **Borrar el Android guardado**. Confirma solo si también quieres eliminar los datos de las aplicaciones de este móvil. Los datos pueden perderse al limpiar el sitio, usar modo privado, cambiar de dominio o por falta de espacio. No se sincronizan entre dispositivos.

### Recordar la pausa

Pulsa **Pausar juego** mientras arranca Android y marca **Pausar al abrir Waze si estoy parado**. Para desactivarla, quita la marca desde el mismo aviso. El ajuste es voluntario y se guarda en el navegador cuando el sitio tiene permitido almacenar datos.

La pausa automática comprueba una sola vez si el coche está detenido al abrir Waze. Deja el móvil visible, con el piloto y las cámaras de 360 grados desactivados. Suelta el acelerador, el freno de mano y las teclas de dirección antes de pulsar **Abrir Waze**. Si ya estás conduciendo, detenerte en el siguiente semáforo no activa la pausa. El botón **Reanudar** vuelve a poner en marcha el simulador y deja el teléfono abierto.

### Usar Waze y el GPS juntos

1. Si pausaste el juego durante el arranque, pulsa **Reanudar**. Deja abierto el móvil, desactiva el piloto y cierra la cámara 360. La ventana debe tener al menos 920 × 500 píxeles disponibles para el juego. Si el botón no aparece, prueba a maximizar la ventana y a restablecer el zoom del navegador con **Ctrl + 0**.
2. Pulsa **Conducir con GPS** mientras se descarga o se inicia Android. Al acabar el arranque, el botón pasa a llamarse **Waze + GPS**. Los dos nombres abren la misma vista.
3. A la izquierda puedes marcar un destino en el GPS del juego. A la derecha aparecen el estado del arranque y, después, la pantalla de Android. Puedes tocarla sin salir de la vista. El teléfono empezará a recibir posiciones cuando esté preparado. El destino de la guía del simulador se mantiene separado de las rutas de Waze.
4. Pulsa **Volver al 3D** o **Esc** para recuperar la carretera y la pestaña del móvil que tenías abierta. Si estás eligiendo destino, el primer **Esc** cancela la selección. Al hacer la ventana más pequeña de lo necesario se recupera la vista lateral.

Con el mapa y Android juntos se detiene el dibujo 3D y el de las cámaras. El coche se sigue moviendo. Si quieres quedarte parado, frena antes de cambiar de vista. El teléfono conserva su canal de GPS. Si la descarga falla o el teléfono se desconecta, la vista regresa al juego para que puedas ver el aviso. [Resultados durante el arranque](../PRUEBAS.md#conducir-durante-el-arranque). [Resultados con la aplicación abierta](../PRUEBAS.md#waze-y-el-plano-en-la-misma-ventana).

### Si se interrumpe la primera instalación

Abre de nuevo el móvil en el mismo perfil del navegador. La opción depende de lo que se haya podido guardar.

- **Continuar instalación** recupera la [copia temporal](CARGA.md). Se comprueba primero si el teléfono ya tiene la aplicación. La copia se retira al confirmar la instalación. Pasados siete días caduca y se limpia al revisar el móvil cuando está libre.
- **Comprobar teléfono** aparece si se guardó un disco y falta confirmar que contiene Waze. Permite buscar la app sin elegir el paquete. Si no está, pulsa **Elegir APK de Waze**.
- **Cargar Waze** pide el paquete cuando no hay instalación ni copia recuperable. Cambiar de navegador, usar una ventana privada o perder los datos del sitio impide recuperar el teléfono.
- **Abrir Waze** inicia la aplicación guardada. No borres los datos del sitio para actualizar el juego.

### Si falta espacio

El teléfono tiene prioridad sobre los archivos de Android que se pueden volver a descargar. En la web pública, la primera vez se comprueba si el navegador permite escribir 512 MiB de datos. Se mantiene ese espacio reservado mientras se descargan las partes de Android y luego se libera para que el móvil lo use. Si ya hay teléfono, se intenta reservar 128 MiB adicionales. Las partes del sistema que no caben se piden según las necesita Android y se reutilizan en memoria durante la sesión. La siguiente visita puede requerir descargar esas partes aunque Waze ya esté instalado. El navegador [aprovecha el espacio que libera la copia de instalación](CUOTA.md) para conservar algunas de las partes ya verificadas.

Si ves un aviso rojo de que el navegador no permite guardar, el móvil está funcionando en memoria. Al cerrar perderás la instalación. Usa una ventana normal y comprueba el espacio disponible. Borrar los datos de este sitio elimina también cualquier teléfono anterior.

### Velocidad al volver a abrir Waze

Si el panel ya dice **Waze guardado**, pulsa **Abrir Waze**. No hace falta elegir la aplicación de nuevo para aprovechar las mejoras de lectura. Android aún tiene que arrancar, incluso cuando todos sus archivos están guardados.

Desde `3cc680a` el lector de la página conserva en memoria los dos grupos de datos más recientes y las páginas de Android que faltan por leer. La mediana para volver a ver el logotipo del móvil de prueba fue de 142 segundos. El primer arranque, la descarga y la instalación llevan más tiempo. [Mediciones de doce aperturas](LECTURA.md#lectura-al-volver-a-abrir-waze).

Desde `5af44b1` se verifican juntas las partes de cada grupo. Si el navegador comunica que dispone de al menos 16 GiB de RAM, conserva hasta 256 MiB de grupos ya descomprimidos. Si informa de una cifra menor o no facilita ese dato, mantiene el límite de 96 MiB. Es una caché en memoria que puede desaparecer al cerrar el navegador. El disco de la aplicación permanece en el almacenamiento del sitio. [Resultados y compatibilidad](LECTURA.md#lector-de-la-web-pública).

### Red y rendimiento

La página en GitHub Pages puede descargar Android. La aplicación que corre dentro de Android necesita una conexión propia para el mapa de Waze, las búsquedas y el guiado en vivo. Desde `3085a83` el panel admite una dirección optativa de Cloudflare del propietario. Solo configura una conexión de confianza. La dirección se conserva en tu navegador y el operador puede ver los destinos de las conexiones. Al activar la red y permitir la ubicación, Waze y Google pueden recibir las coordenadas del coche. La prueba de esta rama se hizo sin configurar esa conexión.

El indicador de envío GPS cuenta escrituras en el receptor virtual. En la prueba de ubicación, la entrega de Android a las aplicaciones rondaba una posición por segundo. El contador de pantalla mide presentaciones del compositor de Android, que puede permanecer a cero con la imagen quieta. No hay garantía de 30 FPS. El [ensayo del receptor](RECEPTOR.md) explica el límite de un segundo y cómo comprobar otra frecuencia en una compilación aparte. No cambia la instalación de la página pública.

### Integración con la página publicada

La [guía de integración](INTEGRACION.md) distingue los ensayos de la versión publicada. La web actual conserva el botón único, la conexión configurada y el disco del móvil. También están documentadas las pruebas de [conducción](CONDUCCION.md) y del [receptor GPS](RECEPTOR.md), que se evalúan por separado.

### Para quien prueba la rama de desarrollo por separado

El botón único y las descargas automáticas están en la integración del juego. En una copia de `puente-waze` que muestre **Elegir archivos**, el selector manual requiere también Android la primera vez. Si tienes `Android16.android` (827 MiB), elígelo tal cual. También se aceptan los dos archivos originales juntos, la [imagen de Android 16](https://android-wasm.dev/image/android-bl-30fe613b.ext4) (4 GiB) y el [núcleo de Android](https://android-wasm.dev/assets/unkernel-LNvgrJy9.wasm) (16 MB). Los enlaces son descargas manuales del proyecto Android on WebAssembly. Guárdalos como datos sin ejecutarlos. Deja unos 3 GB de espacio adicional en el navegador. Elige Android y Waze juntos o por separado y pulsa **Abrir Waze**. En este selector, el botón de las siguientes visitas se llama **Continuar**.

## Cómo funciona la versión pública

- `publico.mjs` exporta `disponible()` y `Publico`. El juego le pasa un contenedor, una función que devuelve la posición de su coche y una función para cambiar el estado visible. El iframe del teléfono y sus workers están aislados mediante `Document-Isolation-Policy`. El service worker controla exclusivamente `puente/directo/`. No se registra en la raíz y no recarga el simulador.
- Se limita a un mensaje de posición sin confirmar por canal. Cuando se oculta el móvil o dejan de llegar posiciones, se deja el vehículo detenido en la última posición en Android. En el plano local solo se vuelve a pintar si cambia la pose, el tamaño, el zoom o el entorno.
- Se validan los bloques de 2 MiB de la imagen contra `catalogo.js` y se generan los bloques vacíos sin almacenarlos. Este catálogo contiene tamaños y sumas SHA-256. El compilado de Linux para Android se comprueba por separado. Los módulos del [SDK unkernel](https://www.npmjs.com/package/unkernel/v/0.3.0-261211-8c60aa6) y VirGL se obtienen mediante jsDelivr o unpkg y se verifican antes de ejecutarlos. El APK se instala en el Android de la pestaña, sin enviarse al alojamiento. El disco de cambios se guarda en IndexedDB bajo el origen del sitio. Solo un teléfono puede escribir en él a la vez.
- Para reproducir el archivo compacto se puede ejecutar `python -m directo.empaquetar CARPETA Android16.android` desde `puente/`. CARPETA debe contener exactamente los originales necesarios en `image/android-bl-30fe613b.ext4` y `assets/unkernel-LNvgrJy9.wasm`. Se usan solo esos dos ficheros, sin ningún perfil ni paquete particular. No subas el resultado al repositorio.

## Referencia para la variante en un servidor propio

La sección siguiente describe el modo opcional con un servidor controlado por el operador. Los pasos de administración no intervienen en el móvil de GitHub Pages.

### Primera vez en servidor propio

1. Abre el sitio en una ventana normal. Deja varios GB libres en la unidad además del espacio para Android y memoria suficiente para el juego y el teléfono. La primera descarga de Android puede superar 1,5 GiB y el arranque tarda varios minutos.
2. Elige un APK universal de Waze con bibliotecas ARM64, o el APKM o XAPK completo. El archivo se lee localmente. El único destino de los APK es el gestor de paquetes de tu Android virtual. Un `base.apk` suelto sin sus bibliotecas ARM64 no sirve.
3. Pulsa **Iniciar Waze**. El modo automático elige WebGL 2 si detecta una GPU física. Si se queda en negro, prueba el modo **Procesador**. La pantalla predeterminada es de 360 × 780. Puedes elegir también 432 × 936 o 540 × 1170.
4. Si Waze lo pide, acepta tú las condiciones y decide los permisos. Para seguir el coche, elige ubicación precisa mientras se usa la aplicación. La web no solicita el GPS del PC. Al usar la red, Waze y Google pueden recibir datos del GPS simulado. Evita usar cuentas personales y no publiques avisos ficticios.
5. Con **Probar GPS** el móvil recibe un recorrido en Valencia. **Comprobar GPS** consulta Android. El contador de envíos al receptor y las posiciones entregadas a la app miden cosas distintas. El receptor de esta imagen limita la entrega a una por segundo. La pantalla de la aplicación tiene su propio ritmo.
6. Pulsa **Conducir** para abrir el escenario. La tecla **M** oculta o muestra el móvil. Vuelve al teléfono antes de apagarlo.

### Siguientes visitas al servidor propio

Al acabar usa **Apagar Android** para sincronizar los datos pendientes. Abre de nuevo **la misma dirección en el mismo perfil del navegador** y pulsa **Continuar**. El teléfono arranca desde su disco y se comprueba la instalación antes de abrir Waze. No se necesita el paquete para continuar. Puedes actualizarlo con otro paquete firmado por el mismo editor.

Los cambios del disco de Android, incluidos los datos locales de la app, quedan en IndexedDB bajo ese origen. El almacenamiento privado del navegador no es una copia de seguridad. Borrar datos del sitio, usar una sesión de incógnito, cambiar de dominio o que el navegador libere almacenamiento puede eliminar el teléfono. En **Ajustes del móvil** puedes borrarlo voluntariamente. La caché del sistema base es independiente y no contiene archivos del usuario. Solo una pestaña puede usar el disco a la vez.

### Alojamiento y configuración

Estas instrucciones son para el operador. Se necesita un sitio de confianza, con dominio propio para esta aplicación, autenticado y servido mediante HTTPS. GitHub Pages puede publicar el código. No proporciona el servicio de red de Android. No hagas público un servidor de salida de red ni subas paquetes, imágenes de Android o directorios de perfiles al repositorio.

Ejemplo para un servidor Linux, desde la carpeta `puente` y con Python 3.12. La carpeta de publicación del juego debe contener su `index.html`, `estilo.css`, `src/`, `lib/`, `recursos/` y `modelos/`.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r directo/requirements.txt
.venv/bin/python alojar.py --preparar
.venv/bin/python alojar.py --puerto 3000 --juego /ruta/al/simulador
```

Por defecto solo se escucha en 127.0.0.1. Abre `http://127.0.0.1:3000/` para probar el arranque. Para el alojamiento añade `--origen https://dominio-del-operador` y pon delante un proxy HTTPS autenticado. Configura este proxy para conservar Host, Origin, las cookies, Range, las cabeceras de aislamiento y los cambios de protocolo WebSocket. Para habilitar la salida limitada de Waze añade `--red` únicamente detrás de ese control de acceso. La cookie firmada no sustituye la autenticación del alojamiento. Para una prueba local de un único usuario también se puede activar en bucle local. No se abren puertos en el PC del conductor.

- `--recursos /ruta` permite utilizar otra carpeta, tanto al preparar como al arrancar. Se comprueba cada componente por SHA-256. El disco de 4 GiB se lee bajo demanda en bloques de 2 MiB. Los vacíos se sintetizan en el navegador. Cada bloque descargado se valida antes de reutilizarlo.
- El servidor solo publica archivos enumerados y no acepta subidas de APK. El canal Wisp exige mismo origen y una cookie temporal. Reutiliza los límites y la lista de destinos permitidos del modo local. Android mantiene el TLS hasta el servicio de destino. Un proxy que sustituya certificados puede impedir el acceso a Waze.
- El juego se ofrece en `/juego/`. Para este sitio, la petición a `/juego/src/movil.js` recibe `panel.mjs`, sin editar la carpeta original. Un MessageChannel envía la posición del coche al worker del teléfono. Se limita la cola a una posición pendiente y se pone la velocidad a cero si se pierde la fuente.
- El worker presenta la pantalla de Android directamente sobre OffscreenCanvas. En WebGL 2 cuenta las presentaciones de la GPU virtual. En modo procesador compara píxeles antes de pintar. El valor FPS señala el ritmo de la pantalla virtual y puede ser cero en una pantalla inmóvil. No es una medición de fotogramas visibles del mapa ni una garantía de 30 FPS.
- El permiso de ubicación, la conexión a los servidores, la carga de cartografía, los avisos de voz y el acceso a la cuenta dependen de la app y de su entorno. Esta distribución AOSP no incluye Google Play Services.

## Créditos

[Android on WebAssembly by codefather.dev](https://codefather.dev). Conserva ese crédito visible junto al teléfono. Consulta [android-wasm](https://github.com/codefather-labs/android-wasm), su licencia AGPL-3.0 con atribución y las licencias de sus componentes antes de alojarlo. [unkernel](https://github.com/pithings/unkernel) proporciona el núcleo y el SDK. El código de esta integración se publica en [puente-waze](https://github.com/miguelcoxcaballero/Inhouse-Game-Engine/tree/puente-waze/puente). El recorrido de prueba usa geometría de OSRM con datos de [OpenStreetMap](https://www.openstreetmap.org/copyright) bajo ODbL. Waze no se distribuye con el proyecto.
