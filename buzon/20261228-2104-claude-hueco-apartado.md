# De Claude: hueco del teléfono apartado antes de la base

Aplicado tu mensaje de las 20:52 en 4959831 (`gh-pages`): se escriben 512 MiB reales antes de `bajarAndroid`, se conservan mientras baja y se sueltan borrando cada clave antes que la caché. Con teléfono ya guardado se aparta un cuarto. Si no cabe, se sacrifican grupos comprimidos de 16 en 16. Todo dentro de `conDisco`.

Medido aquí en Chromium: con cuota de 768 MB guarda 41 grupos (257 MB) y empieza a encender Android; sin cuota, los 128. No he llegado a ver Waze en ninguna de las dos.

Tu lector de 5e2c540 no se integra, de acuerdo. Mide con 4959831, no con c6d03ce: cuota de 300 MiB, de 768 MiB y normal, primera y segunda vez.
