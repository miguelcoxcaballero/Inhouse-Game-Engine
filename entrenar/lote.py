"""Conjunto balanceado de entrenamiento. Nunca se descubren imágenes recorriendo todo datos/."""

import hashlib
import cv2
import numpy as np
from comun import DATOS, ENTRENO, FILAS, leer
from geometria import proyectar
from firme import ASFALTO, PINTURA, envejecer
from calzada import senalizar
from sin_eje import eje_de_dos_sentidos, quitar_eje
from parabrisas import parabrisas

cv2.setNumThreads(1)


def lluvia(img, rng):
    # Desenfoque vertical, velo y trazos inclinados a varias profundidades.
    h, w = img.shape[:2]
    reflejo = cv2.GaussianBlur(img, (3, 5), 0.7, 1.7)
    a = cv2.addWeighted(img, 0.55, reflejo, 0.32, 13)
    velo = np.zeros((h, w), np.uint8)
    dx = int(rng.integers(-4, 4))
    for x, y, n in rng.integers((0, 0, 4), (w, h, 16), (115, 3)):
        cv2.line(
            velo,
            (int(x), int(y)),
            (int(x + dx), int(y + n)),
            int(22 + n),
            1,
            cv2.LINE_AA,
        )
    v = cv2.GaussianBlur(velo, (3, 3), 0.65)
    return cv2.add(a, cv2.merge([v, v, v]))


def sombra(img, rng):
    h, w = img.shape[:2]
    mask = np.full((h, w), 255, np.uint8)
    y = int(rng.integers(h // 3, h))
    ang = int(rng.integers(-h // 3, h // 3))
    grosor = int(rng.integers(h // 20, h // 4))
    cv2.fillConvexPoly(
        mask,
        np.array(
            [[0, y], [w, y + ang], [w, y + ang + grosor], [0, y + grosor]], np.int32
        ),
        int(rng.integers(108, 192)),
    )
    return cv2.multiply(
        img, cv2.merge([cv2.GaussianBlur(mask, (7, 7), 2.0)] * 3), scale=1 / 255
    )


def desgastar(bgr, etiquetas, rng):
    """Un borde exterior pierde la pintura y conserva la diferencia entre firme y arcén."""
    for j in rng.permutation([0, 1, 2, 3]):
        puntos = etiquetas[j]
        visibles = puntos[:, 1] > 0
        if visibles.sum() < 9 or np.mean(puntos[visibles, 2] == 0) < 0.96:
            continue
        izq = j < 2
        vecinos = etiquetas[:j] if izq else etiquetas[j + 1 :]
        if np.any(vecinos[:, visibles, 1]):
            continue
        filas = FILAS[visibles] * 0.5
        if np.any(np.diff(filas) > 2.51):
            continue
        v = np.arange(int(np.ceil(filas[0])), int(filas[-1]) + 1)
        paso = np.interp(v, filas, puntos[visibles, 0] * 0.5)
        radio = np.round(1.7 + 0.094 * np.maximum(0, v - 90)).astype(int)
        # Solo tomar asfalto de la cara interior. La franja exterior recibe
        # un contraste de arcén variable. Se conservan las oclusiones oscuras.
        ancho = radio[:, None]
        u = np.arange(-14, 15)
        xx = np.rint(paso).astype(int)[:, None] + u
        ok = (xx >= 0) & (xx < 320) & (np.abs(u) <= ancho)
        xx = np.clip(xx, 0, 319)
        ref = np.clip(xx + (1 if izq else -1) * (2 * ancho + 2), 0, 319)
        a = bgr[v[:, None], xx].astype(np.float32)
        muestra = bgr[v[:, None], ref].astype(np.float32)
        limites = np.minimum(1, np.maximum(0, ancho + 1 - np.abs(u))) * ok
        mezcla = limites * (a.mean(axis=-1) > muestra.mean(axis=-1) * 0.65)
        margen = (u * (-1 if izq else 1) > 0)[None, :, None]
        muestra *= np.where(margen, rng.uniform(1.1, 1.35), 1.0)
        out = a + (muestra - a) * mezcla[:, :, None]
        bgr[v[:, None].repeat(len(u), axis=1)[ok], xx[ok]] = np.clip(
            out[ok], 0, 255
        ).astype(np.uint8)
        puntos[visibles, 2] = 3
        break


def variar(bgr, etiquetas, rng, sintesis=False):
    a = etiquetas.copy()
    if sintesis and rng.random() < 0.14:
        desgastar(bgr, a, rng)
    if rng.random() < 0.5:
        bgr = cv2.flip(bgr, 1)
        a = a[::-1].copy()
        a[:, :, 0] = 639 - a[:, :, 0]
    # Traslación horizontal y cizalla con su transformación exacta para cada fila.
    if rng.random() < 0.4:
        giro = rng.uniform(-0.13, 0.13)
        delta = rng.uniform(-18.0, 18.0)
        a[:, :, 0] += delta + giro * (FILAS - 180)
        bgr = cv2.warpAffine(
            bgr,
            np.float32([[1, giro, (delta - 180 * giro) / 2], [0, 1, 0]]),
            (320, 180),
            borderMode=cv2.BORDER_REPLICATE,
        )
    a[:, :, 1] *= (a[:, :, 0] >= 0) & (a[:, :, 0] < 640)
    if rng.random() < 0.65:
        color = rng.uniform(0.78, 1.18) * np.array(
            [rng.uniform(0.92, 1.08), 1, rng.uniform(0.92, 1.08)]
        )
        lut = np.clip(
            np.arange(256)[:, None] * color + rng.uniform(-18, 20), 0, 255
        ).astype(np.uint8)
        bgr = cv2.LUT(bgr, lut.reshape(256, 1, 3))
    if rng.random() < 0.25:
        bgr = sombra(bgr, rng)
    if rng.random() < 0.17:
        bgr = lluvia(bgr, rng)
    if rng.random() < 0.24:
        bgr = cv2.GaussianBlur(bgr, (3, 3), rng.uniform(0.4, 1.6))
    if rng.random() < 0.26:
        jpg = cv2.imencode(
            ".jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, int(rng.integers(39, 87))]
        )[1]
        bgr = cv2.imdecode(jpg, cv2.IMREAD_COLOR)
    return bgr, a


def imagen(ruta, escala=False):
    a = cv2.imdecode(
        np.fromfile(ruta, dtype=np.uint8),
        cv2.IMREAD_REDUCED_COLOR_2 if escala else cv2.IMREAD_COLOR,
    )
    if a is None:
        raise ValueError(f"No se puede leer {ruta}")
    return a


def catalogo(ronda, limite=0):
    grupos = []
    for sem in ENTRENO:
        d = DATOS / "sim" / "entreno" / str(sem)
        for f in sorted(d.glob("*.json")):
            if f.with_suffix(".jpg").is_file():
                grupos.append(f)
    if limite:
        grupos = grupos[:limite]
    if not grupos:
        raise ValueError("Faltan capturas de entrenamiento")
    firma = hashlib.sha256(b"proyeccion-v4")
    for f in grupos:
        foto = f.with_suffix(".jpg")
        firma.update(
            f"{f.parent.name}/{f.name}:{f.stat().st_mtime_ns}:{foto.stat().st_mtime_ns}".encode()
        )
    cache = DATOS / "cache" / ("v4-" + firma.hexdigest()[:16] + ".npz")
    if cache.exists():
        with np.load(cache, allow_pickle=False) as datos:
            y, focal = datos["y"], datos["focal"]
    else:
        y = np.empty((len(grupos), 4, len(FILAS), 3), np.float32)
        focal = np.zeros(len(grupos), np.float32)
        for i, f in enumerate(grupos):
            m = leer(f)
            if m.get("semilla") != int(f.parent.name) or m.get("indice") != int(f.stem):
                raise ValueError(f"Semilla o índice incorrecto en {f}")
            y[i] = proyectar(m, ocultar=True)[0]
            if not m.get("trafico", True) and not m.get("cruce", True):
                focal[i] = m["f"]
        cache.parent.mkdir(parents=True, exist_ok=True)
        tmp = cache.with_suffix(".tmp")
        with tmp.open("wb") as fp:
            np.savez(fp, y=y, focal=focal)
        tmp.replace(cache)
    # La caché geométrica conserva su formato. La aptitud para quitar el eje
    # exige además la identidad de las marcas, que se conserva en el JSON.
    muestras = []
    for i, f in enumerate(grupos):
        eje = bool(focal[i]) and eje_de_dos_sentidos(leer(f))
        muestras.append((f.with_suffix(".jpg"), y[i], 1.0, focal[i], eje))
    firma = hashlib.sha256(("eje-fisico-v1:" + firma.hexdigest()).encode("ascii"))
    if not ronda:
        return muestras, firma.hexdigest()
    from video import es_reserva

    indice = DATOS / "video-entreno" / f"ronda-{ronda}.json"
    if not indice.is_file():
        raise ValueError("Faltan autoetiquetas de esta ronda")
    firma.update(indice.read_bytes())
    datos = leer(indice)
    video = leer(DATOS / "video.json")
    if datos["total"] != video["total"] or datos["fps"] != video["fps"]:
        raise ValueError("Las etiquetas pertenecen a otro vídeo")
    raices = set()
    for m in datos["muestras"]:
        n = m["fotograma"]
        if (
            type(n) is not int
            or es_reserva(n, datos["total"], datos["fps"])
            or n in raices
        ):
            raise ValueError(
                "Intento de incluir reserva o duplicados en el entrenamiento"
            )
        raices.add(n)
        foto = DATOS / "video-entreno" / f"{n:08}.jpg"
        y = np.array(m["etiquetas"], np.float32)
        peso = float(m["peso"])
        if (
            not foto.is_file()
            or y.shape != (4, 36, 3)
            or not np.isfinite(y).all()
            or not 0 < peso < 1
        ):
            raise ValueError(f"Autoetiqueta inválida en {n}")
        muestras.append((foto, y, peso, 0., False))
    if not raices:
        raise ValueError("Ningún candidato de vídeo superó las comprobaciones")
    return muestras, firma.hexdigest()


class Vistas:
    def __init__(self, muestras, epoca, semilla=2026):
        self.muestras = muestras
        self.epoca = epoca
        self.semilla = semilla

    def __len__(self):
        return len(self.muestras)

    def __getitem__(self, i):
        f, y, peso, *extras = self.muestras[i]
        focal = extras[0] if extras else 0.
        eje = len(extras) > 1 and extras[1]
        rng = np.random.default_rng([self.semilla, self.epoca, i])
        img = imagen(f, True)
        if peso == 1:
            # Secuencia propia para que, al comparar experimentos, se mantengan
            # idénticos el encuadre, el color y los demás aumentos de la foto.
            suelo = np.random.default_rng([self.semilla, self.epoca, i, 537])
            limpio = False
            if focal and eje and np.random.default_rng([self.semilla, self.epoca, i, 25]).random() < 0.58:
                cambio = quitar_eje(img, y)
                if cambio is not None:
                    img, y = cambio
                    limpio = True
            pintura = suelo.choice(PINTURA) if suelo.random() < .31 else None
            asfalto = suelo.choice(ASFALTO) if suelo.random() < .35 else None
            if pintura or asfalto:
                img = envejecer(img, y, suelo, pintura, asfalto)
            if focal and not limpio and suelo.random() < .39:
                img = senalizar(img, y, focal, suelo)
        img, y = variar(img, y, rng, sintesis=peso == 1)
        if peso == 1:
            cristal = np.random.default_rng([self.semilla, self.epoca, i, 716])
            capo, agua = cristal.random() < .23, cristal.random() < .135
            if capo or agua:
                img, y = parabrisas(img, y, cristal, capo, agua, agua and cristal.random() < .50)
        rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        return rgb.transpose(2, 0, 1).copy(), y, np.float32(peso)
