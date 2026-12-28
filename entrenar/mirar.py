"""Vista ampliada con regla para etiquetar a mano. python mirar.py salida.jpg [--ver] secuencia/foto...  Con --ver pinta lo anotado."""
import sys
import cv2
import numpy as np
from comun import DATOS, leer
from hoja_real import cargar
from horizonte import fila_horizonte
from geometria import a_filas, dibujar

ver = "--ver" in sys.argv
ids = [a for a in sys.argv[2:] if a != "--ver"]
ex = leer(DATOS / "kv/examen.json") if ver else {}
DY = lambda q: fila_horizonte(*q.split("/")) - 180
t = []
for q in ids:
    im = cargar(*q.split("/"))
    if ver:
        im = dibujar(im, np.stack([a_filas(l) for l in [[(x, y - DY(q), 0) for x, y in r] for r in ex[q]["fuente"]]]))
    g = cv2.resize(im[160:350], (1280, 380), interpolation=cv2.INTER_CUBIC)
    g = np.clip(g.astype(np.float32) * min(1.8, 115 / max(30, g[60:].mean())), 0, 255).astype(np.uint8)
    for y in (180, 190, 200, 220, 240, 270, 300, 330):
        cv2.line(g, (0, (y - 160) * 2), (1280, (y - 160) * 2), (0, 0, 220), 1)
        cv2.putText(g, str(y), (2, (y - 160) * 2 - 2), 0, 0.42, (0, 255, 255), 1)
        for x in range(0, 640, 20):
            cv2.line(g, (2 * x, (y - 160) * 2 - (5 if x % 100 else 9)), (2 * x, (y - 160) * 2 + (0 if x % 100 else 5)), (0, 255, 255) if x % 100 else (255, 255, 0), 1)
    for x in range(100, 640, 100):
        cv2.putText(g, str(x), (2 * x - 12, 12), 0, 0.42, (255, 255, 0), 1)
        cv2.line(g, (2 * x, 14), (2 * x, 380), (120, 120, 0), 1)
    cv2.putText(g, q, (900, 374), 0, 0.5, (0, 255, 0), 1)
    t.append(g)
cv2.imwrite(sys.argv[1], np.vstack(t))
