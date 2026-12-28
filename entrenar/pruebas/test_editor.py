from http.client import HTTPConnection
import json
from threading import Thread

import cv2
import numpy as np

from soporte import CasoTemporal
import corregir
import evaluar
import video
from comun import guardar, leer


class Editor(CasoTemporal):
    def setUp(self):
        self.aislar(corregir, evaluar, video)
        self.ids = video.prueba(540000)
        guardar(self.datos / "video.json", dict(total=540000, prueba=self.ids, fps=30))
        guardar(self.datos / "camara.json", dict(f=450, altura=4/3, horizonte=180))
        self.d = self.datos / "reserva"
        self.d.mkdir()
        self.jpg = cv2.imencode(".jpg", np.zeros((360, 640, 3), np.uint8))[1].tobytes()
        for n in self.ids:
            (self.d / f"{n:08}.jpg").write_bytes(self.jpg)
        self.m = dict(
            lineas=[[], [[180, 240, 1], [300, 180, 1]], [[460, 240, 0], [340, 180, 0]], []],
            horizonte=175, sinCarril=False, etiquetas=["obras", "trafico"],
        )

    def servir(self):
        http = self.enterContext(corregir.servidor(0))
        hilo = Thread(target=http.serve_forever, kwargs=dict(poll_interval=0.02))
        hilo.start()
        self.addCleanup(hilo.join)
        self.addCleanup(http.shutdown)
        self.puerto = http.server_port

    def pedir(self, ruta, objeto=None, estado=200):
        c = HTTPConnection("127.0.0.1", self.puerto, timeout=5)
        try:
            if objeto is None:
                c.request("GET", ruta)
            else:
                cabeceras = {"Origin": f"http://127.0.0.1:{self.puerto}",
                             "Content-Type": "application/json"}
                c.request("POST", ruta, json.dumps(objeto), cabeceras)
            res = c.getresponse()
            self.assertEqual(res.status, estado)
            b = res.read()
            return json.loads(b) if res.getheader("Content-Type") == "application/json" else b
        finally:
            c.close()

    def test_indice_y_fotogramas_deben_coincidir(self):
        guardar(self.datos / "video.json", dict(total=540000, prueba=self.ids[::-1], fps=30))
        with self.assertRaises(ValueError):
            self.servir()
        guardar(self.datos / "video.json", dict(total=540000, prueba=self.ids, fps=30))
        (self.d / f"{self.ids[1]:08}.jpg").unlink()
        with self.assertRaises(ValueError):
            self.servir()

    def test_guardar_reabrir_y_evalua_con_horizonte_corregido(self):
        self.servir()
        self.assertEqual(self.pedir("/indice")["listos"], [])
        self.assertEqual(self.pedir("/2.jpg"), self.jpg)
        self.assertIsNone(self.pedir("/2.json"))
        self.assertEqual(self.pedir("/2.json", self.m), {"ok": True})
        self.assertEqual(self.pedir("/indice")["listos"], [2])
        self.assertEqual(self.pedir("/2.json"), self.m)
        self.assertEqual(leer(self.d / f"{self.ids[2]:08}.json"), self.m)
        self.assertFalse((self.datos / "video-entreno").exists())
        [m] = evaluar.cargar_video()
        self.assertEqual(m["id"], f"v{self.ids[2]}")
        self.assertEqual(m["etiquetas"], self.m["etiquetas"])
        # v = 175 + 450 * (4/3) / 15 = 215
        np.testing.assert_allclose(m["control"][1:3, 1], [[230, 215], [410, 215]])

    def test_errores_de_edicion_no_sobrescriben_la_correccion(self):
        self.servir()
        vacio = dict(lineas=[[], [], [], []], horizonte=None, sinCarril=True, etiquetas=[])
        self.pedir("/0.json", vacio)
        for cambio in [
            dict(sinCarril=True), dict(horizonte=400), dict(etiquetas=["desconocida"]),
            dict(lineas=[[], [[220, 180, 0]], [], []]),
            dict(lineas=[[], [[220, 180, 0], [230, 180, 0]], [], []]),
            dict(lineas=[[], [[640, 150, 0], [230, 180, 0]], [], []]),
            dict(lineas=[[], [[220, 150, 4], [230, 180, 0]], [], []]),
        ]:
            with self.subTest(cambio=cambio):
                self.pedir("/0.json", dict(self.m, **cambio), estado=400)
                self.assertEqual(self.pedir("/0.json"), vacio)

    def test_evaluar_revalida_anotaciones_y_descarta_indices_duplicados(self):
        ruta = self.d / f"{self.ids[0]:08}.json"
        guardar(ruta, dict(self.m, lineas=[]))
        with self.assertRaises(ValueError):
            list(evaluar.anotaciones())
        guardar(ruta, self.m)
        guardar(self.datos / "video.json", dict(total=540000, prueba=self.ids[:1] * 300, fps=30))
        with self.assertRaises(ValueError):
            list(evaluar.anotaciones())

    def test_trazar_deshacer_guardar_y_volver_en_chromium(self):
        import shutil
        from playwright.sync_api import sync_playwright

        self.servir()
        with sync_playwright() as pw:
            instalado = shutil.which("chromium")
            navegador = pw.chromium.launch(
                headless=True, executable_path=instalado, channel=None if instalado else "chromium"
            )
            p = navegador.new_page(viewport={"width": 1280, "height": 900})
            p.set_default_timeout(15000)
            p.goto(f"http://127.0.0.1:{self.puerto}/")
            p.get_by_text("Fotograma 1 de 300", exact=True).wait_for()
            canvas = p.locator("#vista")
            b = canvas.bounding_box()

            def punto(x, y):
                canvas.click(position={"x": x * b["width"] / 640, "y": y * b["height"] / 360})

            p.locator("#tipo").select_option(label="Discontinua")
            punto(200, 260)
            p.locator("#guardar").click()
            self.assertIn("dos filas", p.locator("#error").inner_text())
            punto(220, 220)
            p.locator("#deshacer").click()
            punto(260, 200)
            p.locator("#lluvia").check()
            p.locator("#guardar").click()
            p.get_by_text("Fotograma 2 de 300", exact=True).wait_for()
            self.assertEqual(p.locator("#estado").inner_text(), "1 de 300 revisados")
            p.locator("#prev").click()
            p.get_by_text("Fotograma 1 de 300", exact=True).wait_for()
            self.assertTrue(p.locator("#lluvia").is_checked())
            guardado = leer(self.d / f"{self.ids[0]:08}.json")
            np.testing.assert_allclose(guardado["lineas"][1], [[200, 260, 1], [260, 200, 1]], atol=1)
            self.assertEqual([x[2] for x in guardado["lineas"][1]], [1, 1])
            navegador.close()
