import unittest
from unittest.mock import Mock

import numpy as np

from soporte import marcas, recta
from comun import DISTANCIAS, FILAS
from geometria import a_filas, proyectar
from lote import variar
from video import ajustar_camara


class Proyeccion(unittest.TestCase):
    def test_perspectiva_en_filas_y_a_distancia_fija(self):
        for f, h in [(469, 1.262), (428, 1.51)]:
            y, puntos = proyectar(recta(f, h))
            self.assertEqual(y.shape, (4, 36, 3))
            self.assertEqual(puntos.shape, (4, 4, 2))
            for l, lateral in enumerate((-5.25, -1.75, 1.75, 5.25)):
                x = 320 + lateral * (FILAS - 180) / h
                ok = (FILAS > 180 + f * h / 150) & (x >= 0) & (x < 640)
                np.testing.assert_array_equal(y[l, :, 1], ok)
                np.testing.assert_allclose(y[l, ok, 0], x[ok], atol=0.0001)
                np.testing.assert_array_equal(y[l, ok, 2], l)
                for i, d in enumerate(DISTANCIAS):
                    esperado = [320 + f * lateral / d, 180 + f * h / d]
                    np.testing.assert_allclose(puntos[l, i], esperado, atol=0.0001)

    def test_huecos_cambios_de_rasante_y_cebras(self):
        a = [111, 240, 8, 2, 0, 0]
        b = [121, 190, 18, 2, 1, 1]
        m = dict(lineas=[[a, b], [a, b[:-1] + [4]], [b, a[:-1] + [2]], []])
        y, puntos = proyectar(m)
        np.testing.assert_array_equal(y[1:], 0)
        self.assertTrue(np.isnan(puntos[1:]).all())
        np.testing.assert_array_equal(y[0, FILAS == 230], [[113, 1, 2]])
        np.testing.assert_array_equal(y[0, FILAS == 200], [[119, 1, 3]])

    def test_interpolacion_manual_sin_extrapolar(self):
        y = a_filas([[510, 310, 2], [390, 190, 1]])
        np.testing.assert_array_equal(y[FILAS == 200], [[400, 1, 1]])
        np.testing.assert_array_equal(y[FILAS == 300], [[500, 1, 2]])
        np.testing.assert_array_equal(y[(FILAS < 190) | (FILAS > 310)], 0)
        np.testing.assert_array_equal(a_filas([[320, 220, 0]]), 0)

    def test_incorporacion_no_crea_una_diagonal_entre_dos_marcas(self):
        linea = [[80, 320, 5, 0, 0, 0, 0], [120, 280, 8, 0, 0, 1, 0],
                 [260, 240, 13, 1, 0, 2, 1], [290, 200, 30, 1, 0, 3, 1]]
        y, puntos = proyectar(dict(lineas=[[], linea, [], []]))
        for fila in [245, 260, 275]:
            self.assertEqual(y[1, FILAS == fila, 1].item(), 0)
        for fila in [205, 230, 290, 310]:
            self.assertEqual(y[1, FILAS == fila, 1].item(), 1)
        self.assertTrue(np.isnan(puntos[1, DISTANCIAS.index(10)]).all())
        self.assertTrue(np.isfinite(puntos[1, DISTANCIAS.index(15)]).all())

    def test_punto_de_fuga(self):
        np.testing.assert_allclose(
            ajustar_camara((-1.25, 545), (1.25, 95)), (180, 1.4, 320)
        )
        self.assertIsNone(ajustar_camara((1, 5), (1, 100)))

    def test_espejo_y_cizalla_transforman_imagen_y_marcas(self):
        bgr = np.zeros((180, 320, 3), np.uint8)
        bgr[90, 90] = 255
        rng = Mock()
        rng.random.side_effect = [0, 0, 1, 1, 1, 1, 1]
        rng.uniform.side_effect = [0.1, 12]
        foto, y = variar(bgr, marcas(), rng)
        np.testing.assert_array_equal(foto[90, 319 - 90 + 6], [255, 255, 255])
        np.testing.assert_array_equal(y[:, :, 2], marcas()[::-1, :, 2])
        x = 639 - marcas()[::-1, :, 0] + 12 + 0.1 * (FILAS - 180)
        np.testing.assert_allclose(y[:, :, 0], x)

    def test_espejo_recorta_posiciones_subpixel_fuera_del_sensor(self):
        y = marcas()
        y[3, :, 0] = 639.75
        rng = Mock()
        rng.random.side_effect = [0, 1, 1, 1, 1, 1, 1]
        _, nuevo = variar(np.zeros((180, 320, 3), np.uint8), y, rng)
        np.testing.assert_array_equal(nuevo[0, :, 1], 0)
        np.testing.assert_array_equal(nuevo[1:, :, 1], 1)
