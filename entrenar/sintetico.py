"""Carretera procedimental en CPU, sin navegador, con verdad exacta por geometría.

Complementa al simulador: aquí mandan la pintura gastada, los asfaltos y las cosas
que parecen líneas y no lo son. La etiqueta nunca depende de lo que se ha borrado.
Todo se pinta en coordenadas de calzada (s lateral, d distancia) y se proyecta.
"""

import cv2
import numpy as np
from comun import FILAS

W, H = 640, 360
_R = np.random.default_rng(5)


def _ruido(n, escala):
    a = _R.normal(size=(n, n)).astype(np.float32)
    k = max(1, int(escala * 3)) * 2 + 1
    a = cv2.GaussianBlur(np.tile(a, (3, 3)), (k, k), escala)[n : 2 * n, n : 2 * n]
    return (a - a.mean()) / a.std()


# Texturas repetibles de varios tamaños de mancha. Se leen con desfases al azar.
GRANO = [_ruido(512, e) for e in (0.6, 2.2, 7.0, 22.0)]


def tex(k, a, b, r):
    n = 512
    i = (a + r.uniform(0, n)).astype(np.int32) % n
    j = (b + r.uniform(0, n)).astype(np.int32) % n
    return GRANO[k][i, j]


def suave(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def banda(s, c, ancho, borde):
    """Cobertura de una franja con suavizado del tamaño del píxel."""
    return np.clip((ancho / 2 - np.abs(s - c)) / borde + 0.5, 0, 1)


DURAS = 14_000  # Primera semilla de las tandas difíciles (tanda 16 en genera_sint.py).


CRUCES = 16_500  # Desde la tanda 26: lo que quedó mal en el examen (cebras, calzada estrecha sin línea central, curva cerrada).


def via(r):
    """Límites pintados de izquierda a derecha: (posición, tipo 0 continua 1 discontinua 2 doble 3 sin pintura)."""
    clase = r.choice(["autovia", "nacional", "secundaria", "calle"], p=[0.36, 0.3, 0.17, 0.17])
    a = r.uniform(3.4, 3.75) if clase == "autovia" else r.uniform(3.2, 3.65) if clase == "nacional" else r.uniform(2.75, 3.4)
    if clase == "autovia":
        n = int(r.choice([2, 3, 4], p=[0.6, 0.32, 0.08]))
        yo = int(r.integers(0, n))
        lin = [((i - yo) * a - a / 2, 0 if i in (0, n) else 1) for i in range(n + 1)]
        arcen = (r.uniform(0.4, 1.3), r.uniform(1.0, 2.7))
        sel = yo
    else:
        centro = int(r.choice([0, 1, 2, 3], p=[0.3, 0.42, 0.14, 0.14] if clase != "calle" else [0.27, 0.36, 0.05, 0.32]))
        bordes = r.random() < (0.95 if clase == "nacional" else 0.72 if clase == "secundaria" else 0.22)
        b = 0 if bordes else 3
        lin = [(-a * 1.5, b), (-a / 2, centro), (a / 2, b)]
        arcen = (r.uniform(0.1, 1.6),) * 2 if clase == "nacional" else (r.uniform(0.05, 0.6),) * 2
        sel = 1
        if clase == "calle" and r.random() < 0.35:  # Dos carriles por sentido.
            lin = [(-a * 1.5, centro), (-a / 2, 1), (a / 2, b)]
    vista = [None] * 4
    for k, i in enumerate(range(sel - 1, sel + 3)):
        if 0 <= i < len(lin):
            vista[k] = lin[i]
    return clase, a, lin, arcen, vista


def generar(semilla):
    r = np.random.default_rng(semilla)
    clase, ancho, lin, arcen, vista = via(r)
    dura = semilla >= DURAS  # Tandas con más giro, más curva y calzadas estrechas sin línea central.
    caso = r.choice(["cebra", "estrecha", "cerrada"], p=[0.42, 0.28, 0.3]) if semilla >= CRUCES else ""
    while caso == "cebra" and clase == "autovia":
        clase, ancho, lin, arcen, vista = via(r)
    if caso == "estrecha" or not caso and dura and r.random() < 0.22:
        clase, ancho, b = "secundaria", r.uniform(4.6, 6.2), int(r.choice([0, 1, 3], p=[0.35, 0.5, 0.15]))
        lin, arcen = [(-ancho / 2, b), (ancho / 2, b)], (r.uniform(0.05, 0.6),) * 2
        vista = [None, lin[0], lin[1], None]
    f = r.uniform(380, 620)
    alt = r.uniform(1.05, 1.75)
    hz = 180 + r.normal(0, 11)
    gi = r.normal(0, 0.012)
    x0 = float(np.clip(r.normal(0, 0.38), -1.0, 1.0))
    yaw = r.normal(0, 0.018)
    if dura:
        x0, yaw = float(np.clip(x0 * 1.5, -1.3, 1.3)), yaw * 2.2
    curva = (1.8 if dura else 1) * r.normal(0, 0.0022 if clase == "autovia" else 0.006) * (r.random() < 0.72)
    if caso == "cerrada":  # Radios de 25 a 125 m.
        curva = r.choice([-1, 1]) * r.uniform(0.008, 0.04)
    deriva = r.normal(0, 0.00001)
    comba = r.normal(0, 0.00035) * (r.random() < 0.6)
    px = 320 + r.normal(0, 14)

    # Profundidad de cada fila con rasante curva; tras un cambio de rasante no hay calzada.
    dg = np.concatenate([np.arange(1.5, 12, 0.05), np.arange(12, 60, 0.4), np.arange(60, 400, 4)])
    vg = hz + f * (alt / dg + comba * dg / 2)
    fin = np.argmax(np.diff(vg) >= 0) if np.any(np.diff(vg) >= 0) else len(dg) - 1
    fin = max(fin, 60)
    dg, vg = dg[: fin + 1], vg[: fin + 1]
    eje = lambda d: yaw * d + curva * d * d / 2 + deriva * d**3 - x0

    u, v = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(136, H, dtype=np.float32))
    cs, sn = np.cos(gi), np.sin(gi)
    ur = cs * (u - 320) + sn * (v - 180) + 320 - px
    vr = -sn * (u - 320) + cs * (v - 180) + 180
    suelo = vr > vg[-1]
    d = np.interp(vr, vg[::-1], dg[::-1]).astype(np.float32)
    s = ur * d / f - eje(d)
    borde = np.maximum(d / f, 0.004)  # metros por píxel a lo ancho
    dv = np.maximum(d * d / (f * alt), 0.01)
    lejos = np.clip(1.6 - dv / 1.2, 0, 1)  # atenúa el grano que ya no se resuelve

    # Asfaltos: negro nuevo, gris medio, claro lavado por el sol, rojizo.
    base = r.choice([r.uniform(42, 75), r.uniform(75, 125), r.uniform(125, 178)], p=[0.3, 0.45, 0.25])
    tinte = np.array([1 + r.normal(0, 0.03), 1, 1 + r.normal(0, 0.035)]) * base
    g = tex(0, d * 55, s * 55, r) * lejos * r.uniform(1, 9)
    g += tex(1, d * 24, s * 24, r) * np.clip(1.8 - dv / 3, 0, 1) * r.uniform(0.5, 6)
    g += tex(3, d * r.uniform(1, 6), s * 14, r) * r.uniform(0, 7)
    # Rodadas y mancha de aceite por carril.
    rod = np.zeros_like(s)
    for c in range(-3, 4):
        for k in (-0.75, 0.75):
            rod += np.exp(-(((s - c * ancho - k) / 0.32) ** 2))
        g -= np.exp(-(((s - c * ancho) / 0.35) ** 2)) * base * 0.09 * (r.random() < 0.4)
    g += rod * base * r.normal(0, 0.055)
    col = tinte[None, None] + g[..., None]

    izq, der = lin[0][0], lin[-1][0]
    # Carriles con firme distinto, parches, juntas y grietas selladas.
    if r.random() < 0.28:
        c = r.choice([x[0] for x in lin]) + r.normal(0, 0.25)
        col *= np.where(s > c, r.uniform(0.72, 1.3), 1.0)[..., None]
    if r.random() < 0.35:
        for _ in range(int(r.integers(1, 6))):
            a, b = r.uniform(izq, der), r.uniform(4, 45)
            m = (np.abs(s - a) < r.uniform(0.3, 1.9)) & (np.abs(d - b) < r.uniform(0.5, 9))
            col[m] *= r.uniform(0.6, 1.35)
    onda = lambda amp: amp * (tex(3, d * r.uniform(2, 9), np.zeros_like(s), r) + 0.35 * tex(2, d * 9, np.zeros_like(s), r))
    if r.random() < 0.42:  # Longitudinales: imitan una línea pero son oscuras, brillantes o finas.
        for _ in range(int(r.integers(1, 6))):
            m = banda(s - onda(r.uniform(0, 0.3)), r.uniform(izq - 0.5, der + 0.5), r.uniform(0.015, 0.14), borde)
            m *= np.clip(tex(3, d * 6, np.zeros_like(s), r) * 2 + r.uniform(0, 3), 0, 1)
            col *= 1 - (m * r.uniform(0.15, 0.7) * (1 if r.random() < 0.85 else -0.45))[..., None]
    if r.random() < 0.4:
        for _ in range(int(r.integers(1, 9))):  # Transversales
            m = banda(d - 0.25 * tex(2, s * 30, np.zeros_like(s), r), r.uniform(3, 40), r.uniform(0.03, 0.2), dv)
            col *= 1 - (m * r.uniform(0.1, 0.55))[..., None]
    if r.random() < 0.2:  # Piel de cocodrilo
        m = np.clip(0.35 - np.abs(tex(1, d * 40, s * 40, r)), 0, 1) * lejos * np.clip(tex(3, d * 5, s * 9, r), 0, 1)
        col *= 1 - (m * r.uniform(0.3, 1.3))[..., None].clip(0, 0.7)

    # Fuera de la calzada: tierra, hierba, acera o muro.
    a0, a1 = izq - arcen[0], der + arcen[1]
    irregular = onda(0.12) if clase != "calle" else 0
    if clase == "autovia" or r.random() < 0.5:
        arc = (s < izq) | (s > der)
        col[arc] *= r.uniform(0.82, 1.18)
    for lado, fuera in ((0, s + irregular < a0), (1, s + irregular > a1)):
        t = r.choice(4) if clase != "calle" else 3
        c = [(60, 110, 125), (55, 105, 90), (120, 160, 185), (165, 168, 172)][t]
        c = np.array(c) * r.uniform(0.55, 1.2)
        gr = 1 + 0.16 * tex(1, d * 20, s * 20, r) * lejos + 0.12 * tex(2, d * 12, s * 12, r)
        pinta = (c[None, None] * gr[..., None])
        col = np.where(fuera[..., None], pinta, col)
        if t == 3 or r.random() < 0.2:  # Bordillo o cuneta de hormigón, claro y paralelo a la calzada.
            m = banda(s + irregular, (a0, a1)[lado], r.uniform(0.12, 0.35), borde)
            col += (r.uniform(-50, 80) - 0) * m[..., None]

    # Pintura.
    blanco = np.array([r.uniform(0.92, 1.0), 0.985, 1.0]) * min(250, max(base + 45, r.uniform(165, 250)))
    nivel = r.choice([0, 1, 2, 3], p=[0.34, 0.26, 0.24, 0.16])  # nueva, usada, gastada, casi borrada
    ciclo, trazo = ((17.0, 5.0), (12.0, 3.5), (7.5, 2.0), (5.5, 2.0))[int(r.choice(4, p=[0.45, 0.25, 0.2, 0.1]) if clase != "calle" else r.integers(1, 4))]
    fase = r.uniform(0, ciclo)
    tipos = {}
    for pos, tipo in lin:
        aw = r.uniform(0.09, 0.16) if tipo else r.uniform(0.1, 0.22)
        disc = np.clip((trazo / 2 - np.abs((d + fase) % ciclo - ciclo / 2)) / dv + 0.5, 0, 1)
        if tipo == 0:
            m = banda(s, pos, aw, borde)
        elif tipo == 1:
            m = banda(s, pos, aw, borde) * disc
        elif tipo == 2:
            sep = r.uniform(0.09, 0.14)
            m = np.maximum(banda(s, pos - sep, 0.1, borde), banda(s, pos + sep, 0.1, borde) * (disc if r.random() < 0.35 else 1))
        else:
            continue
        # Un píxel lejano recibe solo la parte de pintura que cubre.
        m = m * np.minimum(1, aw / borde)
        nv = int(np.clip(nivel + r.integers(-1, 2), 0, 3))
        opaca = [r.uniform(0.86, 1), r.uniform(0.6, 0.92), r.uniform(0.35, 0.7), r.uniform(0.14, 0.42)][nv]
        if nv:
            fino, medio, largo = tex(1, d * 34, s * 60, r), tex(2, d * 20, s * 45, r), tex(3, d * r.uniform(3, 9), s * 3, r)
            falta = [0, -1.5, -0.45, 0.35][nv] + r.normal(0, 0.25)
            m = m * (1 - suave((0.55 * fino * lejos + 0.55 * medio * np.clip(2 - dv / 3, 0, 1) + 0.7 * largo + falta) * 1.4 + 0.5) * r.uniform(0.75, 1))
            if r.random() < 0.35:  # Trocitos descascarillados por grietas transversales
                m = m * (1 - 0.8 * (np.abs(tex(1, d * 45, s * 8, r)) < 0.16) * lejos)
        if nv > 1 and r.random() < 0.3:  # Tramo perdido por completo.
            c, l = r.uniform(4, 30), r.uniform(1.5, 12)
            m = m * np.clip((np.abs(d - c) - l / 2) / 0.5, 0, 1)
        sucia = blanco * (1 - 0.3 * r.random() * (nv > 0)) if not (r.random() < 0.05) else np.array([40, 175, 225.0])
        k = (m * opaca)[..., None]
        col = col * (1 - k) + sucia * k
        tipos[pos] = tipo
        if r.random() < 0.2:  # Resto de la línea vieja: fresada, tapada en negro o fantasma blanquecino.
            o = pos + r.choice([-1, 1]) * r.uniform(0.18, 0.95) + onda(0.02) + r.normal(0, 0.004) * d
            q = banda(s, o, r.uniform(0.1, 0.2), borde) * (disc if tipo == 1 else 1) * np.clip(tex(2, d * 14, s * 20, r) + r.uniform(0.2, 1.4), 0, 1)
            col *= 1 + (q * r.choice([r.uniform(-0.4, -0.15), r.uniform(0.08, 0.32)]))[..., None]

    # Flechas, cebras y letras dentro del carril.
    if r.random() < 0.16:
        c, dd = r.integers(-1, 2) * ancho, r.uniform(6, 35)
        m = banda(s, c, r.uniform(0.12, 0.5), borde) * banda(d, dd, r.uniform(1.5, 5), dv) * r.uniform(0.3, 0.95)
        col = col * (1 - m[..., None]) + blanco * m[..., None]
    if clase == "calle" and r.random() < 0.25:
        dd = r.uniform(6, 30)
        m = (np.abs(d - dd) < 2) * (((s + 50) % 1.0) < 0.5) * (s > a0) * (s < a1) * r.uniform(0.25, 0.95)
        col = col * (1 - m[..., None]) + blanco * m[..., None]

    if caso == "cebra":
        dd, sep = r.uniform(5, 28), r.uniform(0.9, 1.15)
        m = banda(d, dd, r.uniform(2.5, 4.5), dv) * banda((s + r.uniform(0, 1)) % sep, sep / 2, 0.5, borde) * (s > izq - 0.3) * (s < der + 0.3)
        if r.random() < 0.6:  # Línea de detención de nuestro sentido.
            m = np.maximum(m, banda(d, dd - r.uniform(3, 4.5), 0.4, dv) * (s > -ancho / 2) * (s < ancho / 2))
        m = m * r.uniform(0.35, 0.97) * (1 - 0.6 * suave(tex(2, d * 14, s * 20, r) + r.uniform(-1.2, 0.4)))
        col = col * (1 - m[..., None]) + blanco * m[..., None]

    # Sombras de árboles, biondas y edificios.
    noche = r.random() < 0.13
    luz = np.ones_like(s)
    if not noche:
        q = r.uniform(0.32, 0.72)
        if r.random() < 0.24:
            e = r.uniform(4, 16)
            luz *= 1 - (1 - q) * suave(tex(2, d * e + s * 3, s * e, r) * 1.6 + r.uniform(-0.6, 0.9)) * suave((s - r.uniform(-6, 3)) * r.choice([-1, 1]) + 1)
        if r.random() < 0.18:
            c = r.uniform(-6, 6)
            luz *= 1 - (1 - q) * suave(((s - c - r.normal(0, 0.05) * d) * r.choice([-1, 1])) / (0.1 + borde) + 0.5)
        if r.random() < 0.16:  # Bionda: franja paralela con postes.
            c = r.uniform(izq - 1, der + 1)
            b = np.maximum(banda(s, c, r.uniform(0.15, 0.4), borde), banda((d + 0.6 * s) % 4, 2, 0.15, dv) * (np.abs(s - c) < 0.7) * lejos)
            luz *= 1 - (1 - q) * b
        if r.random() < 0.16:
            for _ in range(int(r.integers(1, 4))):
                luz *= 1 - (1 - q) * banda(d + s * r.uniform(-1.5, 1.5), r.uniform(3, 45), r.uniform(0.3, 7), np.maximum(dv, 0.2))
    col = col * luz[..., None]
    if noche:
        haz = np.exp(-((d - 9) / r.uniform(14, 28)) ** 2) * np.exp(-(((ur * d / f) / (2 + d * 0.22)) ** 2)) + r.uniform(0.04, 0.25)
        col = col * (haz * r.uniform(0.7, 1.4))[..., None] * np.array([r.uniform(0.6, 1), 0.92, 1.05])

    # Horizonte.
    cielo = np.array([r.uniform(120, 250), r.uniform(130, 245), r.uniform(120, 245)]) * (0.1 if noche else 1)
    fondo = np.zeros((H - 136, W, 3), np.float32) + cielo
    x = np.arange(W)
    for _ in range(3):
        hh = hz - r.uniform(0, 26) + 9 * GRANO[3][int(r.integers(512)), (x * r.uniform(0.2, 2)).astype(int) % 512] - 136
        c = np.array([r.uniform(30, 150), r.uniform(45, 150), r.uniform(35, 150)]) * (0.12 if noche else 1)
        z = np.arange(H - 136)[:, None] > hh[None]
        fondo[z] = (c * (1 + 0.2 * GRANO[1][:H - 136, :][:, x % 512][..., None]))[z]
    neb = suave(d / r.uniform(150, 900))[..., None] * 0.6
    col = np.where(suelo[..., None], col * (1 - neb) + cielo * neb, fondo)

    # Vehículos y paredes que tapan. La verdad sigue por detrás, como en el simulador.
    if r.random() < 0.55:
        for dd in sorted(r.uniform(7, 70, int(r.integers(1, 6))), reverse=True):
            c = r.integers(-2, 3) * ancho + r.normal(0, 0.3)
            e = eje(dd)
            xx, yy = px + (c + e) * f / dd, np.interp(dd, dg, vg) - 136
            w, h = f * 1.8 / dd, f * r.choice([1.45, 1.6, 3.2]) / dd
            cc = np.array([1, 1, 1]) * r.uniform(15, 235) + r.normal(0, 22, 3)
            p = lambda a, b: (int(xx + a * w / 2), int(yy - b * h))
            im = np.ascontiguousarray(np.clip(col, 0, 255).astype(np.uint8))
            cv2.rectangle(im, p(-0.96, 0.06), p(0.96, -0.02), (18, 18, 18), -1)
            cv2.rectangle(im, p(-1, 0.72), p(1, 0.1), tuple(map(float, np.clip(cc * (0.2 if noche else 1), 0, 255))), -1)
            cv2.rectangle(im, p(-0.78, 1), p(0.78, 0.62), tuple(map(float, np.clip(cc * 0.35, 0, 90))), -1)
            for k in (-1, 1):
                cv2.rectangle(im, p(k * 0.94, 0.6), p(k * 0.7, 0.48), (30, 25, 190), -1)
            col = im.astype(np.float32)
    if r.random() < 0.4:  # Capó o salpicadero propio.
        y0 = r.uniform(300, 350) - 136
        zz = np.arange(H - 136)[:, None] > y0 + ((x - 320) / 320) ** 2 * r.uniform(-15, 40)
        c = r.uniform(12, 190)
        col = np.where(zz[..., None], c + 6 * GRANO[2][: H - 136, :][:, x % 512][..., None], col)
    # Contraluz, velo y reflejos del parabrisas.
    if not noche and r.random() < 0.2:
        c = r.uniform(80, 560)
        z = np.exp(-((u - c) / r.uniform(50, 220)) ** 2) * np.exp(-((v - hz) / r.uniform(40, 200)) ** 2)
        col = col + z[..., None] * r.uniform(40, 170)
    if r.random() < 0.16:
        col = col + (np.clip(GRANO[3][: H - 136, :][:, (x // 2) % 512], -0.5, 2) * r.uniform(5, 26))[..., None]
    lleno = np.zeros((H, W, 3), np.float32) + cielo
    lleno[136:] = col
    peq = cv2.resize(np.clip(lleno, 0, 255), (320, 180), interpolation=cv2.INTER_AREA)
    if r.random() < 0.5:
        peq += r.normal(0, r.uniform(1, 9 if noche else 5), peq.shape)

    # Verdad: eje de cada marca proyectado y llevado a las filas de la red.
    y = np.zeros((4, len(FILAS), 3), np.float32)
    dd = np.concatenate([np.arange(1.6, 20, 0.2), np.arange(20, 110, 1.0)])
    dd = dd[dd < dg[-1]]
    for l, q in enumerate(vista):
        if q is None:
            continue
        a = px - 320 + (q[0] + eje(dd)) * f / dd
        b = np.interp(dd, dg, vg) - 180
        xx, yy = cs * a - sn * b + 320, sn * a + cs * b + 180
        o = np.argsort(yy)
        ok = (FILAS >= yy.min()) & (FILAS <= yy.max())
        xs = np.interp(FILAS, yy[o], xx[o])
        ok &= (xs >= 0) & (xs < 640)
        y[l, ok, 0], y[l, ok, 1], y[l, ok, 2] = xs[ok], 1, q[1]
    return np.clip(peq, 0, 255).astype(np.uint8), y


if __name__ == "__main__":
    import sys, time
    from geometria import dibujar

    t = time.time()
    celdas = []
    for i in range(int(sys.argv[2]) if len(sys.argv) > 2 else 24):
        im, y = generar(int(sys.argv[3]) + i if len(sys.argv) > 3 else 1000 + i)
        g = cv2.resize(im, (640, 360))
        if i % 2:
            g = dibujar(g, y)
        celdas.append(cv2.resize(g, (400, 225), interpolation=cv2.INTER_AREA))
    print((time.time() - t) / len(celdas), "s por imagen")
    cv2.imwrite(sys.argv[1], np.vstack([np.hstack(celdas[i : i + 4]) for i in range(0, len(celdas) - 3, 4)]))
