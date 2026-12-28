"""Efectos de la cámara sobre una vista de entrenamiento, BGR 320×180.

El capó y las escobillas opacas ocultan filas de la etiqueta. La lluvia y los
reflejos solo degradan la imagen. No se generan datos para el piloto.
"""

import cv2
import numpy as np
from comun import FILAS

H, W = 180, 320
Y, X = np.mgrid[:H, :W].astype(np.float32)
FX = (X[-1] - W / 2) / (W / 2)


def _salpicadero(bgr, rng, mascara):
    # Reflejo superpuesto del salpicadero, sin bordes de pegatina.
    luz = np.zeros((H, W), np.uint8)
    base = int(rng.integers(108, 159))
    curva = np.rint(base + 18 * FX**2 + rng.uniform(-12, 12) * FX).astype(np.int32)
    puntos = np.column_stack((np.arange(W), curva))
    cv2.fillPoly(luz, [np.vstack((puntos, [W, H], [0, H])).astype(np.int32)], 18)
    cv2.polylines(luz, [puntos.astype(np.int32)], False, 38, 1)
    for x in (51, 122, 200, 257):
        a = int(curva[x]) + 11
        cv2.ellipse(luz, (x, a), (19, 3), 0, 0, 360, 3, -1)
    luz = cv2.GaussianBlur(luz, (15, 15), 3.2)
    cv2.addWeighted(bgr, .96, cv2.merge([luz] * 3), rng.uniform(.26, .8), 0, dst=bgr)
    # La chapa curvada recoge el cielo y los árboles sobre el parabrisas.
    linea = rng.uniform(151, 174) + rng.uniform(-8, 7)*FX - rng.uniform(3, 10)*FX**2
    silueta = Y >= linea
    mascara[silueta] = 255
    reflejo = cv2.remap(
        bgr, X, np.asarray(74 - 3.5 * (Y - linea), np.float32), cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_REFLECT_101
    )
    reflejo = cv2.GaussianBlur(reflejo, (5, 3), 1.4)
    tono = rng.choice([[38, 27, 21], [45, 50, 59], [118, 120, 122],
                       [155, 151, 148], [31, 33, 99], [21, 21, 20]])
    t = np.where(Y - linea < 1.5, .15, .95 - .18 * FX**2)
    mezcla = reflejo * rng.uniform(.19, .48) + np.asarray(tono) * t[..., None]
    bgr[silueta] = np.clip(mezcla[silueta], 0, 255).astype(np.uint8)
    if rng.random() < .73:
        borde = np.rint(linea + rng.uniform(5, 18) + 6*FX**2).astype(np.int32)
        fila = np.column_stack((np.arange(W), borde))
        cv2.fillPoly(bgr, [np.vstack((fila, [W, H], [0, H])).astype(np.int32)],
                     (26, 25, 25), cv2.LINE_AA)
        cv2.polylines(bgr, [fila.astype(np.int32)], False, (13, 14, 14), 2, cv2.LINE_AA)


def _escobillas(rng):
    # Dos brazos comparten el ángulo pero tienen ejes y longitudes distintas.
    # El sector ya barrido tiene muchas menos gotas.
    escoba = np.zeros((H, W), np.uint8)
    limpio = np.zeros_like(escoba)
    theta = rng.uniform(.15, 1.55)
    for x, r in [(101, 114), (252, 144)]:
        pivote = (x, 199)
        cv2.ellipse(limpio, pivote, (r, r), 0, 180, 180+np.degrees(theta), 255, -1)
        def punto(t, off):
            a = theta + off
            return round(x - t * r * np.cos(a)), round(199 - t * r * np.sin(a))
        articulacion = punto(.54, -.08)
        cv2.line(escoba, pivote, articulacion, 220, 3, cv2.LINE_AA)
        cv2.line(escoba, articulacion, punto(.61, .025), 250, 3, cv2.LINE_AA)
        pts = np.array([punto(.20, .13), punto(.54, .06), punto(1., -.02)], np.int32)
        cv2.polylines(escoba, [pts], False, 255, 3, cv2.LINE_AA)
        cv2.circle(escoba, articulacion, 3, 255, -1, cv2.LINE_AA)
    return escoba, limpio


def _agua(bgr, rng, limpio):
    # Cielo cubierto, reflejos del horizonte sobre el asfalto y halo de faros.
    reflejo = cv2.flip(bgr, 0)
    reflejo = cv2.GaussianBlur(reflejo, (5, 21), 1.1, sigmaY=6)
    fuerza = (.04 + .23 * np.clip((Y - 97) / 37, 0, 1))[..., None]
    mezcla = bgr * (.84 - fuerza) + reflejo * fuerza + [23, 21, 17]
    origen = np.clip(mezcla, 0, 255).astype(np.uint8)
    # Gotas con refracción, sombra del labio y un borde de luz.
    grosor = np.zeros((H, W), np.uint8)
    n = int(rng.integers(124, 345))
    for (x, y), r in zip(rng.integers((0, 0), (W, H), (n, 2)), rng.random(n)):
        if limpio[y, x] and r > .08:
            continue
        radio = 1 + int(4.5*r**5)
        cv2.ellipse(grosor, (int(x), int(y)), (radio, radio + int(r > .76)),
                    -9, 0, 360, 137 + int(r * 118), -1, cv2.LINE_AA)
    grosor = cv2.GaussianBlur(grosor, (5, 5), .95)
    dx = cv2.Sobel(grosor, cv2.CV_32F, 1, 0, scale=.01)
    dy = cv2.Sobel(grosor, cv2.CV_32F, 0, 1, scale=.01)
    gotas = cv2.remap(origen, X + dx, Y + dy * 1.9, cv2.INTER_LINEAR,
                      borderMode=cv2.BORDER_REFLECT_101)
    brillo = .55 * dx + dy
    dif = brillo * 7 - grosor.astype(np.float32) * .072
    return np.clip(gotas.astype(np.float32) + dif[..., None], 0, 255).astype(np.uint8)


def parabrisas(bgr, etiquetas, rng, capo=False, agua=False, limpiaparabrisas=False):
    """Copia imagen y etiquetas. Nunca añade una fila que faltara."""
    if bgr.shape != (H, W, 3) or bgr.dtype != np.uint8:
        raise ValueError("Se requiere una vista BGR de 320 × 180 píxeles")
    a, y = bgr.copy(), etiquetas.copy()
    tapa = np.zeros((H, W), np.uint8)
    if capo:
        _salpicadero(a, rng, tapa)
    escoba, barrido = _escobillas(rng) if limpiaparabrisas else (None, np.zeros_like(tapa))
    if agua:
        a = _agua(a, rng, barrido)
    if escoba is not None:
        tapa = cv2.max(tapa, escoba)
        opacidad = cv2.GaussianBlur(escoba, (5, 5), .85).astype(np.float32)[..., None]/255
        a = (a*(1-opacidad) + 18*opacidad).astype(np.uint8)
    ix = np.clip(np.rint(y[:, :, 0] * .5).astype(int), 0, W-1)
    iy = np.rint(FILAS * .5).astype(int)
    y[:, :, 1] *= tapa[iy, ix] < 128
    return a, y
