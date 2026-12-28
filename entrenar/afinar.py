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
from parabrisas import parabrisas
from ajustar import exportar


def memoria(nombre, n, imagenes):
    """Imágenes uint8 de 180 × 320 en un archivo proyectado: las lee el disco, no ocupan memoria propia."""
    f = DATOS / "memo" / f"{nombre}.npy"
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        m = np.lib.format.open_memmap(tmp, "w+", np.uint8, (n, 180, 320, 3))
        for i, im in enumerate(imagenes):
            m[i] = im
        m.flush()
        del m
        tmp.replace(f)
    return np.load(f, mmap_mode="r")


def desempaquetar(z):
    b, fin = z["jpg"], np.cumsum(z["largo"])
    for a, c in zip(np.r_[0, fin[:-1]], fin):
        yield cv2.imdecode(b[a:c], cv2.IMREAD_COLOR)


class Fuentes:
    """Cada muestra es (archivo proyectado, posición, etiqueta, peso)."""

    def __init__(self, ronda):
        self.sim, self.sint, self.real = [], [], []
        self.ronda, self.vistos, self.con_video = ronda, set(), False
        self.refrescar()

    def refrescar(self):
        """Recoge lo que se haya generado mientras se entrena."""
        if not self.sim:
            fs = [f for sem in ENTRENO for f in sorted((DATOS / "sim" / "entreno" / str(sem)).glob("*.json")) if f.with_suffix(".jpg").is_file()]
            m = memoria(f"sim-{len(fs)}", len(fs), (imagen(f.with_suffix(".jpg"), True) for f in fs))
            self.sim = [(m, i, proyectar(leer(f), ocultar=True)[0], 1.0) for i, f in enumerate(fs)]  # Sin líneas detrás de los coches.
        for f in sorted((DATOS / "sint").glob("????.npz")):
            if f not in self.vistos:
                self.vistos.add(f)
                z = np.load(f)
                y = z["y"]
                m = memoria(f"sint-{f.stem}", len(y), desempaquetar(z))
                self.sint += [(m, i, y[i], 1.0) for i in range(len(y))] * (4 if int(f.stem) >= 26 else 1)  # Cebras, estrechas y curvas cerradas salen más.
        r = DATOS / "kv" / f"auto-{self.ronda}.npz"
        if self.ronda and r.is_file() and not self.real:
            z = np.load(r)
            y, w = z["y"], z["peso"]
            m = memoria(f"auto-{self.ronda}-{int(r.stat().st_mtime)}", len(y), desempaquetar(z))
            self.real = [(m, i, y[i], float(w[i])) for i in range(len(y))]

        # El vídeo propio del usuario, si algún día aparece datos/video.mp4 (ver video_local.py).
        v = DATOS / "video-entreno" / f"ronda-{max(1, min(self.ronda, 2))}.json"
        if self.ronda and v.is_file() and not self.con_video:
            from video import es_reserva

            q = leer(v)
            ms = q["muestras"]
            if any(es_reserva(m["fotograma"], q["total"], q["fps"]) for m in ms):
                raise ValueError("Fotograma reservado dentro del entrenamiento")
            mm = memoria(f"{v.stem}-{int(v.stat().st_mtime)}", len(ms), (imagen(DATOS / "video-entreno" / f"{m['fotograma']:08}.jpg", True) for m in ms))
            self.real += [(mm, i, np.array(m["etiquetas"], np.float32), float(m["peso"])) for i, m in enumerate(ms)]
            self.con_video = True

    def lote(self, n, paso, frac_real):
        r = np.random.default_rng([31, self.ronda, paso])
        nr = round(n * frac_real) if self.real else 0
        ns = round((n - nr) * min(0.45, len(self.sim) / 1500)) if self.sint else n - nr
        xs, ys, ps = [], [], []
        for banco, k in ((self.real, nr), (self.sim, ns), (self.sint, n - nr - ns)):
            for i in r.integers(0, len(banco), k) if k else ():
                m, j, y, p = banco[i]
                im = np.array(m[j])
                if banco is not self.sint:
                    im, y = castigar(im, y, r)
                    if r.random() < 0.22:
                        im, y = parabrisas(np.ascontiguousarray(im), y, r, capo=r.random() < 0.6, agua=r.random() < 0.4, limpiaparabrisas=r.random() < 0.3)[:2]
                im, y = variar(im, y, r)
                xs.append(im[:, :, ::-1].transpose(2, 0, 1))
                ys.append(y)
                ps.append(p)
        return torch.from_numpy(np.stack(xs)), torch.from_numpy(np.stack(ys)).float(), torch.tensor(ps, dtype=torch.float32)


def main(a):
    torch.set_num_threads(a.hilos)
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
        red = desde_onnx(a.base, F.lote(12, 10**6, a.real)[0].float() / 255)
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
        # El lote se reparte en trozos y se suman gradientes: la memoria es la de un trozo.
        r, e = torch.randperm(len(x)), 0.0
        for i in r.split(a.trozo):
            q = perdida(red, x[i].float() / 255, y[i], w[i]) * len(i) / len(x)
            if not torch.isfinite(q):
                raise FloatingPointError("Pérdida no finita")
            q.backward()
            e += q.item()
        torch.nn.utils.clip_grad_norm_(red.parameters(), 8.0)
        opt.step()
        suma.append(e)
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
    a.add_argument("--trozo", type=int, default=8)
    a.add_argument("--hilos", type=int, default=2)
    a.add_argument("--real", type=float, default=0.5)
    a.add_argument("--lr", type=float, default=0.001)
    main(a.parse_args())
