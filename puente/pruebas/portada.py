"""Prueba opcional de la página pública con un perfil limpio. Nunca abre un APK."""
import argparse
import os
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

URL = "https://miguelcoxcaballero.github.io/Inhouse-Game-Engine/"

# El juego anterior dejaba ver un botón de Windows mientras buscaba un
# programa en el PC. Observar los cambios desde antes de abrir el teléfono
# permite detectar el fallo aunque el contenido se sustituya más tarde.
OBSERVAR = """if (window === window.top) {
  window.instaladorVisible = false;
  document.addEventListener('DOMContentLoaded', () => {
    const marco = document.querySelector('#movil');
    if (!marco) return;
    function mirar() {
      const enlace = marco.querySelector('#mzip');
      if (enlace?.getClientRects().length && getComputedStyle(enlace).visibility !== 'hidden')
        window.instaladorVisible = true;
    }
    new MutationObserver(mirar).observe(marco, {attributes:true, childList:true, subtree:true});
    const enlace = marco.querySelector('#mzip');
    if (enlace) new ResizeObserver(mirar).observe(enlace);
    mirar();
  }, {once:true});
}"""


def comprobar(valor, mensaje):
    if not valor:
        raise RuntimeError(mensaje)


def probar(contexto, opciones):
    url = URL + ("?movil=1" if opciones.movil or opciones.marcador else "")
    if opciones.marcador:
        # Se conserva el resto de parámetros y el fragmento en la misma pestaña.
        url += "&puente=8765#juego"
    final = URL + "?movil=1#juego" if opciones.marcador else url
    def tomar(nombre):
        if not opciones.captura:
            return
        carpeta = Path(__file__).resolve().parents[1] / "capturas"
        carpeta.mkdir(exist_ok=True)
        ruta = carpeta / (nombre + ".png")
        pagina.screenshot(path=ruta)
        print(ruta)
    pagina = contexto.pages[0]
    pagina.set_default_timeout(240_000)
    imprevistos = set()

    def solicitud(req):
        donde = urlsplit(req.url)
        if donde.hostname in ("localhost", "127.0.0.1", "::1"):
            imprevistos.add("petición al PC")
        if "/android-base/" in donde.path and donde.path.endswith(".gz"):
            imprevistos.add("descarga de Android antes de elegir Waze")

    def evitar_conexion(ws):
        imprevistos.add("conexión al puente")
        ws.close()

    contexto.route_web_socket(re.compile(r"^wss?://(localhost|127\.0\.0\.1|\[::1\])[:/]"), evitar_conexion)
    contexto.on("request", solicitud)
    contexto.on("page", lambda _: imprevistos.add("pestaña adicional"))
    pagina.on("download", lambda _: imprevistos.add("descarga del navegador"))
    pagina.on("filechooser", lambda _: imprevistos.add("selector inesperado"))
    pagina.add_init_script(OBSERVAR)
    if opciones.software:
        pagina.add_init_script("if (window === window.top) localStorage.setItem('calidad', 'baja')")
    if opciones.corte or opciones.corte_plano:
        nombre = "plano.mjs" if opciones.corte_plano else "publico.mjs"
        pagina.route("**/puente/directo/" + nombre, lambda r: r.abort("failed"), times=1)
    print("Abriendo", url, flush=True)
    pagina.goto(url, wait_until="domcontentloaded")
    pagina.locator("dialog[open]:has(#lbus) button[type=submit]").click()
    pagina.wait_for_function("window.sim?.listo || document.querySelector('#fase')?.textContent?.startsWith('Error:')",
                             polling=500)
    comprobar(pagina.evaluate("!!window.sim?.listo"), "El escenario no se ha cargado.")
    if not opciones.marcador and not opciones.movil and not pagina.evaluate("document.body.classList.contains('conm')"):
        pagina.evaluate("window.focus(); document.activeElement?.blur()")
        pagina.keyboard.press("m")
    pagina.locator("#movil").wait_for()
    if opciones.marcador:
        web = pagina.get_by_role("button", name="Usar Waze en esta web", exact=True)
        web.wait_for(timeout=15000)
        comprobar(not imprevistos, ", ".join(sorted(imprevistos)))
        tomar("enlace-antiguo")
        web.click()
    if opciones.corte or opciones.corte_plano:
        pagina.get_by_role("button", name="Reintentar", exact=True).click()
    movil = pagina.frame_locator("#mdir iframe")
    boton = movil.get_by_role("button", name="Cargar Waze", exact=True)
    boton.wait_for()
    movil.locator("#arrancar:enabled").wait_for()
    comprobar(movil.locator("body").evaluate("() => crossOriginIsolated && !!navigator.serviceWorker.controller"),
              "El navegador no ha preparado el Android de la página.")
    comprobar(not pagina.evaluate("window.instaladorVisible"), "Apareció el instalador de Windows.")
    comprobar(not pagina.locator("#mzip").is_visible(), "Quedó visible el botón de Windows.")
    comprobar(not imprevistos, ", ".join(sorted(imprevistos)))
    comprobar(pagina.url == final, "Se ha cambiado la dirección del simulador o se ha perdido el fragmento.")
    tomar("enlace-recuperado" if opciones.marcador else "movil" if opciones.movil else "portada")
    print("OK. Cargar Waze disponible en el mismo simulador, sin puente ni descargas.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--movil", action="store_true", help="entrar con ?movil=1")
    parser.add_argument("--marcador", action="store_true", help="probar un enlace antiguo con puerto y pasar al móvil web")
    fallos = parser.add_mutually_exclusive_group()
    fallos.add_argument("--corte-plano", action="store_true", help="interrumpir una dependencia del panel y reintentar")
    fallos.add_argument("--corte", action="store_true", help="simular un fallo al cargar el teléfono y reintentar")
    parser.add_argument("--captura", action="store_true", help="guardar una captura en puente/capturas")
    parser.add_argument("--software", action="store_true", help="usar calidad baja y SwiftShader en una máquina sin GPU")
    opciones = parser.parse_args()
    from playwright.sync_api import sync_playwright
    args = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--disable-gpu-watchdog"] if opciones.software else []
    with TemporaryDirectory() as perfil, sync_playwright() as pw:
        contexto = pw.chromium.launch_persistent_context(
            perfil, executable_path=os.getenv("CHROMIUM"), headless=True,
            locale="es-ES", viewport={"width": 1250, "height": 770}, args=args,
        )
        try:
            probar(contexto, opciones)
        finally:
            contexto.close()


if __name__ == "__main__":
    main()
