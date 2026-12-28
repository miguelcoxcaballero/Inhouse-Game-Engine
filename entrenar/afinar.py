"""Afinado en CPU con mezcla de fuentes, sobre los pesos publicados. Reanudable por pasos.

Fuentes: capturas del simulador (verdad exacta), carretera procedimental (verdad
exacta) y fotos reales autoetiquetadas (peso menor). El examen nunca entra aquí.
"""

import argparse
import json
from pathlib import Path
from time import perf_counter
import cv2
import numpy as np
import torch
from comun import DATOS, ENTRENO, SALIDAS, FILAS, leer
from geometria import proyectar
from heredar import desde_onnx
from lote import imagen, variar
from modelo import perdida
from aumentos import castigar
from ajustar import exportar


class Fuentes:
    def __init__(self, ronda):
        self.sim, self.sint, self.real = [], [], []
        self.ronda, self.cache = ronda, {}
        self.vistos = set()
        self.refrescar()

    def refrescar(self):
        """Recoge lo que se haya generado mientras se entrena."""
        for sem in ENTRENO:
            for f in sorted((DATOS / "sim" / "entreno" / str(sem)).glob("*.json")):
                if f not in self.vistos and f.with_suffix(".jpg").is_file():
                    self.vistos.add(f)
                    self.sim.append((cv2.imencode(".jpg", imagen(f.with_suffix(".jpg"), True), [1, 95])[1], proyectar(leer(f))[0], 1.0))
        for f in sorted((DATOS / "sint").glob("????.npz")):
            if f not in self.vistos:
                self.vistos.add(f)
                z = np.load(f)
                b, y, fin = z["jpg"], z["y"], np.cumsum(z["largo"])
                self.sint += [(b[a:c], y[i], 1.0) for i, (a, c) in enumerate(zip(np.r_[0, fin[:-1]], fin))]
        r = DATOS / "kv" / f"auto-{self.ronda}.npz"
        if self.ronda and r.is_file() and not self.real:
            z = np.load(r)
            fin = np.cumsum(z["largo"])
            self.real = [(z["jpg"][a:c], z["y"][i], float(z["peso"][i])) for i, (a, c) in enumerate(zip(np.r_[0, fin[:-1]], fin))]

        # El vídeo propio del usuario, si algún día aparece datos/video.mp4 (ver video_local.py).
        v = DATOS / "video-entreno" / f"ronda-{max(1, min(self.ronda, 2))}.json"
        if self.ronda and v.is_file() and not getattr(self, "con_video", False):
            from video import es_reserva

            q = leer(v)
            for m in q["muestras"]:
                if es_reserva(m["fotograma"], q["total"], q["fps"]):
                    raise ValueError("Fotograma reservado dentro del entrenamiento")
                im = imagen(DATOS / "video-entreno" / f"{m['fotograma']:08}.jpg", True)
                self.real.append((cv2.imencode(".jpg", im, [1, 95])[1], np.array(m["etiquetas"], np.float32), float(m["peso"])))
            self.con_video = True

    def lote(self, n, paso, frac_real):
        r = np.random.default_rng([31, self.ronda, paso])
        nr = round(n * frac_real) if self.real else 0
        ns = round((n - nr) * min(0.45, len(self.sim) / 1500)) if self.sint else n - nr
        xs, ys, ps = [], [], []
        for banco, k in ((self.real, nr), (self.sim, ns), (self.sint, n - nr - ns)):
            for i in r.integers(0, len(banco), k) if k else ():
                j, y, p = banco[i]
                im = cv2.imdecode(np.asarray(j), cv2.IMREAD_COLOR)
                if banco is not self.sint:
                    im, y = castigar(im, y, r)
                im, y = variar(im, y, r)
                xs.append(im[:, :, ::-1].transpose(2, 0, 1))
                ys.append(y)
                ps.append(p)
        return torch.from_numpy(np.stack(xs).copy()).float() / 255, torch.from_numpy(np.stack(ys)).float(), torch.tensor(ps, dtype=torch.float32)


def main(a):
    torch.set_num_threads(1)  # Con la máquina cargada dos hilos cuestan el triple por paso.
    cv2.setNumThreads(1)
    SALIDAS.mkdir(parents=True, exist_ok=True)
    F = Fuentes(a.ronda)
    punto = SALIDAS / f"{a.nombre}.pt"
    ini = 0
    torch.manual_seed(5)
    if punto.exists():
        p = torch.load(punto, map_location="cpu", weights_only=True)
        red = desde_onnx(a.base)
        red.load_state_dict(p["red"])
        ini = p["paso"]
    else:
        red = desde_onnx(a.base, F.lote(64, 10**6, a.real)[0])
        p = None
    opt = torch.optim.AdamW(red.parameters(), lr=a.lr, weight_decay=0.002)
    if p:
        opt.load_state_dict(p["opt"])
    print(f"sim {len(F.sim)}, procedimental {len(F.sint)}, reales {len(F.real)}, desde el paso {ini}", flush=True)
    suma, t0 = [], perf_counter()
    red.train()
    for k in range(ini, a.pasos):
        lr = a.lr * min(1, (k + 1) / 60) * (0.03 + 0.97 * 0.5 * (1 + np.cos(np.pi * k / a.pasos)))
        for g in opt.param_groups:
            g["lr"] = float(lr)  # Un escalar de NumPy impediría reabrir el punto de control.
        x, y, w = F.lote(a.lote, k, a.real)
        opt.zero_grad(set_to_none=True)
        e = perdida(red, x, y, w)
        if not torch.isfinite(e):
            raise FloatingPointError("Pérdida no finita")
        e.backward()
        torch.nn.utils.clip_grad_norm_(red.parameters(), 8.0)
        opt.step()
        suma.append(e.item())
        if (k + 1) % 50 == 0 or k + 1 == a.pasos:
            m = dict(nombre=a.nombre, paso=k + 1, perdida=round(float(np.mean(suma)), 4), s=round(perf_counter() - t0, 1), sim=len(F.sim), sint=len(F.sint), real=len(F.real))
            print(m, flush=True)
            with (SALIDAS / "afinado.jsonl").open("a") as f:
                f.write(json.dumps(m) + "\n")
            suma, t0 = [], perf_counter()
            torch.save(dict(red=red.state_dict(), opt=opt.state_dict(), paso=k + 1), punto.with_suffix(".tmp"))
            punto.with_suffix(".tmp").replace(punto)
            F.refrescar()
    exportar(red, SALIDAS / f"{a.nombre}.onnx")


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("nombre")
    a.add_argument("--base", type=Path, default=Path(__file__).parent.parent / "recursos/modelos/carril.onnx")
    a.add_argument("--ronda", type=int, default=0)
    a.add_argument("--pasos", type=int, default=600)
    a.add_argument("--lote", type=int, default=48)
    a.add_argument("--real", type=float, default=0.5)
    a.add_argument("--lr", type=float, default=0.001)
    main(a.parse_args())
