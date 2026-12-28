"""Muestra las autoetiquetas de una ronda para revisarlas a ojo: python ver_auto.py ronda salida.jpg [cuántas]"""
import sys
import cv2
import numpy as np
from comun import DATOS
from geometria import dibujar

z = np.load(DATOS / "kv" / f"auto-{sys.argv[1]}.npz")
fin = np.cumsum(z["largo"])
n = int(sys.argv[3]) if len(sys.argv) > 3 else 30
c = []
for i in np.linspace(0, len(fin) - 1, min(n, len(fin))).astype(int):
    im = cv2.resize(cv2.imdecode(z["jpg"][fin[i] - z["largo"][i] : fin[i]], 1), (640, 360))
    im = cv2.resize(dibujar(im, z["y"][i]), (384, 216), interpolation=cv2.INTER_AREA)[70:]
    cv2.putText(im, f"{z['ids'][i]} {z['peso'][i]:.2f}", (4, 140), 0, 0.4, (255, 255, 255), 1)
    c.append(im)
c += [np.zeros_like(c[0])] * (-len(c) % 5)
cv2.imwrite(sys.argv[2], np.vstack([np.hstack(c[i : i + 5]) for i in range(0, len(c), 5)]))
