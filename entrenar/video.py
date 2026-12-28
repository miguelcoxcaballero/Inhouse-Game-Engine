"""Vídeo original local, zona de exclusión para el test y estimación de la cámara."""

import math
import subprocess
import sys
import cv2
import numpy as np
from comun import DATOS, guardar, leer

URL = "https://www.youtube.com/watch?v=6uYfvSOpUN0"
N_TEST = 300
MARGEN = 2.0


def obtener(descargar):
    ruta = DATOS / "video.mp4"
    if ruta.is_file():
        return ruta
    if not descargar:
        raise FileNotFoundError(
            f"Coloca una copia permitida en {ruta} o usa --descargar."
        )
    DATOS.mkdir(parents=True, exist_ok=True)
    # Pista de vídeo sin audio. El gestor continúa los .part si se interrumpe.
    subprocess.run(
        [
            sys.executable,
            "-m",
            "yt_dlp",
            "--ignore-config",
            "--js-runtimes",
            "node",
            "--no-playlist",
            "--continue",
            "-f",
            "bv[height<=1080][ext=mp4][vcodec^=avc1]/bv[height<=1080][ext=mp4]",
            "-o",
            str(ruta).replace("%", "%%"),
            URL,
        ],
        check=True,
    )
    if not ruta.is_file() or not ruta.stat().st_size:
        raise FileNotFoundError(f"No se ha obtenido la pista de vídeo en {ruta}")
    return ruta


def prueba(total):
    if total < N_TEST:
        raise ValueError("El vídeo tiene menos de 300 fotogramas")
    return [int((i + 0.5) * total / N_TEST) for i in range(N_TEST)]


def es_reserva(n, total, fps):
    # Intervalo de seguridad a ambos lados. También se excluye de la calibración
    # y se corta el seguimiento temporal al cruzar estos intervalos.
    if n < 0 or n >= total:
        return True
    k = int(n * N_TEST / total)
    return any(
        abs(n - int((j + 0.5) * total / N_TEST)) <= math.ceil(fps * MARGEN)
        for j in range(max(0, k - 1), min(k + 2, N_TEST))
    )


def intervalo(n, total, fps):
    if es_reserva(n, total, fps):
        return -1
    return int(n * N_TEST / total + 0.5)


def escribir_jpg(ruta, img):
    tmp = ruta.with_suffix(".tmp")
    ok, b = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 94])
    if not ok:
        raise OSError("No se pudo comprimir la imagen")
    tmp.write_bytes(b.tobytes())
    tmp.replace(ruta)


def preparar(descargar=False):
    ruta = obtener(descargar)
    cap = cv2.VideoCapture(str(ruta))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    if not cap.isOpened() or not (1 <= fps <= 240) or total < 300:
        cap.release()
        raise ValueError(f"Vídeo ilegible o incompleto en {ruta}")
    if total / fps / N_TEST <= 2 * MARGEN + 0.9:
        cap.release()
        raise ValueError(
            "Vídeo demasiado corto para reservar los 300 puntos y el margen temporal"
        )
    out = DATOS / "video-entreno"
    test = DATOS / "reserva"
    out.mkdir(parents=True, exist_ok=True)
    test.mkdir(parents=True, exist_ok=True)
    info = dict(
        total=total,
        fps=fps,
        bytes=ruta.stat().st_size,
        mtime=ruta.stat().st_mtime_ns,
        w=int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
        h=int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)),
        prueba=prueba(total),
    )
    indice = DATOS / "video.json"
    if indice.exists() and leer(indice) != info:
        cap.release()
        raise ValueError(
            "Ha cambiado el vídeo. Usa otra carpeta CARRIL_DATOS para no mezclar anotaciones."
        )
    guardar(indice, info)
    # Un instante por estrato temporal para el editor y ráfagas de 5 Hz para
    # el seguimiento. No se guarda ningún fotograma del intervalo de guarda.
    paso = max(1, round(fps / 5))
    entrenamiento = [n for n in range(0, total, paso) if not es_reserva(n, total, fps)]
    fotogramas = sorted(entrenamiento + info["prueba"])
    reserva = set(info["prueba"])
    try:
        actual = -1
        for i, n in enumerate(fotogramas):
            destino = (test if n in reserva else out) / f"{n:08}.jpg"
            if destino.is_file():
                continue
            if actual < 0 or n - actual > max(240, int(fps * 12)):
                if not cap.set(cv2.CAP_PROP_POS_FRAMES, n):
                    raise ValueError("No se pudo posicionar el vídeo")
                actual = int(round(cap.get(cv2.CAP_PROP_POS_FRAMES)))
                if actual > n:
                    raise ValueError("El lector saltó un fotograma previsto")
            while actual < n:
                if not cap.grab():
                    raise ValueError(f"Archivo truncado antes del fotograma {n}")
                actual += 1
            ok, bgr = cap.read()
            if not ok:
                raise ValueError(f"Error leyendo el fotograma {n}")
            actual = n + 1
            escribir_jpg(
                destino, cv2.resize(bgr, (640, 360), interpolation=cv2.INTER_AREA)
            )
            if i % 500 == 0:
                print("Vídeo", i, "/", len(fotogramas), flush=True)
    finally:
        cap.release()
    guardar(out / "indices.json", entrenamiento)
    print(
        f"{len(entrenamiento)} candidatos, {len(reserva)} imágenes aisladas para corregir."
    )
    return info


def ajustar_camara(izq, der):
    # u=a v+b en un tramo recto. El punto de fuga determina el horizonte.
    a, b = izq
    c, d = der
    if c - a < 0.4:
        return None
    h = (b - d) / (c - a)
    altura = 3.5 / (c - a)
    px = a * h + b
    if not (85 < h < 235 and 200 < px < 440 and 0.8 < altura < 2.8):
        return None
    return h, altura, px


def segmentos(bgr):
    gris = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    roi = gris[145:340]
    lineas = cv2.HoughLinesP(
        cv2.Canny(cv2.GaussianBlur(roi, (5, 5), 0.85), 45, 125),
        1,
        np.pi / 360,
        23,
        minLineLength=25,
        maxLineGap=19,
    )
    if lineas is None:
        return None
    lados = [[], []]
    for x1, y1, x2, y2 in lineas.reshape(-1, 4):
        if abs(int(y1) - int(y2)) < 13:
            continue
        a = (x2 - x1) / (y2 - y1)
        if not 0.38 < abs(a) < 2.9:
            continue
        b = x1 - a * (y1 + 145)
        x = a * 295 + b
        if not (25 < x < 311 if a < 0 else 329 < x < 615):
            continue
        lados[int(a > 0)].append((a, b, float(np.hypot(x1 - x2, y1 - y2))))
    if not all(lados):
        return None
    mejor = None
    for a, b, w in sorted(lados[0], key=lambda v: -v[-1])[:9]:
        for c, d, z in sorted(lados[1], key=lambda v: -v[-1])[:9]:
            cal = ajustar_camara((a, b), (c, d))
            if not cal:
                continue
            h, H, px = cal
            puntuacion = (
                min(w, z) + 0.25 * (w + z) - abs(px - 320) * 0.28 - abs((a + c) * 45)
            )
            if mejor is None or puntuacion > mejor[0]:
                mejor = puntuacion, cal, ((a, b), (c, d))
    return mejor


def periodos(gris, recta, h, altura):
    # Las discontinuas de autovía siguen un ciclo de 17 m. La separación de
    # los centros sucesivos en 1/(v-h) proporciona una escala focal estimada.
    a, b = recta
    ys = np.arange(max(140, int(h) + 6), 332)
    u = np.rint(a * ys + b).astype(int)
    ok = (u >= 12) & (u < 628)
    ys, u = ys[ok], u[ok]
    if len(ys) < 45:
        return []
    A = gris[ys[:, None], u[:, None] + np.arange(-10, 11)].astype(np.float32)
    pico = A[:, 7:14].max(1) - np.maximum(A[:, :4].mean(1), A[:, 17:].mean(1))
    mascara = np.convolve((pico > 23).astype(float), np.ones(3), mode="same") >= 2
    if mascara.mean() > 0.7:
        return []
    cambios = np.flatnonzero(np.diff(np.r_[False, mascara, False])).reshape(-1, 2)
    centros = [
        float((ys[i] + ys[j - 1]) / 2)
        for i, j in cambios
        if j - i >= 2 and j < len(ys) and i > 0
    ]
    focos = []
    for y, z in zip(centros, centros[1:]):
        f = 17 / (altura * (1 / (y - h) - 1 / (z - h)))
        if 240 < f < 950:
            focos.append(f)
    return focos


def calibrar(info, manual=None):
    if manual:
        f, altura, h = map(float, manual)
        if not (120 < f < 2000 and 0.5 < altura < 5 and 45 < h < 310):
            raise ValueError("Calibración fuera de rango")
        cal = dict(f=f, altura=altura, horizonte=h, metodo="manual")
    else:
        d = DATOS / "video-entreno"
        ids = leer(d / "indices.json")
        datos = []
        focos = []
        for n in ids[:: max(1, len(ids) // 1400)]:
            if es_reserva(n, info["total"], info["fps"]):
                raise ValueError("Muestra de reserva en calibración")
            bgr = cv2.imdecode(np.fromfile(d / f"{n:08}.jpg", np.uint8), 1)
            r = segmentos(bgr)
            if r is None or r[0] < 42:
                continue
            h, altura, x = r[1]
            datos.append([h, altura, x])
            gris = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
            for recta in r[2]:
                focos.extend(periodos(gris, recta, h, altura))
        if len(datos) < 12:
            raise ValueError(
                "Pocas rectas útiles para la cámara. Usa --camara FOCAL ALTURA HORIZONTE con la calibración en 640 × 360."
            )
        h, altura, x = np.median(datos, axis=0)
        # Rechazo de extremos por mediana y desviación absoluta mediana.
        fs = np.array(focos)
        if len(fs):
            mid = np.median(fs)
            fs = fs[abs(fs - mid) <= max(25, 2 * np.median(abs(fs - mid)))]
        cal = dict(
            altura=float(altura),
            horizonte=float(h),
            punto_fuga_x=float(x),
            rectas=len(datos),
            periodos=len(fs),
            f=float(np.median(fs)) if len(fs) >= 15 else 469.0,
            metodo="ancho 3,50 m y ciclo 17 m"
            if len(fs) >= 15
            else "ancho 3,50 m. Focal provisional de 469 px, sin medición fiable",
        )
    guardar(DATOS / "camara.json", cal)
    print("Cámara del vídeo en 640 × 360", cal)
    return cal
