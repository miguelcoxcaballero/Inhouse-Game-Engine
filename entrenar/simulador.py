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


def capturar(cantidad, prueba, motor, software):
    with navegador(motor, software) as (browser, url):
        for grupo, semillas, n in [
            ("entreno", ENTRENO, cantidad),
            ("prueba", PRUEBA, prueba),
        ]:
            for j, semilla in enumerate(semillas):
                d = DATOS / "sim" / grupo / str(semilla)
                total = (n + len(semillas) - 1 - j) // len(semillas)
                pendientes = [
                    i
                    for i in range(total)
                    if not (d / f"{i:05}.json").exists()
                    or not (d / f"{i:05}.jpg").exists()
                ]
                if not pendientes:
                    continue
                d.mkdir(parents=True, exist_ok=True)
                p = browser.new_page(viewport={"width": 640, "height": 360})
                p.on("pageerror", lambda e: print("Error de la escena", e, flush=True))
                param = "gl&" if motor == "gl" else ""
                perfil = "simple&sombras=512&hierba=0&" if software else ""
                print("Cargando", grupo, semilla, len(pendientes), flush=True)
                p.goto(
                    f"{url}/index.html?paso&{param}{perfil}dpr=1&ms=0&calidad=baja&semilla={semilla}&trafico=18",
                    timeout=180000,
                )
                p.wait_for_function("window.sim?.listo", timeout=240000)
                p.evaluate(
                    "async()=>{window.capturar=(await import('/entrenar/captura.js')).foto}"
                )
                backend = p.evaluate("sim.gpu")
                inicio = time.monotonic()
                for k, idx in enumerate(pendientes, 1):
                    muestra = p.evaluate("i=>capturar(i)", idx)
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
