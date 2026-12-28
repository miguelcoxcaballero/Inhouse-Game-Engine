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
