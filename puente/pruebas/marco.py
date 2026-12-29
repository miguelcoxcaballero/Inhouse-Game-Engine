"""Prueba de apertura y recuperación del teléfono, sin ejecutar ni descargar Android."""
import argparse
import mimetypes
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

PADRE = """<!doctype html><meta charset="utf-8"><html lang="es"><body>
<style>body{margin:0}#mdir{height:100vh;width:100%}</style>
<div id="mdir"></div><script type=module>
import { Publico } from './puente/directo/publico.mjs';
window.movil=new Publico({sitio:document.getElementById('mdir'),donde:()=>null,aviso(){}});
window.listo=0;
addEventListener('message',e=>{
  if(e.source===movil.marco?.contentWindow && e.origin===location.origin && e.data?.k==='android.listo') listo++;
});
movil.mostrar(true);
</script>"""


def ensayo(navegador, carpeta, fallo, ancho):
    historias = []
    desde_fuera = []
    soltar = threading.Event()
    visitado = threading.Event()

    class Servir(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_GET(self):
            if self.headers.get("Host") != origen[7:]:
                return self.send_error(403)
            ruta = urlsplit(self.path).path
            if ruta == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return
            tipo = mimetypes.guess_type(ruta)[0]
            estado = 200
            if ruta == "/":
                datos, tipo = PADRE.encode(), "text/html"
            elif ruta.startswith("/puente/"):
                real = (carpeta / ruta[len("/puente/"):]).resolve()
                if real.parent not in (carpeta / "directo", carpeta / "navegador") or not real.is_file() or real.suffix not in (
                        ".html", ".js", ".css", ".svg", ".mjs"):
                    return self.send_error(404)
                datos = real.read_bytes()
                if real.suffix in (".mjs", ".js"):
                    tipo = "text/javascript"
                if real.name in ("movil.mjs", "movil.html"):
                    historias.append(real.name)
                    if not visitado.is_set() and (fallo == real.name or
                                                 (fallo == "lento" and real.name == "movil.mjs")):
                        visitado.set()
                        if fallo == "lento":
                            soltar.wait(95)
                        else:
                            estado, datos = 503, b""
            else:
                return self.send_error(404)
            self.send_response(estado)
            self.send_header("Content-Type", tipo or "application/octet-stream")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(datos)))
            self.end_headers()
            try:
                self.wfile.write(datos)
            except (ConnectionResetError, BrokenPipeError):
                pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Servir) as servidor:
        origen = "http://127.0.0.1:" + str(servidor.server_port)
        hilo = threading.Thread(target=servidor.serve_forever, daemon=True)
        hilo.start()
        contexto = navegador.new_context(viewport={"width": ancho, "height": 658}, locale="es-ES")
        try:
            pagina = contexto.new_page()
            contexto.on("request", lambda r: desde_fuera.append(r.url) if not r.url.startswith(origen + "/") else None)
            contexto.on("page", lambda _: desde_fuera.append("otra pestaña"))
            pagina.on("filechooser", lambda _: desde_fuera.append("selector"))
            pagina.on("download", lambda _: desde_fuera.append("descarga"))
            pagina.set_default_timeout(50000)
            pagina.goto(origen + "/", wait_until="domcontentloaded")
            if fallo:
                assert visitado.wait(6)
                pagina.evaluate("postMessage({k:'android.listo'},location.origin)")
                pagina.locator("#mdir #retry").wait_for()
                assert pagina.locator("#mdir #aviso").is_visible()
                assert pagina.locator("#mdir iframe").is_hidden()
                assert pagina.evaluate("listo") == 0
                if fallo == "lento":
                    soltar.set()
                else:
                    pagina.locator("#mdir #retry").click()
            pagina.wait_for_function("window.listo===1")
            pagina.locator("#mdir iframe").wait_for()
            pagina.evaluate("movil.cargar()")
            assert pagina.evaluate("movil.estado[0]") == "En el navegador"
            assert pagina.frame_locator("#mdir iframe").locator("body").evaluate("() => crossOriginIsolated")
            assert pagina.locator("#mdir iframe").count() == 1
            assert not pagina.locator("#mdir #retry").is_visible()
            assert not pagina.locator("#mdir #aviso").is_visible()
            assert not desde_fuera, desde_fuera
            assert historias.count("movil.html") == (2 if fallo in ("movil.mjs", "movil.html") else 1)
            assert pagina.url == origen + "/"
            assert pagina.evaluate("listo") == 1
            print("OK", fallo or "normal", ancho, historias, flush=True)
        finally:
            soltar.set()
            contexto.close()
            servidor.shutdown()
            hilo.join()


def main():
    from playwright.sync_api import sync_playwright
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--solo", choices=["movil.mjs", "movil.html", "lento", "normal"])
    args = cli.parse_args()
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True, args=["--disable-gpu"])
        try:
            for fallo, ancho in [("", 360), ("movil.mjs", 206), ("movil.html", 318), ("lento", 412)]:
                if args.solo and args.solo != (fallo or "normal"):
                    continue
                ensayo(navegador, Path(__file__).resolve().parents[1], fallo, ancho)
        finally:
            navegador.close()


if __name__ == "__main__":
    main()
