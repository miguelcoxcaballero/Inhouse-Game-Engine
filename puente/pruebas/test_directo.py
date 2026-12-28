"""Pruebas del alojamiento en LAN de pruebas, sin conexiones al exterior."""

from hashlib import sha256
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from directo.sistema import DISCO, indice

try:
    import aiohttp
except ImportError:
    aiohttp = None
else:
    from aiohttp.test_utils import TestClient, TestServer
    from alojar import Sitio, archivos_juego, origen_valido


class Almacen(unittest.TestCase):
    def test_discos_parciales_o_con_distinto_contenido(self):
        with tempfile.TemporaryDirectory() as directorio:
            ruta = Path(directorio, "imagen")
            datos = b"\x00" * 8 + b"otra"
            ruta.write_bytes(datos)
            sha = sha256(datos).hexdigest()
            i = indice(ruta, 12, sha, paso=4)
            self.assertEqual(i["bloques"], [None, None, sha256(b"otra").hexdigest()])
            for tam, huella in ((11, sha), (12, "0" * 64)):
                with self.assertRaises(OSError):
                    indice(ruta, tam, huella, paso=4)


@unittest.skipUnless(aiohttp, "Para el alojamiento instala directo/requirements.txt")
class Servidor(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        destino = tempfile.TemporaryDirectory()
        self.addCleanup(destino.cleanup)
        self.raiz = base = Path(destino.name)
        fichero = base / DISCO
        fichero.parent.mkdir()
        fichero.write_bytes(b"abcd" + bytes(4))
        (base / "src").mkdir()
        (base / "src" / "movil.js").write_text("original")
        (base / "src" / "ejemplo.js").write_text("export const v = 1")
        (base / "index.html").write_text('<script type="importmap">{}</script>')
        (base / "privado.apk").write_bytes(b"privado")
        datos = indice(fichero, 8, sha256(fichero.read_bytes()).hexdigest(), paso=4)
        self.s = Sitio(base, "https://prueba.example", base, True)
        self.servidor = TestClient(TestServer(self.s.app()))
        with patch("alojar.verificar", return_value=datos):
            await self.servidor.start_server()
            self.s.indice = datos
        self.addAsyncCleanup(self.servidor.close)
        self.cabeceras = {"Host": self.s.host, "Sec-Fetch-Site": "same-origin"}

    async def get(self, ruta, **extras):
        return await self.servidor.get(ruta, headers={**self.cabeceras, **extras},
                                       allow_redirects=False)

    async def test_listas_de_archivos_no_hay_subida_de_paquetes(self):
        res = await self.get("/")
        self.assertIn("Waze", await res.text())
        self.assertEqual(res.headers["Cross-Origin-Opener-Policy"], "same-origin")
        self.assertEqual(res.headers["Cross-Origin-Embedder-Policy"], "require-corp")
        self.assertIn("frame-ancestors 'none'", res.headers["Content-Security-Policy"])
        self.assertIn("geolocation=()", res.headers["Permissions-Policy"])
        for ruta in ("/privado.apk", "/juego/privado.apk", "/alojar.py", "/.git/config",
                     "/juego/.git/config", "/navegador/red.py", "/image/"):
            self.assertEqual((await self.get(ruta)).status, 404, ruta)
        for metodo in ("POST", "PUT"):
            r = await self.servidor.request(metodo, "/", data=b"prueba", headers=self.cabeceras)
            self.assertEqual(r.status, 405)
        with self.assertRaises(ValueError):
            Sitio(self.raiz, "https://*.example")

    async def test_adaptador_del_juego_y_mapa_de_importaciones(self):
        res = await self.get("/juego/")
        self.assertEqual(res.status, 200)
        csp = res.headers["Content-Security-Policy"]
        self.assertIn("sha256-", csp)
        self.assertIn("frame-ancestors 'self'", csp)
        res = await self.get("/juego/src/movil.js")
        self.assertIn("MessageChannel", await res.text())
        self.assertEqual((self.raiz / "src/movil.js").read_text(), "original")
        self.assertEqual((await self.get("/juego/src/ejemplo.js")).status, 200)
        try:
            (self.raiz / "src/salida.js").symlink_to(self.raiz / "privado.apk")
        except OSError:
            return
        paginas, _ = archivos_juego(self.raiz)
        self.assertNotIn("/juego/src/salida.js", paginas)

    async def test_identidad_y_rangos(self):
        r = await self.get("/" + DISCO, Range="bytes=1-2")
        self.assertEqual(r.status, 206)
        self.assertEqual(await r.read(), b"bc")
        self.assertEqual(r.headers["Content-Range"], "bytes 1-2/8")
        self.assertEqual((await self.get("/" + DISCO, Range="bytes=10-11")).status, 416)
        self.assertEqual(await (await self.get("/sistema/0")).read(), b"abcd")
        for uri in ("/sistema/1", "/sistema/2", "/sistema/-1", "/sistema/3.zip"):
            self.assertEqual((await self.get(uri)).status, 404)

    async def test_origen_exacto_y_cookie_privada(self):
        for origen in ("http://prueba.example", "https://www.example/a",
                       "https://www.example?x=3", "https://ab@cd.example",
                       "https://a.example:82222", "https://a.example#b"):
            self.assertFalse(origen_valido(origen))
        self.assertTrue(origen_valido("http://127.0.0.1:8000"))
        self.assertEqual((await self.get("/config.json")).status, 403)
        self.assertEqual((await self.get("/", Host="otro.example")).status, 403)
        for cab in ({"Sec-Fetch-Site": "cross-site"}, {"Host": "otro.example"}):
            self.assertEqual((await self.get("/config.json", **{"X-Android": "1"}, **cab)).status, 403)
        res = await self.get("/config.json", **{"X-Android": "1"})
        self.assertEqual(res.status, 200)
        self.assertEqual(res.headers["Cache-Control"], "no-store")
        self.assertEqual((await res.json())["internet"], "wss://prueba.example/red/")
        c = res.cookies[self.s.cookie]
        self.assertTrue(c["httponly"] and c["secure"])
        self.assertEqual(c["samesite"], "Strict")
        self.assertTrue(self.s.autenticado(c.value))
        self.assertFalse(self.s.autenticado("1" + c.value))
        with patch("alojar.time.time", return_value=99999999999):
            self.assertFalse(self.s.autenticado(c.value))
        self.assertEqual((await self.get("/red/", Origin=self.s.origen)).status, 403)
        cookie = self.s.cookie + "=" + c.value
        for origen in ("null", "https://otro.example", "http://prueba.example"):
            self.assertEqual((await self.get("/red/", Origin=origen, Cookie=cookie)).status, 403)
        ws = await self.servidor.ws_connect("/red/", headers={
            **self.cabeceras, "Origin": self.s.origen, "Cookie": cookie})
        self.assertEqual((await ws.receive_bytes())[:5], bytes([3, 0, 0, 0, 0]))
        await ws.send_str("prueba")
        await ws.close()
