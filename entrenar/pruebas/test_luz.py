"""Reparto de escenas y recuperación ante una interrupción de la captura."""

from collections import Counter

from soporte import CasoTemporal
import simulador


class PruebaLuz(CasoTemporal):
    def setUp(self):
        self.aislar(simulador)

    def test_todas_las_horas_y_ninguna_fuga(self):
        lista = list(simulador.lotes(20000, 600))
        grupos = {}
        for grupo, semilla, carpeta, hora, indices in lista:
            self.assertEqual(carpeta, self.datos / "sim" / grupo / str(semilla))
            datos = grupos.setdefault(grupo, {})
            for indice in indices:
                clave = (semilla, indice)
                self.assertNotIn(clave, datos)
                datos[clave] = hora
        for grupo, total in (("entreno", 20000), ("prueba", 600)):
            datos = grupos[grupo]
            self.assertEqual(len(datos), total)
            self.assertEqual(
                Counter(datos.values()),
                {"mediodia": total // 2, "tarde": total // 4, "anochecer": total // 4},
            )
        self.assertTrue(set(simulador.ENTRENO).isdisjoint(simulador.PRUEBA))

    def test_misma_luz_al_reanudar(self):
        def pendientes():
            return {
                carpeta / f"{i:05}": hora
                for _, _, carpeta, hora, indices in simulador.lotes(50, 0)
                for i in indices
            }

        antes = pendientes()
        a, b = list(antes)[:2]
        a.parent.mkdir(parents=True)
        a.with_suffix(".json").write_text("{}")
        a.with_suffix(".jpg").touch()
        b.with_suffix(".jpg").touch()
        del antes[a]
        self.assertEqual(antes, pendientes())

    def test_evaluar_genera_solo_la_reserva_pendiente(self):
        from types import SimpleNamespace
        from unittest.mock import patch
        from entrenar import preparar_prueba

        ruta = self.salidas / "modelo.onnx"
        a = SimpleNamespace(destino=ruta, motor="gl", software=True)
        lotes = list(simulador.lotes(0, 600))
        self.assertEqual({grupo for grupo, *_ in lotes}, {"prueba"})
        self.assertEqual({sem for _, sem, *_ in lotes}, set(simulador.PRUEBA))
        self.assertEqual(sum(len(x[-1]) for x in lotes), 600)
        with patch.object(simulador, "capturar") as capturar:
            with self.assertRaises(SystemExit):
                preparar_prueba(a)
            capturar.assert_not_called()
            ruta.touch()
            with self.assertRaisesRegex(ValueError, "Prueba incompleta"):
                preparar_prueba(a)
            capturar.assert_called_once_with(0, 600, "gl", True)
            capturar.reset_mock()
            with patch.object(simulador, "lotes", side_effect=lambda *args: iter([])):
                preparar_prueba(a)
            capturar.assert_not_called()
