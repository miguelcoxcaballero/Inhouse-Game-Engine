"""Mete un vídeo propio en el afinado: coloca datos/video.mp4 (o CARRIL_DATOS/video.mp4) y ejecuta este archivo.

No descarga nada. Separa la reserva, estima la cámara, autoetiqueta y deja listo
video-entreno/ronda-1.json, que afinar.py recoge solo a partir de la ronda 1.
"""

import argparse
from pathlib import Path
from autoetiquetas import etiquetar
from comun import MODELO
from video import calibrar, preparar

if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--camara", nargs=3, type=float, metavar=("FOCAL", "ALTURA", "HORIZONTE"))
    a.add_argument("--modelo", type=Path, default=MODELO, help="Red que da la segunda opinión en la ronda 2")
    a.add_argument("--ronda", type=int, default=1, choices=(1, 2))
    o = a.parse_args()
    calibrar(preparar(False), o.camara)
    etiquetar(o.ronda, o.modelo)
