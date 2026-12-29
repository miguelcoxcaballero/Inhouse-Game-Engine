"""Modelo de carril. La entrada es exclusivamente una imagen RGB normalizada a [0,1]."""

import torch
from torch import nn
import torch.nn.functional as F
import numpy as np
from comun import FILAS


def conv(a, b, k=3, s=1):
    return nn.Sequential(
        nn.Conv2d(a, b, k, s, k // 2, bias=False), nn.BatchNorm2d(b), nn.ReLU()
    )


def interpolar_filas(n, paso):
    """Interpolación lineal de una característica vertical en las 36 filas.

    Se expresa la altura en píxeles de la cámara (640 × 360). La imagen de
    entrada es de tamaño mitad y el recorte de 68 filas empieza en y=136.
    El producto matricial queda como una operación estándar del ONNX.
    """
    centros = np.arange(n, dtype=np.float32) * paso + 136
    coef = np.column_stack([np.interp(FILAS, centros, v) for v in np.eye(n)])
    return torch.tensor(coef, dtype=torch.float32)


class Red(nn.Module):
    def __init__(self):
        super().__init__()
        # Los píxeles por encima de y=136 se descartan dentro del grafo.
        self.frente = nn.Sequential(
            conv(3, 12, 5, 2),
            conv(12, 20, 3, 2),
            conv(20, 24),
            conv(24, 32, 3, 2),
            conv(32, 32),
        )
        self.local = nn.Sequential(conv(32, 8, 1), nn.AvgPool2d(2))
        self.fondo = nn.Sequential(
            conv(32, 48, 3, 2), conv(48, 48), conv(48, 64, 3, 2), conv(64, 48, 1)
        )
        self.contexto = nn.Sequential(
            nn.Linear(7 * 20 * 8 + 4 * 10 * 48, 192),
            nn.LayerNorm(192),
            nn.ReLU(),
            nn.Dropout(0.08),
        )
        # Puntos de control más juntos en el horizonte. Las posiciones de las 36
        # filas se interpolan linealmente en cada segmento, sin operadores a medida.
        nodos = [170, 180, 190, 195, 200, 210, 220, 235, 255, 285, 315, 345]
        base = np.stack([np.interp(FILAS, nodos, col) for col in np.eye(len(nodos))])
        self.register_buffer("base", torch.tensor(base, dtype=torch.float32))
        nominal = (
            np.array([-1.5, -0.5, 0.5, 1.5])[:, None]
            * 3.5
            * (FILAS[None, :] - 180)
            / 1.262
            + 320
        )
        self.register_buffer("nominal", torch.tensor(nominal, dtype=torch.float32))
        self.pos = nn.Linear(192, 4 * len(nodos))
        self.existe = nn.Linear(192, 4 * 36)
        self.tipo = nn.Linear(192, 4 * 4 * len(nodos))
        nn.init.normal_(self.pos.weight, std=0.003)
        nn.init.zeros_(self.pos.bias)
        # La primera escala tiene 40 columnas, una cada 16 píxeles.
        # Una rama estima la visibilidad y otra puntúa la posición lateral
        # de cada marca. Se inicializan sin preferencia espacial.
        self.visibilidad = nn.Sequential(conv(32, 16, 3), nn.Conv2d(16, 1, 1))
        nn.init.zeros_(self.visibilidad[-1].weight)
        nn.init.zeros_(self.visibilidad[-1].bias)
        columnas = torch.arange(40, dtype=torch.float32)
        self.register_buffer("columnas", columnas[None, None, None, :])
        self.register_buffer("vertical", interpolar_filas(14, 16))

        # Corrección final de hasta 8 píxeles en la escala de 80 columnas.
        self.borde = nn.Sequential(conv(24, 16), conv(16, 8), nn.Conv2d(8, 1, 1))
        nn.init.zeros_(self.borde[-1].weight)
        nn.init.zeros_(self.borde[-1].bias)
        centros = torch.arange(80, dtype=torch.float32)
        self.register_buffer("centros", centros[None, None, None, :])
        self.register_buffer("alturas", interpolar_filas(28, 8))
        self.detalle = nn.Sequential(
            conv(32, 24), conv(24, 24), conv(24, 24), nn.Conv2d(24, 4, 1)
        )
        nn.init.zeros_(self.detalle[-1].weight)
        nn.init.zeros_(self.detalle[-1].bias)

    def crudo(self, rgb, entrenando=False):
        cerca = self.frente[:3]((rgb[:, :, 68:, :] - 0.45) * 3)
        f = self.frente[3:](cerca)
        mapa = self.vertical @ self.visibilidad(f)
        indicios = self.vertical @ self.detalle(f)
        f = self.contexto(
            torch.cat((self.local(f).flatten(1), self.fondo(f).flatten(1)), dim=1)
        )
        origen = self.nominal + 96 * (self.pos(f).reshape(-1, 4, 12) @ self.base)
        # La misma línea puede cambiar de tipo al cruzar un paso de peatones.
        tipo = (self.tipo(f).reshape(-1, 16, 12) @ self.base).reshape(-1, 4, 4, 36)
        tipo = tipo.transpose(2, 3)

        # Puntuar la evidencia cerca de la curva inicial. El término cuadrático
        # penaliza saltar a otra marca. La media ponderada permite estimar
        # posiciones entre columnas sin elegir un índice entero.
        c = origen.detach().unsqueeze(-1).clamp(0, 624) / 16
        delta = self.columnas - c
        banda = indicios - 0.24 * delta.square()
        x = origen + 16.0 * (delta * banda.softmax(-1)).sum(-1)

        # Muestreo lineal en las dos columnas vecinas. El gradiente de la
        # visibilidad no desplaza la marca para buscar un lugar más visible.
        pos = x.detach().unsqueeze(-1).clamp(0, 624) / 16
        peso = F.relu(1.0 - (pos - self.columnas).abs())
        logit = self.existe(f).reshape(-1, 4, 36) + (peso * mapa).sum(-1)
        borde = self.alturas @ self.borde(cerca)
        col = x.detach().unsqueeze(-1).clamp(0, 632) / 8
        ajuste = (F.relu(1.0 - (col - self.centros).abs()) * borde).sum(-1)
        x = x + 8.0 * ajuste.tanh()
        if entrenando:
            return x, logit, tipo, banda, origen
        return x, logit, tipo

    def forward(self, rgb):
        x, p, t = self.crudo(rgb)
        tipos = t.softmax(-1)
        return torch.cat(
            (x.clamp(0, 639).unsqueeze(-1), p.sigmoid().unsqueeze(-1), tipos), dim=-1
        )


def perdida(red, rgb, verdad, peso):
    x, logit, t, banda, origen = red.crudo(rgb, True)
    x, p, t = x.float(), logit.float(), t.float()
    esperado, existe, tipo = verdad.unbind(-1)
    prioridad = existe.new_tensor([0.5, 1.0, 1.0, 0.5])[None, :, None]
    mascara = existe * prioridad * peso[:, None, None]
    # En el horizonte un error angular pequeño ya es grande en metros.
    escala = 1 + (red.nominal[2] - 320).abs() / 120
    error = F.smooth_l1_loss(x, esperado, beta=5.0, reduction="none") / escala
    lejos = 1 + 0.85 * torch.exp(-((red.nominal[2] - 347.0) / 37.0).square())
    dx = (error * mascara * lejos).sum() / ((mascara * lejos).sum() + 1)
    # Penalizar cambios de error entre filas contiguas solo donde hay
    # referencia en las dos, para no unir bordes separados por un obstáculo.
    comun = mascara[:, :, 1:] * existe[:, :, :-1]
    residuo = (x - esperado).diff(dim=-1)
    cambio = F.smooth_l1_loss(residuo, torch.zeros_like(residuo), beta=1.0, reduction="none")
    pendiente = (cambio * comun * lejos[1:]).sum() / (comun.sum() + 1)
    bce = F.binary_cross_entropy_with_logits(p, existe, reduction="none")
    # En el vídeo una fila sin evidencia es desconocida. Solo la verdad del
    # simulador supervisa la ausencia de marcas o de límites exteriores.
    conocidas = ((peso[:, None, None] >= 1) | (existe > 0)).float()
    binaria = (bce * conocidas * peso[:, None, None]).sum() / (conocidas.sum() + 1)
    clase = F.cross_entropy(t.permute(0, 3, 1, 2), tipo.long(), reduction="none")
    validas = (
        existe
        * peso[:, None, None]
        * existe.new_tensor([1.0, 1.0, 1.45, 2.4])[tipo.long()]
    )
    clase = (clase * validas).sum() / (validas.sum() + 1)
    # Entrenar la posición global y la curva de respuesta relativa.
    separado = esperado.unsqueeze(-1) / 16 - red.columnas
    diana = F.relu(1.0 - separado.abs())
    distrib = -(banda.float().log_softmax(-1) * diana).sum(-1)
    inicial = F.smooth_l1_loss(
        origen.float(), esperado, beta=5.0, reduction="none"
    ) / escala
    ayuda = ((1.85 * distrib + 0.24 * inicial) * mascara * lejos).sum()
    ayuda = ayuda / ((mascara * lejos).sum() + 1)
    return ayuda + dx + 0.31 * pendiente + 5.2 * binaria + 1.6 * clase
