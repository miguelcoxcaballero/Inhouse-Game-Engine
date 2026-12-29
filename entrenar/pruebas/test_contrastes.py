import hashlib

import cv2
import numpy as np

from soporte import CasoTemporal, recta
from comun import ENTRENO, DESARROLLO, PRUEBA, leer, guardar
import contrastes as co


class Contrastes(CasoTemporal):
    def setUp(self):
        self.aislar(co)
        self.semilla, self.hora = co.TANDAS[0]
        self.f = co.directorio(self.semilla) / "000.json"
        self.f.parent.mkdir(parents=True)
        self.m = dict(
            recta(), semilla=self.semilla, hora=self.hora, carril=1, via="A",
            trafico=False, version=5, sentido=1, indice=32, obstaculos=[], refuerzo=False,
            fotos={},
        )
        for i, nombre in enumerate(co.VARIANTES):
            b = cv2.imencode(".jpg", np.full((360, 640, 3), 20 + i * 40, np.uint8))[1].tobytes()
            self.f.with_name(f"000-{nombre}.jpg").write_bytes(b)
            self.m["fotos"][nombre] = hashlib.sha256(b).hexdigest()
        self.registrar()

    def registrar(self):
        guardar(self.f, dict(self.m, firma=co.firma(self.m)))

    def test_sin_semillas_compartidas(self):
        usadas = {s for s, _ in co.TANDAS}
        self.assertEqual(len(usadas), len(co.TANDAS))
        self.assertTrue(usadas.isdisjoint(ENTRENO + DESARROLLO + PRUEBA))

    def test_todas_las_vistas_deben_ser_distintas(self):
        vistas = set()
        self.assertEqual(co.comprobar(self.f, self.semilla, self.hora, vistas), self.m)
        self.assertEqual(len(vistas), 4)
        with self.assertRaisesRegex(ValueError, "repetido"):
            co.comprobar(self.f, self.semilla, self.hora, vistas)
        # Los datos EXIF o un comentario no deben convertir una copia en vista nueva.
        b = self.f.with_name("000-tunel.jpg").read_bytes()
        b = b[:2] + bytes.fromhex("fffe 0005 616263") + b[2:]
        self.f.with_name("000-obras.jpg").write_bytes(b)
        self.m["fotos"]["obras"] = hashlib.sha256(b).hexdigest()
        self.registrar()
        with self.assertRaisesRegex(ValueError, "repetido"):
            co.comprobar(self.f, self.semilla, self.hora)

    def test_rechaza_cambios_de_camara_y_referencia(self):
        dato = leer(self.f)
        dato["altura"] += 0.1
        guardar(self.f, dato)
        with self.assertRaisesRegex(ValueError, "alterado"):
            co.comprobar(self.f, self.semilla, self.hora)
        for campo, valor in (("carril", 2), ("semilla", 101), ("via", "C"),
                             ("trafico", True), ("refuerzo", True), ("f", 0)):
            base = self.m[campo]
            self.m[campo] = valor
            self.registrar()
            with self.subTest(campo=campo), self.assertRaises(ValueError):
                co.comprobar(self.f, self.semilla, self.hora)
            self.m[campo] = base

    def test_rechaza_truncado(self):
        self.f.with_name("000-salida.jpg").write_bytes(b"")
        with self.assertRaisesRegex(ValueError, "dañado"):
            co.comprobar(self.f, self.semilla, self.hora)

    def test_sentido_de_los_fallos_de_salida(self):
        # 6 píxeles a 15 m y f=450 equivalen justo a 20 cm.
        salida = np.zeros((4, 36, 6), dtype=np.float32)
        salida[:, :, 1] = 1
        salida[1:3, :, 0] = np.array([[194], [406]])
        control = np.full((4, 4, 2), np.nan, dtype=np.float32)
        control[1:3, co.DISTANCIAS.index(15)] = [[200, 200], [400, 200]]
        ref = dict(control=control, f=450)
        par = co.desplazamientos(salida, ref)
        self.assertEqual(par, [[-.2], [.2]])
        control[1:3, co.DISTANCIAS.index(15), 1] = 201
        np.testing.assert_allclose(co.desplazamientos(salida, ref), par, atol=.000002)
        salida[1, :, 1] = 0
        control[2, :, :] = np.nan
        otro = co.desplazamientos(salida, ref)
        self.assertEqual(otro, [[], None])
        informe = co.sesgo([par, otro, [[.19], [-.19]]])
        self.assertEqual(informe["izquierda"], dict(
            sin_referencia=0, omitidas=1, dentro=1, hacia_izquierda=1, hacia_derecha=0, mediana_m=-.005))
        self.assertEqual(informe["derecha"], dict(
            sin_referencia=1, omitidas=0, dentro=1, hacia_izquierda=0, hacia_derecha=1, mediana_m=.005))
        self.assertIsNone(co.sesgo([otro])["derecha"]["mediana_m"])

    def test_mismos_aciertos_totales_pueden_ocultar_perdidas(self):
        si = {15: [[1, .1], [1, .1]]}
        no = {15: [[], [3, .2]]}
        falta = {15: [None, []]}
        def par(a, b):
            return {"control": {"red": a}, "obras": {"red": b}}
        datos = [par(si, si), par(no, no), par(si, no), par(no, si), par(falta, falta)]
        self.assertEqual(co.transiciones(datos, "obras", "red"), {
            "ambas": 1, "ninguna": 1, "ganadas": 1, "perdidas": 1, "sin_referencia": 1,
        })
        with self.assertRaisesRegex(ValueError, "referencia"):
            co.transiciones([par(si, falta)], "obras", "red")
