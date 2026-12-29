"""Control opcional de integridad e independencia de las vistas del simulador."""
import argparse
from collections import Counter
import hashlib
import math

import cv2
import numpy as np

from comun import DATOS, SALIDAS, ENTRENO, PRUEBA, DESARROLLO, guardar, leer
from simulador import HORAS


def huella(foto):
    """Compara píxeles decodificados antes de aplicar aumentos. Ignora metadatos."""
    b = foto.read_bytes()
    if not b.startswith(b"\xff\xd8") or not b.endswith(b"\xff\xd9"):
        raise ValueError(f"JPEG incompleto en {foto}")
    imagen = cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR)
    if imagen is None or imagen.shape != (360, 640, 3):
        raise ValueError(f"Se esperaba una cámara de 640 × 360 en {foto}")
    return hashlib.sha256(imagen).digest()


def grupo(nombre, semillas, cantidad, anteriores):
    recuentos = {k: Counter() for k in ("hora", "via", "version", "motor")}
    escenas = dict.fromkeys(("trafico", "cola", "variable", "refuerzo", "cruce"), 0)
    vistas, focales = set(), []
    solapes = 0
    for j, semilla in enumerate(semillas):
        n = len(range(j, cantidad, len(semillas)))
        carpeta = DATOS / "sim" / nombre / str(semilla)
        esperados = {f"{i:05}" for i in range(n)}
        for sufijo in (".jpg", ".json"):
            existen = {p.stem for p in carpeta.glob("*" + sufijo) if p.is_file()}
            if existen != esperados:
                falta = sorted(esperados - existen)[:3]
                sobra = sorted(existen - esperados)[:3]
                raise ValueError(
                    f"Revisa {carpeta} ({sufijo}). Faltan {falta}. Sobran {sobra}."
                )
        for i in range(n):
            ruta = carpeta / f"{i:05}.json"
            m = leer(ruta)
            if (m.get("semilla"), m.get("indice"), m.get("hora")) != (
                semilla, i, HORAS[(i + j) % len(HORAS)]
            ):
                raise ValueError(f"Semilla, índice u hora incorrectos en {ruta}")
            if nombre == "prueba" and m.get("refuerzo"):
                raise ValueError(f"Refuerzo de entrenamiento en la prueba de {ruta}")
            if not (math.isfinite(m["f"]) and m["f"] > 0 and len(m["lineas"]) == 4):
                raise ValueError(f"Focal o número de líneas incorrectos en {ruta}")
            focales.append(m["f"])
            for k, valores in recuentos.items():
                valores[str(m.get(k, "sin registrar"))] += 1
            for k in escenas:
                escenas[k] += int(bool(m.get(k)))
            h = huella(ruta.with_suffix(".jpg"))
            solapes += int(h in anteriores)
            vistas.add(h)
    return dict(
        imagenes=len(focales),
        distintas=len(vistas),
        repeticiones=len(focales) - len(vistas),
        coinciden_con_entreno=solapes,
        focal_px=[round(min(focales), 2), round(max(focales), 2)],
        escenas=escenas,
        **recuentos,
    ), vistas


def auditar(entreno=20000, prueba=600):
    semillas = ENTRENO + DESARROLLO + PRUEBA
    if len(set(semillas)) != len(semillas):
        raise ValueError("Se repite una semilla entre los conjuntos del simulador")
    datos, vistas = grupo("entreno", ENTRENO, entreno, set())
    informe = {"entreno": datos}
    if prueba:
        informe["prueba"], _ = grupo("prueba", PRUEBA, prueba, vistas)
    return informe


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--solo-entreno", action="store_true", help="No abrir la prueba reservada")
    a = parser.parse_args()
    informe = auditar(prueba=0 if a.solo_entreno else 600)
    ruta = SALIDAS / ("auditoria-entreno.json" if a.solo_entreno else "auditoria.json")
    guardar(ruta, informe)
    for nombre, datos in informe.items():
        print(nombre, datos["distintas"], "vistas distintas de", datos["imagenes"])
    print("Informe en", ruta)
    if informe.get("prueba", {}).get("coinciden_con_entreno"):
        raise SystemExit("Hay imágenes de prueba idénticas a otras usadas para entrenar.")


if __name__ == "__main__":
    main()
