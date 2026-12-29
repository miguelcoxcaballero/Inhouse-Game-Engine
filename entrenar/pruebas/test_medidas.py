import json
from unittest.mock import patch

import cv2
import numpy as np

from soporte import CasoTemporal, recta
from comun import DESARROLLO, DISTANCIAS, guardar, leer
import evaluar
from geometria import proyectar


class Comparacion(CasoTemporal):
    def setUp(self):
        self.aislar(evaluar)
        self.m = recta(450, 4 / 3)
        self.y, self.m["control"] = proyectar(self.m)

    def test_interpolar_no_inventa_marcas_ausentes(self):
        linea = np.zeros((36, 2))
        linea[2] = [480, 1]
        self.assertEqual(evaluar.estimar(linea, 180), 480)
        for v in (169, 179, 181, 345, 346):
            self.assertIsNone(evaluar.estimar(linea, v))
        linea[3] = [470, 0.5]
        self.assertAlmostEqual(evaluar.estimar(linea, 181), 478, places=4)

    def test_umbral_estricto_y_metros_a_cada_distancia(self):
        self.y[1, :, 0] += 4
        self.y[2, :, 0] -= 6
        e = evaluar.errores(self.y, self.m)
        for d in DISTANCIAS:
            np.testing.assert_allclose(e[d], [[4, 4 * d / 450], [6, 6 * d / 450]])
        self.assertFalse(evaluar.correcta(e))
        self.y[2, :, 0] += 0.25
        self.assertTrue(evaluar.correcta(evaluar.errores(self.y, self.m)))
        self.y[2, :, 1] = 0
        self.assertFalse(evaluar.correcta(evaluar.errores(self.y, self.m)))
        self.m["control"][2, 1] = np.nan
        self.assertIsNone(evaluar.correcta(evaluar.errores(self.y, self.m)))

    def test_percentiles_excluyen_ausencias_pero_los_fallos_cuentan(self):
        def fila(par, ms, escenas):
            return dict(red={d: par for d in DISTANCIAS}, red_ms=ms, etiquetas=escenas)
        datos = [
            fila([[1, 0.01], [3, 0.03]], 1, ["tunel", "sombra"]),
            fila([[], [5, 0.05]], 2, ["sombra"]),
            fila([None, []], 3, ["obras"]),
        ]
        r = evaluar.resumir(datos, "red")
        self.assertEqual(r["tiempo_ms_p50_p95"], [2, 2.9])
        self.assertEqual(r["20m"], dict(visibles=5, predichas=3, px=[3, 4.8], m=[.03, .048]))
        self.assertEqual(r["total"], dict(n=3, evaluables=2, fallos=1, aciertos_pct=50))
        self.assertEqual(r["tunel"]["aciertos_pct"], 100)
        self.assertEqual(r["sombra"]["aciertos_pct"], 50)
        self.assertIsNone(r["obras"]["aciertos_pct"])
        self.assertEqual(r["salida"]["n"], 0)

    def test_compara_los_aciertos_de_ambos_en_la_misma_foto(self):
        bien, mal = [0, 0.1], [6, 0.2]
        def caso(a, b, semilla=None):
            return dict(red={15: [bien, a]}, clasico={15: [bien, b]},
                        etiquetas=["lluvia", "trafico"], origen_sim=semilla)
        datos = [
            caso(bien, bien, 127), caso(bien, [], 127), caso([], bien, 151),
            caso(mal, bien, 151), caso([], mal, 151), caso(None, None),
        ]
        r = evaluar.cruces_15(datos)
        self.assertEqual(r["total"], dict(ambos=1, solo_clasico=2, solo_red=1,
                                         ninguno=1, sin_referencia=1))
        self.assertEqual(r["lluvia"], r["total"])
        self.assertEqual(r["trafico"], r["total"])
        self.assertEqual(sum(r["sombra"].values()), 0)
        self.assertEqual(r["semilla_127"]["solo_red"], 1)
        self.assertEqual(r["semilla_151"]["solo_clasico"], 2)
        self.assertNotIn("semilla_None", r)

    def test_rechaza_un_cruce_con_distintas_referencias(self):
        with self.assertRaisesRegex(ValueError, "Referencias incompatibles"):
            evaluar.cruces_15([dict(red={15: [[], []]}, clasico={15: [None, []]},
                                    etiquetas=[])])

    def test_distingue_abstencion_de_par_incorrecto_sin_alterar_total(self):
        bien, limite = [0, 0], [7, .2]
        def ejemplo(par, etiqueta):
            return dict(red={d: par for d in DISTANCIAS}, red_ms=1, etiquetas=[etiqueta])
        datos = [
            ejemplo([bien, bien], "despejada_15"),
            ejemplo([bien, limite], "despejada_15"),
            ejemplo([bien, []], "tapada_15"),
            ejemplo([[], []], "tapada_15"),
            ejemplo([None, []], "sin_referencia"),
            ejemplo([bien, bien], "video"),
        ]
        r = evaluar.resumir(datos, "red")
        self.assertEqual(r["total"], dict(n=6, evaluables=5, fallos=3, aciertos_pct=40))
        d = r["decisiones_15"]
        self.assertEqual(d["total"], dict(casos=5, con_respuesta=3,
                         abstenciones=2, aciertos=2, fallos_al_responder=1))
        self.assertEqual(d["despejada_15"]["fallos_al_responder"], 1)
        self.assertEqual(d["tapada_15"]["abstenciones"], 2)
        self.assertEqual(d["tapada_15"]["con_respuesta"], 0)
        for grupo, v in d.items():
            self.assertEqual(v["abstenciones"] + v["fallos_al_responder"], r[grupo]["fallos"])
            self.assertEqual(v["con_respuesta"] + v["abstenciones"], r[grupo]["evaluables"])

    def test_comparacion_pareada_exige_lado_y_referencia_comunes(self):
        red = [[[1, .1], []], [[2, .2], [12, 1.2]], [None, []]]
        otro = [[[], [3, .3]], [[17, 1.7], []], [None, []]]
        datos = [
            dict(red={d: r for d in DISTANCIAS}, clasico={d: c for d in DISTANCIAS})
            for r, c in zip(red, otro)
        ]
        grupo = evaluar.por_distancia(datos)["40m"]
        self.assertEqual(grupo["referencias"], 5)
        self.assertEqual(grupo["comunes"], 1)
        self.assertEqual(grupo["red"], dict(predichas=3, px_comunes=[2, 2],
                         m_comunes=[.2, .2], sobre_1m_comunes=0, sobre_1m_total=1))
        self.assertEqual(grupo["clasico"]["sobre_1m_comunes"], 1)
        self.assertIsNone(evaluar.por_distancia(datos[:1])["10m"]["red"]["m_comunes"])
        datos[2]["clasico"][40] = [[], []]
        with self.assertRaisesRegex(ValueError, "Referencias incompatibles"):
            evaluar.por_distancia(datos)

    def test_clasico_de_node_no_arrastra_estado_entre_fotogramas(self):
        gris = np.full((360, 640, 3), 71, np.uint8)
        foto = gris.copy()
        for lado in (-1, 1):
            for v in range(185, 360):
                x = round(320 + lado * 1.75 * (v - 180) / 1.262)
                ancho = max(1, round(.065 * (v - 180) / 1.262))
                cv2.circle(foto, (x, v), ancho, (225, 225, 225), -1)
        cam = (468.916, 1.262)
        with evaluar.Clasico() as clasico:
            a, _ = clasico.detectar(foto, cam)
            b, _ = clasico.detectar(gris, cam)
            c, _ = clasico.detectar(foto, cam)
        self.assertEqual(a.shape, (4, 36, 2))
        np.testing.assert_allclose(a[1:3, 10, 0], [264.53, 375.47], atol=2)
        np.testing.assert_array_equal(b[:, :, 1], 0)
        np.testing.assert_array_equal(a, c)

    def test_comparacion_por_fila_distingue_abstenciones(self):
        y = np.zeros((4, 36, 3), np.float32)
        y[1:3, 10, :2] = [[200, 1], [400, 1]]
        a = y.copy()
        a[1:3, 10, 0] += [4, -16]
        a[2, 12] = [425, 1, 0]
        b = y[:, :, :2].copy()
        b[1, 10] = [202, .5]
        b[2, 10] = [392, .499]
        r = evaluar.por_fila([y], dict(red=[a], clasico=[b]))
        self.assertEqual(len(r), 36)
        self.assertEqual(r[10]["fila"], 220)
        self.assertEqual(r[10]["referencias"], 2)
        self.assertEqual(r[10]["comunes"], 1)
        self.assertEqual(r[10]["red"]["px"], [10, 15.4])
        self.assertEqual(r[10]["red"]["px_comunes"], [4, 4])
        self.assertEqual(r[10]["clasico"]["px_comunes"], [2, 2])
        self.assertEqual(r[10]["clasico"]["ausencias"], 1)
        self.assertEqual(r[12]["red"]["sin_referencia"], 1)
        self.assertIsNone(r[12]["red"]["px"])

    def test_confianza_separa_filas_ocultas_de_omitidas(self):
        y = np.zeros((4, 36, 3), np.float32)
        y[1:3, 10, :2] = [[200, 1], [400, 1]]
        tapa = np.zeros((4, 36), bool)
        tapa[1, 10] = True
        a = y.copy()
        a[1, 10, 1] = .25
        a[2, 10, 1] = .875
        a[2, 11] = [400, .75, 0]
        self.assertIsNone(evaluar.confianza([dict(y=y)], dict(red=[a])))
        r = evaluar.confianza([dict(y=y, tapa=tapa)], dict(red=[a], clasico=[y]))
        self.assertEqual(r["filas"], dict(visibles=1, tapadas=1, sin_trazado=70))
        self.assertEqual(r["red"]["media"]["tapadas"], .25)
        self.assertEqual(r["red"]["media"]["visibles"], .875)
        umbrales = r["red"]["umbrales"]
        self.assertEqual(umbrales[0]["respuestas"]["tapadas"], 1)
        self.assertEqual(umbrales[1]["respuestas"]["tapadas"], 0)
        self.assertEqual(umbrales[1]["respuestas"]["visibles"], 1)
        self.assertEqual(umbrales[2]["respuestas"]["sin_trazado"], 1)
        self.assertIsNone(umbrales[-1]["px_visibles"])
        self.assertAlmostEqual(r["clasico"]["brier_presencia"], 1 / 72, places=6)

    def test_separar_omisiones_y_errores_de_las_capturas(self):
        def caso(a, b):
            return evaluar.detalle_15({15: [a, b]})

        sin = caso(None, [])
        self.assertEqual(sin, {"referencias15": 1, "omitidas15": 1, "error15": None})
        doble = caso([], [])
        parcial = caso([], [1., .03])
        self.assertEqual(parcial["error15"], .03)
        self.assertIsNone(doble["error15"])
        serie = [caso([i * 3, i / 10], [0, 0]) for i in range(40)]
        serie += [parcial] * 9 + [doble, sin]
        elegidas = evaluar.elegir_capturas(serie)
        self.assertEqual(len({i for i, _ in elegidas}), 30)
        self.assertEqual(elegidas[0], (49, "peores"))
        self.assertEqual([i for i, _ in elegidas[1:10]], list(range(40, 49)))
        self.assertEqual(elegidas[10:20], [(i, "desviacion") for i in range(39, 29, -1)])
        self.assertEqual(evaluar.elegir_capturas([sin]), [(0, "muestra")])
        self.assertEqual(evaluar.elegir_capturas([]), [])

    def test_mismos_fotogramas_y_diez_peores_entre_las_treinta_capturas(self):
        with self.assertRaises(ValueError):
            evaluar.evaluar(video=True, desarrollo=True)
        lista = [
            dict(self.m, y=self.y, id=str(i), etiquetas=[], cam=(450, 4 / 3))
            for i in range(35)
        ]
        def abrir(m):
            foto = np.zeros((360, 640, 3), np.uint8)
            foto[0, 0, 0] = int(m["id"])
            return foto

        def detectar(img):
            y = self.y.copy()
            y[1, :, 0] += img[0, 0, 0]
            return y, 1.0

        with patch.object(evaluar, "cargar_sim", return_value=lista) as cargar, patch.object(
            evaluar, "Motor"
        ) as motor, patch.object(evaluar, "Clasico") as clasico, patch.object(
            evaluar, "abrir", side_effect=abrir
        ):
            red = motor.return_value.detectar
            base = clasico.return_value.__enter__.return_value.detectar
            red.side_effect = detectar
            base.return_value = (self.y, 3.0)
            r = evaluar.evaluar(self.datos / "ficticio.onnx", desarrollo=True)
            cargar.assert_called_once_with(DESARROLLO)
            for i, llamada in enumerate(base.call_args_list):
                self.assertIs(llamada.args[0], red.call_args_list[i].args[0])
        self.assertEqual(r["red"]["total"]["fallos"], 29)
        self.assertEqual(r["clasico"]["total"]["fallos"], 0)
        salida = self.salidas / "desarrollo"
        fotos = [int(x["id"]) for x in leer(salida / "capturas.json")]
        self.assertEqual(len(set(fotos)), 30)
        self.assertEqual(len(list(salida.glob("*.jpg"))), 30)
        self.assertEqual(fotos[:10], list(range(34, 24, -1)))
        html = (salida / "comparar.html").read_text(encoding="utf-8")
        datos = json.loads(html.split('id="datos">', 1)[1].split('</script>', 1)[0])
        self.assertEqual(datos["conjunto"], "desarrollo")
        self.assertEqual([int(f["id"]) for f in datos["fotos"]], fotos)
        self.assertEqual(datos["resumen"]["red"]["total"]["evaluables"], 35)
        self.assertEqual(datos["resumen"]["por_distancia"], r["por_distancia"])
        self.assertEqual(len(datos["fotos"][0]["clasico"]["10"]), 2)

    def test_informe_local_conserva_las_etiquetas_como_texto(self):
        etiqueta = 'sombra </script><script>1</script>'
        resumen = dict(red=dict(total={}, n=1), clasico=dict(total={}, n=1), por_distancia={})
        fila = dict(id="x", etiquetas=[etiqueta], red={}, clasico={})
        evaluar.comparador(self.salidas, "video", resumen, [fila], [(0, "muestra")])
        html = (self.salidas / "comparar.html").read_text(encoding="utf-8")
        self.assertNotIn(etiqueta, html)
        datos = json.loads(html.split('id="datos">', 1)[1].split('</script>', 1)[0])
        self.assertEqual(datos["fotos"][0]["etiquetas"], [etiqueta])
        self.assertNotIn("fetch(", html)

    def test_comparacion_respeta_la_camara_de_cada_captura(self):
        sem = DESARROLLO[0]
        ruta = self.datos / "sim" / "prueba" / str(sem) / "00003.json"
        m = dict(self.m, semilla=sem, indice=3, trafico=True, via="A")
        del m["control"]
        guardar(ruta, m)
        [item] = evaluar.cargar_sim(DESARROLLO)
        self.assertEqual(item["cam"], (450, 4 / 3))
        self.assertIn("trafico", item["etiquetas"])
        self.assertIn("lluvia", item["etiquetas"])
        guardar(ruta, dict(m, indice=4))
        with self.assertRaises(ValueError):
            list(evaluar.cargar_sim(DESARROLLO))
