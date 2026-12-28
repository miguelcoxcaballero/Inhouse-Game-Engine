"""Coordenadas y archivos compartidos. Toda la geometría se refiere a 640 × 360."""

from pathlib import Path
import json
import os
import numpy as np

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
DATOS = Path(os.environ.get("CARRIL_DATOS", AQUI / "datos")).resolve()
SALIDAS = Path(os.environ.get("CARRIL_SALIDAS", AQUI / "salidas")).resolve()
MODELO = RAIZ / "recursos/modelos/carril.onnx"
FILAS = np.arange(170, 346, 5, dtype=np.float32)
TIPOS = ("continua", "discontinua", "doble", "borde")
DISTANCIAS = (10, 15, 20, 40)
ENTRENO = (7, 11, 23, 41, 53, 67, 83, 91)
ESCENAS = ("tunel", "sombra", "lluvia", "trafico", "obras", "salida")
DESARROLLO = (109,)
PRUEBA = (127, 151, 173)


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
