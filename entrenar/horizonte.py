"""Encuadre de fotos ajenas: punto de fuga por secuencia y recorte común a 640 × 360 con el horizonte en la fila 180."""

import sys
import cv2
import numpy as np
from comun import DATOS, guardar, leer

FOCAL_REL = 0.735  # focal / ancho habitual de un móvil en horizontal, supuesta


def fila_horizonte(s, foto, tabla=None):
    """Horizonte de una foto. El soporte del móvil se mueve: puede cambiar a mitad de viaje."""
    c = (tabla or leer(DATOS / "kv/horizontes.json"))[s]
    n, hz = int(str(foto).split(".")[0]), c.get("hz")
    for desde, valor in c.get("v", []):
        if n >= desde:
            hz = valor
    return hz


def a_640(ruta):
    im = cv2.imdecode(np.fromfile(ruta, np.uint8), cv2.IMREAD_COLOR)
    h, w = im.shape[:2]
    return cv2.resize(im, (640, round(h * 640 / w)), interpolation=cv2.INTER_AREA)


def rectas(im):
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    y0 = int(im.shape[0] * 0.42)
    s = cv2.HoughLinesP(cv2.Canny(cv2.GaussianBlur(g[y0:], (5, 5), 0.9), 40, 115), 1, np.pi / 360, 24, minLineLength=28, maxLineGap=12)
    if s is None:
        return np.zeros((0, 4))
    s = s.reshape(-1, 4).astype(float)
    s[:, [1, 3]] += y0
    k = np.abs(s[:, 1] - s[:, 3]) > 0.3 * np.abs(s[:, 0] - s[:, 2])
    k &= np.abs(s[:, 0] - s[:, 2]) > 0.25 * np.abs(s[:, 1] - s[:, 3])
    return s[k]


def fuga(ims):
    """Punto que más rectas de toda la secuencia comparten."""
    S = np.concatenate([rectas(i) for i in ims])
    if len(S) < 12:
        return None
    h = ims[0].shape[0]
    n = np.stack([S[:, 3] - S[:, 1], S[:, 0] - S[:, 2]], 1)
    lar = np.linalg.norm(n, axis=1)
    n /= lar[:, None]
    c = -(n * S[:, :2]).sum(1)
    X, Y = np.meshgrid(np.arange(180, 461, 5), np.arange(int(h * 0.25), int(h * 0.72), 4))
    p = np.stack([X.ravel(), Y.ravel()], 1).astype(float)
    dist = np.abs(p @ n.T + c)
    izq = (n[:, 0] * n[:, 1]) > 0
    v = np.exp(-((dist / 5) ** 2)) * np.minimum(lar, 120)
    nota = np.minimum(v[:, izq].sum(1), v[:, ~izq].sum(1)) + 0.2 * v.sum(1) - 0.02 * v.sum() * np.abs(p[:, 0] - 320) / 140
    k = nota.argmax()
    return float(p[k, 0]), float(p[k, 1]), float(nota[k] / v.sum())


def encuadrar(im, hz, cx=320, escala=1.0):
    """Lleva el horizonte a la fila 180. Lo que falte se rellena con el borde."""
    M = np.float32([[escala, 0, 320 - escala * cx], [0, escala, 180 - escala * hz]])
    fl = cv2.INTER_AREA if escala < 1 else cv2.INTER_LINEAR
    out = cv2.warpAffine(im, M, (640, 360), flags=fl, borderMode=cv2.BORDER_REPLICATE)
    y = int(180 + escala * (im.shape[0] - hz))
    if y < 360:  # Bajo el límite de la foto no hay calzada: tapa lisa, sin rayas inventadas.
        out[y:] = (out[max(0, y - 6) : y].reshape(-1, 3).mean(0) * 0.35).astype(np.uint8)
    return out


def ultima_fila(alto, hz, escala=1.0):
    return min(360, int(180 + escala * (alto - hz)))


if __name__ == "__main__":
    d = DATOS / "kv"
    cal = leer(d / "encuadre.json") if (d / "encuadre.json").exists() else {}
    for ds in sorted((d / "fotos").iterdir(), key=lambda p: int(p.name)):
        if ds.name in cal or not (ds / "meta.json").exists():
            continue
        fs = sorted(ds.glob("*.jpg"))
        if len(fs) < 6:
            continue
        ims = [a_640(f) for f in fs[:: max(1, len(fs) // 12)]]
        ims = [i for i in ims if i.shape == ims[0].shape]
        r = fuga(ims)
        cal[ds.name] = dict(alto=ims[0].shape[0], cx=r and r[0], hz=r and r[1], nota=r and r[2], zona=leer(ds / "meta.json")["zona"], n=len(fs))
        guardar(d / "encuadre.json", cal)
    # Hojas para revisarlas a ojo: primera, media y última foto con el horizonte propuesto.
    from pathlib import Path

    sal = Path(sys.argv[1])
    desde = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    filas = []
    for s, c in list(cal.items())[desde:]:
        fs = sorted((d / "fotos" / s).glob("*.jpg"))
        cel = []
        for f in (fs[len(fs) // 4], fs[3 * len(fs) // 4]):
            im = a_640(f)
            im = im[max(0, im.shape[0] // 2 - 180) :][:360]
            o = max(0, c["alto"] // 2 - 180)
            if c["hz"]:
                y = int(c["hz"] - o)
                cv2.line(im, (0, y), (640, y), (0, 0, 255), 1)
                cv2.line(im, (int(c["cx"]), y - 12), (int(c["cx"]), y + 12), (0, 255, 255), 2)
            for q in range(0, 360, 60):
                cv2.putText(im, str(q + o), (2, q + 10), 0, 0.4, (255, 255, 0), 1)
            cel.append(im)
        im = np.hstack([cv2.copyMakeBorder(q, 0, 360 - q.shape[0], 0, 0, cv2.BORDER_CONSTANT) for q in cel])
        im = cv2.resize(im, (640, 180), interpolation=cv2.INTER_AREA)
        cv2.putText(im, f"{s} {c['zona']} n{c['n']} h{c['hz']}", (30, 172), 0, 0.42, (0, 255, 0), 1)
        filas.append(im)
    for k in range(0, len(filas), 21):
        t = filas[k : k + 21]
        t += [np.zeros_like(filas[0])] * (-len(t) % 3)
        cv2.imwrite(str(sal.with_name(f"{sal.stem}-{desde + k:03}.jpg")), np.vstack([np.hstack(t[i : i + 3]) for i in range(0, len(t), 3)]))
    print(len(cal), "secuencias,", len(filas), "en hojas")
