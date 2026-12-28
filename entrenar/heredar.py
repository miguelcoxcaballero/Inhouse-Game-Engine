"""Recupera pesos entrenables desde un ONNX exportado, donde la normalización quedó fundida en la convolución."""

import numpy as np
import torch
from torch import nn
from modelo import Red


def desde_onnx(ruta, imagenes=None):
    if str(ruta).endswith(".pt"):
        red = Red()
        red.load_state_dict(torch.load(ruta, map_location="cpu", weights_only=True)["red"])
        return red
    import onnx
    from onnx import numpy_helper as nh

    m = onnx.load(str(ruta))
    ini = {i.name: torch.tensor(nh.to_array(i).copy()) for i in m.graph.initializer}
    red = Red()
    est = red.state_dict()
    for k in est:
        if k in ini:
            est[k] = ini[k]
    red.load_state_dict(est)
    bloques = [b for b in red.modules() if isinstance(b, nn.Sequential) and len(b) and isinstance(b[0], nn.Conv2d)]
    convs = [n for n in m.graph.node if n.op_type == "Conv"]
    # El grafo recorre frente, local y fondo en ese orden, igual que modules().
    assert len(bloques) == len(convs)
    red.eval()
    with torch.no_grad():
        for b, n in zip(bloques, convs):
            b[0].weight.copy_(ini[n.input[1]])
            b[1].weight.fill_((1 + b[1].eps) ** 0.5)
            b[1].bias.copy_(ini[n.input[2]])
        if imagenes is not None:
            # Reparte la función entre estadística y escala para que sea la misma
            # en evaluación y casi la misma al volver a entrenar por lotes.
            for b in bloques:
                salida = []
                g = b[0].register_forward_hook(lambda _, __, o: salida.append(o))
                red(imagenes)
                g.remove()
                o = salida[0].transpose(0, 1).flatten(1)
                med, var = o.mean(1), o.var(1) + 1e-6
                b[1].running_mean.copy_(med)
                b[1].running_var.copy_(var)
                b[1].weight.copy_((var + b[1].eps).sqrt())
                b[1].bias.add_(med)
    return red


if __name__ == "__main__":
    import sys
    import onnxruntime as ort

    x = torch.rand(6, 3, 180, 320)
    red = desde_onnx(sys.argv[1], x)
    y = ort.InferenceSession(sys.argv[1], providers=["CPUExecutionProvider"]).run(None, {"imagen": x[:1].numpy()})[0]
    print("diferencia máxima", np.abs(red.eval()(x[:1]).detach().numpy() - y).max())
