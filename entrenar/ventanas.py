"""Segunda pasada de KartaView: ventanas repartidas por cada viaje, solo donde el GPS dice que va conduciendo."""

import math
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from comun import DATOS, guardar, leer
from kartaview import pedir, una

N = 10


def velocidad(fs):
    t = [datetime.fromisoformat(f["shotDate"]).timestamp() for f in fs if f.get("shotDate")]
    if len(t) < 5 or t[-1] - t[0] < 2:
        return 0, 0
    m = 0
    for a, b in zip(fs, fs[1:]):
        la, lb = float(a["lat"]), float(b["lat"])
        m += 111320 * math.hypot(lb - la, (float(b["lng"]) - float(a["lng"])) * math.cos(math.radians(la)))
    return m / (t[-1] - t[0]) * 3.6, m / (len(fs) - 1)


def viaje(s, v):
    ds = DATOS / "kv" / "fotos" / s
    marca = DATOS / "kv" / "ventanas" / f"{s}.json"
    if marca.exists():
        return 0
    info = pedir(f"sequence/{s}")
    n = int(info.get("countActivePhotos") or 0) if isinstance(info, dict) else 0
    out, nuevas, caida = [], 0, False
    for k in ([0.12, 0.34, 0.56, 0.78, 0.92] if n > 120 else [0.3, 0.7] if n > 40 else [0.4]):
        if n < 12 or caida:
            break
        fs = pedir(f"photo/?sequenceId={s}&itemsPerPage={N}&page={max(1, int(n * k / N))}")
        fs = sorted((f for f in fs if f.get("shotDate")), key=lambda f: int(f["sequenceIndex"]))
        kmh, paso = velocidad(fs)
        if not (28 < kmh < 160 and 2 < paso < 60):
            continue
        ds.mkdir(parents=True, exist_ok=True)
        ruta = lambda f: ds / f"{int(f['sequenceIndex']):06}.jpg"
        if not una(fs[0], ruta(fs[0])):
            caida = True
            break
        with ThreadPoolExecutor(4) as ex:
            ok = list(ex.map(lambda f: ruta(f).exists() or una(f, ruta(f)), fs))
        nuevas += sum(ok)
        out.append(dict(kmh=round(kmh), paso=round(paso, 1), fotos=[{q: f[q] for q in ("id", "sequenceIndex", "heading", "lat", "lng", "shotDate", "fileurlProc")} for f, o in zip(fs, ok) if o]))
    guardar(marca, dict(v, secuencia=s, total=n, caida=caida, autor=info.get("userId") if isinstance(info, dict) else None, direccion=info.get("address") if isinstance(info, dict) else None, licencia="CC BY-SA 4.0, KartaView", ventanas=out))
    print(s, v["zona"], n, "caida" if caida else [w["kmh"] for w in out], flush=True)
    return nuevas


if __name__ == "__main__":
    hechos, total = set(), 0
    while True:
        sec = leer(DATOS / "kv" / "secuencias.json")
        cola, g = [], {}
        for s, v in sec.items():
            if s not in hechos:
                g.setdefault(v["zona"], []).append(s)
        while any(g.values()):
            cola += [q.pop(0) for q in g.values() if q]
        if not cola or total > 2600:
            break
        for s in cola:
            hechos.add(s)
            total += viaje(s, sec[s])
            time.sleep(0.2)
