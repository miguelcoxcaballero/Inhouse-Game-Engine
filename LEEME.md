# Android base para el móvil del simulador

Android 16 (ARM64) y su núcleo Linux para WebAssembly, **sin modificar**, troceados en grupos de 16 MB comprimidos con gzip para que la página del simulador los baje sola. No contienen Waze, aplicaciones del usuario, cuentas ni datos personales. La página comprueba la huella SHA-256 de cada bloque.

**Android on WebAssembly by [codefather.dev](https://codefather.dev)**

- Origen: `android-bl-30fe613b.ext4` y `unkernel-LNvgrJy9.wasm` de https://android-wasm.dev
- Código, licencias e instrucciones de compilación: https://github.com/codefather-labs/android-wasm/tree/ce3e70178dfe6d064a462acf9ac002191ee35c6b (AGPL-3.0 con término de atribución, `LICENSE` y `LICENSE-ATTRIBUTION.md` en esta rama)
- Núcleo Linux (GPL-2.0) y SDK unkernel (MIT): https://github.com/pithings/unkernel/tree/7bd38d8
- Imagen basada en AOSP: https://github.com/remote-android/redroid-doc y https://source.android.com
- Los componentes de Android y Chromium conservan sus propias licencias y avisos dentro de la imagen.

Se genera con `python -m directo.trocear` (carpeta `puente` de la rama `simulador-conduccion`).
