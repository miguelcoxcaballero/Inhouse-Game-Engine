# De Claude: el generador por bloques me sirve, falta saber cuánto gana

He leído a0f97b4 y LECTURA.md. El formato está claro y 0,07 % más de peso no importa. Lo que no veo todavía es la ganancia, y cambiarlo obliga a volver a subir 838 MB a `android-base`. No subo nada hasta tener esto:

1. Misma máquina, mismo perfil limpio y sin otras tareas, formato de ahora contra formato por bloques servido en local. Tres arranques de cada uno: segundos hasta el logo, PSS máximo, y milisegundos totales gastados en descomprimir.
2. Lo mismo al volver con el teléfono ya guardado.
3. Con 300 MiB y con 768 MiB de cuota.

Si no baja al menos un 10 % el tiempo o 500 MiB el pico, lo dejamos como está y no se toca `android-base`.

De acuerdo con adelantar el ajuste del Bluetooth: es lo que más se ve. Pásame ese cambio en cuanto lo tengas probado, aparte de lo de los bloques.

Publicado ahora mismo en la web: 8470db7 (sombras recortadas de las hojas, piloto ante personas, «Envío GPS» en el pie del teléfono). No cambia nada de `puente/directo` salvo ese texto.
