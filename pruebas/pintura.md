# Puntos negros en la carrocería

## Cuándo aparecían

En una toma del circuito con WebGL2 y Mesa llvmpipe, una berlina clara a 10,15 m mostró puntos anómalos. Se repitió la misma vista y pose sin avanzar la física. De 3.764 píxeles interiores de la pintura, 310 eran puntos oscuros aislados. Hacer otra copia del material dejaba los 310. Desactivar el filtrado anisotrópico los eliminaba. También desaparecían si se omitía el atlas. Las pruebas sin laca, sin reflejos y sin emisión los conservaron.

Se identificó la pintura por el canal de acabado del modelo. La cuenta de puntos incluye píxeles con luma menor de 22 cuya diferencia con la mediana de sus ocho vecinos supera 45 niveles. Se exigen al menos seis vecinos de pintura. Tras el cambio, la cuenta de esa zona fue cero. La prueba de las 96 vistas usa otro criterio, que se detalla más abajo.

## Qué cambia

En las caras lisas los tres vértices tienen las mismas coordenadas de textura. Apuntan al blanco del atlas. Ahora, en esa zona, se multiplica el color por uno. Se conservan la oclusión, los reflejos y el material. La muestra del atlas se calcula antes de seleccionar el valor para no poner las derivadas implícitas en una rama que cambia entre píxeles. En las zonas dibujadas, incluidas las matrículas, se sigue usando la textura con anisotropía 8. El cristal usa otro material.

La prueba de geometría lee los ocho GLB con ambos perfiles. De 466.758 triángulos opacos, 455.098 usan la marca blanca. Los 148.270 triángulos de pintura están en ese grupo. Ningún triángulo texturado cruza la zona. La comprobación de navegador también exige que los píxeles de la esquina reservada sigan siendo blancos.

## Cómo repetir la prueba

Desde la raíz del simulador con Node, Playwright y Chromium disponibles, ejecuta las órdenes de abajo. La variable `CHROMIUM` es opcional. En Linux se puede usar `export CHROMIUM=/usr/bin/chromium`. La prueba `mesa` requiere EGL y llvmpipe.

```sh
node --test pruebas/pintura.mjs
node pruebas/pintura.cjs mesa
node pruebas/pintura.cjs gl
node pruebas/pintura.cjs gpu
```

El navegador lee solo archivos del proyecto. Se dibujan ocho vehículos, dos perfiles, tres niveles de detalle y dos vistas de cada uno, a 384 × 256 sin cristal. En cada vista se dibujan una máscara, una referencia sin anisotropía, el material previo y el nuevo. Para comparar la pintura con la referencia se cuentan diferencias mayores de 20 en cualquier canal RGB. En las partes con dibujo se compara directamente el material nuevo con el anterior y se cuentan diferencias mayores de 2. El recuento cubre las posiciones de píxel de todas las vistas.

## Resultado en Chromium 156 y Linux

| Motor | Píxeles de pintura | Errores antes | Errores después | Píxeles con dibujo | Cambios en el dibujo |
|---|---:|---:|---:|---:|---:|
| WebGL2, Mesa llvmpipe | 1.182.877 | 135.085 | 0 | 166.252 | 0 |
| WebGL2, SwiftShader | 1.183.155 | 0 | 0 | 166.259 | 0 |
| WebGPU, SwiftShader | 1.183.148 | 0 | 0 | 166.198 | 0 |

En Mesa hubo desvíos con el material previo en las 48 combinaciones de vehículo, perfil y nivel. En las otras dos configuraciones la comparación sirve para detectar regresiones. Son motores de software. Falta medir con una tarjeta dedicada.
