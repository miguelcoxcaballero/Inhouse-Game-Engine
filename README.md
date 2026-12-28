# Simulador de conducción con visión (WebGPU)

Banco de pruebas en el navegador para un sistema de ayuda a la conducción con dos cámaras y GPS.
Rama independiente: no comparte historial con `main`, donde está el motor Forja.

## Estado: solo la base, todavía no se puede conducir

| Parte | Estado |
| --- | --- |
| `src/road.js` | Trazado procedural de unos 9 km (autovía, convencional, avenida, calle, montaña), secciones, límites y altura del terreno. Curvatura y pendientes comprobadas con 3 semillas. No se dibuja aún. |
| `src/cars.js` | 8 tipos de vehículo procedurales con ruedas, pilotos, intermitentes y pintura por instancia. Vistos en WebGL por software. |
| `src/util.js` | Azar con semilla, ruido e interpolación. |
| `coche.html` | Visor de los modelos. `?todos` muestra el resto; `?v=5,2,7` coloca la cámara. |
| Mundo, conducción, tráfico, cámaras, percepción, piloto, interfaz, sonido | Sin empezar. |

El compacto usa las medidas de un Megane (4,36 m, batalla 2,67 m), pero la carrocería es un diseño propio y no una copia del modelo.

Fallos conocidos: el compacto parece un familiar, el retorno de los faros mancha las aletas y los pilotos traseros apenas se ven.

## Abrir

`python3 -m http.server 8123` y después `http://localhost:8123/coche.html`.

`lib/` contiene three.js r188 (licencia MIT).
