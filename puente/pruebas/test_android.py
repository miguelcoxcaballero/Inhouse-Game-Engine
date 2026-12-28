"""Pruebas sin dispositivo. Todos los ZIP usan bytes sintéticos."""

import asyncio
from io import BytesIO
from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import patch, AsyncMock
from zipfile import ZipFile

from PIL import Image

import android
import apkm
import instalar
import control
import emulador
import mensajes_pb2 as pb

NOMBRES = [
    "base.apk",
    "split_config.arm64_v8a.apk",
    "split_config.xxhdpi.apk",
    "split_config.es.apk",
]


class Imagen(unittest.TestCase):
    def test_api_34_y_seleccion_de_tienda(self):
        for opcion, tienda in [
            ([], False),
            (["--sin-play"], False),
            (["--play"], True),
        ]:
            with (
                self.subTest(opcion=opcion),
                tempfile.TemporaryDirectory() as d,
                patch("sys.argv", ["instalar", *opcion]),
                patch.object(instalar, "BASE", Path(d)),
                patch.object(instalar, "java", return_value={}),
                patch.object(instalar, "sdk"),
                patch.object(instalar, "confirmar", return_value=True),
                patch.object(instalar, "comprobar_imagen") as validar,
                patch.object(instalar, "crear_avd") as crear,
                patch("subprocess.run", return_value=SimpleNamespace(returncode=0)),
                patch("builtins.print"),
            ):
                instalar.main()
                crear.assert_called_once_with(34, tienda, {})
                nombre = "google_apis_playstore" if tienda else "google_apis"
                self.assertEqual(validar.call_args.args[0].parent.name, nombre)

    def test_detecta_imagen_sin_traduccion(self):
        with tempfile.TemporaryDirectory() as d:
            carpeta = Path(d)
            with self.assertRaisesRegex(SystemExit, "No se instaló"):
                instalar.comprobar_imagen(carpeta)
            (carpeta / "system.img").touch()
            instalar.comprobar_imagen(carpeta)
            prop = carpeta / "build.prop"
            prop.write_text(
                "ro.system.product.cpu.abilist=x86_64\nro.dalvik.vm.native.bridge=0\n"
            )
            with self.assertRaisesRegex(SystemExit, "ARM64"):
                instalar.comprobar_imagen(carpeta)
            prop.write_text(
                "#ro.dalvik.vm.native.bridge=0\nro.system.product.cpu.abilist=x86_64,arm64-v8a\nro.dalvik.vm.native.bridge=libndk_translation.so\n"
            )
            instalar.comprobar_imagen(carpeta)


class Paquete(unittest.IsolatedAsyncioTestCase):
    async def test_apkm_seleccion_y_limpieza(self):
        for resultado in ["Success", "Failure [INSTALL_FAILED_NO_MATCHING_ABIS]"]:
            with tempfile.TemporaryDirectory() as carpeta:
                ruta = Path(carpeta) / "mi paquete.apkm"
                with ZipFile(ruta, "w") as z:
                    for nombre in NOMBRES + [
                        "split_config.xhdpi.apk",
                        "split_config.en.apk",
                        "split_config.armeabi_v7a.apk",
                        "../no.apk",
                    ]:
                        z.writestr(nombre, b"contenido de prueba")
                archivos = []

                async def adb(*args, timeout):
                    self.assertEqual(args[:2], ("install-multiple", "-r"))
                    archivos.extend(Path(p) for p in args[2:])
                    self.assertEqual([p.name for p in archivos], NOMBRES)
                    for p in archivos:
                        self.assertEqual(p.read_bytes(), b"contenido de prueba")
                    return resultado

                if resultado == "Success":
                    await apkm.instalar(ruta, 440, adb)
                else:
                    with self.assertRaisesRegex(
                        apkm.ErrorPaquete, "INSTALL_FAILED_NO_MATCHING_ABIS"
                    ):
                        await apkm.instalar(ruta, 440, adb)
                self.assertFalse(archivos[0].parent.exists())

    async def test_sesion_tcg_limpia_copias_y_abandona_si_falla(self):
        for fallo in ["", "copia", "escritura", "commit"]:
            with self.subTest(fallo=fallo), tempfile.TemporaryDirectory() as carpeta:
                ruta = Path(carpeta) / "prueba.apkm"
                with ZipFile(ruta, "w") as z:
                    for nombre in NOMBRES + ["../otro.apk", "base;orden.apk"]:
                        z.writestr(nombre, b"prueba")
                llamadas = []

                async def adb(*args, **kw):
                    llamadas.append(args)
                    if "stat" in args:
                        return "0" if fallo == "copia" else "6"
                    if "install-create" in args:
                        self.assertEqual(args[-1], "24")
                        return "Success: created install session [23]"
                    if "install-write" in args:
                        self.assertEqual(args[-3], "23")
                        if fallo == "escritura":
                            return "Failure [INSTALL_FAILED_INVALID_APK]"
                    if "install-commit" in args and fallo == "commit":
                        raise TimeoutError()
                    return "" if "mkdir" in args else "Success"

                if fallo:
                    with self.assertRaises(
                        TimeoutError if fallo == "commit" else apkm.ErrorPaquete
                    ):
                        await apkm.instalar(ruta, 440, adb, etapas=True)
                else:
                    await apkm.instalar(ruta, 440, adb, etapas=True)
                copias = [c[-1] for c in llamadas if c[0] == "push"]
                self.assertEqual(llamadas[-2], ("shell", "rm", "-f", *copias))
                self.assertEqual(llamadas[-1], ("shell", "rmdir", llamadas[0][-1]))
                self.assertEqual([Path(c).name for c in copias], NOMBRES[: len(copias)])
                self.assertEqual(
                    any("install-abandon" in c for c in llamadas),
                    fallo in ("escritura", "commit"),
                )

    def test_xapk_y_splits_incompletos(self):
        def elegir(nombres):
            return apkm.elegir([SimpleNamespace(filename=n) for n in nombres], 440)

        xapk = [
            "com.waze.apk",
            "config.arm64_v8a.apk",
            "config.xxxhdpi.apk",
            "config.es.apk",
        ]
        self.assertEqual(elegir(xapk + ["config.en.apk"]), xapk)
        for malos in [
            NOMBRES + ["base.apk"],
            NOMBRES[1:],
            NOMBRES[:-1],
            [],
            NOMBRES[:2],
        ]:
            with self.assertRaises(apkm.ErrorPaquete):
                elegir(malos)


class Adaptador(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.control = control.Control(1, "prueba")
        self.control.llamar = AsyncMock()
        self.adb = AsyncMock()
        self.addAsyncCleanup(self.control.cerrar)

    def test_descubrimiento_por_nombre_puerto_y_autenticacion(self):
        with (
            tempfile.TemporaryDirectory() as d,
            patch("control.directorios", return_value=[Path(d)]),
        ):
            f = Path(d) / "pid_123.ini"
            base = "avd.name=Ejemplo\nport.serial=5584\ngrpc.port=8554\n"
            f.write_text(base)
            self.assertIsNone(control.descubrir("Ejemplo"))
            f.write_text(base + "grpc.token=valor=\n")
            self.assertIsNone(control.descubrir("Otro"))
            self.assertEqual(control.descubrir("Ejemplo"), (8554, "valor="))
            f.write_text(base.replace("5584", "5554") + "grpc.token=valor\n")
            self.assertIsNone(control.descubrir("Ejemplo"))

    def test_jpeg_rgb_y_captura_vacia(self):
        with self.assertRaises(ValueError):
            control.convertir(pb.Captura())
        foto = pb.Captura(
            format=pb.Formato(width=16, height=32),
            image=(b"\xff\0\0" * 256 + b"\0\0\xff" * 256),
        )
        with Image.open(BytesIO(control.convertir(foto))) as img:
            self.assertGreater(img.getpixel((8, 3))[0], 240)
            self.assertGreater(img.getpixel((8, 28))[2], 240)

    async def test_coordenadas_presion_y_teclas(self):
        for fase, presion in [("baja", 512), ("mueve", 512), ("sube", 0)]:
            await self.control.enviar(
                dict(k="toque", id=4, fase=fase, x=1, y=0), 1080, 2340, self.adb
            )
            metodo, toques = self.control.llamar.call_args.args
            self.assertEqual(metodo, "sendTouch")
            self.assertEqual(
                toques.touches[0], pb.Dedo(identifier=4, x=1079, y=0, pressure=presion)
            )
        for tecla, nombre in [("atras", "GoBack"), ("inicio", "GoHome")]:
            await self.control.enviar(dict(k="tecla", v=tecla), 1080, 2340, self.adb)
            self.control.llamar.assert_awaited_with(
                "sendKey", pb.Tecla(key=nombre, eventType=2)
            )
        self.adb.assert_not_called()

    async def test_texto_unicode_nunca_es_un_argumento_adb(self):
        texto = "Calle Colón, Valencia & 'áéí' $()"
        await self.control.enviar(dict(k="texto", v=texto), 1080, 2340, self.adb)
        self.control.llamar.assert_awaited_with(
            "setClipboard", pb.Portapapeles(text=texto)
        )
        self.adb.assert_awaited_once_with("shell", "input", "keyevent", "KEYCODE_PASTE")

    async def test_unidades_gps(self):
        await self.control.gps(
            dict(lat=39.47, lon=-0.376, alt=15, vel=27.8, rumbo=184.5)
        )
        metodo, gps = self.control.llamar.call_args.args
        self.assertEqual(metodo, "setGps")
        self.assertEqual(
            (gps.latitude, gps.longitude, gps.altitude, gps.bearing),
            (39.47, -0.376, 15, 184.5),
        )
        self.assertAlmostEqual(gps.speed * 1852 / 3600, 27.8)
        await self.control.gps(dict(lat=39.47, lon=-0.376, alt=15, vel=0, rumbo=184.5))
        self.assertEqual(self.control.llamar.call_args.args[1].speed, 0)


class Supervision(unittest.IsolatedAsyncioTestCase):
    def crear(self):
        with patch("android.seleccionado", return_value="PuenteWaze34Play"):
            return android.Android(
                SimpleNamespace(waze=None, play=False, ventana=False, software=False)
            )

    async def test_reabre_waze_al_perder_el_proceso(self):
        movil = self.crear()
        estados = []
        movil.al_cambiar = lambda: estados.append(movil.estado)
        respuestas = iter(["123", "", "456"])

        async def responder(*args, **kwargs):
            if "resolve-activity" in args:
                return "priority=0\ncom.waze/.FreeMapAppActivity"
            if "start" in args:
                self.assertEqual(args[3:5], ("-n", "com.waze/.FreeMapAppActivity"))
                return "Starting"
            if "pidof" in args:
                return next(respuestas)

        movil.pausa = AsyncMock(
            side_effect=[None, None, None, None, asyncio.CancelledError()]
        )
        with (
            patch("android.adb", side_effect=responder) as adb,
            patch("android.usuario_listo", return_value=True),
        ):
            with self.assertRaises(asyncio.CancelledError):
                await movil.mantener_waze()
        self.assertEqual(len([c for c in adb.await_args_list if "start" in c.args]), 2)
        self.assertEqual(
            [e["waze"] for e in estados], [False, True, False, False, True]
        )
        self.assertIn("Nuevo intento", estados[2]["error"])

    async def test_no_arranca_con_perfil_en_reinicio(self):
        movil = self.crear()
        movil.pausa = AsyncMock(side_effect=[None, asyncio.CancelledError()])
        with (
            patch("emulador.adb", side_effect=["BOOTING", "RUNNING_UNLOCKED"]),
            patch(
                "android.adb",
                side_effect=["com.waze/.LaunchIconSantaActivity", "Starting"],
            ) as adb,
            self.assertRaises(asyncio.CancelledError),
        ):
            await movil.mantener_waze()
        self.assertEqual(adb.await_count, 2)
        self.assertIn("start", adb.await_args.args)
        self.assertEqual(movil.pausa.await_args_list[0].args, (4,))

    async def test_resuelve_solo_iconos_de_waze(self):
        for dato in ["No activity found", "otro.app/.Inicio", "com.waze/.A;otro", ""]:
            with patch("android.adb", return_value=dato) as adb:
                self.assertIn("icono", await self.crear().lanzar())
                self.assertEqual(adb.await_count, 1)
        with patch(
            "android.adb",
            side_effect=[
                "com.waze/com.waze.LaunchActivity",
                "Error: Activity not started",
            ],
        ):
            self.assertIn("no pudo abrir", await self.crear().lanzar())

    async def test_boot_completed_no_basta_sin_perfil(self):
        with (
            patch(
                "emulador.adb",
                side_effect=[
                    "1",
                    "BOOTING",
                    "1",
                    "RUNNING_LOCKED",
                    "1",
                    "RUNNING_UNLOCKED",
                ],
            ),
            patch("emulador.es_nuestro", return_value=True),
            patch("emulador.asyncio.sleep", new=AsyncMock()) as pausa,
            patch("emulador.descubrir", return_value=(8554, "temporal")) as canal,
        ):
            self.assertEqual(await emulador.esperar("AVD", None), (8554, "temporal"))
        self.assertEqual(pausa.await_count, 2)
        canal.assert_called_once_with("AVD")

    async def test_reconecta_tras_error_y_cierra_canal(self):
        movil = self.crear()
        canal = movil.control = AsyncMock()
        movil.ciclo = AsyncMock(
            side_effect=[
                android.ErrorAndroid("Caída de prueba"),
                asyncio.CancelledError(),
            ]
        )
        with (
            patch("android.asyncio.sleep", new=AsyncMock()),
            self.assertRaises(asyncio.CancelledError),
        ):
            await movil.vigilar()
        self.assertEqual(movil.ciclo.await_count, 2)
        self.assertFalse(movil.estado["emulador"])
        self.assertEqual(movil.estado["error"], "Caída de prueba")
        canal.cerrar.assert_awaited_once()

    async def test_sin_traduccion_no_instala(self):
        movil = self.crear()
        with (
            patch("android.adb", side_effect=["x86_64", "0"]),
            self.assertRaisesRegex(apkm.ErrorPaquete, "ARM64"),
        ):
            await movil.preparar()
