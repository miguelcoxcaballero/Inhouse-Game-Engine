import unittest
from unittest.mock import patch

import numpy as np

from soporte import recta
from geometria import proyectar
from calzada import senalizar
from parabrisas import parabrisas
import lote


class Camara(unittest.TestCase):
    def setUp(self):
        self.bgr = np.full((180, 320, 3), 101, np.uint8)
        self.y, _ = proyectar(recta())

    def test_cristal_es_reproducible_y_solo_se_ocultan_filas_opacas(self):
        original = self.y.copy()
        for capo, agua, escoba in [(True, False, False), (False, True, False),
                                   (True, True, True), (False, True, True)]:
            (foto, y), (otra, z) = [
                parabrisas(self.bgr, self.y, np.random.default_rng(515), capo, agua, escoba)
                for _ in range(2)
            ]
            self.assertTrue(np.any(foto != self.bgr))
            np.testing.assert_array_equal(foto, otra)
            np.testing.assert_array_equal(y, z)
            np.testing.assert_array_equal(y[:, :, ::2], original[:, :, ::2])
            self.assertTrue((y[:, :, 1] <= original[:, :, 1]).all())
            if not capo and not escoba:
                np.testing.assert_array_equal(y, original)
            else:
                self.assertLess(y[:, :, 1].sum(), original[:, :, 1].sum())
        np.testing.assert_array_equal(self.y, original)
        np.testing.assert_array_equal(self.bgr, 101)

    def test_calzada_no_cambia_geometria_ni_pinta_en_el_cielo(self):
        original = self.y.copy()
        for estilo in ("recta", "giro", "isleta"):
            foto = senalizar(self.bgr, self.y, 469., np.random.default_rng(515), estilo)
            self.assertTrue(np.any(foto != self.bgr))
            np.testing.assert_array_equal(foto[:90], self.bgr[:90])
            np.testing.assert_array_equal(original, self.y)
        np.testing.assert_array_equal(self.bgr, 101)
        # Focal 0 representa una fotografía que no admite pintura.
        self.assertIs(senalizar(self.bgr, self.y, 0., np.random.default_rng()), self.bgr)
        self.y[1].fill(0)
        self.assertIs(senalizar(self.bgr, self.y, 469., np.random.default_rng()), self.bgr)

    def test_reserva_sin_aumentos_especificos_del_simulador(self):
        with patch.object(lote, "imagen", return_value=self.bgr), patch.object(
            lote, "senalizar"
        ) as marca, patch.object(lote, "parabrisas") as cristal:
            for n in range(20):
                lote.Vistas([(None, self.y, .6, 0.)], n)[0]
            marca.assert_not_called()
            cristal.assert_not_called()
