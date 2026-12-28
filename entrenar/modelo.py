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

    def crudo(self, rgb):
        f = self.frente((rgb[:, :, 68:, :] - 0.45) * 3)
        f = self.contexto(
            torch.cat((self.local(f).flatten(1), self.fondo(f).flatten(1)), dim=1)
        )
        x = self.nominal + 96 * (self.pos(f).reshape(-1, 4, 12) @ self.base)
        # La misma línea puede cambiar de tipo, p. ej. al cruzar un paso de peatones.
        t = (self.tipo(f).reshape(-1, 16, 12) @ self.base).reshape(-1, 4, 4, 36)
        return x, self.existe(f).reshape(-1, 4, 36), t.transpose(2, 3)

    def forward(self, rgb):
        x, p, t = self.crudo(rgb)
        tipos = t.softmax(-1)
        return torch.cat(
            (x.clamp(0, 639).unsqueeze(-1), p.sigmoid().unsqueeze(-1), tipos), dim=-1
        )


def perdida(red, rgb, verdad, peso):
    x, logit, t = red.crudo(rgb)
    x, p, t = x.float(), logit.float(), t.float()
    esperado, existe, tipo = verdad.unbind(-1)
    prioridad = existe.new_tensor([0.5, 1.0, 1.0, 0.5])[None, :, None]
    mascara = existe * prioridad * peso[:, None, None]
    # En el horizonte un error angular pequeño ya es grande en metros.
    escala = 1 + (red.nominal[2] - 320).abs() / 120
    error = F.smooth_l1_loss(x, esperado, beta=5.0, reduction="none") / escala
    dx = (error * mascara).sum() / (mascara.sum() + 1)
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
    return dx + 4 * binaria + 1.6 * clase
