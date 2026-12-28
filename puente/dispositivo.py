"""Interfaz común y monitor sintético sin Android."""

import asyncio
from io import BytesIO

from PIL import Image, ImageDraw, ImageFont

ANCHO, ALTO = 1080, 2340
VIDEO = (540, 1170)


def jpeg(imagen):
    salida = BytesIO()
    imagen.save(salida, "JPEG", quality=78)
    return salida.getvalue()


class Dispositivo:
    def __init__(self):
        self.estado = dict(
            k="estado",
            emulador=False,
            waze=False,
            ancho=ANCHO,
            alto=ALTO,
            error="Iniciando emulador",
        )
        self.al_cambiar = lambda: None

    def actualizar(self, **cambios):
        nuevo = {**self.estado, **cambios}
        if nuevo != self.estado:
            self.estado = nuevo
            self.al_cambiar()


def fuente(n):
    for nombre in ("segoeui.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(nombre, n)
        except OSError:
            pass
    return ImageFont.load_default(size=n)


class Falso(Dispositivo):
    def __init__(self):
        super().__init__()
        self.actualizar(emulador=True, waze=True, error=None)
        self.posicion = self.toque = None
        self.entrada = "Sin entradas"
        self.contador = 0
        self.fuentes = {n: fuente(n) for n in (20, 24, 30, 40, 62)}

    async def vigilar(self):
        await asyncio.Future()

    async def gps(self, posicion):
        self.posicion = posicion

    async def enviar(self, m):
        if m["k"] == "toque":
            self.toque = m
        elif m["k"] == "texto":
            self.entrada = f"Texto: {len(m['v'])} caracteres"
        else:
            self.entrada = f"Tecla: {m['v']}"

    async def imagen(self):
        self.contador += 1
        return await asyncio.to_thread(
            self.dibujar, self.posicion, self.toque, self.entrada
        )

    def dibujar(self, gps, toque, entrada):
        lienzo = Image.new("RGB", VIDEO, "#101e2b")
        d = ImageDraw.Draw(lienzo)
        verde, gris, blanco = "#5ce0bd", "#a4bed3", "#f6f9fa"

        def texto(x, y, cadena, n=24, color=blanco):
            d.text((x, y), cadena, fill=color, font=self.fuentes[n])

        texto(36, 68, "MODO FALSO", 24, verde)
        texto(36, 112, "Telemetría", 40)
        d.line((36, 194, 504, 194), "#3c5062", 2)
        texto(36, 230, "POSICIÓN GPS", 20, gris)
        if gps:
            texto(36, 274, f"{gps['lat']:.6f}", 40)
            texto(36, 333, f"{gps['lon']:.6f}", 40)
            texto(36, 416, f"{gps['alt']:.1f} m de altitud", 24, gris)
            texto(36, 522, f"{gps['vel'] * 3.6:.1f}", 62, verde)
            texto(36, 605, "km/h", 24, gris)
            texto(295, 543, f"{gps['rumbo']:.1f}°", 40)
            texto(295, 605, "rumbo", 24, gris)
        else:
            texto(36, 278, "Esperando GPS", 30)
        d.rounded_rectangle((32, 695, 508, 930), radius=22, fill="#1e3346")
        texto(56, 730, "ÚLTIMO TOQUE", 20, gris)
        if toque:
            texto(56, 783, f"{toque['fase']}  /  id {toque['id']}", 30)
            texto(56, 848, f"x {toque['x']:.3f}    y {toque['y']:.3f}", 24, verde)
        else:
            texto(56, 809, "Toca la pantalla", 24)
        texto(36, 985, entrada)
        texto(36, 1082, f"JPEG  {self.contador:06d}", 20, gris)
        if toque:
            x, y = toque["x"] * 539, toque["y"] * 1169
            color = "#ffb052" if toque["fase"] == "sube" else verde
            d.ellipse((x - 24, y - 24, x + 24, y + 24), outline=color, width=5)
            d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=color)
        return jpeg(lienzo)
