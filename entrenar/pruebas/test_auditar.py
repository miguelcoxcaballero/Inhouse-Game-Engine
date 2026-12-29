"""La comprobación de la cámara no mezcla desarrollo, entrenamiento y prueba."""
from unittest.mock import patch

import cv2
import numpy as np
from soporte import CasoTemporal, recta
import auditar
from comun import guardar


class Auditoria(CasoTemporal):
    def setUp(self):
        self.aislar(auditar)

    def foto(self, nombre, semilla, color=100, **cambios):
        ruta = self.datos / "sim" / nombre / str(semilla) / "00000.json"
        m = dict(recta(), indice=0, semilla=semilla, hora="mediodia", via="V", version=5)
        m.update(cambios)
        guardar(ruta, m)
        img = np.full((360, 640, 3), color, np.uint8)
        ruta.with_suffix(".jpg").write_bytes(cv2.imencode(".jpg", img)[1].tobytes())
        return ruta

    def test_solo_entreno_no_abre_otras_carpetas(self):
        self.foto("entreno", auditar.ENTRENO[0], refuerzo=True)
        otra = self.foto("prueba", auditar.PRUEBA[0])
        otra.write_text("datos reservados")
        r = auditar.auditar(1, 0)
        self.assertEqual(list(r), ["entreno"])
        self.assertEqual(r["entreno"]["escenas"]["refuerzo"], 1)

    def test_no_basta_con_separar_las_semillas(self):
        self.foto("entreno", auditar.ENTRENO[0])
        self.foto("prueba", auditar.PRUEBA[0])
        self.assertEqual(auditar.auditar(1, 1)["prueba"]["coinciden_con_entreno"], 1)
        self.foto("prueba", auditar.PRUEBA[0], color=40)
        self.assertEqual(auditar.auditar(1, 1)["prueba"]["coinciden_con_entreno"], 0)
        with patch.object(auditar, "PRUEBA", auditar.ENTRENO):
            with self.assertRaisesRegex(ValueError, "semilla"):
                auditar.auditar(1, 1)

    def test_rechaza_pares_rotos_y_refuerzo_fuera_de_entreno(self):
        with self.assertRaisesRegex(ValueError, "Faltan"):
            auditar.auditar(1, 0)
        f = self.foto("entreno", auditar.ENTRENO[0])
        f.with_suffix(".jpg").write_bytes(b"foto truncada")
        with self.assertRaisesRegex(ValueError, "incompleto"):
            auditar.auditar(1, 0)
        self.foto("entreno", auditar.ENTRENO[0])
        self.foto("prueba", auditar.PRUEBA[0], refuerzo=True)
        with self.assertRaisesRegex(ValueError, "Refuerzo"):
            auditar.auditar(1, 1)
