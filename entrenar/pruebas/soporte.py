"""Datos sintéticos para unittest discover -s entrenar/pruebas."""

from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


class CasoTemporal(unittest.TestCase):
    def aislar(self, *modulos):
        base = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.datos = base / "datos"
        self.salidas = base / "salidas"
        self.datos.mkdir()
        self.salidas.mkdir()
        for mod in modulos:
            for clave, ruta in [("DATOS", self.datos), ("SALIDAS", self.salidas)]:
                if hasattr(mod, clave):
                    self.enterContext(patch.object(mod, clave, ruta))


def recta(f=469.0, altura=1.262):
    """Cámara horizontal sobre una calzada plana, sin red ni simulador."""
    lineas = []
    for tipo, x in enumerate((-5.25, -1.75, 1.75, 5.25)):
        lineas.append([
            [320 + f * x / z, 180 + f * altura / z, z, tipo, 0, i]
            for i, z in enumerate((3, 12, 24, 48, 150))
        ])
    return dict(f=f, altura=altura, lineas=lineas)


def marcas():
    y = np.ones((4, 36, 3), dtype=np.float32)
    y[:, :, 0] = np.array([50, 180, 465, 590])[:, None]
    y[:, :, 2] = np.arange(4)[:, None]
    return y
