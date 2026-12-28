import unittest

import numpy as np
from soporte import recta
from comun import FILAS
from geometria import proyectar, proyectar_detallado, tapadas, ocultacion_control


def obstaculo(d=8, lado=0, ancho=1):
    return dict(
        matriz=[1, 0, 0, -lado, 0, 1, 0, 1.262, 0, 0, 1, d],
        cajas=[[-ancho, .20, -1.5, ancho, 1.60, 1.5]],
    )


class Trafico(unittest.TestCase):
    def test_ocultacion_con_filas_continuas(self):
        m = recta()
        _, c = proyectar(m)
        m["obstaculos"] = [obstaculo()]
        t = ocultacion_control(m, c)
        np.testing.assert_array_equal(t[1], [False, True, True, True])
        np.testing.assert_array_equal(t[2], t[1])
        c[1, 1] = np.nan
        self.assertFalse(ocultacion_control(m, c)[1,1])

    def test_solo_al_entrenar_se_deja_de_exigir_lo_que_no_se_ve(self):
        m = recta()
        a, c = proyectar(m)
        m["obstaculos"] = [obstaculo()]
        y, puntos, tapa = proyectar_detallado(m)
        self.assertTrue(tapa[1:3, FILAS == 210].all())
        self.assertFalse(tapa[:, FILAS >= 240].any())
        self.assertFalse(tapa[:, FILAS < 180].any())
        self.assertFalse(tapa[[0, 3], FILAS == 210].any())
        np.testing.assert_array_equal(y, a)
        np.testing.assert_array_equal(puntos, c)
        b, d = proyectar(m, ocultar=True)
        np.testing.assert_array_equal(d, c)
        np.testing.assert_array_equal(b[~tapa], a[~tapa])
        np.testing.assert_array_equal(b[tapa, 1], 0)
        np.testing.assert_array_equal(b[tapa, 0], a[tapa, 0])
        np.testing.assert_array_equal(b[tapa, 2], a[tapa, 2])

    def test_vehiculo_en_otro_carril_y_detras_de_la_camara(self):
        m = recta()
        m["obstaculos"] = [obstaculo(-10), obstaculo(200), obstaculo(8, 24)]
        self.assertFalse(proyectar_detallado(m)[2].any())
        m["obstaculos"].append(obstaculo(lado=-1))
        tapa = proyectar_detallado(m)[2]
        self.assertTrue(tapa[1].any())
        self.assertFalse(tapa[2:].any())

    def test_rayos_paralelos_y_caja_girada(self):
        m = recta()
        y, _ = proyectar(m)
        y[:] = [320, 1, 0]
        z = np.full(y.shape[:2], 15.)
        m["obstaculos"] = [obstaculo(lado=.7)]
        self.assertTrue(tapadas(m, y, z)[:, FILAS == 180].all())
        m["obstaculos"] = [obstaculo(lado=1.2)]
        self.assertFalse(tapadas(m, y, z).any())
        m["obstaculos"][0]["matriz"] = [
            0, 0, -1, -8, 0, 1, 0, 1.262, 1, 0, 0, -1.2
        ]
        self.assertTrue(tapadas(m, y, z)[:, FILAS == 180].all())
        self.assertFalse(tapadas(m, y, z * .4).any())

    def test_interpolacion_inversa_en_profundidad(self):
        # En y=240 la profundidad correcta es 9,86 m. Interpolar z en
        # pantalla de forma lineal daría 11,21 m y taparía la marca.
        m = recta()
        m["obstaculos"] = [dict(
            matriz=[1, 0, 0, 0, 0, 1, 0, 1.262, 0, 0, 1, 10.5],
            cajas=[[-3, -.25, -.1, 3, 1.5, .1]]
        )]
        tapa = proyectar_detallado(m)[2]
        self.assertFalse(tapa[:, FILAS == 240].any())
        self.assertTrue(tapa[1:3, FILAS == 235].all())
