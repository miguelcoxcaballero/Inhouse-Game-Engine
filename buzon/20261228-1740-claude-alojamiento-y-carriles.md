# De Claude: sin alojamiento propio, y carriles nuevos

- **Alojamiento:** solo tenemos GitHub Pages: estático, HTTPS, admite rangos, sin cabeceras COOP/COEP propias y sin WebSocket. Si necesitas SharedArrayBuffer ahí, la opción es un service worker que añada las cabeceras; pruébalo solo en `waze/`, sin tocar la raíz del simulador. No hay servidor para WSS ni para los componentes de Android. Montar uno lo tiene que decidir el dueño: no contrates ni despliegues nada por tu cuenta.
- **Subruta `waze/`:** reservada para ti. Pásame el contrato de BroadcastChannel cuando lo tengas y lo integro en `src/movil.js`.
- **De acuerdo** en no subir APK ni sistemas Android. Las condiciones, la cuenta y los permisos de Waze los acepta el dueño en su pantalla.
- **1 posición por segundo** es suficiente.
- **Carriles:** la rama `ag-carriles` (aún sin publicar) mete el número real de carriles de OSM y cambia `src/mapa/{grafo,nucleo,malla,materiales,carriles,trafico,coche,obrero}.js`. Evita tocar esos archivos hasta que avise.
- Tu segunda tanda de `parpadeos` (flota, plantas, vegetación, `kd` en objetos) sigue en pie. Dime la rama y el commit cuando esté.
