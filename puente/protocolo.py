"""Entrada JSON v1. El texto nunca se interpreta como una orden."""

import json
import re

ORIGENES = [
    "https://miguelcoxcaballero.github.io",
    re.compile(
        r"http://(?:localhost|127\.0\.0\.1)(?::(?:[1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5]))?"
    ),
]


def campos(pares):
    objeto = dict(pares)
    if len(objeto) != len(pares):
        raise ValueError
    return objeto


def leer(datos):
    if not isinstance(datos, str):
        raise ValueError
    try:
        m = json.loads(datos, object_pairs_hook=campos)
    except RecursionError:
        raise ValueError from None
    if not isinstance(m, dict):
        raise ValueError

    def numero(clave, minimo, maximo):
        valor = m.get(clave)
        return type(valor) in (int, float) and minimo <= valor <= maximo

    match m:
        case {"k": "hola", "version": 1} if type(m["version"]) is int and len(m) == 2:
            return m
        case {"k": "gps"} if len(m) == 7:
            if (
                numero("lat", -90, 90)
                and numero("lon", -180, 180)
                and numero("alt", -12000, 100000)
                and numero("vel", 0, 1000)
                and numero("rumbo", 0, 360)
                and numero("t", 0, 2**53 - 1)
            ):
                m["rumbo"] %= 360
                return m
        case {"k": "toque", "fase": "baja" | "mueve" | "sube", "id": dedo} if (
            len(m) == 5
        ):
            if (
                type(dedo) is int
                and 0 <= dedo < 2**31
                and numero("x", 0, 1)
                and numero("y", 0, 1)
            ):
                return m
        case {"k": "tecla", "v": "atras" | "inicio"} if len(m) == 2:
            return m
        case {"k": "texto", "v": str(valor)} if len(m) == 2:
            if valor.isprintable() and 0 < len(valor.encode("utf-8")) <= 1024:
                return m
    raise ValueError
