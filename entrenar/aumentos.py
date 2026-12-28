"""Castigos en la imagen que no tocan la verdad: pintura gastada, firmes, falsas líneas, luz y clima.

Trabajan a 320 × 180 y con el horizonte cerca de la fila 90. Sirven igual para el
simulador y para fotos reales. Solo zoom() mueve la imagen, y mueve también la etiqueta.
"""

import cv2
import numpy as np
from comun import FILAS
from sintetico import GRANO

_V, _U = np.mgrid[0:180, 0:320].astype(np.float32)


def _suelo(r, k, a, b):
    """Ruido pegado al suelo: se estrecha con la distancia."""
    z = 60.0 / np.maximum(_V - 88, 2.5)
    i = (a * z + r.uniform(0, 512)).astype(int) % 512
    j = (b * (_U - 160) * z / 60 + r.uniform(0, 512)).astype(int) % 512
    return GRANO[k][i, j]


def _centro(linea):
    """Abscisa por fila a 320 × 180, o None si la línea es corta."""
    ok = linea[:, 1] > 0
    if ok.sum() < 6:
        return None
    y, x = FILAS[ok] / 2, linea[ok, 0] / 2
    v = np.arange(180)
    c = np.interp(v, y, x)
    # Se prolonga hasta el borde inferior con la última pendiente.
    m = (x[-1] - x[-3]) / (y[-1] - y[-3])
    c = np.where(v > y[-1], x[-1] + m * (v - y[-1]), c)
    return c.astype(np.float32), (v >= y[0])[:, None]


def _tonos(r, im, mascara, delta):
    return im + (mascara * delta)[..., None]


def pintura(im, y, r):
    """Borra parte de lo pintado con manchas, rodadas y desconchones; deja la etiqueta."""
    gris = im.mean(2)
    fondo = cv2.blur(im, (31, 3))
    for l in range(4):
        q = _centro(y[l])
        if q is None or r.random() < 0.25:
            continue
        c, filas = q
        radio = 2.0 + 0.055 * np.maximum(_V - 90, 0)
        cerca = np.clip(radio + 1 - np.abs(_U - c[:, None]), 0, 1) * filas
        # Fondo local tomado a los lados de la propia marca, no de encima.
        izq = np.clip(c - radio[:, 0] - 2, 0, 319).astype(int)
        der = np.clip(c + radio[:, 0] + 2, 0, 319).astype(int)
        v = np.arange(180)
        base = np.minimum(fondo[v, izq], fondo[v, der])[:, None]
        pinta = np.clip((gris - base.mean(2) - 6) / 14, 0, 1) * cerca
        nivel = r.uniform(-1.3, 1.1)
        m = 0.8 * _suelo(r, 3, r.uniform(8, 60), 2) + 0.6 * _suelo(r, 1, 90, 90) + 0.4 * _suelo(r, 2, 60, 60)
        quita = np.clip(m + nivel + 0.5, 0, 1) * r.uniform(0.6, 1.0)
        k = (pinta * quita)[..., None]
        im = im * (1 - k) + (base + r.normal(0, 3, im.shape)) * k
        if r.random() < 0.22:  # Suciedad sobre lo que queda.
            im = im * (1 - 0.35 * (pinta * r.random())[..., None])
    return im


def falsas(im, y, r):
    """Restos de línea vieja, juntas, grietas selladas y sombras de bionda paralelas al carril."""
    ls = [q for q in map(_centro, y) if q is not None]
    if not ls:
        return im
    for _ in range(int(r.integers(1, 4))):
        c, _f = ls[int(r.integers(len(ls)))]
        z = np.maximum(np.arange(180) - 89, 0) / 90
        # Desvío lateral constante en metros: crece con la fila.
        lado = r.choice([-1, 1]) * r.uniform(12, 95)
        x = c + lado * z + r.normal(0, 3) * (1 - z) * z + 1.4 * GRANO[2][int(r.integers(512)), (np.log1p(z * 20) * 60).astype(int)] * z
        g = np.maximum(0.45, r.uniform(0.6, 5) * z)[:, None]
        m = np.clip(g + 0.5 - np.abs(_U - x[:, None]), 0, 1) * np.clip(z * 12, 0, 1)[:, None]
        m = m * np.clip(_suelo(r, 2, 80, 20) + r.uniform(0, 2), 0, 1)
        im = im * (1 + (m * r.choice([r.uniform(-0.6, -0.15), r.uniform(-0.6, -0.15), r.uniform(0.06, 0.28)]))[..., None])
    return im


def arboles(im, r):
    s = 1.3 * _suelo(r, 2, r.uniform(20, 90), r.uniform(20, 70)) + r.uniform(-0.9, 0.9)
    lado = np.clip((_U - r.uniform(0, 320)) * r.choice([-1, 1]) / 40 + 0.5, 0, 1) if r.random() < 0.6 else 1
    m = np.clip(s + 0.5, 0, 1) * lado * np.clip((_V - 93) / 16, 0, 1)
    return im * (1 - (m * r.uniform(0.25, 0.68))[..., None])


def contraluz(im, r):
    c, h = r.uniform(30, 290), r.uniform(60, 100)
    z = np.exp(-(((_U - c) / r.uniform(25, 130)) ** 2)) * np.exp(-(((_V - h) / r.uniform(20, 110)) ** 2))
    brillo = np.exp(-(((_U - c) / r.uniform(12, 45)) ** 2)) * np.clip((_V - 90) / 20, 0, 1) * r.uniform(0, 0.6)
    return im * r.uniform(0.55, 1) + ((z + brillo) * r.uniform(50, 180))[..., None]


def noche(im, r):
    haz = np.exp(-(((_U - 160) / (26 + 1.7 * np.maximum(_V - 90, 0))) ** 2)) * np.exp(-(((_V - r.uniform(110, 135)) / r.uniform(18, 45)) ** 2))
    k = r.uniform(0.07, 0.3) + haz * r.uniform(0.35, 0.8)
    im = im * k[..., None] * np.array([r.uniform(0.65, 1.0), 0.95, r.uniform(1, 1.15)])
    for _ in range(int(r.integers(0, 7))):  # Pilotos y faros ajenos
        p = np.exp(-(((_U - r.uniform(0, 320)) ** 2 + (_V - r.uniform(75, 100)) ** 2) / r.uniform(2, 40)))
        im = im + p[..., None] * np.array([(60, 60, 230), (210, 235, 250)][int(r.random() < 0.5)])
    return im + r.normal(0, r.uniform(1, 7), im.shape)


def mojado(im, r):
    """Firme con reflejo vertical, parabrisas con gotas y velo."""
    esp = cv2.GaussianBlur(cv2.flip(im[:92], 0), (5, 31), 0)
    n = min(len(esp), 180 - 92)
    k = r.uniform(0.1, 0.5)
    im = im.copy()
    im[92 : 92 + n] = im[92 : 92 + n] * (1 - k) + esp[:n] * k
    b = cv2.GaussianBlur(im, (0, 0), 3)
    m = np.zeros((180, 320), np.float32)
    for _ in range(int(r.integers(5, 60))):
        cv2.circle(m, (int(r.integers(320)), int(r.integers(180))), int(r.integers(1, 5)), 1.0, -1)
    m = cv2.GaussianBlur(m, (3, 3), 0)[..., None]
    return im * (1 - m) + (b * r.uniform(0.7, 1.3)) * m + r.uniform(0, 18)


def zoom(im, y, r):
    """Otra focal y otra altura de cámara: escala alrededor del horizonte."""
    sx = r.uniform(0.8, 1.3)
    sy = sx * r.uniform(0.82, 1.2)
    dy = r.normal(0, 8)
    M = np.float32([[sx, 0, 160 * (1 - sx)], [0, sy, 90 * (1 - sy) + dy / 2]])
    im = cv2.warpAffine(im, M, (320, 180), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    out = np.zeros_like(y)
    for l in range(4):
        ok = y[l, :, 1] > 0
        if ok.sum() < 3:
            continue
        f = 180 + sy * (FILAS[ok] - 180) + dy
        x = 320 + sx * (y[l, ok, 0] - 320)
        d = (FILAS >= f[0]) & (FILAS <= f[-1])
        xs = np.interp(FILAS, f, x)
        d &= (xs >= 0) & (xs < 640)
        out[l, d, 0], out[l, d, 1] = xs[d], 1
        out[l, d, 2] = y[l, ok, 2][np.abs(f[:, None] - FILAS[d]).argmin(0)]
    return im, out


def castigar(im, y, r):
    if r.random() < 0.6:
        im, y = zoom(im, y, r)
    im = im.astype(np.float32)
    if r.random() < 0.5:
        im = pintura(im, y, r)
    if r.random() < 0.3:
        im = falsas(im, y, r)
    if r.random() < 0.2:
        im = arboles(im, r)
    if r.random() < 0.35:  # Firme más claro, más oscuro o a parches
        im = im * (1 + r.uniform(-0.3, 0.3) * np.clip((_V - 88) / 8, 0, 1) * (1 + 0.5 * np.clip(_suelo(r, 3, 40, 8), -1, 1)))[..., None]
    q = r.random()
    if q < 0.13:
        im = contraluz(im, r)
    elif q < 0.23:
        im = noche(im, r)
    elif q < 0.33:
        im = mojado(im, r)
    if r.random() < 0.3:  # Exposición y contraste del sensor
        im = 255 * np.clip(im / 255, 0, 1) ** r.uniform(0.6, 1.6)
    return np.clip(im, 0, 255).astype(np.uint8), y


if __name__ == "__main__":
    import sys
    from comun import DATOS, leer
    from geometria import proyectar, dibujar
    from lote import imagen

    fs = sorted((DATOS / "sim").glob("entreno/*/*.json"))
    r = np.random.default_rng(3)
    cel = []
    for f in [fs[int(i)] for i in r.integers(0, len(fs), 24)]:
        im, y = castigar(imagen(f.with_suffix(".jpg"), True), proyectar(leer(f))[0], r)
        g = cv2.resize(im, (640, 360))
        cel.append(cv2.resize(dibujar(g, y) if len(cel) % 4 == 3 else g, (400, 225), interpolation=cv2.INTER_AREA))
    cv2.imwrite(sys.argv[1], np.vstack([np.hstack(cel[i : i + 4]) for i in range(0, 24, 4)]))
