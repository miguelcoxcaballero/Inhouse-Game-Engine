"""Contrato de salida y supervisión de las marcas visibles, sin usar datos de prueba."""

from pathlib import Path
import tempfile

import numpy as np
import onnx
import onnxruntime as ort
import torch

from soporte import CasoTemporal
from ajustar import exportar
from modelo import Red, perdida


class Modelo(CasoTemporal):
    def setUp(self):
        self.enterContext(torch.random.fork_rng(devices=[]))
        torch.manual_seed(733)
        self.red = Red().eval()
        self.rgb = torch.rand(2, 3, 180, 320)

    def test_solo_recibe_rgb_y_entrega_las_cuatro_lineas(self):
        self.assertLess(sum(p.numel() for p in self.red.parameters()), 3_000_000)
        with torch.inference_mode():
            datos = self.red(self.rgb)
            self.assertEqual(tuple(datos.shape), (2, 4, 36, 6))
            self.assertTrue(torch.isfinite(datos).all())
            self.assertTrue(((datos[..., 0] >= 0) & (datos[..., 0] <= 639)).all())
            self.assertTrue(((datos[..., 1:] >= 0) & (datos[..., 1:] <= 1)).all())
            torch.testing.assert_close(datos[..., 2:].sum(-1), torch.ones(2, 4, 36))
            # Enmascarar solo el cielo no puede alterar los límites estimados.
            otro = self.rgb.clone()
            otro[:, :, :68] = 0
            torch.testing.assert_close(self.red(otro), datos, atol=0, rtol=0)

    def test_marca_ausente_no_ajusta_ni_posicion_ni_tipo(self):
        etiquetas = torch.zeros(2, 4, 36, 3)
        etiquetas[:, 1, 8:16, :] = torch.tensor([180, 1, 2])
        pesos = torch.tensor([1.0, 0.62])
        cambio = etiquetas.clone()
        cambio[:, 1, 4:8, 0] = 541
        cambio[:, 1, 4:8, 2] = 3
        a = perdida(self.red, self.rgb, etiquetas, pesos)
        b = perdida(self.red, self.rgb, cambio, pesos)
        torch.testing.assert_close(a, b, atol=0, rtol=0)
        a.backward()
        for nombre, p in self.red.named_parameters():
            with self.subTest(parametro=nombre):
                self.assertIsNotNone(p.grad)
                self.assertTrue(torch.isfinite(p.grad).all())

    def test_sin_etiquetas_de_video_no_se_aprende_ausencia(self):
        # El vídeo autoetiquetado emplea pesos < 1. Sus zonas sin evidencia
        # no son negativos de entrenamiento. En el simulador sí lo son.
        vacias = torch.zeros(2, 4, 36, 3)
        with torch.no_grad():
            video = perdida(self.red, self.rgb, vacias, torch.full((2,), 0.6))
            simulador = perdida(self.red, self.rgb, vacias, torch.ones(2))
        self.assertEqual(video.item(), 0)
        self.assertGreater(simulador.item(), 0)

    def test_onnx_estandar_con_otra_imagen(self):
        with tempfile.TemporaryDirectory() as d:
            ruta = Path(d) / "carril.onnx"
            exportar(self.red, ruta)
            modelo = onnx.load(ruta)
            self.assertEqual([(i.domain, i.version) for i in modelo.opset_import], [("", 17)])
            self.assertEqual([x.name for x in modelo.graph.input], ["imagen"])
            self.assertEqual([x.name for x in modelo.graph.output], ["lineas"])
            opciones = ort.SessionOptions()
            opciones.intra_op_num_threads = 1
            sesion = ort.InferenceSession(
                str(ruta), sess_options=opciones, providers=["CPUExecutionProvider"]
            )
            ejemplo = self.rgb[:1]
            y = sesion.run(None, {"imagen": ejemplo.numpy()})[0]
            del sesion
            with torch.no_grad():
                esperado = self.red(ejemplo).numpy()
            np.testing.assert_allclose(y, esperado, atol=2e-4, rtol=1e-5)
