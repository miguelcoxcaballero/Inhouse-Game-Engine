"""Calzada de prueba con dos franjas reales, una discontinua y otra continua."""
import cv2
import numpy as np
from unittest.mock import patch
from soporte import CasoTemporal, recta
from geometria import proyectar
from firme import ASFALTO, PINTURA, ORIGEN, envejecer
import lote


class Firmes(CasoTemporal):
    def setUp(self):
        self.bgr = np.full((180, 320, 3), 91, np.uint8)
        self.bgr[:90] = [190, 130, 89]
        for k in (-1, 1):
            for y in range(90, 180):
                if k == -1 and 123 <= y < 145:
                    continue
                x = int(160+k*1.75*(y-90)/1.262)
                ancho = max(1, round((y-90)*.057))
                self.bgr[y, x-ancho:x+ancho+1] = 209
        self.y = proyectar(recta())[0]

    def test_solo_cambia_imagen_de_carretera(self):
        ref = self.y.copy()
        previo = self.bgr.copy()
        for grupo, opciones in (("asfalto", ASFALTO), ("pintura", PINTURA)):
            for estilo in opciones:
                with self.subTest(estilo=estilo):
                    def aplicar():
                        return envejecer(self.bgr, self.y, np.random.default_rng(349), **{grupo: estilo})

                    resultado = aplicar()
                    np.testing.assert_array_equal(resultado, aplicar())
                    self.assertGreater(np.count_nonzero(resultado != previo), 60)
                    np.testing.assert_array_equal(resultado[:ORIGEN], previo[:ORIGEN])
                    np.testing.assert_array_equal(self.bgr, previo)
                    np.testing.assert_array_equal(self.y, ref)
                    if grupo == "pintura":
                        np.testing.assert_array_equal(resultado[124:142, 30:142], previo[124:142, 30:142])

    def test_descarta_una_calzada_sin_las_dos_referencias(self):
        self.y[2].fill(0)
        img = envejecer(self.bgr, self.y, np.random.default_rng(0), "sucia", "parche")
        np.testing.assert_array_equal(img, self.bgr)

    def test_sin_efectos_en_autoetiquetas_de_video(self):
        datos = [(None, self.y, .68)]
        with patch.object(lote, "imagen", return_value=self.bgr), patch.object(lote, "envejecer") as fn:
            for n in range(10):
                lote.Vistas(datos, n)[0]
            fn.assert_not_called()

    def test_reanudar_conserva_la_imagen_y_la_geometria(self):
        original = self.y.copy()
        with patch.object(lote, "imagen", side_effect=lambda *a: self.bgr.copy()):
            for n in (0, 3, 11):
                a, b = [lote.Vistas([(None, self.y, 1.0)], n)[0] for _ in range(2)]
                np.testing.assert_array_equal(a[0], b[0])
                np.testing.assert_array_equal(a[1], b[1])
                np.testing.assert_array_equal(self.y, original)

    def test_rechaza_parametros_desconocidos(self):
        with self.assertRaises(ValueError):
            envejecer(self.bgr, self.y, np.random.default_rng(), pintura="inventada")
        with self.assertRaises(ValueError):
            envejecer(self.bgr, self.y, np.random.default_rng(), asfalto="inventado")
        with self.assertRaises(ValueError):
            envejecer(cv2.resize(self.bgr, (640, 360)), self.y, np.random.default_rng())
