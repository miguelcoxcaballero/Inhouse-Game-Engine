"""Cortes y reintentos sin GPU, red externa, vídeo, ni datos del usuario."""

import sys
from unittest.mock import Mock, call, patch

import torch

from soporte import CasoTemporal
import ajustar
import autoetiquetas
import entrenar
import evaluar
import video
from comun import guardar, leer


class Reanudacion(CasoTemporal):
    def test_pesos_incompatibles_no_modifican_la_red(self):
        red = torch.nn.Linear(3, 5)
        copia = {k: v.clone() for k, v in red.state_dict().items()}
        for rotos in (
            None,
            {"weight": torch.zeros(5, 3)},
            {"weight": torch.zeros(5, 3), "bias": torch.zeros(4)},
            {"weight": torch.zeros(5, 3), "bias": None},
        ):
            with self.subTest(pesos=rotos), self.assertRaisesRegex(SystemExit, "CARRIL_SALIDAS"):
                ajustar.cargar_pesos(red, rotos, "viejo.pt")
            for k, v in red.state_dict().items():
                torch.testing.assert_close(v, copia[k], rtol=0, atol=0)
        otros = torch.nn.Linear(3, 5).state_dict()
        ajustar.cargar_pesos(red, otros, "compatible.pt")
        for k, v in red.state_dict().items():
            torch.testing.assert_close(v, otros[k], rtol=0, atol=0)

    def setUp(self):
        self.aislar(entrenar, evaluar, ajustar, video)
        self.destino = self.salidas / "modelo.onnx"
        with patch.object(sys, "argv", ["entrenar.py", "--destino", str(self.destino)]):
            self.a = entrenar.argumentos()

    def test_comprueba_version_y_los_dos_proveedores_del_banco(self):
        dist = self.a.dist
        dist.mkdir(parents=True)
        for nombre in ["wasm", "webgpu"]:
            (dist / f"ort.{nombre}.min.mjs").touch()
        guardar(dist.parent / "package.json", dict(version="1.26.0"))
        with self.assertRaises(SystemExit):
            entrenar.comprobar(self.a)
        guardar(dist.parent / "package.json", dict(version="1.27.0"))
        entrenar.comprobar(self.a)
        (dist / "ort.webgpu.min.mjs").unlink()
        with self.assertRaises(SystemExit):
            entrenar.comprobar(self.a)

    def test_solo_publica_la_ultima_ronda_completa(self):
        self.destino.write_bytes(b"anterior")
        render = Mock()

        def simular(ronda, destino, **kwargs):
            destino.write_bytes(bytes([ronda]))

        with patch.dict(sys.modules, {"simulador": render}), patch.object(
            ajustar, "ajustar", side_effect=simular
        ) as ajuste, patch.object(autoetiquetas, "etiquetar") as etiquetas:
            etiquetas.side_effect = [None, KeyboardInterrupt]
            with self.assertRaises(KeyboardInterrupt):
                entrenar.entrenar(self.a, True)
            render.capturar.assert_called_once_with(20000, 600, "gl", False)
            self.assertEqual(self.destino.read_bytes(), b"anterior")
            etiquetas.reset_mock(side_effect=True)
            ajuste.reset_mock()
            entrenar.entrenar(self.a, True)
            self.assertEqual([x.kwargs["ronda"] for x in ajuste.call_args_list], [0, 1, 2])
            self.assertEqual(etiquetas.call_args_list, [
                call(1, self.salidas / "ronda-0.onnx"), call(2, self.salidas / "ronda-1.onnx")
            ])
            self.assertEqual(self.destino.read_bytes(), bytes([2]))

    def test_solo_evalua_el_video_con_las_300_correcciones_validas(self):
        self.destino.write_bytes(b"ficticio")
        ids = video.prueba(540000)
        guardar(self.datos / "video.json", dict(total=540000, prueba=ids, fps=30))
        m = dict(lineas=[[], [], [], []], horizonte=None, sinCarril=True, etiquetas=[])
        banco = Mock()
        banco.medir.return_value = []
        with patch.dict(sys.modules, {"banco": banco}), patch.object(
            evaluar, "evaluar", return_value={}
        ) as medir:
            for i, n in enumerate(ids, 1):
                f = self.datos / "reserva" / f"{n:08}.json"
                guardar(f, m)
                f.with_suffix(".jpg").touch()
                if i in (299, 300):
                    medir.reset_mock()
                    entrenar.medir(self.a, True)
                    informe = leer(self.salidas / "informe.json")
                    self.assertEqual(informe["correcciones"], i)
                    self.assertEqual("video" in informe, i == 300)
                    self.assertEqual(medir.call_count, 1 if i == 299 else 2)

    def test_recupera_optimizador_y_plan_de_aprendizaje(self):
        # Dos parámetros, tres épocas y ningún acceso a los conjuntos reales.
        pares = [(torch.tensor([x]), torch.tensor([x / 510]), torch.tensor(1.0))
                 for x in (10, 120, 200, 250)]

        def vistas(muestras, epoca):
            if epoca == 1:
                raise KeyboardInterrupt
            return pares

        def entreno():
            ajustar.ajustar(epocas=3, lote=2, trabajadores=0, cpu=True, destino=self.destino)

        def estado():
            return torch.load(ajustar.SALIDAS / "ronda-0.pt", weights_only=True)

        with patch.object(ajustar, "Red", lambda: torch.nn.Linear(1, 1)), patch.object(
            ajustar, "catalogo", return_value=(pares, "datos")
        ) as catalogo, patch.object(
            ajustar, "perdida", lambda red, x, y, peso: ((red(x) - y) ** 2).mean()
        ), patch.object(ajustar, "exportar") as exportar, patch.object(
            ajustar, "Vistas", side_effect=vistas
        ) as datos:
            with self.assertRaises(KeyboardInterrupt):
                entreno()
            self.assertEqual(estado()["hechas"], 1)
            exportar.assert_not_called()
            catalogo.return_value = (pares, "distintos")
            with self.assertRaises(SystemExit):
                entreno()
            catalogo.return_value = (pares, "datos")
            datos.side_effect = lambda muestras, epoca: muestras
            datos.reset_mock()
            entreno()
            self.assertEqual([c.args[1] for c in datos.call_args_list], [1, 2])
            reanudado = estado()
            with patch.object(ajustar, "SALIDAS", self.salidas / "seguido"):
                entreno()
                seguido = estado()
            self.assertEqual(reanudado["hechas"], 3)
            self.assertEqual(reanudado["curva"], seguido["curva"])
            for nombre, pesos in seguido["red"].items():
                torch.testing.assert_close(reanudado["red"][nombre], pesos, rtol=0, atol=0)
