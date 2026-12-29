import math
from unittest.mock import patch

import cv2
import numpy as np

from soporte import CasoTemporal, marcas, recta
import autoetiquetas
import lote
import video
from comun import DESARROLLO, ENTRENO, PRUEBA, guardar, leer


class Aislamiento(CasoTemporal):
    def setUp(self):
        self.aislar(lote, video, autoetiquetas)
        self.total, self.fps = 539999, 29.97
        self.ids = video.prueba(self.total)
        self.info = dict(total=self.total, fps=self.fps, prueba=self.ids)
        guardar(self.datos / "video.json", self.info)
        self.out = self.datos / "video-entreno"
        self.out.mkdir()

    def test_300_estratos_y_margen_inclusivo(self):
        self.assertEqual(len(set(self.ids)), 300)
        margen = math.ceil(self.fps * 2)
        for i, n in enumerate(self.ids):
            self.assertEqual(n, int((i + 0.5) * self.total / 300))
            for dx in (-margen, -1, 0, 1, margen):
                self.assertEqual(video.intervalo(n + dx, self.total, self.fps), -1)
            for dx, bloque in [(-margen - 1, i), (margen + 1, i + 1)]:
                self.assertEqual(video.intervalo(n + dx, self.total, self.fps), bloque)

    def test_descarga_solo_video_y_reutiliza_la_copia_local(self):
        archivo = self.datos / "video.mp4"
        with patch.object(video.subprocess, "run") as ejecutar:
            with self.assertRaises(FileNotFoundError):
                video.obtener(False)
            ejecutar.assert_not_called()
            with self.assertRaises(FileNotFoundError):
                video.obtener(True)
            args = ejecutar.call_args.args[0]
            self.assertIn("--no-playlist", args)
            self.assertIn("--ignore-config", args)
            self.assertEqual(args[-1], video.URL)
            self.assertTrue(all(x.startswith("bv[") for x in args[args.index("-f") + 1].split("/")))
            archivo.write_bytes(b"local")
            self.assertEqual(video.obtener(True), archivo)
            self.assertEqual(ejecutar.call_count, 1)

    def test_catalogo_rechaza_origen_incorrecto_y_separa_semillas(self):
        todas = ENTRENO + DESARROLLO + PRUEBA
        self.assertEqual(len(set(todas)), len(todas))
        for sem in (ENTRENO[0], DESARROLLO[0]):
            d = self.datos / "sim" / "entreno" / str(sem)
            guardar(d / "00000.json", dict(recta(), indice=0, semilla=sem))
            (d / "00000.jpg").touch()
        muestras, firma = lote.catalogo(0)
        self.assertEqual(len(muestras), 1)
        ruta, y, peso, focal, eje = muestras[0]
        self.assertFalse(eje)
        self.assertEqual(focal, 0)
        self.assertEqual(ruta.parent.name, str(ENTRENO[0]))
        self.assertEqual(peso, 1)
        cache, firma2 = lote.catalogo(0)
        self.assertEqual(firma2, firma)
        np.testing.assert_array_equal(cache[0][1], y)
        for sem, indice in [(DESARROLLO[0], 1), (ENTRENO[0], 2)]:
            guardar(ruta.parent / "00001.json", dict(recta(), indice=indice, semilla=sem))
            (ruta.parent / "00001.jpg").touch()
            with self.assertRaises(ValueError):
                lote.catalogo(0)

    def test_tres_marcas_iguales_con_una_funcion_vial_distinta(self):
        sem = ENTRENO[0]
        d = self.datos / "sim" / "entreno" / str(sem)
        for i, ids in enumerate(((-1, 0, 2), (0, 1, 2))):
            m = dict(recta(), indice=i, semilla=sem, via="C", trafico=False, cruce=False)
            m["lineas"][3] = []
            for j, k in enumerate(ids):
                for punto in m["lineas"][j]:
                    punto[3] = int(j == 1)
                    punto.append(k)
            guardar(d / f"{i:05}.json", m)
            (d / f"{i:05}.jpg").touch()
        for vuelta in range(2):
            with self.subTest(cache=bool(vuelta)):
                a, b = lote.catalogo(0)[0]
                np.testing.assert_array_equal(a[1], b[1])
                self.assertEqual(a[3], b[3])
                self.assertTrue(a[4])
                self.assertFalse(b[4])

    def test_no_basta_con_copiar_un_jpg_a_entreno(self):
        d = self.datos / "sim" / "entreno" / str(ENTRENO[0])
        guardar(d / "00000.json", dict(recta(), indice=0, semilla=ENTRENO[0]))
        (d / "00000.jpg").touch()
        n = self.ids[0]
        for ids in [[0], [0, 0], [n], [n - 60], [n + 60], [self.total]]:
            muestras = []
            for i in ids:
                (self.out / f"{i:08}.jpg").touch()
                muestras.append(dict(fotograma=i, etiquetas=marcas().tolist(), peso=0.45))
            guardar(self.out / "ronda-1.json", dict(self.info, muestras=muestras))
            if ids == [0]:
                lote_valido, _ = lote.catalogo(1)
                self.assertEqual([m[2] for m in lote_valido], [1, 0.45])
            else:
                with self.subTest(ids=ids), self.assertRaises(ValueError):
                    lote.catalogo(1)

    def test_seguimiento_se_corta_y_reanuda_sin_cruzar_huecos(self):
        guardar(self.datos / "camara.json", {})
        indices = self.out / "indices.json"
        with patch.object(autoetiquetas, "imagen") as abrir, patch.object(
            autoetiquetas, "proponer", return_value=marcas()
        ):
            guardar(indices, [0, 6, 12, self.ids[0]])
            with self.assertRaises(ValueError):
                autoetiquetas.etiquetar(1)
            abrir.assert_not_called()
            guardar(indices, [0, 6, 12, 72, 78, 960, 966, 972])
            self.assertEqual(autoetiquetas.etiquetar(1), 2)
            ms = leer(self.out / "ronda-1.json")["muestras"]
            self.assertEqual([m["fotograma"] for m in ms], [6, 966])
            abrir.reset_mock()
            self.assertEqual(autoetiquetas.etiquetar(1), 2)
            abrir.assert_not_called()

    def test_movimiento_incoherente_invalida_el_carril(self):
        a, b, c = marcas(), marcas(), marcas()
        c[0, :, 0] += 60
        y = autoetiquetas.temporal(a, b, c)
        np.testing.assert_array_equal(y[0], 0)
        np.testing.assert_array_equal(y[1:], b[1:])
        c[2, :, 0] += 60
        self.assertIsNone(autoetiquetas.temporal(a, b, c))


class Extraccion(CasoTemporal):
    def test_reanuda_sin_desplazar_indices_del_video(self):
        self.aislar(video)
        (self.datos / "video.mp4").touch()
        # Lector ficticio con un contador en lugar de imágenes comprimidas.
        class Captura:
            pos = 0

            def isOpened(self):
                return True

            def get(self, prop):
                return {cv2.CAP_PROP_FRAME_COUNT: 300, cv2.CAP_PROP_FPS: 10,
                        cv2.CAP_PROP_POS_FRAMES: self.pos}.get(prop, 16)

            def set(self, prop, valor):
                self.pos = valor
                return True

            def grab(self):
                self.pos += 1
                return True

            def read(self):
                self.pos += 1
                return True, self.pos - 1

            def release(self):
                pass

        def guardar_numero(ruta, n):
            self.assertEqual(int(ruta.stem), n)
            ruta.touch()

        with patch.object(video, "N_TEST", 3), patch.object(
            cv2, "VideoCapture", side_effect=lambda ruta: Captura()
        ), patch.object(
            cv2, "resize", side_effect=lambda n, *a, **k: n
        ), patch.object(video, "escribir_jpg", side_effect=guardar_numero) as escribir:
            info = video.preparar()
            self.assertEqual(info["prueba"], [50, 150, 250])
            d = self.datos / "video-entreno"
            self.assertEqual(leer(d / "indices.json"), [
                n for n in range(0, 300, 2) if min(abs(n - i) for i in info["prueba"]) > 20
            ])
            faltan = [d / "00000010.jpg", self.datos / "reserva" / "00000150.jpg"]
            for ruta in faltan:
                ruta.unlink()
            escribir.reset_mock()
            video.preparar()
            self.assertEqual([c.args[0] for c in escribir.call_args_list], faltan)
            (self.datos / "video.mp4").write_bytes(b"otro")
            with self.assertRaises(ValueError):
                video.preparar()
