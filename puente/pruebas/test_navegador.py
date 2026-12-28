"""Pruebas locales. No descargan Android y no necesitan el paquete de Waze."""

import asyncio
import hashlib
import http.client
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

from navegador.movil import Navegador
from navegador.pagina import limites, pagina
from navegador.recursos import ARCHIVOS, DISCO, ETAG, descargar
from navegador.red import credito, paquete, permitido, publica, red_android
from servidor import Puente

LOCAL = "http://127.0.0.1:8766"
JUEGO = "https://miguelcoxcaballero.github.io"


class Recursos(unittest.TestCase):
    @unittest.skipUnless(os.name == "posix", "Reutilización de puertos en Unix")
    def test_reinicia_en_el_mismo_puerto_tras_una_peticion(self):
        with tempfile.TemporaryDirectory() as directorio:
            with pagina(0, 8767, "anterior", Path(directorio), False) as puerto:
                cliente = http.client.HTTPConnection("127.0.0.1", puerto, timeout=4)
                cliente.request("GET", "/", headers={"Connection": "close"})
                self.assertIn(b"Puente GPS", cliente.getresponse().read())
                cliente.close()
            with pagina(puerto, 8767, "siguiente", Path(directorio), False) as nuevo:
                self.assertEqual(puerto, nuevo)

    def test_rangos_grandes(self):
        tam = 2**32
        self.assertEqual(limites("bytes=4294967292-", tam), (tam - 4, tam - 1))
        self.assertEqual(limites("bytes=123-9876543210", tam), (123, tam - 1))
        for rango in [
            "bytes=0-1,4-6",
            "bytes=-1",
            "bytes=40-5",
            "bytes=4294967296-",
            "x",
        ]:
            with self.assertRaises(ValueError):
                limites(rango, tam)

    def test_paginas_cerradas_y_aisladas(self):
        with tempfile.TemporaryDirectory() as directorio:
            raiz = Path(directorio)
            (raiz / "image").mkdir()
            (raiz / DISCO).write_bytes(b"abcdef")
            with pagina(0, 8767, "solo-prueba", raiz, True) as puerto:
                cliente = http.client.HTTPConnection("127.0.0.1", puerto, timeout=4)
                self.addCleanup(cliente.close)

                def peticion(ruta, cabeceras=None):
                    cliente.request("GET", ruta, headers=cabeceras or {})
                    r = cliente.getresponse()
                    return r.status, r.headers, r.read()

                codigo, h, html = peticion("/")
                self.assertEqual(codigo, 200)
                self.assertEqual(h["Cross-Origin-Opener-Policy"], "same-origin")
                self.assertEqual(h["Cross-Origin-Embedder-Policy"], "require-corp")
                self.assertIn(b"Android on WebAssembly by codefather.dev", html)
                self.assertIn(b'href="https://codefather.dev"', html)
                self.assertNotIn(b"solo-prueba", html)
                self.assertEqual(peticion("/archivo.apkm")[0], 404)
                self.assertEqual(peticion("/../servidor.py")[0], 404)
                self.assertEqual(peticion("/sesion.json")[0], 403)
                self.assertEqual(peticion("/", {"Host": "ajeno.invalid"})[0], 403)
                self.assertEqual(
                    peticion("/", {"Sec-Fetch-Site": "cross-site"})[0], 403
                )
                codigo, h, sesion = peticion("/sesion.json", {"X-Puente": "1"})
                self.assertEqual(codigo, 200)
                self.assertIn("solo-prueba", json.loads(sesion)["canal"])
                codigo, h, datos = peticion("/" + DISCO, {"Range": "bytes=2-4"})
                self.assertEqual(
                    (codigo, h["Content-Range"], h["ETag"], datos),
                    (206, "bytes 2-4/6", ETAG, b"cde"),
                )
                self.assertEqual(peticion("/" + DISCO, {"Range": "bytes=6-7"})[0], 416)

    def test_reanuda_y_rechaza_contenido_alterado(self):
        datos = b"1234567890"
        n = "tramo"
        suma = hashlib.sha256(datos).hexdigest()
        with (
            tempfile.TemporaryDirectory() as d,
            patch.dict(ARCHIVOS, {n: (len(datos), suma)}),
            patch("navegador.recursos.TROZO", 4),
            patch("navegador.recursos.bloque") as bloque,
        ):
            ruta = Path(d) / n
            parcial = ruta.with_name(n + ".parte")
            parcial.write_bytes(datos[:5])
            bloque.side_effect = lambda _, a, b, total: datos[a : b + 1]
            descargar(n, ruta.parent)
            self.assertEqual([x.args[1] for x in bloque.call_args_list], [4, 8])
            self.assertEqual(ruta.read_bytes(), datos)
            bloque.side_effect = lambda _, a, b, total: b"0" * (b - a + 1)
            with self.assertRaises(OSError):
                descargar(n, ruta.parent)
            self.assertEqual(ruta.read_bytes(), datos)
            self.assertFalse(parcial.exists())


class Transporte(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.m = Navegador(LOCAL, red=False)
        self.puente = Puente(self.m)
        self.m.cantidad = lambda: len(self.puente.clientes)
        self.interno = await self.enterAsyncContext(self.m.interno(0))
        self.externo = await self.enterAsyncContext(self.puente.servidor(0))
        self.url = "ws://127.0.0.1:" + str(self.interno.sockets[0].getsockname()[1])
        self.visor = self.url + "/telefono/" + self.m.token
        self.publico = "ws://127.0.0.1:" + str(self.externo.sockets[0].getsockname()[1])

    async def test_origen_y_canal_privados(self):
        for url, origen in [
            (self.visor, JUEGO),
            (self.visor, None),
            (self.url + "/telefono/otro", LOCAL),
            (self.url + "/red/" + self.m.token, LOCAL),
            (self.url + "/shell/" + self.m.token, LOCAL),
        ]:
            with self.assertRaises(InvalidStatus):
                async with connect(url, origin=origen, proxy=None):
                    self.fail("Se abrió un canal no autorizado")

    async def test_video_entrada_y_parada_extremo_a_extremo(self):
        async with (
            asyncio.timeout(7),
            connect(self.visor, origin=LOCAL, proxy=None) as emu,
        ):
            self.assertEqual(json.loads(await emu.recv())["k"], "listo")
            tareas = [
                asyncio.create_task(fn())
                for fn in (self.m.vigilar, self.puente.gps, self.puente.video)
            ]
            try:
                async with connect(self.publico, origin=JUEGO, proxy=None) as sim:
                    self.assertFalse(json.loads(await sim.recv())["emulador"])
                    await sim.send('{"k":"hola","version":1}')
                    self.assertEqual(
                        json.loads(await emu.recv()), {"k": "video", "activo": True}
                    )
                    await emu.send(
                        '{"k":"estado","emulador":true,"waze":true,"error":null}'
                    )
                    estado = json.loads(await sim.recv())
                    self.assertEqual(
                        (estado["ancho"], estado["alto"], estado["waze"]),
                        (1440, 3120, True),
                    )
                    imagen = b"\xff\xd8puente\xff\xd9"
                    await emu.send(imagen)
                    self.assertEqual(await sim.recv(), imagen)
                    self.assertEqual(json.loads(await emu.recv()), {"k": "recibido"})
                    for m in [
                        dict(k="tecla", v="inicio"),
                        dict(k="texto", v="Calle Colón, Valencia"),
                        dict(k="toque", x=0.35, y=0.1, fase="baja", id=11),
                    ]:
                        await sim.send(json.dumps(m))
                        self.assertEqual(json.loads(await emu.recv()), m)
                    m = dict(
                        k="gps",
                        lat=39.47,
                        lon=-0.376,
                        alt=15,
                        vel=18,
                        rumbo=184,
                        t=73654,
                    )
                    await sim.send(json.dumps(m))
                    self.assertEqual(json.loads(await emu.recv()), m)
                soltado = parado = False
                while not (soltado and parado):
                    res = json.loads(await emu.recv())
                    if res["k"] == "toque":
                        soltado = res["fase"] == "sube"
                    if res["k"] == "gps":
                        parado = res == dict(m, vel=0)
            finally:
                for t in tareas:
                    t.cancel()
                await asyncio.gather(*tareas, return_exceptions=True)

    async def test_red_reservada_solo_mientras_el_telefono_esta_conectado(self):
        self.m.red = True
        llave = "a" * 48
        url = self.url + "/red/" + llave
        async with asyncio.timeout(6):
            with self.assertRaises(InvalidStatus):
                async with connect(url, origin=LOCAL, proxy=None):
                    self.fail("Se abrió la red antes de conectar Android")
            for _ in range(2):
                async with connect(self.visor, origin=LOCAL, proxy=None) as emu:
                    await emu.recv()
                    await emu.send(json.dumps(dict(k="red", id=llave)))
                    await emu.send(b"\xff\xd8ok\xff\xd9")
                    self.assertEqual(json.loads(await emu.recv())["k"], "recibido")
                    with self.assertRaises(InvalidStatus):
                        async with connect(url, origin=JUEGO, proxy=None):
                            self.fail("Se abrió la red desde un origen público")
                    async with connect(url, origin=LOCAL, proxy=None) as red:
                        self.assertEqual(await red.recv(), credito(0))
                        await emu.close()
                        await red.wait_closed()
                        self.assertEqual(red.close_code, 1001)
                        self.assertIsNone(self.m.llave_red)
                    while self.m.ws is not None:
                        await asyncio.sleep(0.01)

    async def test_segunda_pestana_y_reconexion(self):
        async with asyncio.timeout(4):
            async with connect(self.visor, origin=LOCAL, proxy=None) as movil:
                await movil.recv()
                async with connect(self.visor, origin=LOCAL, proxy=None) as otro:
                    with self.assertRaises(ConnectionClosed):
                        await otro.recv()
                    self.assertEqual(otro.close_code, 1008)
                await movil.send('{"k":"orden","texto":"id"}')
                with self.assertRaises(ConnectionClosed):
                    await movil.recv()
            async with connect(self.visor, origin=LOCAL, proxy=None) as nuevo:
                self.assertEqual(json.loads(await nuevo.recv())["k"], "listo")

    async def test_red_limitada_y_sin_acceso_a_red_local(self):
        self.assertTrue(permitido("rt.waze.com", 443))
        self.assertTrue(permitido("connectivitycheck.gstatic.com", 80))
        for nombre in [
            "127.0.0.1",
            "waze.com.local",
            "otro-waze.com",
            "x:91.waze.com",
            "localhost",
        ]:
            self.assertFalse(permitido(nombre, 443))
        self.assertFalse(permitido("rt.waze.com", 8080))
        for direccion in [
            "127.0.0.1",
            "10.5.0.2",
            "::1",
            "fc00::3",
            "192.168.10.1",
            "224.1.1.1",
            "169.254.1.1",
        ]:
            self.assertFalse(publica(direccion))

        class Socket:
            def __init__(self):
                self.buzon = []

            async def send(self, datos):
                self.buzon.append(datos)

            async def __aiter__(self):
                yield paquete(1, 2, b"\x01\xbb\x01localhost")
                yield paquete(1, 3, b"\x02\xbb\x01waze.com")

        ws = Socket()
        with patch("navegador.red.conectar") as conectar:
            await red_android(ws)
            conectar.assert_not_awaited()
        self.assertEqual(
            ws.buzon, [credito(0), paquete(4, 2, b"\x48"), paquete(4, 3, b"\x48")]
        )
