import asyncio
import json
import logging
import unittest
from io import BytesIO
from time import monotonic

from PIL import Image
from websockets.asyncio.client import connect
from websockets.exceptions import InvalidStatus

from dispositivo import Falso
from servidor import Puente

ORIGEN = "https://miguelcoxcaballero.github.io"
HOLA = '{"k":"hola","version":1}'
GPS = dict(k="gps", lat=39.47, lon=-0.376, alt=15, vel=27.8, rumbo=184.5, t=123456)
TOQUE = dict(k="toque", fase="baja", x=0.5, y=0.5, id=0)


async def hasta(condicion, segundos=2):
    async with asyncio.timeout(segundos):
        while not condicion():
            await asyncio.sleep(0.01)


class Medidor(Falso):
    def __init__(self):
        super().__init__()
        self.muestras = []
        self.ordenes = []
        self.imagenes = {}

    async def gps(self, m):
        self.muestras.append(monotonic())
        await super().gps(m)

    async def enviar(self, m):
        self.ordenes.append(m)
        await super().enviar(m)

    async def imagen(self):
        datos = await super().imagen()
        self.imagenes[datos] = self.contador
        return datos


class Protocolo(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.movil = Medidor()
        self.puente = Puente(self.movil)
        self.server = await self.puente.servidor(0)
        self.server.logger.setLevel(logging.CRITICAL)
        ip, puerto = self.server.sockets[0].getsockname()
        self.assertEqual(ip, "127.0.0.1")
        self.url = f"ws://{ip}:{puerto}"
        self.tareas = [
            asyncio.create_task(fn()) for fn in (self.puente.gps, self.puente.video)
        ]

    async def asyncTearDown(self):
        self.server.close()
        await self.server.wait_closed()
        for tarea in self.tareas:
            tarea.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await tarea

    def abrir(self, origen=ORIGEN):
        return connect(self.url, origin=origen, proxy=None, close_timeout=1)

    async def iniciar(self, ws):
        self.assertEqual(
            json.loads(await asyncio.wait_for(ws.recv(), 1)),
            dict(
                k="estado", emulador=True, waze=True, ancho=1080, alto=2340, error=None
            ),
        )
        await ws.send(HOLA)

    async def test_estado_y_jpeg_completo(self):
        async with self.abrir() as ws:
            await self.iniciar(ws)
            for _ in range(3):
                datos = await asyncio.wait_for(ws.recv(), 2)
                self.assertEqual(datos[-2:], b"\xff\xd9")
                with Image.open(BytesIO(datos)) as imagen:
                    imagen.load()
                    self.assertEqual(
                        (imagen.format, imagen.size), ("JPEG", (540, 1170))
                    )
            self.movil.actualizar(waze=False, error="Reiniciando")
            self.movil.actualizar(waze=True, error=None)
            estados = []
            async with asyncio.timeout(2):
                while len(estados) < 2:
                    trama = await ws.recv()
                    if isinstance(trama, str):
                        estados.append(json.loads(trama))
            self.assertEqual([e["error"] for e in estados], ["Reiniciando", None])

    async def test_origenes_permitidos_y_rechazados(self):
        for origen in (ORIGEN, "http://localhost:3000", "http://127.0.0.1:8765"):
            async with self.abrir(origen) as ws:
                await self.iniciar(ws)
        for origen in (
            None,
            "null",
            ORIGEN + ".otro.es",
            "http://localhost.ejemplo:8080",
            "https://localhost:8000",
            "http://127.0.0.1:65536",
            "http://192.168.1.1:3000",
        ):
            with self.subTest(origen=origen), self.assertRaises(InvalidStatus) as ctx:
                async with self.abrir(origen):
                    self.fail("Origen no permitido")
            self.assertEqual(ctx.exception.response.status_code, 403)

    async def test_gps_ultima_muestra_y_parada_al_reconectar(self):
        async with self.abrir() as ws:
            await self.iniciar(ws)
            for i in range(10):
                await ws.send(json.dumps(dict(GPS, t=i)))
            await hasta(lambda: len(self.movil.muestras) >= 3)
            self.assertEqual(self.movil.posicion, dict(GPS, t=9))
            a, b, c = self.movil.muestras[:3]
            self.assertTrue(0.19 < b - a < 1 and 0.19 < c - b < 1)
        await hasta(lambda: self.movil.posicion["vel"] == 0)
        self.assertEqual(self.movil.posicion, dict(GPS, t=9, vel=0))
        async with self.abrir() as ws:
            await self.iniciar(ws)
            await ws.send(json.dumps(GPS))
            await hasta(lambda: self.movil.posicion == GPS)

    async def test_toques_teclas_texto_y_liberacion(self):
        async with self.abrir() as ws:
            await self.iniciar(ws)
            mensajes = [
                TOQUE,
                dict(TOQUE, fase="mueve", x=0, y=1),
                dict(TOQUE, fase="sube"),
                dict(k="tecla", v="inicio"),
                dict(k="tecla", v="atras"),
                dict(k="texto", v="Calle Colón, Valencia"),
                dict(TOQUE, id=21),
            ]
            for m in mensajes:
                await ws.send(json.dumps(m))
            await hasta(lambda: len(self.movil.ordenes) == len(mensajes))
            self.assertEqual(self.movil.ordenes, mensajes)
        await hasta(lambda: self.movil.toque["fase"] == "sube")
        self.assertEqual(self.movil.toque["id"], 21)

    async def test_protocolo_invalido(self):
        for datos in (
            b"datos",
            "null",
            "{",
            HOLA,
            '{"k":"adb","v":"devices"}',
            '{"k":"tecla","v":"inicio","v":"atras"}',
            json.dumps(dict(TOQUE, x=True)),
            json.dumps(dict(TOQUE, fase="mueve")),
            json.dumps(dict(GPS, lat=91)),
            json.dumps(dict(GPS, vel=float("nan"))),
            json.dumps(dict(GPS, extra=1)),
            json.dumps(dict(k="tecla", v="power")),
        ):
            with self.subTest(datos=datos):
                async with self.abrir() as ws:
                    await self.iniciar(ws)
                    await ws.send(datos)
                    await asyncio.wait_for(ws.wait_closed(), 2)
                    self.assertEqual(ws.close_code, 1008)
        self.assertFalse(self.movil.ordenes)
        self.assertFalse(self.movil.muestras)

    async def test_hola_obligatorio_y_version(self):
        for datos in (
            json.dumps(GPS),
            HOLA.replace("1", "2"),
            HOLA.replace("1", "true"),
        ):
            async with self.abrir() as ws:
                await ws.send(datos)
                await asyncio.wait_for(ws.wait_closed(), 2)
                self.assertEqual(ws.close_code, 1008)

    async def test_pausa_de_carga_detiene_gps_sin_perder_el_telefono(self):
        async with self.abrir() as ws:
            await self.iniciar(ws)
            await ws.send(json.dumps(GPS))
            await hasta(lambda: self.movil.posicion == GPS)
            ws.transport.pause_reading()
            try:
                # El antiguo límite de 5 s hacía que desapareciera el teléfono.
                await hasta(lambda: self.movil.posicion["vel"] == 0, 3)
                await asyncio.sleep(4.4)
                self.assertEqual(len(self.puente.clientes), 1)
                self.assertIsNotNone(self.puente.conductor)
                producidas = len(self.movil.imagenes)
            finally:
                ws.transport.resume_reading()
            muestra = dict(GPS, t=GPS["t"] + 6000, vel=11.5)
            await ws.send(json.dumps(muestra))
            await hasta(lambda: self.movil.posicion == muestra)
            # Las imágenes generadas durante el bloqueo no se quedan en cola.
            async with asyncio.timeout(3):
                while True:
                    imagen = await ws.recv()
                    if self.movil.imagenes[imagen] >= producidas:
                        break

    async def test_descarte_con_receptor_lento(self):
        async with self.abrir() as ws:
            await self.iniciar(ws)
            ws.transport.pause_reading()
            try:
                await hasta(lambda: len(self.movil.imagenes) >= 10)
                producidas = len(self.movil.imagenes)
            finally:
                ws.transport.resume_reading()
            en_vuelo = await asyncio.wait_for(ws.recv(), 1)
            siguiente = await asyncio.wait_for(ws.recv(), 1)
            self.assertEqual(self.movil.imagenes[en_vuelo], 1)
            self.assertGreaterEqual(self.movil.imagenes[siguiente], producidas)
