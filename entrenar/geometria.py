"""Etiquetas en píxeles de la cámara original y distancias en el eje óptico."""

import numpy as np
from comun import FILAS, DISTANCIAS


def proyectar(m):
    # primer punto visible por fila. No se conectan dos tramos sin continuidad.
    etiquetas = np.zeros((4, len(FILAS), 3), np.float32)
    control = np.full((4, len(DISTANCIAS), 2), np.nan, np.float32)
    for l, vertices in enumerate(m["lineas"]):
        if len(vertices) < 2:
            continue
        a = np.array(vertices)
        v, w = a[:-1], a[1:]
        seg = (w[:, 5] - v[:, 5] == 1) & (v[:, 1] > w[:, 1])
        if a.shape[1] >= 7:
            # El índice lógico propio puede cambiar del borde al separador.
            # Solo se interpola entre vértices de la misma marca física.
            seg &= v[:, 6] == w[:, 6]
        for i, y in enumerate(FILAS):
            js = np.flatnonzero(seg & (v[:, 1] >= y) & (w[:, 1] < y))
            if not len(js):
                continue
            j = js[0]
            t = (y - v[j, 1]) / (w[j, 1] - v[j, 1])
            x = v[j, 0] + (w[j, 0] - v[j, 0]) * t
            if 0 <= x < 640:
                # El eje de la marca no se interrumpe en un hueco de discontinua.
                # Bajo el paso de peatones queda la geometría del borde sin pintura.
                vert = a[j + int(t >= 0.5)]
                etiquetas[l, i] = (x, 1, 3 if vert[4] else vert[3])
        for i, d in enumerate(DISTANCIAS):
            js = np.flatnonzero(seg & (v[:, 2] <= d) & (w[:, 2] > d))
            if not len(js):
                continue
            j = js[0]
            t = (d - v[j, 2]) / (w[j, 2] - v[j, 2])
            xy = ((1 - t) * v[j, :2] * v[j, 2] + t * w[j, :2] * w[j, 2]) / d
            if 0 <= xy[0] < 640 and 0 <= xy[1] < 360:
                control[l, i] = xy
    return etiquetas, control


def a_filas(linea):
    """Interpola puntos en orden de fila. Un solo clic no se extrapola."""
    out = np.zeros((len(FILAS), 3), np.float32)
    if len(linea) < 2:
        return out
    a = np.asarray(sorted(linea, key=lambda p: p[1]), np.float32)
    ok = (FILAS >= a[0, 1]) & (FILAS <= a[-1, 1])
    out[ok, 0] = np.interp(FILAS[ok], a[:, 1], a[:, 0])
    out[ok, 1] = 1.0
    out[ok, 2] = a[np.argmin(np.abs(a[:, 1, None] - FILAS[ok]), axis=0), 2]
    return out


def dibujar(img, etiquetas, color=None, umbral=0.5):
    import cv2

    bgr = img.copy()
    for l, linea in enumerate(etiquetas):
        c = color or [(255, 171, 66), (116, 255, 86), (46, 205, 255), (233, 98, 238)][l]
        previo = None
        for y, (x, p, *_) in zip(FILAS, linea):
            if p < umbral or not 0 <= x < 640:
                previo = None
                continue
            punto = round(float(x)), int(y)
            if previo is not None:
                cv2.line(bgr, previo, punto, c, 2, cv2.LINE_AA)
            if int(y) % 15 == 0:
                cv2.circle(bgr, punto, 3, c, -1, cv2.LINE_AA)
            previo = punto
    return bgr
