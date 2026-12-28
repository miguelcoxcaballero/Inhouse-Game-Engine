"""Ubicaciones y reparto de semillas compartidos con el visor sin dependencias."""

import os
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent
DATOS = Path(os.environ.get("CARRIL_DATOS", AQUI / "datos")).resolve()
SALIDAS = Path(os.environ.get("CARRIL_SALIDAS", AQUI / "salidas")).resolve()
MODELO = RAIZ / "recursos/modelos/carril.onnx"
ENTRENO = (7, 11, 23, 41, 53, 67, 83, 91)
DESARROLLO = (109,)
PRUEBA = (127, 151, 173)
