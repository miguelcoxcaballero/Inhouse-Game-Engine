"""Autoetiquetas conservadoras. El vídeo de prueba y sus vecinos no participan."""

from collections import deque
import hashlib
import json
from pathlib import Path
import cv2
import numpy as np
from comun import DATOS, FILAS, MODELO, leer, guardar
from evaluar import Motor
from lote import imagen
from video import segmentos, intervalo


def centros(img):
    # Contraste con ambos flancos a tres escalas. Rechaza bordes de sombra de un solo lado.
    b, g, r = cv2.split(img.astype(np.float32))
    gris = (r + g + b) / 3 - 0.45 * np.maximum(
        0, (np.maximum(r, np.maximum(g, b)) - np.minimum(r, np.minimum(g, b))) - 28
    )
    filas = gris[FILAS.astype(int), :]
    picos = np.zeros_like(filas)
    integral = np.pad(filas.cumsum(1), ((0, 0), (1, 0)))
    for k in (1, 3, 6):
        a, b = k * 2 + 1, 3 * k + 1
        pulso = (integral[:, a:] - integral[:, :-a]) / a
        picos[:, k + b : -k - b] = np.maximum(
            picos[:, k + b : -k - b],
            pulso[:, b:-b] - np.maximum(pulso[:, : -2 * b], pulso[:, 2 * b :]),
        )
    return picos


def ajustar_linea(picos, propuesta, h):
    z = (FILAS - 255) / 85
    X = np.stack([np.ones_like(z), z, z * z], axis=1)
    x = propuesta
    filas = np.arange(len(FILAS))
    for margen in (19, 10, 7):
        dx = np.arange(-margen, margen + 1)
        cols = np.clip(np.rint(x).astype(int)[:, None] + dx, 0, 639)
        v = picos[filas[:, None], cols]
        idx = (v * (1 - 0.45 * np.abs(dx) / margen)).argmax(1)
        u = cols[filas, idx]
        score = v[filas, idx]
        bien = (
            (score > 11)
            & (u > 4)
            & (u < 636)
            & (FILAS > h + 5)
            & (np.abs(u - x) <= margen + 1)
        )
        if bien.sum() < 5 or np.ptp(FILAS[bien]) < 42:
            return None
        w = np.minimum(score[bien] / 31, 1.0)
        objetivo = u[bien]
        for j in range(3):
            beta = np.linalg.lstsq(X[bien] * w[:, None], objetivo * w, rcond=None)[0]
            x = X @ beta
            residuos = np.abs(x[bien] - objetivo)
            w *= 1 / (1 + (residuos / 5) ** 2)
    if np.median(residuos) > 3 or abs(beta[2]) > 72:
        return None
    soporte = np.flatnonzero(bien)
    ok = (
        (x >= 2)
        & (x < 638)
        & (FILAS >= FILAS[soporte[0]] - 5)
        & (FILAS <= FILAS[soporte[-1]] + 10)
        & (FILAS > h + 5)
    )
    tipo = 0 if bien.sum() / max(1, ok.sum()) > 0.69 else 1
    # Dos crestas persistentes y paralelas a ambos lados del centro.
    pares = 0
    for j in soporte:
        centro = int(round(x[j]))
        desplazamiento = max(3, round(0.23 * (FILAS[j] - h) / 1.4))
        for sign in (-1, 1):
            c = centro + desplazamiento * sign
            if (
                3 <= c < 637
                and picos[j, c - 2 : c + 3].max() > 20
                and picos[j, (centro + c) // 2] < 10
            ):
                pares += 1
                break
    if pares >= max(6, len(soporte) * 0.58):
        tipo = 2
    return np.stack(
        (np.clip(x, 0, 639), ok, np.full_like(ok, tipo, dtype=np.float32)), axis=1
    )


def proponer(img, cal, red=None, ronda=1):
    ajuste = segmentos(img)
    if ajuste is None:
        return None
    nota, (h, H, px), dos = ajuste
    if nota < 40 or abs(h - cal["horizonte"]) > 39 or abs(H - cal["altura"]) > 0.68:
        return None
    base = np.array([a * FILAS + b for a, b in dos])
    picos = centros(img)
    y = np.zeros((4, len(FILAS), 3), np.float32)
    ancho = base[1] - base[0]
    for l, a in enumerate((base[0] - ancho, base[0], base[1], base[1] + ancho)):
        pred = ajustar_linea(picos, a, h)
        if pred is not None:
            y[l] = pred
    izq, der = y[1:3]
    comunes = (izq[:, 1] > 0) & (der[:, 1] > 0) & (FILAS > h + 14)
    if comunes.sum() < 5:
        return None
    dist = (der[comunes, 0] - izq[comunes, 0]) * cal["altura"] / (FILAS[comunes] - h)
    if not 2.85 <= np.median(dist) <= 4.2 or np.std(dist) > 0.46:
        return None
    if ronda > 1:
        # Segunda opinión del modelo anterior. Nunca sustituye líneas enteras sin evidencia.
        pred, _ = red.detectar(img)
        for l in (1, 2):
            ok = (y[l, :, 1] > 0) & (pred[l, :, 1] > 0.6)
            if ok.sum() < 5:
                return None
            delta = np.abs(y[l, ok, 0] - pred[l, ok, 0])
            if (
                np.median(delta) > max(6, 23 - 4 * ronda)
                or np.quantile(delta, 0.9) > 31
            ):
                return None
            cercanos = ok & (np.abs(y[l, :, 0] - pred[l, :, 0]) < 7)
            y[l, cercanos, 0] = 0.8 * y[l, cercanos, 0] + 0.2 * pred[l, cercanos, 0]
    return y


def temporal(a, b, c):
    """Mantiene la observación central solo si puede seguirse por ambos lados."""
    if a is None or b is None or c is None:
        return None
    y = b.copy()
    for l in (1, 2, 0, 3):
        comunes = (a[l, :, 1] > 0) & (b[l, :, 1] > 0) & (c[l, :, 1] > 0)
        if comunes.sum() < 5:
            if l in (1, 2):
                return None
            y[l] = 0
            continue
        antes = a[l, comunes, 0]
        centro = b[l, comunes, 0]
        despues = c[l, comunes, 0]
        curva = np.abs(antes + despues - 2 * centro)
        if (
            np.median(curva) > 9
            or np.median(np.maximum(abs(antes - centro), abs(despues - centro))) > 21
        ):
            if l in (1, 2):
                return None
            y[l] = 0
            continue
        y[l, comunes, 0] = (antes + 4 * centro + despues) / 6
        y[l, :, 2] = np.median([a[l, 0, 2], b[l, 0, 2], c[l, 0, 2]])
    return y


def etiquetar(ronda=1, modelo=MODELO):
    d = DATOS / "video-entreno"
    info = leer(DATOS / "video.json")
    cal = leer(DATOS / "camara.json")
    indices = leer(d / "indices.json")
    motor = Motor(modelo) if ronda > 1 else None
    huella = hashlib.sha256(json.dumps([info, cal, indices], sort_keys=True).encode())
    if motor:
        huella.update(Path(modelo).read_bytes())
    identificador = huella.hexdigest()
    carpeta = d / f"tramos-{ronda}-{identificador[:16]}"
    # Un archivo por tramo permite retomar la etapa sin volver a seguir todo el vídeo.
    grupos = {}
    for n in indices:
        k = intervalo(n, info["total"], info["fps"])
        if k < 0:
            raise ValueError("Fallo de aislamiento del test")
        grupos.setdefault(k, []).append(n)
    muestras = []
    aceptadas = 0
    for k, nums in grupos.items():
        dest = carpeta / f"{k:03}.json"
        if dest.exists():
            ya = leer(dest)
            muestras += ya["muestras"]
            aceptadas += ya["aceptadas"]
            continue
        secuencia = deque(maxlen=3)
        lote = []
        for n in nums:
            if secuencia and (n - secuencia[-1][0]) > info["fps"] * 0.35:
                secuencia.clear()
            y = proponer(imagen(d / f"{n:08}.jpg"), cal, motor, ronda)
            secuencia.append((n, y))
            if len(secuencia) == 3:
                resultado = temporal(*(r[1] for r in secuencia))
                if resultado is not None:
                    lote.append(
                        dict(
                            fotograma=secuencia[1][0],
                            peso=0.45 if ronda == 1 else 0.68,
                            etiquetas=np.round(resultado.astype(float), 3).tolist(),
                        )
                    )
        # Máximo 66 por tramo entre dos reservas. Mantiene repartida la
        # selección de toda la ruta y el peso del simulador en cada época.
        n = len(lote)
        aceptadas += n
        if n > 66:
            lote = [lote[i] for i in np.linspace(0, n - 1, 66, dtype=int)]
        guardar(dest, dict(aceptadas=n, muestras=lote))
        muestras += lote
        if k % 10 == 0:
            print("Seguimiento", ronda, k, "aceptadas", aceptadas, flush=True)
    if not muestras:
        raise ValueError(
            "No hubo tramos consistentes. Revisa la calibración y las marcas visibles."
        )
    guardar(
        d / f"ronda-{ronda}.json",
        dict(
            total=info["total"],
            fps=info["fps"],
            firma=identificador,
            aceptadas=aceptadas,
            muestras=muestras,
        ),
    )
    print(
        f"Ronda {ronda}. {aceptadas} de {len(indices)} con seguimiento válido. Se usan {len(muestras)}."
    )
    return len(muestras)
