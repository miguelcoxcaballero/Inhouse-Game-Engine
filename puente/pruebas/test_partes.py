"""Genera un disco diminuto de prueba. No hace falta Android ni una conexión."""

import gzip
import json
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path
from unittest.mock import patch

from directo.sistema import DISCO, SISTEMA, indice
from directo.trocear_partes import NUCLEO, generar, partes


class LecturasIndependientes(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.d = Path(tmp.name)
        self.salida = self.d / "prueba"
        self.tam = 512
        self.bloques = [bytes([v]) * self.tam for v in (1, 0, 3, 5, 6, 8, 0, 10, 11, 12, 14)]
        disco = b"".join(self.bloques)
        self.base = self.d / "base.ext4"
        self.base.write_bytes(disco)
        nucleo = b"prueba"
        (self.d / "nucleo.wasm").write_bytes(nucleo)
        self.enterContext(patch.dict(SISTEMA, {
            NUCLEO: (len(nucleo), sha256(nucleo).hexdigest()),
            DISCO: (len(disco), sha256(disco).hexdigest()),
        }))
        self.enterContext(patch("directo.trocear_partes.indice",
                                lambda *args: indice(*args, paso=self.tam)))

    def test_saltos_huecos_grupo_final_y_lectura_aislada(self):
        for procesos in (1, 2):
            with self.subTest(procesos=procesos):
                dest = self.d / f"salida{procesos}"
                i = generar(self.d, dest, procesos)
                self.assertEqual(list(map(len, i["partes"])), [8, 1])
                j = (dest / "catalogo.js").read_text(encoding="utf-8")
                cat = json.loads(j[j.index("{"):j.rindex("}") + 1])
                self.assertEqual(i["partes"], cat["partes"])
                self.assertEqual(gzip.decompress((dest / "partes/nucleo.gz").read_bytes()),
                                 b"prueba")
                reales = [b for b in self.bloques if any(b)]
                for n, largos in enumerate(cat["partes"]):
                    gz = (dest / "partes" / f"{n:03d}.gz").read_bytes()
                    self.assertEqual(len(gz), sum(largos))
                    self.assertEqual(len(gz), cat["grupos"][n])
                    for k in reversed(range(len(largos))):
                        a = sum(largos[:k])
                        uno = gzip.decompress(gz[a : a + largos[k]])
                        self.assertEqual(uno, reales[n * 8 + k])
                with self.assertRaises(FileExistsError):
                    generar(self.d, dest, 1)

    def test_rechaza_cambios_y_no_publica_un_resultado_parcial(self):
        with self.assertRaises(ValueError):
            list(partes(self.base, [(2, "f" * 64)], self.tam))
        self.base.write_bytes(bytes(self.base.stat().st_size))
        with self.assertRaises(OSError):
            generar(self.d, self.salida, 1)
        self.assertFalse(self.salida.exists())

    def test_rechaza_nucleo_con_el_mismo_tamano(self):
        (self.d / "nucleo.wasm").write_bytes(b"fallos")
        with self.assertRaises(ValueError):
            generar(self.d, self.salida, 1)
        self.assertFalse(self.salida.exists())
