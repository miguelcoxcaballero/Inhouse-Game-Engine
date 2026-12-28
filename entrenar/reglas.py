"""Horizonte a ojo por ventana. python reglas.py salida.jpg  -> hoja con las ventanas pendientes (30 como mucho).
python reglas.py --pon "sec:indice:fila ..."  (fila 0 = no es carretera o no sirve)."""
import sys
import cv2
import numpy as np
from comun import DATOS, guardar, leer
from horizonte import a_640

R = DATOS / "kv/horizontes.json"
if sys.argv[1] == "--pon":
    h = leer(R)
    for q in sys.argv[2].split():
        s, i, f = q.split(":")
        c = h.setdefault(s, {})
        c["v"] = sorted([x for x in c.get("v", []) if x[0] != int(i)] + [[int(i), int(f)]])
    guardar(R, h)
    print(len(h), "viajes")
    sys.exit()
h = leer(R)
cel, ids = [], []
for m in sorted((DATOS / "kv/ventanas").glob("*.json"), key=lambda p: p.stat().st_mtime):
    s = m.stem
    for w in leer(m)["ventanas"]:
        i0 = int(w["fotos"][0]["sequenceIndex"])
        if any(x[0] == i0 for x in h.get(s, {}).get("v", [])) or len(cel) >= 30:
            continue
        im = a_640(DATOS / "kv/fotos" / s / f"{int(w['fotos'][min(6, len(w['fotos']) - 1)]['sequenceIndex']):06}.jpg")
        H = im.shape[0]
        a = min(max(0, H // 2 - 70), H - 190)
        t = im[a : a + 190, 160:480].copy()
        for y in range((a // 20 + 1) * 20, a + 190, 20):
            cv2.line(t, (0, y - a), (320, y - a), (0, 0, 255) if y % 100 else (0, 255, 255), 1)
            cv2.putText(t, str(y), (1, y - a - 2), 0, 0.36, (255, 255, 0), 1)
        t[176:190] //= 3
        cv2.putText(t, f"{s}:{i0}", (150, 187), 0, 0.42, (0, 255, 0), 1)
        cel.append(t)
        ids.append(f"{s}:{i0}")
cel += [np.zeros((190, 320, 3), np.uint8)] * (-len(cel) % 5)
cv2.imwrite(sys.argv[1], np.vstack([np.hstack(cel[i : i + 5]) for i in range(0, len(cel), 5)]))
print(*ids)
