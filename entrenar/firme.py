"""Desgaste fotométrico del firme. Solo en entrenamiento, después de proyectar.

Las coordenadas se usan para acotar la intervención en la imagen. Se conserva
la geometría etiquetada incluso bajo un parche o una franja de pintura vieja.
"""

import cv2
import numpy as np
from comun import FILAS

PINTURA = ("rodada", "agrietada", "borrada", "sucia", "repintada")
ASFALTO = ("claro", "oscuro", "parche", "sellado", "junta")
# Solo interviene la parte próxima de la calzada. Se respeta el horizonte.
ORIGEN = 96
FONDO = 180
Y = np.arange(ORIGEN, FONDO, dtype=np.float32)
X = np.arange(320, dtype=np.float32)
FILA = FILAS * 0.5
Y2 = Y.astype(int)[:, None] - ORIGEN


def _campo(rng, w, h, ancho=320):
    base = rng.standard_normal((h, w), dtype=np.float32)
    return cv2.resize(base, (ancho, len(Y)), interpolation=cv2.INTER_LINEAR)


def _trayectoria(linea):
    ok = linea[:, 1] > 0
    if ok.sum() < 7:
        return None
    y, x = FILA[ok], linea[ok, 0] * 0.5
    # Retener únicamente el tramo visible más próximo. No cruzar una
    # discontinuidad grande al entrar o salir de un ramal.
    cortes = np.flatnonzero((np.diff(y) > 5.1) | (np.abs(np.diff(x)) > 22))
    if cortes.size:
        y, x = y[cortes[-1]+1:], x[cortes[-1]+1:]
    if len(y) < 6:
        return None
    xs = np.interp(Y, y, x)
    xs += np.maximum(0, Y-y[-1]) * np.clip((x[-1]-x[-3])/(y[-1]-y[-3]), -6, 6)
    return xs.astype(np.float32), (Y >= y[0]) & (Y <= y[-1]+7)


def _carretera(etiquetas):
    lados = [_trayectoria(etiquetas[i]) for i in (1, 2)]
    if any(a is None for a in lados):
        return None
    (izq, vi), (der, vd) = lados
    ancho = der-izq
    valido = vi & vd & (ancho > 31) & (ancho < 315)
    if valido.sum() < 18:
        return None
    return izq, ancho, valido


def _pintura(img, zona, rng, efecto):
    izq, ancho, valido = zona
    # Vecindad estrecha alrededor de cada marca. Se sustituye únicamente la
    # pintura que contrasta con su entorno, respetando los huecos de los trazos.
    ancho = np.clip(ancho, 31, 315)
    d = np.arange(-12, 13)
    for lado in (0, 1):
        eje = izq + ancho*lado
        u = np.rint(eje).astype(int)[:, None]+d
        radio = (.85+.024*ancho)[:, None]
        c = np.clip(u, 0, 319)
        delta = u-eje[:, None]
        cerca = (np.abs(delta) <= radio+.8) & (u >= 0) & (u < 320) & valido[:, None]
        # Muestra del pavimento del lado interior, a distancia proporcional a
        # la perspectiva. Comprobar el segundo lado evita pintar sobre coches.
        salto = np.rint(2.4*radio+1).astype(int)
        interior = np.clip(c + (1-2*lado)*salto, 0, 319)
        exterior = np.clip(c - (1-2*lado)*salto, 0, 319)
        piso = img[Y2, interior].astype(np.float32)
        original = img[Y2, c].astype(np.float32)
        gris = original.mean(2)
        contraste = gris-piso.mean(2)
        pintura = np.clip((contraste-7)/22, 0, 1)
        pintura *= np.clip((gris-img[Y2, exterior].mean(2)+6)/17, 0, 1)
        pintura *= cerca & (np.ptp(original, axis=2) < 56)
        if efecto == "rodada":
            desplazamiento = rng.uniform(-.72, .72)
            banda = np.abs(delta/radio - desplazamiento)
            desgaste = np.clip(1.13-1.42*banda + .28*_campo(rng, 9, 21, len(d)), 0, 1)
        elif efecto == "agrietada":
            ruido = _campo(rng, 13, 27, len(d))
            fisuras = np.clip(1.3-2.2*np.abs(ruido), 0, 1)
            desgaste = np.clip(.11+fisuras+.28*_campo(rng, 11, 45, len(d)), 0, 1)
        elif efecto == "borrada":
            mancha = _campo(rng, 4, 9, len(d)) + .4*_campo(rng, 18, 54, len(d))
            desgaste = np.clip(.63+.62*mancha, .02, 1)
        elif efecto == "sucia":
            desgaste = np.clip(.41+.21*_campo(rng, 9, 18, len(d)), .02, .86)
            piso *= np.array([.78, .92, 1.1], dtype=np.float32)
        else:
            # La marca antigua aparece desplazada y fragmentada. La actual
            # conserva su centro, color y visibilidad.
            offset = int(rng.choice([-1, 1]))*np.rint(radio*2.7 + 1).astype(int)
            dst = u+offset
            t = np.clip(dst, 0, 319)
            fantasma = np.clip(.25+.21*_campo(rng, 5, 14, len(d)), .02, .46)
            mezclar = fantasma*pintura
            toca = (mezclar > .01) & (dst >= 0) & (dst < 320)
            anterior = img[Y2, t].astype(np.float32)
            claro = np.maximum(0, original - anterior)
            salida = anterior + claro*mezclar[..., None]
            img[np.nonzero(toca)[0], t[toca]] = np.clip(salida[toca], 0, 255).astype(np.uint8)
            continue
        fuerza = desgaste*pintura
        salida = original + (piso-original)*fuerza[..., None]
        toca = fuerza > .004
        img[np.nonzero(toca)[0], c[toca]] = np.clip(salida[toca], 0, 255).astype(np.uint8)


def _pavimento(img, zona, rng, efecto):
    izq, ancho, ok = zona
    # Estimar el rango cromático del firme bajo la cámara, sin variar capó,
    # vegetación ni vehículos coloreados. La mezcla se desvanece en los bordes.
    franjas = (X[None, :]-izq[:, None])/np.maximum(1, ancho[:, None])
    mascara = (franjas > -.28) & (franjas < 1.28) & ok[:, None]
    gris = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    muestreo = mascara & (franjas > .15) & (franjas < .85)
    centro = np.median(gris[muestreo])
    neutro = np.clip((56-np.ptp(img.astype(np.float32), axis=2))*.04, 0, 1)
    rango = np.clip(1.65-np.abs(gris-centro)/42, 0, 1)
    mezcla = cv2.GaussianBlur(mascara.astype(np.float32), (11, 11), 3)*neutro*rango
    rgb = img.astype(np.float32)
    grano = _campo(rng, 292, 75)
    if efecto in ("claro", "oscuro"):
        peso = rng.uniform(.72, 1.0)
        tono = _campo(rng, 14, 9)*.053 + grano*.042
        claro = efecto == "claro"
        diferencia = rgb * (tono + (.24 if claro else -.31)*peso)[..., None]
        diferencia += (13 if claro else -4)*peso
        diferencia += np.array([1.8, .4, -2.1])*rng.uniform(-1.6, 1.6)
    else:
        detalle = np.zeros_like(gris, dtype=np.uint8)
        fase = rng.uniform(.06, .94)
        if efecto == "parche":
            for _ in range(int(rng.integers(1, 4))):
                a, b = sorted(rng.uniform(-.13, 1.13, size=2))
                b = max(a+.12, b)
                ini = int(rng.integers(8, 64))
                fin = min(len(Y)-1, ini+int(rng.integers(9, 51)))
                # Bordes ligeramente irregulares en proyección de la calzada.
                puntos = []
                for f, u in [(ini, a), (ini+1, b), (fin, b), (fin-2, a)]:
                    puntos.append([izq[f]+u*ancho[f]+rng.uniform(-3, 3), f+rng.uniform(-2, 2)])
                cv2.fillConvexPoly(detalle, np.rint(puntos).astype(np.int32),
                                   int(rng.integers(155, 256)), cv2.LINE_AA)
            fuerza = rng.choice([-.44, -.28, .23])
        else:
            irregular = efecto == "sellado"
            puntos = izq+ancho*fase
            if irregular:
                puntos += np.cumsum(rng.normal(0, 1.9, len(Y))).astype(np.float32)
                fuerza = -.48
            else:
                puntos += np.linspace(rng.uniform(-11, 12), rng.uniform(-10, 11), len(Y))
                fuerza = rng.choice([-.4, .45])
            for i in range(1, len(Y)):
                if not ok[i] or (irregular and rng.random() < .08):
                    continue
                x, xx = round(float(puntos[i-1])), round(float(puntos[i]))
                cv2.line(detalle, (x, i-1), (xx, i), 232, max(1, int(ancho[i]/82)), cv2.LINE_AA)
                if irregular and rng.random() < .073:
                    cv2.line(detalle, (xx, i), (xx+int(rng.integers(-23, 24)), i+7),
                             205, 1, cv2.LINE_AA)
        intensidad = cv2.GaussianBlur(detalle, (3, 3), .61).astype(np.float32)/255
        diferencia = rgb*(intensidad*(fuerza+.071*grano))[..., None]
    img[:] = np.clip(rgb+mezcla[..., None]*diferencia, 0, 255).astype(np.uint8)


def envejecer(bgr, etiquetas, rng, pintura=None, asfalto=None):
    """Modifica únicamente los píxeles de una copia BGR de 320 × 180."""
    if bgr.shape != (180, 320, 3) or bgr.dtype != np.uint8:
        raise ValueError("Se requiere una vista BGR de 320 × 180 píxeles")
    if pintura is not None and pintura not in PINTURA:
        raise ValueError("Desgaste de pintura desconocido")
    if asfalto is not None and asfalto not in ASFALTO:
        raise ValueError("Tipo de asfalto desconocido")
    salida = bgr.copy()
    zona = _carretera(etiquetas)
    if zona is None:
        return salida
    if pintura is not None:
        _pintura(salida[ORIGEN:], zona, rng, pintura)
    if asfalto is not None:
        _pavimento(salida[ORIGEN:], zona, rng, asfalto)
    return salida
