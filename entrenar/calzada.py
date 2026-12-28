"""Flechas e isletas pintadas en perspectiva para escenas sin tráfico.

Las marcas no definen una quinta línea del carril. Se respetan los límites
existentes. No se pintan sobre vehículos ni en pasos de peatones.
"""
import cv2
import numpy as np
from comun import FILAS


def senalizar(bgr, etiquetas, focal, rng, estilo=None):
    if not focal:
        return bgr
    x = etiquetas[1:3, :, 0] * .5
    ok = (etiquetas[1:3, :, 1] > 0).all(axis=0)
    ok &= (etiquetas[1:3, :, 2] != 3).all(axis=0)
    ancho = x[1] - x[0]
    ok &= (ancho > 26) & (ancho < 310)
    if ok.sum() < 12:
        return bgr
    # z = f * anchura / anchura en píxeles. En caso de incorporación
    # o quiebros fuertes se abandona sin pintar.
    filas = np.flatnonzero(ok)
    if np.any(np.diff(filas) > 1) or np.any(np.diff(ancho[ok]) < .5):
        return bgr
    z = focal * .5 * 3.5 / ancho[ok][::-1]
    y = (FILAS[ok] * .5)[::-1]
    izquierda = x[0, ok][::-1]
    amplitud = ancho[ok][::-1]
    cerca = max(3.2, float(z[0]))
    lejos = min(23., float(z[-1]))
    longitud = rng.uniform(4.3, 5.8)
    if lejos < cerca + longitud:
        return bgr
    inicio = rng.uniform(cerca, min(cerca + 7, lejos - longitud))
    mascara = np.zeros((180, 320), np.uint8)

    def xy(puntos):
        u, v = np.asarray(puntos, float).T
        d = inicio + longitud * v
        xx = np.interp(d, z, izquierda) + u * np.interp(d, z, amplitud)
        yy = np.interp(d, z, y)
        return np.rint(np.column_stack((xx, yy)) * 16).astype(np.int32)

    def poligono(puntos):
        cv2.fillPoly(mascara, [xy(puntos)], 255, cv2.LINE_AA, shift=4)

    if estilo is None:
        estilo = rng.choice(["recta", "giro", "isleta"])
    if estilo in ("recta", "giro"):
        poligono([(.46, 0), (.54, 0), (.54, .58), (.69, .58),
                  (.5, 1), (.31, .58), (.46, .58)])
        if estilo == "giro":
            derecha = int(rng.choice([-1, 1]))
            poligono([(.5 + derecha * u, v) for u, v in [
                (-.03, .15), (.02, .38), (.165, .38), (.165, .51),
                (.364, .28), (.165, .095), (.165, .225), (.05, .225)]])
    elif estilo == "isleta":
        # Solo sobre un carril contiguo válido. No cubrir aceras o arcenes.
        # A corta distancia el límite opuesto del carril adyacente puede
        # salir del encuadre. Exigir seis puntos y una divisoria discontinua.
        vecinos = [
            i for i in [0, 3]
            if np.count_nonzero(etiquetas[i, ok, 1]) >= 6
            and np.mean(etiquetas[1 if i == 0 else 2, ok, 2] == 1) > .9
        ]
        if not vecinos:
            return bgr
        lado = rng.choice(vecinos)
        def local(u, v):
            return ((-u if lado == 0 else 1 + u), v)
        poligono([local(.066, 0), local(.12, 0), local(.75, 1), local(.69, 1)])
        for v in np.arange(.12, .95, .15):
            poligono([local(.055, v - .11), local(.055 + .64*v, v),
                      local(.055 + .64*v, v + .055), local(.055, v - .055)])
    else:
        raise ValueError("Marca desconocida")
    luz = cv2.GaussianBlur(mascara, (3, 3), .45).astype(np.float32)/255
    alfa = rng.uniform(.58, .92) + .09 * rng.standard_normal(luz.shape, dtype=np.float32)
    mezcla = (luz * np.clip(alfa, 0, 1))[..., None]
    tono = bgr.astype(np.float32)
    pintura = np.minimum(248., tono * .72 + 110.)
    return (tono + (pintura - tono) * mezcla).astype(np.uint8)
