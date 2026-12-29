"""Capturas reanudables de la cámara delantera sin modificar el motor."""

import argparse
import base64
import functools
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading
import time
from playwright.sync_api import sync_playwright
from comun import DATOS, RAIZ, ENTRENO, PRUEBA, guardar


class Estatico(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
    }

    def log_message(self, *a):
        pass

    def send_head(self):
        # El navegador solo necesita el motor, sus recursos y los módulos de prueba.
        f = Path(self.translate_path(self.path)).resolve()
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            return self.send_error(403)
        if not f.is_relative_to(RAIZ) or not f.is_file():
            return self.send_error(404)
        ruta = f.relative_to(RAIZ)
        if ruta.parts[0] not in ("src", "lib", "recursos") and ruta.as_posix() not in (
            "index.html",
            "estilo.css",
            "modelos/lista.json",
            "entrenar/captura.js",
            "entrenar/contrastes.js",
            "entrenar/leer.js",
            "entrenar/banco.js",
        ):
            return self.send_error(404)
        return super().send_head()


@contextmanager
def navegador(motor="gl", software=False):
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Estatico, directory=str(RAIZ))
    ) as servidor:
        hilo = threading.Thread(target=servidor.serve_forever, daemon=True)
        hilo.start()
        try:
            with sync_playwright() as pw:
                args = (
                    ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
                    if software
                    else ["--enable-gpu"]
                )
                if motor == "gpu" and software:
                    args += [
                        "--enable-unsafe-webgpu",
                        "--use-webgpu-adapter=swiftshader",
                        "--enable-features=Vulkan,WebGPU",
                        "--use-vulkan=swiftshader",
                    ]
                instalado = shutil.which("chromium")
                browser = pw.chromium.launch(
                    headless=True,
                    executable_path=instalado,
                    channel=None if instalado else "chromium",
                    args=args,
                )
                try:
                    yield browser, f"http://127.0.0.1:{servidor.server_port}"
                finally:
                    browser.close()
        finally:
            servidor.shutdown()
            hilo.join()


HORAS = ("mediodia", "tarde", "mediodia", "anochecer")


def lotes(cantidad, prueba):
    """Una carga por hora y semilla. Cada índice siempre tiene la misma luz."""
    for grupo, semillas, n in (
        ("entreno", ENTRENO, cantidad),
        ("prueba", PRUEBA, prueba),
    ):
        for j, semilla in enumerate(semillas):
            d = DATOS / "sim" / grupo / str(semilla)
            total = (n + len(semillas) - 1 - j) // len(semillas)
            por_hora = {}
            for i in range(total):
                if (d / f"{i:05}.json").is_file() and (d / f"{i:05}.jpg").is_file():
                    continue
                hora = HORAS[(i + j) % len(HORAS)]
                por_hora.setdefault(hora, []).append(i)
            for hora, pendientes in por_hora.items():
                yield grupo, semilla, d, hora, pendientes


def capturar(cantidad, prueba, motor, software):
    with navegador(motor, software) as (browser, url):
        for grupo, semilla, d, hora, pendientes in lotes(cantidad, prueba):
            d.mkdir(parents=True, exist_ok=True)
            p = browser.new_page(viewport={"width": 640, "height": 360})
            p.on("pageerror", lambda e: print("Error de la escena", e, flush=True))
            param = "gl&" if motor == "gl" else ""
            perfil = "simple&sombras=512&hierba=0&" if software else ""
            print("Cargando", grupo, semilla, hora, len(pendientes), flush=True)
            p.goto(
                f"{url}/index.html?paso&{param}{perfil}hora={hora}&dpr=1&ms=0&calidad=baja&semilla={semilla}&trafico=18",
                timeout=180000,
            )
            p.wait_for_function("window.sim?.listo", timeout=240000)
            p.evaluate(
                "async()=>{window.capturar=(await import('/entrenar/captura.js')).foto}"
            )
            backend, real, errores = p.evaluate(
                "[sim.gpu, sim.cielo.hora, sim.errores]"
            )
            if hora != real or errores:
                raise RuntimeError(f"No se pudo iniciar {hora}: {real}, {errores[:2]}")
            inicio = time.monotonic()
            for k, idx in enumerate(pendientes, 1):
                muestra = p.evaluate("a=>capturar(...a)", [idx, grupo == "entreno"])
                if (muestra["hora"], muestra["semilla"], muestra["indice"]) != (
                    hora,
                    semilla,
                    idx,
                ):
                    raise ValueError("La captura no corresponde a la vista solicitada")
                b = base64.b64decode(muestra.pop("jpg"))
                if not b.startswith(b"\xff\xd8") or not b.endswith(b"\xff\xd9"):
                    raise ValueError("JPEG incompleto")
                foto = d / f"{idx:05}.jpg"
                temporal = foto.with_suffix(".tmp")
                temporal.write_bytes(b)
                temporal.replace(foto)
                guardar(foto.with_suffix(".json"), dict(muestra, motor=backend))
                if k in (1, 5, len(pendientes)) or k % 50 == 0:
                    print(
                        backend,
                        grupo,
                        semilla,
                        hora,
                        k,
                        "/",
                        len(pendientes),
                        f"{k / (time.monotonic() - inicio):.2f} imágenes/s",
                        flush=True,
                    )
            p.close()


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--cantidad", type=int, default=20000)
    a.add_argument("--prueba", type=int, default=600)
    a.add_argument("--motor", choices=["gl", "gpu"], default="gl")
    a.add_argument("--software", action="store_true")
    capturar(**vars(a.parse_args()))
