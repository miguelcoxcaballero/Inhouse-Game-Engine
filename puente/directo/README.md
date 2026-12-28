# Android en la web del simulador

Esta prueba ejecuta Android 16 ARM64 y la aplicación original de Waze en una pestaña de Chrome o Edge de escritorio. La persona que conduce solo abre la dirección HTTPS suministrada por quien aloja el sitio. El teléfono y el juego están en la misma página. No se instala ningún puente, SDK, extensión ni programa en el equipo del conductor.

## Primera vez

1. Abre el sitio en una ventana normal. Deja unos 3 GB de almacenamiento libres y memoria suficiente para Android y el juego. La primera descarga de Android puede superar 1,5 GiB y el arranque tarda varios minutos.
2. Elige un APK universal de Waze con bibliotecas ARM64, o el APKM o XAPK completo. El archivo se lee localmente. El único destino de los APK es el gestor de paquetes de tu Android virtual. Un `base.apk` suelto sin sus bibliotecas ARM64 no sirve.
3. Pulsa **Iniciar Waze**. El modo automático elige WebGL 2 si detecta una GPU física. Si se queda en negro, prueba el modo **Procesador**. La pantalla predeterminada es de 360 × 780. Puedes elegir también 432 × 936 o 540 × 1170.
4. Si Waze lo pide, acepta tú las condiciones y decide los permisos. Para seguir el coche, elige ubicación precisa mientras se usa la aplicación. La web no solicita el GPS del PC. Al usar la red, Waze y Google pueden recibir datos del GPS simulado. Evita usar cuentas personales y no publiques avisos ficticios.
5. Con **Probar GPS** el móvil recibe un recorrido en Valencia. **Comprobar GPS** consulta Android. El contador de envíos al receptor y las posiciones entregadas a la app miden cosas distintas. El receptor de esta imagen limita la entrega a una por segundo. La pantalla de la aplicación tiene su propio ritmo.
6. Pulsa **Conducir** para abrir el escenario. La tecla **M** oculta o muestra el móvil. Vuelve al teléfono antes de apagarlo.

## Siguientes visitas

Al acabar usa **Apagar Android** para sincronizar los datos pendientes. Abre de nuevo **la misma dirección en el mismo perfil del navegador** y pulsa **Continuar**. El teléfono arranca desde su disco y se comprueba la instalación antes de abrir Waze. No se necesita el paquete para continuar. Puedes actualizarlo con otro paquete firmado por el mismo editor.

Los cambios del disco de Android, incluidos los datos locales de la app, quedan en IndexedDB bajo ese origen. El almacenamiento privado del navegador no es una copia de seguridad. Borrar datos del sitio, usar una sesión de incógnito, cambiar de dominio o que el navegador libere almacenamiento puede eliminar el teléfono. En **Ajustes del móvil** puedes borrarlo voluntariamente. La caché del sistema base es independiente y no contiene archivos del usuario. Solo una pestaña puede usar el disco a la vez.

## Alojamiento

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
