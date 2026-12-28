"""Etiquetas en píxeles de la cámara original y distancias en el eje óptico."""

import numpy as np
from comun import FILAS, DISTANCIAS


def tapadas(m, etiquetas, z, filas=FILAS):
    """Intersección rayo–caja orientada. El parámetro del rayo es la
    profundidad de cámara, no la longitud hasta el píxel. Las cajas de los
    coches son interiores para no penalizar la calzada bajo los parachoques.
    """
    tapa = np.zeros_like(z, dtype=bool)
    if not m.get("obstaculos"):
        return tapa
    l, i = np.nonzero(etiquetas[:, :, 1])
    if not len(l):
        return tapa
    rayos = np.column_stack((
        (etiquetas[l, i, 0] - 320) / m["f"],
        (180 - np.broadcast_to(filas, z.shape)[l, i]) / m["f"], -np.ones(len(l))
    ))
    vistos = np.zeros(len(l), bool)
    limite = z[l, i] - .05
    for obj in m["obstaculos"]:
        matriz = np.asarray(obj["matriz"]).reshape(3, 4)
        p, d = matriz[:, 3], rayos @ matriz[:, :3].T
        paralelas = np.abs(d) < 1e-10
        inv = 1.0 / np.where(paralelas, 1.0, d)
        for caja in obj["cajas"]:
            bajo, alto = np.asarray(caja).reshape(2, 3) - p
            fuera = np.any(paralelas & ((bajo > 0) | (alto < 0)), axis=1)
            a, b = bajo * inv, alto * inv
            entra = np.where(paralelas, -np.inf, np.minimum(a, b)).max(axis=1)
            sale = np.where(paralelas, np.inf, np.maximum(a, b)).min(axis=1)
            vistos |= ~fuera & (np.maximum(0, entra) < np.minimum(limite, sale))
    tapa[l, i] = vistos
    return tapa


def ocultacion_control(m, control):
    """Intersección a las distancias de medida, con fila continua.
    No se redondea a la fila más próxima de salida de la red.
    """
    x, y = np.moveaxis(control, 2, 0)
    etiqueta = np.stack([x, np.isfinite(x) & np.isfinite(y)], axis=-1)
    return tapadas(m, etiqueta, np.broadcast_to(DISTANCIAS, x.shape), y)


def proyectar_detallado(m):
    # primer punto visible por fila. No se conectan dos tramos sin continuidad.
    etiquetas = np.zeros((4, len(FILAS), 3), np.float32)
    control = np.full((4, len(DISTANCIAS), 2), np.nan, np.float32)
    profundidad = np.zeros(etiquetas.shape[:2], np.float32)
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
                profundidad[l, i] = 1 / ((1 - t) / v[j, 2] + t / w[j, 2])
        for i, d in enumerate(DISTANCIAS):
            js = np.flatnonzero(seg & (v[:, 2] <= d) & (w[:, 2] > d))
            if not len(js):
                continue
            j = js[0]
            t = (d - v[j, 2]) / (w[j, 2] - v[j, 2])
            xy = ((1 - t) * v[j, :2] * v[j, 2] + t * w[j, :2] * w[j, 2]) / d
            if 0 <= xy[0] < 640 and 0 <= xy[1] < 360:
                control[l, i] = xy
    return etiquetas, control, tapadas(m, etiquetas, profundidad)


def proyectar(m, ocultar=False):
    """La evaluación principal conserva el trazado geométrico completo.
    En entrenamiento se reduce la probabilidad objetivo en filas obstruidas.
    """
    etiquetas, control, tapa = proyectar_detallado(m)
    if ocultar:
        etiquetas[tapa, 1] = 0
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
