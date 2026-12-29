"""Prueba la propuesta de actualización sin cambiar la carpeta del juego."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from directo import integrar


class Integracion(unittest.TestCase):
    def test_solo_movil(self):
        guia = """```diff
--- a/puente/directo/movil.mjs
+++ b/puente/directo/movil.mjs
@@ -1,3 +1,4 @@
+primera
 titulo

-acción
+botón
```
"""
        movil = "titulo\n\nacción\notra\n"
        self.assertEqual(integrar.aplicar_carga(movil, guia), "primera\ntitulo\n\nbotón\notra\n")
        for cambio in (guia.replace("movil.mjs", "movil.html"), guia.replace("-acción", "-otra"),
                       guia.replace("+1,4", "+1,5"), guia.replace("@@ -1", "@@ -0"),
                       guia.replace("+botón", "botón"), guia[:-4]):
            with self.assertRaises(ValueError):
                integrar.aplicar_carga(movil, cambio)

    def test_cambios_de_descarga(self):
        original = {n: "uno\ndos\ntres\n" for n in integrar.DESCARGAS}
        muestra = "```diff\n" + "".join(
            f"--- a/puente/directo/{n}\n+++ b/puente/directo/{n}\n"
            f"@@ -1,3 +1,3 @@\n uno\n-dos\n+{n}\n tres\n" for n in integrar.DESCARGAS
        ) + "```\n"
        self.assertEqual(integrar.aplicar_descargas(original, muestra),
                         {n: f"uno\n{n}\ntres\n" for n in integrar.DESCARGAS})
        for incorrecto in (muestra.replace("aislar.js", "recibir.mjs"),
                           muestra.replace("aislar.js", "publica.js"),
                           muestra.replace("b/puente", "b/../puente", 1),
                           muestra.replace("-dos", "-cuatro"),
                           muestra.replace("+1,3", "+1,4"),
                           muestra + muestra, muestra[:-4]):
            with self.assertRaises(ValueError):
                integrar.aplicar_descargas(original, incorrecto)

    def test_cambios_ambiguos(self):
        for fuente in ("", "sin referencia", "hola y hola"):
            with self.assertRaises(ValueError):
                integrar.cambiar(fuente, "hola", "adiós")
        self.assertEqual(integrar.cambiar("hola juego", "hola", "otro"), "otro juego")

    def test_rutas_fuera_del_juego(self):
        with tempfile.TemporaryDirectory() as carpeta:
            raiz = Path(carpeta)
            juego = raiz / "juego"
            juego.mkdir()
            for destino in (juego / "modificacion.diff", raiz / "cambiar.mjs",
                            integrar.FUENTES / "cambiar.patch"):
                with self.assertRaises(ValueError):
                    integrar.guardar(juego, destino)
                self.assertFalse(destino.exists())

    def test_otra_revision_se_rechaza_antes_de_crear_el_archivo(self):
        with tempfile.TemporaryDirectory() as carpeta:
            raiz = Path(carpeta)
            juego = raiz / "juego"
            base = juego / integrar.CARPETA
            base.mkdir(parents=True)
            nombre = next(iter(integrar.HUELLAS))
            (base / nombre).write_text("nueva versión", encoding="utf-8")
            destino = raiz / "juego.diff"
            with self.assertRaisesRegex(ValueError, "Ha cambiado"):
                integrar.guardar(juego, destino)
            self.assertFalse(destino.exists())

    @unittest.skipUnless(os.environ.get("SIMULADOR_PAGINA"), "falta la revisión de referencia de la web")
    def test_aplicacion_real_en_una_copia(self):
        self.aplicar_en_copia(False)

    @unittest.skipUnless(os.environ.get("SIMULADOR_PAGINA"), "falta la revisión de referencia de la web")
    def test_aplicacion_con_ahorro_de_descargas(self):
        self.aplicar_en_copia(True)

    def aplicar_en_copia(self, descargas):
        juego = Path(os.environ["SIMULADOR_PAGINA"]).resolve()
        original, nuevos = integrar.preparar(juego, ahorrar_descargas=descargas)
        permitidos = set(integrar.SUSTITUIR + integrar.INCORPORAR + ("motor.mjs", "movil.mjs"))
        if descargas:
            permitidos.update(("recibir.mjs", "aislar.js"))
            self.assertIn("await ofrecerGrupos(i, pendientes)", nuevos["recibir.mjs"])
            self.assertIn("await verificarBytes(claro.slice", nuevos["recibir.mjs"])
            self.assertIn("abriendoGrupos.get(g)", nuevos["aislar.js"])
            self.assertIn("await esBloque(b.slice", nuevos["aislar.js"])
            self.assertIn("d.grupos.length > 4", nuevos["aislar.js"])
            self.assertIn("e.origin !== raizWeb.origin", nuevos["aislar.js"])
            self.assertIn("return aprovecharEspacio(CATALOGO, tam)", nuevos["movil.mjs"])
            self.assertIn("return id ? quitarPendiente(id)", nuevos["pendiente.mjs"])
            self.assertIn("d.mib > 96", nuevos["aislar.js"])
        else:
            self.assertNotIn("aprovecharEspacio", nuevos["movil.mjs"])
        self.assertEqual(set(nuevos), permitidos)
        self.assertEqual(len(permitidos), 12 if descargas else 10)
        motor = nuevos["motor.mjs"]
        tienda = nuevos["movil.mjs"]
        for control in ("persist: guardar ? DISCO : undefined", "memoryMiB: memoria",
                        "await conectarWifi", "puedeParar?.(apagar)", "await leerArranque()"):
            self.assertEqual(motor.count(control), 1)
        for control in ("await prepararSDK()", "await probarRele(", "empezarDiario(",
                        "vigilarDisco(", "await copia.consultar(", "copia.preparar(",
                        "reanudar:copia.reanudar", "dejarEspera()"):
            self.assertIn(control, tienda)
        for control in ("Waze en tu ordenador", "navegador.cmd", "127.0.0.1:8765"):
            self.assertNotIn(control, tienda + nuevos["publico.mjs"])
        with tempfile.TemporaryDirectory() as carpeta:
            raiz = Path(carpeta)
            copia = raiz / "juego"
            base = copia / integrar.CARPETA
            base.mkdir(parents=True)
            for nombre in original:
                (base / nombre).write_bytes(original[nombre].encode("utf-8"))
            parche = raiz / "cambios.patch"
            integrar.guardar(copia, parche, ahorrar_descargas=descargas)
            datos = parche.read_bytes()
            with self.assertRaises(FileExistsError):
                integrar.guardar(copia, parche, ahorrar_descargas=descargas)
            self.assertEqual(parche.read_bytes(), datos)
            self.assertEqual(integrar.parche(copia, ahorrar_descargas=descargas), datos.decode())
            self.assertEqual({p.name for p in base.iterdir()}, set(original))
            self.assertTrue(all(integrar.texto(base / n) == original[n] for n in original))
            for opcion in (["--check"], []):
                subprocess.run(["git", "apply", "--no-index", *opcion, str(parche)],
                               cwd=copia, check=True)
            finales = {**original, **nuevos}
            self.assertEqual({p.name for p in base.iterdir()}, set(finales))
            for nombre, contenido in finales.items():
                self.assertEqual(integrar.texto(base / nombre), contenido, nombre)
            with self.assertRaises(ValueError):
                integrar.parche(copia)
