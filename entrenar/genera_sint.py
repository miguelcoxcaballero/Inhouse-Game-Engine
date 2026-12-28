"""Escribe tandas de carretera procedimental: python genera_sint.py <tanda inicial> <tandas> (250 imágenes por tanda, reanudable)."""

import sys
import cv2
import numpy as np
from comun import DATOS
from sintetico import generar

cv2.setNumThreads(1)
POR = 250
d = DATOS / "sint"
d.mkdir(parents=True, exist_ok=True)
for t in range(int(sys.argv[1]), int(sys.argv[1]) + int(sys.argv[2])):
    dest = d / f"{t:04}.npz"
    if dest.exists():
        continue
    jp, ys = [], []
    for i in range(POR):
        im, y = generar(10_000 + t * POR + i)
        jp.append(cv2.imencode(".jpg", im, [cv2.IMWRITE_JPEG_QUALITY, 95])[1])
        ys.append(y)
    tmp = dest.with_suffix(".tmp.npz")
    np.savez(tmp, y=np.stack(ys), largo=np.array([len(j) for j in jp]), jpg=np.concatenate([j.ravel() for j in jp]))
    tmp.replace(dest)
    print("tanda", t, flush=True)
