"""Fotos reales de salpicadero en España con licencia abierta (KartaView, CC BY-SA 4.0).

No son del vídeo de YouTube. Cada foto conserva secuencia, autor y URL para la
atribución. El reparto entre entrenamiento y examen se hace por secuencias.
"""

import argparse
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from comun import DATOS, guardar, leer

API = "https://api.kartaview.org/2.0/"
# Autovías, nacionales, secundarias y calles de zonas con clima y firme distintos.
PUNTOS = [
    ("valladolid-a11", 41.6100, -4.7000), ("valladolid", 41.6523, -4.7245), ("burgos", 42.3440, -3.6970),
    ("madrid-a1", 40.5400, -3.6400), ("madrid-m30", 40.4080, -3.6660), ("madrid-a6", 40.4900, -3.8700),
    ("madrid-centro", 40.4300, -3.7000), ("madrid-a4", 40.3100, -3.6900), ("aranda", 41.6700, -3.6900),
    ("barcelona", 41.3950, 2.1650), ("barcelona-b23", 41.3800, 2.0600), ("sabadell", 41.5480, 2.1070),
    ("girona", 41.9800, 2.8200), ("tarragona", 41.1200, 1.2500), ("lleida", 41.6170, 0.6200),
    ("zaragoza", 41.6500, -0.8800), ("huesca", 42.1360, -0.4080), ("teruel", 40.3450, -1.1060),
    ("valencia", 39.4700, -0.3760), ("castellon", 39.9860, -0.0400), ("alicante", 38.3450, -0.4900),
    ("murcia", 37.9900, -1.1300), ("cartagena", 37.6050, -0.9900), ("almeria", 36.8400, -2.4600),
    ("granada", 37.1800, -3.6000), ("malaga", 36.7200, -4.4200), ("marbella", 36.5100, -4.8900),
    ("cadiz", 36.5200, -6.2800), ("jerez", 36.6900, -6.1300), ("sevilla", 37.3900, -5.9900),
    ("huelva", 37.2600, -6.9500), ("cordoba", 37.8850, -4.7800), ("jaen", 37.7700, -3.7900),
    ("badajoz", 38.8800, -6.9700), ("caceres", 39.4700, -6.3700), ("toledo", 39.8600, -4.0200),
    ("albacete", 38.9950, -1.8600), ("cuenca", 40.0700, -2.1300), ("guadalajara", 40.6300, -3.1700),
    ("segovia", 40.9400, -4.1100), ("avila", 40.6560, -4.7000), ("salamanca", 40.9650, -5.6640),
    ("zamora", 41.5030, -5.7450), ("leon", 42.6000, -5.5700), ("palencia", 42.0100, -4.5300),
    ("oviedo", 43.3600, -5.8450), ("gijon", 43.5350, -5.6600), ("santander", 43.4620, -3.8100),
    ("torrelavega", 43.3500, -4.0500), ("bilbao", 43.2630, -2.9350), ("vitoria", 42.8470, -2.6730),
    ("sansebastian", 43.3130, -1.9800), ("pamplona", 42.8170, -1.6430), ("logrono", 42.4660, -2.4450),
    ("soria", 41.7640, -2.4650), ("coruna", 43.3600, -8.4100), ("santiago", 42.8800, -8.5450),
    ("lugo", 43.0100, -7.5560), ("ourense", 42.3360, -7.8640), ("vigo", 42.2300, -8.7100),
    ("ponferrada", 42.5500, -6.5900), ("benavente", 42.0000, -5.6800), ("tordesillas", 41.5000, -5.0000),
    ("medinaceli", 41.1700, -2.4300), ("calatayud", 41.3500, -1.6400), ("motril", 36.7500, -3.5200),
    ("ronda", 36.7400, -5.1600), ("ubeda", 38.0100, -3.3700), ("manzanares", 38.9980, -3.3700),
    ("merida", 38.9200, -6.3400), ("plasencia", 40.0300, -6.0900), ("palma", 39.5700, 2.6500),
]


def pedir(ruta, intentos=3):
    for k in range(intentos):
        try:
            with urllib.request.urlopen(API + ruta, timeout=40) as r:
                return json.load(r)["result"]["data"] or []
        except Exception as e:
            print("API", ruta[:60], e, flush=True)
            # Ante un 429 o un corte se espera; no se insiste.
            time.sleep(8 * (k + 1))
    return []


def buscar(pausa):
    ruta = DATOS / "kv" / "secuencias.json"
    sec = leer(ruta) if ruta.exists() else {}
    vistos = {v["zona"] for v in sec.values()} | set(leer(ruta.with_name("vacias.json")) if ruta.with_name("vacias.json").exists() else [])
    vacias = []
    for zona, la, lo in PUNTOS:
        if zona in vistos:
            continue
        fotos = []
        for dx, dy in ((0, 0), (0.012, 0.0), (0, 0.016)):
            fotos += pedir(f"photo/?lat={la + dx}&lng={lo + dy}&radius=500&itemsPerPage=60")
            time.sleep(pausa)
        n = 0
        for f in fotos:
            s = f["sequenceId"]
            if s in sec or f.get("projection") != "PLANE" or f["isWrapped"] != "0":
                continue
            if int(f["width"] or 0) < int(f["height"] or 0):
                continue
            if n >= 6:
                break
            sec[s] = dict(zona=zona, indice=int(f["sequenceIndex"]), fecha=f["shotDate"], ancho=f["width"], alto=f["height"], lat=f["lat"], lng=f["lng"])
            n += 1
        if not n:
            vacias.append(zona)
        print(zona, len(fotos), "fotos", n, "secuencias", flush=True)
        guardar(ruta, sec)
        guardar(ruta.with_name("vacias.json"), vacias)
    return sec


def una(f, dest):
    # La API ofrece su propia red de distribución; los servidores storageN no siempre responden.
    for k in range(2):
        try:
            with urllib.request.urlopen(f["imageLthUrl"], timeout=40) as r:
                b = r.read()
            if b.startswith(b"\xff\xd8"):
                dest.write_bytes(b)
                time.sleep(0.05)
                return True
            return False
        except Exception as e:
            if "500" in str(e):
                return False
            time.sleep(4)
    return False


def bajar(sec, por_secuencia, tope, pausa):
    d = DATOS / "kv" / "fotos"
    d.mkdir(parents=True, exist_ok=True)
    total = sum(1 for _ in d.glob("*/*.jpg"))
    # Alternar zonas para que haya variedad desde el principio.
    orden, grupos = [], {}
    for s, v in sec.items():
        grupos.setdefault(v["zona"], []).append(s)
    while any(grupos.values()):
        orden += [g.pop(0) for g in grupos.values() if g]
    for s in orden:
        if total >= tope:
            break
        ds = d / s
        if (ds / "meta.json").exists():
            continue
        v = sec[s]
        pag = max(1, v["indice"] // por_secuencia + 1)
        fotos = pedir(f"photo/?sequenceId={s}&itemsPerPage={por_secuencia}&page={pag}")
        time.sleep(pausa)
        ds.mkdir(exist_ok=True)
        fotos.sort(key=lambda f: int(f["sequenceIndex"]))
        # Hay almacenes antiguos caídos: si falla la primera, se deja la secuencia en paz.
        if fotos and not una(fotos[0], ds / f"{int(fotos[0]['sequenceIndex']):06}.jpg"):
            fotos = []
        with ThreadPoolExecutor(2) as ex:  # Dos a la vez: es un servicio comunitario.
            hechas = list(ex.map(lambda f: (ds / f"{int(f['sequenceIndex']):06}.jpg").exists() or una(f, ds / f"{int(f['sequenceIndex']):06}.jpg"), fotos))
        total += sum(hechas)
        info = pedir(f"sequence/{s}") if any(hechas) else None
        meta = [{k: f[k] for k in ("id", "sequenceIndex", "heading", "lat", "lng", "shotDate", "distance", "fileurlProc")} for f, ok in zip(fotos, hechas) if ok]
        guardar(ds / "meta.json", dict(v, secuencia=s, autor=(info or {}).get("userId") if isinstance(info, dict) else None, direccion=(info or {}).get("address") if isinstance(info, dict) else None, licencia="CC BY-SA 4.0, KartaView", fotos=meta))
        print(s, v["zona"], len(meta), "total", total, flush=True)


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--por-secuencia", type=int, default=24)
    a.add_argument("--tope", type=int, default=2600)
    a.add_argument("--pausa", type=float, default=0.4)
    o = a.parse_args()
    bajar(buscar(o.pausa), o.por_secuencia, o.tope, o.pausa)
