"""Aumento de entrenamiento para carreteras de dos sentidos sin marca central."""

import numpy as np
from comun import FILAS


def quitar_eje(bgr, marcas):
    """Usar solo en vistas del simulador sin tráfico ni pasos peatonales.

    La línea puede ser doble. Conservamos ambos bordes de la vía y ocultamos
    solo la marca del centro, con la misma convención que en la oclusión.
    Devuelve None si las filas no delimitan una sección sin bifurcaciones.
    """
    izq, eje, der, extra = marcas
    bien = (izq[:, 1] > 0) & (eje[:, 1] > 0) & (der[:, 1] > 0)
    vistas = eje[:, 1] > 0
    if np.any(extra[:, 1]) or bien.sum() < 5 or vistas.sum() < 10:
        return None
    if not np.all(np.isin(eje[vistas, 2], (1, 2))):
        return None
    if np.any(izq[bien, 2] != 0) or np.any(der[bien, 2] != 0):
        return None
    if np.any(der[bien, 0] <= eje[bien, 0]) or np.any(izq[bien, 0] >= eje[bien, 0]):
        return None
    # Eliminar únicamente un eje en calzada convencional. El carril vecino
    # tiene anchura aparente comparable al propio y borde exterior continuo.
    anchos = der[bien, 0] - eje[bien, 0]
    ratio = (eje[bien, 0] - izq[bien, 0]) / np.maximum(1, anchos)
    if np.median(ratio) < 0.62 or np.median(ratio) > 1.65:
        return None
    yy = FILAS[vistas] * 0.5
    xx = eje[vistas, 0] * 0.5
    if np.max(np.diff(yy)) > 2.51 or np.max(np.abs(np.diff(xx))) > 18:
        return None
    juntas = vistas & (der[:, 1] > 0)
    fil = FILAS[juntas] * 0.5
    ancho = (der[juntas, 0] - eje[juntas, 0]) * 0.5
    if min(ancho) < 2:
        return None
    y = np.arange(max(0, int(yy[0]) - 1), min(180, int(yy[-1]) + 9))[:, None]
    x = np.interp(y, yy, xx)
    x += np.maximum(0, y - yy[-1]) * (xx[-1] - xx[-3]) / (yy[-1] - yy[-3])
    ancho_px = np.interp(y, fil, ancho)
    ancho_px += np.maximum(0, y - fil[-1]) * (ancho[-1] - ancho[-3]) / (fil[-1] - fil[-3])
    radio = np.clip(0.083 * ancho_px + 1.6, 2, 23)
    # Muestreo de asfalto a cada lado. Preservar el sombreado local a la
    # misma altura y la textura con una mezcla suave en el centro.
    d = np.arange(-23, 24)[None, :]
    u = np.rint(x).astype(int) + d
    z = np.clip(u, 0, 319)
    w = np.clip((d + 0.40 * radio) / (0.8 * radio), 0, 1)
    w = w * w * (3 - 2 * w)
    offset = np.ceil(1.7 * radio).astype(int)
    a = bgr[y, np.clip(u - offset, 0, 319)].astype(np.float32)
    b = bgr[y, np.clip(u + offset, 0, 319)].astype(np.float32)
    mezcla = a + w[..., None] * (b - a)
    mezcla = np.rint(mezcla).clip(0, 255).astype(np.uint8)
    dentro = (np.abs(d) <= radio) & (u >= 0) & (u < 320)
    copia = bgr.copy()
    filas, ix = np.nonzero(dentro)
    copia[y[filas, 0], z[filas, ix]] = mezcla[filas, ix]
    etiquetas = marcas.copy()
    etiquetas[1] = 0
    return copia, etiquetas
