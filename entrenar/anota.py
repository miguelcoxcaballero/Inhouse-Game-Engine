"""Guarda anotaciones hechas a ojo sobre mirar.py. Las coordenadas quedan referidas a la foto a 640 px de ancho, no al encuadre.

Formato por línea: secuencia/foto | L0 | L1 | L2 | L3 | etiquetas. Cada línea: letra de estado y puntos «x,y».
b: buena; g: gastada, tenue o interrumpida; s: límite sin pintura. Un guion es línea ausente.
"""
import sys
from comun import DATOS, guardar, leer
from horizonte import fila_horizonte

if __name__ == "__main__":
    ruta = DATOS / "kv/examen.json"
    ex = leer(ruta) if ruta.exists() else {}
    hz = leer(DATOS / "kv/horizontes.json")
    for t in sys.stdin:
        if "|" not in t:
            continue
        c = [q.strip() for q in t.split("|")]
        s = c[0].split("/")[0]
        dy = fila_horizonte(s, c[0].split("/")[1], hz) - 180
        ls, es = [], []
        for q in c[1:5]:
            p = q.split()
            es.append(p[0] if len(p) > 2 else "-")
            ls.append(sorted(([float(a), float(b) + dy] for a, b in (r.split(",") for r in p[1:])), key=lambda r: r[1]) if len(p) > 2 else [])
        ex[c[0]] = dict(fuente=ls, estado=es, etiquetas=(c[5] if len(c) > 5 else "").split())
    guardar(ruta, ex)
    guardar(DATOS / "kv/examen-secuencias.json", sorted({k.split("/")[0] for k in ex}))
    print(len(ex), "fotos de examen de", len({k.split("/")[0] for k in ex}), "secuencias")
