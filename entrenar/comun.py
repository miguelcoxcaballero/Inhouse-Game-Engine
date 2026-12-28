"""Coordenadas y archivos compartidos. Toda la geometría se refiere a 640 × 360."""

import json
import numpy as np
from rutas import AQUI, RAIZ, DATOS, SALIDAS, MODELO, ENTRENO, DESARROLLO, PRUEBA

FILAS = np.arange(170, 346, 5, dtype=np.float32)
TIPOS = ("continua", "discontinua", "doble", "borde")
DISTANCIAS = (10, 15, 20, 40)
ESCENAS = ("tunel", "sombra", "lluvia", "trafico", "obras", "salida")


def guardar(ruta, objeto):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    temporal = ruta.with_suffix(ruta.suffix + ".tmp")
    temporal.write_text(
        json.dumps(objeto, ensure_ascii=False, allow_nan=False, separators=(",", ":")),
        encoding="utf-8",
    )
    temporal.replace(ruta)


def leer(ruta):
    return json.loads(ruta.read_text(encoding="utf-8"))
