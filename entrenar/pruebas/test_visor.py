"""El visor solo expone el modelo, su código, ORT y las imágenes de ejemplo."""

import json
from http.client import HTTPConnection
from threading import Thread
from pathlib import Path
import subprocess
import sys
from soporte import CasoTemporal
import visor


class Visor(CasoTemporal):
    def setUp(self):
        self.aislar(visor)
        self.modelo = self.salidas / "ensayo.onnx"
        self.dist = self.datos / "ort"

    def test_arranca_sin_instalar_las_bibliotecas_de_entrenamiento(self):
        f = Path(visor.__file__)
        r = subprocess.run(
            [sys.executable, "-S", str(f), "--help"],
            capture_output=True, check=True, timeout=15,
        )
        self.assertIn(b"--destino", r.stdout)
        with self.assertRaises(FileNotFoundError):
            visor.catalogo(self.modelo, self.dist)

    def test_sin_ort_local_usa_los_modulos_del_simulador(self):
        self.modelo.write_bytes(b"modelo")
        archivos, info = visor.catalogo(self.modelo, self.dist)
        self.assertEqual(json.loads(info), {"local": False, "ejemplos": []})
        self.assertIn("/lib/ort/ort.wasm.min.mjs", archivos)
        self.assertNotIn("/ort-local/ort.webgpu.min.mjs", archivos)

    def test_solo_muestras_del_simulador_y_archivos_autorizados(self):
        self.modelo.write_bytes(b"modelo")
        self.dist.mkdir()
        for nombre in ["ort.wasm.min.mjs", "ort.webgpu.min.mjs", "ort.map", "otro.wasm"]:
            (self.dist / nombre).write_bytes(b"web")
        for grupo, sem in [("entreno", "7"), ("prueba", "127")]:
            d = self.datos / "sim" / grupo / sem
            d.mkdir(parents=True)
            (d / "00000.jpg").write_bytes(b"foto")
            (d / "00000.json").write_bytes(b"etiquetas")
        (self.datos / "video.mp4").write_bytes(b"privado")
        s = self.enterContext(visor.servidor(self.modelo, self.dist))
        hilo = Thread(target=s.serve_forever, kwargs=dict(poll_interval=.02))
        hilo.start()
        self.addCleanup(hilo.join)
        self.addCleanup(s.shutdown)

        def pedir(url, estado=200, **cabeceras):
            c = HTTPConnection("127.0.0.1", s.server_port, timeout=4)
            try:
                c.request("GET", url, headers=cabeceras)
                r = c.getresponse()
                self.assertEqual(r.status, estado, url)
                return r.read()
            finally:
                c.close()

        info = json.loads(pedir("/entrenar/visor.json"))
        self.assertTrue(info["local"])
        self.assertEqual(len(info["ejemplos"]), 1)
        self.assertEqual(pedir(info["ejemplos"][0]["url"]), b"foto")
        self.assertEqual(pedir("/recursos/modelos/carril.onnx"), b"modelo")
        self.assertIn(b"visor.js", pedir("/entrenar/visor.html?local"))
        for ruta in ["/", "/ejemplos/127-0.jpg", "/ejemplos/7-0.json",
                     "/entrenar/datos/video.mp4", "/ort-local/ort.map", "/ort-local/otro.wasm"]:
            pedir(ruta, 404)
        pedir("/entrenar/visor.json", 403, Origin="https://otro.example")
        pedir("/entrenar/visor.json", 403, Host="otro.example")
