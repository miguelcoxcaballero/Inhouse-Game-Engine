"""Hoja de comparación sobre fotos reales: detector actual a la izquierda y red a la derecha.

python hoja_real.py salida.jpg modelo.onnx "rótulo de la red" secuencia/foto...
"""
import sys
import cv2
import numpy as np
from comun import DATOS
from evaluar import Motor, Clasico
from geometria import dibujar
from horizonte import a_640, encuadrar, fila_horizonte, FOCAL_REL

F, ALT = 640 * FOCAL_REL, 1.3


def cargar(s, foto):
    return encuadrar(a_640(DATOS / "kv/fotos" / s / foto), fila_horizonte(s, foto))


def rotulo(im, t, color=(255, 255, 255), y=22, e=0.55):
    (w, h), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_SIMPLEX, e, 1)
    im[max(0, y - h - 5) : y + 6, 3 : w + 14] //= 4
    cv2.putText(im, t, (8, y), cv2.FONT_HERSHEY_SIMPLEX, e, color, 1, cv2.LINE_AA)
    return im


def par(im, clas, red, tr, notas=("", ""), ancho=480):
    out = []
    for y, t, c, n in ((clas, "Detector actual", (120, 220, 255), notas[0]), (red, tr, (150, 255, 150), notas[1])):
        a = cv2.resize(dibujar(im, y), (ancho, ancho * 9 // 16), interpolation=cv2.INTER_AREA)
        if y[:, :, 1].max() < 0.5:
            n = n or "sin resultado"
        rotulo(a, t, c, 18, 0.48)
        out.append(rotulo(a, n, y=ancho * 9 // 16 - 10, e=0.48) if n else a)
    return np.hstack(out)


def pegar(pares, destino, columnas=2, titulo=""):
    p = [cv2.copyMakeBorder(x, 3, 3, 4, 4, cv2.BORDER_CONSTANT, value=(25, 25, 25)) for x in pares]
    p += [np.zeros_like(p[0])] * (-len(p) % columnas)
    t = np.vstack([np.hstack(p[i : i + columnas]) for i in range(0, len(p), columnas)])
    cab = np.full((34, t.shape[1], 3), 25, np.uint8)
    rotulo(cab, titulo, y=23, e=0.55)
    cv2.imwrite(str(destino), np.vstack([cab, t]), [cv2.IMWRITE_JPEG_QUALITY, 88])


if __name__ == "__main__":
    m = Motor(sys.argv[2])
    ps = []
    with Clasico() as C:
        for q in sys.argv[4:]:
            s, f = q.split("/")
            im = cargar(s, f)
            r, ms = m.detectar(im)
            c = C.detectar(im, (F, ALT))
            c = c[0] if isinstance(c, tuple) else c
            ps.append(par(im, np.asarray(c), r, sys.argv[3]))
    pegar(ps, sys.argv[1], titulo="Fotos reales de Espana, KartaView CC BY-SA 4.0 (no son del video de YouTube)")
