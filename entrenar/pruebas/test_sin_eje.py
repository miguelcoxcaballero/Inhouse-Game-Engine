import unittest
from unittest.mock import patch

import numpy as np
from soporte import marcas
from sin_eje import quitar_eje, eje_de_dos_sentidos
from lote import Vistas


def carretera(tipo=1):
    y = marcas()
    y[0, :, 0] = 100
    y[1, :, 0] = 320
    y[2, :, 0] = 540
    y[2, :, 2] = 0
    y[1, :, 2] = tipo
    y[3] = 0
    bgr = np.full((180, 320, 3), 62, dtype=np.uint8)
    for x in (50, 270):
        bgr[84:, x - 3:x + 4] = 232
    bgr[84:, 157:164] = 228
    if tipo == 2:
        bgr[84:, 159:162] = 62
    return bgr, y


class CarreterasSinEje(unittest.TestCase):
    def test_respeta_ambos_bordes_y_el_ejemplo_de_entrada(self):
        for tipo in [1, 2]:
            with self.subTest(tipo=tipo):
                img, y = carretera(tipo)
                antes = img.copy(), y.copy()
                copia, etiquetas = quitar_eje(img, y)
                np.testing.assert_array_equal(img, antes[0])
                np.testing.assert_array_equal(y, antes[1])
                np.testing.assert_array_equal(etiquetas[[0, 2, 3]], y[[0, 2, 3]])
                self.assertFalse(etiquetas[1].any())
                self.assertTrue((copia[84:, 157:164] == 62).all())
                np.testing.assert_array_equal(copia[:, :145], img[:, :145])
                np.testing.assert_array_equal(copia[:, 175:], img[:, 175:])
                np.testing.assert_array_equal(copia[:84], img[:84])

    def test_no_borra_continuas_ni_tramos_de_geometria_ambigua(self):
        for caso in ("continua", "extra", "estrecha", "salto", "pocas", "otro carril"):
            img, y = carretera()
            if caso == "continua":
                y[1, :, 2] = 0
            elif caso == "extra":
                y[3, 10, 1] = 1
            elif caso == "estrecha":
                y[2, :, 0] = 330
            elif caso == "salto":
                y[1, 20, 1] = 0
            elif caso == "pocas":
                y[1, 8:, 1] = 0
            else:
                y[2, :, 2] = 1
            self.assertIsNone(quitar_eje(img, y), caso)

    def test_solo_muestras_sinteticas_aptas(self):
        # Cargar marca la vista con focal cero si hay coches o pasos peatonales.
        bgr, y = carretera()
        for peso, focal, eje, esperado in (
            (.8, 460, True, False), (1., 0, True, False),
            (1., 460, False, False), (1., 460, True, True)
        ):
            with self.subTest(peso=peso, focal=focal, eje=eje):
                m = [(None, y, peso, focal, eje)]
                with patch("lote.imagen", return_value=bgr), \
                     patch("lote.quitar_eje", return_value=None) as llamada, \
                     patch("lote.parabrisas", return_value=(bgr, y)), \
                     patch("lote.senalizar", return_value=bgr), \
                     patch("lote.envejecer", return_value=bgr), \
                     patch("lote.variar", return_value=(bgr, y)):
                    for epoca in range(10):
                        Vistas(m, epoca)[0]
                    self.assertEqual(llamada.called, esperado)


# Dos calzadas pueden proyectar las mismas tres rectas y tener distinta función.
class IdentidadDeLaPintura(unittest.TestCase):
    def ejemplo(self, ids=(-1, 0, 2), **extras):
        y = [[[i * 100, 230, 15, int(i == 1), 0, 0, k]] for i, k in enumerate(ids)]
        return dict(dict(via="C", lineas=y + [[]], trafico=False, cruce=False), **extras)

    def test_solo_marca_central_y_dos_bordes(self):
        for via in ("C", "S"):
            self.assertTrue(eje_de_dos_sentidos(self.ejemplo(via=via)))
            self.assertFalse(eje_de_dos_sentidos(self.ejemplo((0, 1, 2), via=via)))
        for cambio in (dict(via="A"), dict(via="V"), dict(trafico=True), dict(cruce=True),
                       dict(obstaculos=[{}]), dict(lineas=[])):
            self.assertFalse(eje_de_dos_sentidos(self.ejemplo(**cambio)))

    def test_transicion_entre_eje_y_divisoria_y_trazas_incompletas(self):
        for lado in range(3):
            m = self.ejemplo()
            m["lineas"][lado].clear()
            self.assertFalse(eje_de_dos_sentidos(m))
            m = self.ejemplo()
            m["lineas"][lado][0].pop()
            self.assertFalse(eje_de_dos_sentidos(m))
        m = self.ejemplo()
        m["lineas"][1].append([100, 220, 20, 1, 0, 1, 1])
        self.assertFalse(eje_de_dos_sentidos(m))
        m = self.ejemplo()
        m["lineas"][0][0][4] = 1
        self.assertFalse(eje_de_dos_sentidos(m))
