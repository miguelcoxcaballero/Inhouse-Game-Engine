# Actualizar el móvil de la página pública

Para conducir solo hace falta [abrir el juego](https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/?movil=1) y elegir la zona de inicio. El panel del móvil se abre en esa misma pestaña. **Cargar Waze** lee el paquete de forma local la primera vez. Si se conservó el disco, aparecerá **Abrir Waze** al volver con el mismo navegador y perfil.

Lo que sigue es para quien mantiene el simulador. La revisión de referencia de `simulador-conduccion` y de la web pública es `4f10b093f951d69be0a4b1a089cfe45408bb63c7`. Esa revisión ya ofrece el botón único. La carpeta completa de esta rama contiene además herramientas para otras pruebas y su cargador no está al día con la web. Copiar toda la carpeta sobre el juego eliminaría parte de lo que ya funciona.

## Preparar el cambio para revisarlo

Con Python 3.10 o posterior, Git y las dos ramas disponibles en carpetas distintas, abrir la carpeta raíz de `puente-waze`. El ejemplo supone que el juego está en la carpeta vecina `simulador-conduccion`.

```sh
python puente/directo/integrar.py ../simulador-conduccion ../movil.diff
git -C ../simulador-conduccion apply --stat ../movil.diff
git -C ../simulador-conduccion apply --check ../movil.diff
```

El programa solo crea un archivo de texto nuevo para revisar. No ejecuta Git, no se conecta a internet y no cambia ninguna rama. Verifica las huellas SHA-256 de 18 archivos del móvil de referencia. Se detiene si alguno ha cambiado o si los módulos nuevos ya existen. En ese caso revisa las diferencias en el código del juego antes de preparar otra propuesta.

El cambio abarca diez archivos de `puente/directo`. El punto de partida es el botón de la web, con sus controles de espacio y de conexión.

| Archivos | Cambio propuesto |
|---|---|
| `movil.mjs`, `pendiente.mjs` | [Retomar una instalación interrumpida](CARGA.md) si se pudo reservar la copia local. Respetar una instalación confirmada y distinguir un disco pendiente de comprobar. |
| `motor.mjs`, `terminal.mjs`, `espera.mjs` | Ajustar el Bluetooth virtual antes, poder detener un arranque bloqueado y esperar al cierre de Android. Mantener el wifi del móvil, la reducción de memoria tras un cierre y la opción de un teléfono temporal. |
| `publico.mjs`, `publico.css` | Ofrecer un nuevo intento dentro del juego si el documento del móvil no contesta. Evitar el envío continuo de una posición repetida y adaptar los controles a pantallas estrechas. |
| `cuadros.mjs` | Dibujar cuando Android avisa de un fotograma y conservar el camino alternativo si el motor no envía avisos. |
| `plano.mjs`, `pintar-plano.mjs` | Actualizar el plano del coche con su posición más reciente. Mostrar edificios, parques y agua cuando estén en los datos de la zona. |

Quedan intactos el identificador de disco, el catálogo, la base de Android, el verificador de paquetes, el servicio de descarga, los módulos de persistencia, el diario de recuperación, la adaptación táctil, la conexión de red y la página del juego. El cambio no publica aplicaciones, cuentas ni recursos del sistema. Conservar la opción de conexión no da acceso a internet a un Android que no la tenía configurada.

## Comprobar en una copia de trabajo

Desde la carpeta `puente` de esta rama, las pruebas de Python pueden aplicar el cambio automáticamente a una copia temporal de los archivos de referencia y comparar el resultado. `SIMULADOR_PAGINA` indica la raíz de la copia del juego original. Ejemplo en PowerShell.

```powershell
$env:SIMULADOR_PAGINA = (Resolve-Path ..\..\simulador-conduccion)
python -m unittest pruebas.test_integrar -v
```

Para revisar el resultado y las pruebas propias del juego con Node 24, usar una copia independiente y limpia de `simulador-conduccion` en la carpeta `prueba-juego`, vecina de `movil.diff`. Los comandos siguientes se ejecutan desde la raíz de esa copia de prueba.

```sh
git apply --check ../movil.diff
git apply ../movil.diff
git status --short -- puente/directo
node --test "puente/pruebas/*.test.mjs"
```

Usa un perfil de prueba distinto al del conductor. Comprueba el selector de archivos en la primera instalación, una interrupción durante la descarga y la vuelta a la aplicación tras apagar. Debe haber una sola pestaña y una única instalación. Sin espacio para guardar, la página debe avisar de que la sesión será temporal. Si ya hay un teléfono de prueba guardado en el origen de la web, compara la versión que se ofrece antes y después de actualizar.

## Ensayos que permanecen separados

- El cambio no modifica la escena, el piloto ni su reloj. Las pruebas de [conducción](CONDUCCION.md) y [lectura de cámaras](CAMARAS.md) requieren decidir por separado qué opciones del bucle de dibujo se quieren probar.
- El [receptor GPS experimental](RECEPTOR.md) requiere preparar otra base de Android y comprobar la compatibilidad con los teléfonos anteriores.
- El [lector por bloques](LECTURA.md) necesita medir el tiempo y la memoria antes de plantear un cambio de formato. El archivo propuesto conserva la descarga de la versión de referencia.
