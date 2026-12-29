"""Entrenamiento reproducible por etapas y exportación verificada, sin tocar el piloto."""

import json
from pathlib import Path
from time import perf_counter
import numpy as np
import torch
from torch.utils.data import DataLoader
from comun import MODELO, SALIDAS
from lote import Vistas, catalogo
from modelo import Red, perdida


def exportar(red, destino):
    import onnx
    import onnxruntime as ort

    destino = Path(destino)
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporal = destino.with_suffix(".tmp.onnx")
    ejemplo = torch.linspace(0, 1, 3 * 180 * 320).reshape(1, 3, 180, 320)
    red = red.cpu().float().eval()
    with torch.inference_mode():
        referencia = red(ejemplo).numpy()
        torch.onnx.export(
            red,
            ejemplo,
            temporal,
            input_names=["imagen"],
            output_names=["lineas"],
            opset_version=17,
            dynamo=False,
        )
    m = onnx.load(temporal)
    onnx.checker.check_model(m)
    if any(n.domain not in ("", "ai.onnx") for n in m.graph.node):
        raise ValueError("Operador ajeno al estándar")
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(
        str(temporal), sess_options=o, providers=["CPUExecutionProvider"]
    )
    y = s.run(None, {"imagen": ejemplo.numpy()})[0]
    if y.shape != (1, 4, 36, 6) or not np.isfinite(y).all():
        raise ValueError("Dimensiones o valores ONNX no válidos")
    np.testing.assert_allclose(y, referencia, atol=2e-4, rtol=1e-5)
    del s
    temporal.replace(destino)
    print(
        f"ONNX verificado en {destino}. Diferencia máxima {abs(y - referencia).max():.7f}",
        flush=True,
    )


def cargar_pesos(red, estado, nombre):
    """Comprueba antes de copiar nada, también al partir de otra ronda."""
    esperado = red.state_dict()
    if not isinstance(estado, dict) or estado.keys() != esperado.keys() or any(
        not torch.is_tensor(estado[k]) or estado[k].shape != tensor.shape
        for k, tensor in esperado.items()
    ):
        raise SystemExit(
            "El modelo guardado usa otra arquitectura. Conserva el archivo y "
            "entrena desde la ronda cero con otra carpeta CARRIL_SALIDAS. "
            f"Archivo {nombre}"
        )
    red.load_state_dict(estado)


def ajustar(
    epocas=24,
    lote=64,
    trabajadores=2,
    cpu=False,
    ronda=0,
    destino=MODELO,
    limite=0,
    base=None,
):
    if not cpu and not torch.cuda.is_available():
        raise SystemExit(
            "CUDA no está disponible. Actualiza el controlador NVIDIA y revisa la instalación de PyTorch."
        )
    if min(epocas, lote) < 1 or trabajadores < 0:
        raise ValueError("Configuración de entrenamiento inválida")
    device = "cpu" if cpu else "cuda"
    torch.manual_seed(77 + ronda)
    cuda = not cpu
    red = Red().to(device)
    params = sum(p.numel() for p in red.parameters())
    if params >= 3_000_000:
        raise ValueError("Demasiados parámetros")
    print(f"{params:,} parámetros, entrenamiento en {device}", flush=True)
    SALIDAS.mkdir(parents=True, exist_ok=True)
    muestras, firma = catalogo(ronda, limite)
    nombre = SALIDAS / f"ronda-{ronda}.pt"
    temporal = nombre.with_suffix(".tmp")
    inicio = 0
    lr = 0.002 if not ronda else 0.00065
    optim = torch.optim.AdamW(red.parameters(), lr=lr, weight_decay=0.002)
    curva = torch.optim.lr_scheduler.CosineAnnealingLR(
        optim, T_max=epocas, eta_min=lr * 0.04
    )
    escalador = torch.amp.GradScaler("cuda", enabled=cuda)
    if nombre.exists():
        p = torch.load(nombre, map_location="cpu", weights_only=True)
        if p["firma"] != firma or p["epocas"] != epocas or p["lote"] != lote:
            raise SystemExit(
                f"Cambió el conjunto, las épocas o el lote. Conserva los pesos y configura otra carpeta CARRIL_SALIDAS. Archivo {nombre}"
            )
        cargar_pesos(red, p.get("red"), nombre)
        optim.load_state_dict(p["optim"])
        curva.load_state_dict(p["curva"])
        if cuda and p.get("amp"):
            escalador.load_state_dict(p["amp"])
        inicio = p["hechas"]
        print("Reanudación en época", inicio + 1, flush=True)
    elif ronda or base:
        anterior = Path(base) if base else SALIDAS / f"ronda-{ronda - 1}.pt"
        partida = torch.load(anterior, map_location="cpu", weights_only=True)
        cargar_pesos(red, partida.get("red"), anterior)
    print(f"{len(muestras)} imágenes, ronda {ronda}", flush=True)
    for e in range(inicio, epocas):
        torch.manual_seed(907 + e + 91 * ronda)
        t0 = perf_counter()
        datos = DataLoader(
            Vistas(muestras, e),
            batch_size=lote,
            shuffle=True,
            num_workers=trabajadores,
            pin_memory=cuda,
        )
        red.train()
        suma = torch.zeros((), device=device)
        n = 0
        for imagen, etiquetas, peso in datos:
            rgb = imagen.to(device, non_blocking=True).float() / 255
            verdad = etiquetas.to(device, non_blocking=True)
            peso = peso.to(device, non_blocking=True)
            optim.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device, enabled=cuda):
                funcion = perdida(red, rgb, verdad, peso)
            escalador.scale(funcion).backward()
            escalador.unscale_(optim)
            torch.nn.utils.clip_grad_norm_(red.parameters(), 8.0)
            escalador.step(optim)
            escalador.update()
            suma += funcion.detach() * len(rgb)
            n += len(rgb)
        if not torch.isfinite(suma):
            raise FloatingPointError(
                "Pérdida no finita. Se conserva el último punto de control."
            )
        curva.step()
        torch.save(
            dict(
                red=red.state_dict(),
                hechas=e + 1,
                epocas=epocas,
                lote=lote,
                firma=firma,
                amp=escalador.state_dict(),
                optim=optim.state_dict(),
                curva=curva.state_dict(),
            ),
            temporal,
        )
        temporal.replace(nombre)
        registro = dict(
            ronda=ronda,
            epoca=e + 1,
            n=n,
            perdida=round(suma.item() / n, 5),
            s=round(perf_counter() - t0, 2),
        )
        print(registro, flush=True)
        with (SALIDAS / "entrenamiento.jsonl").open("a", encoding="utf-8") as f:
            f.write(json.dumps(registro) + "\n")
    exportar(red, destino)


if __name__ == "__main__":
    import argparse

    a = argparse.ArgumentParser()
    a.add_argument("--epocas", type=int, default=24)
    a.add_argument("--lote", type=int, default=64)
    a.add_argument("--trabajadores", type=int, default=2)
    a.add_argument("--cpu", action="store_true")
    a.add_argument("--ronda", type=int, default=0)
    a.add_argument("--destino", type=Path, default=MODELO)
    a.add_argument("--limite", type=int, default=0)
    a.add_argument("--base", type=Path)
    ajustar(**vars(a.parse_args()))
