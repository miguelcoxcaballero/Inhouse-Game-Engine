"""Prueba la copia de instalación en Chromium real, sin instalar apps ni arrancar Android."""
import argparse
import hashlib
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ORIGEN = "http://127.0.0.1:8138"
BASE = Path(__file__).resolve().parents[1]
PERMITIDOS = ("directo/pendiente.mjs", "directo/almacen.mjs", "navegador/paquete.mjs")


def fichero_prueba(ruta):
    # Prueba de transporte con más de un bloque y sin código ejecutable.
    with ZipFile(ruta, "w") as z:
        z.writestr("AndroidManifest.xml", b"prueba")
        z.writestr("classes.dex", b"prueba")
        z.writestr("lib/arm64-v8a/ejemplo.so", bytes(5 * 1024**2))


def abrir(pw, perfil):
    ctx = pw.chromium.launch_persistent_context(
        str(perfil), headless=True, executable_path=os.getenv("CHROMIUM") or None,
        args=["--disable-gpu", "--disable-background-networking"],
    )
    enviados = []

    def servir(route):
        req = route.request
        if req.url == ORIGEN + "/" and req.method == "GET":
            route.fulfill(content_type="text/html", body='<input type="file">')
        elif req.url in (ORIGEN + "/" + k for k in PERMITIDOS) and req.method == "GET":
            route.fulfill(content_type="text/javascript", path=BASE / req.url[len(ORIGEN) + 1:])
        else:
            enviados.append((req.method, req.url))
            route.abort()

    ctx.route("**/*", servir)
    p = ctx.new_page()
    p.goto(ORIGEN)
    p.evaluate("""async () => {
      window.copia = await import('./directo/pendiente.mjs');
      window.leer = (await import('./navegador/paquete.mjs')).leerPaquete;
      window.elegido = () => document.querySelector('input').files[0];
    }""")
    return ctx, p, enviados


def probar(pw, d, original):
    perfil = d / "perfil"
    with original.open("rb") as f:
        h = hashlib.sha256()
        for bloque in iter(lambda: f.read(4 * 1024**2), b""):
            h.update(bloque)
    ctx, p, enviados = abrir(pw, perfil)
    p.locator("input").set_input_files(original)
    resultado = p.evaluate("""async () => {
      const archivo = elegido();
      const n = (await leer(archivo, 150)).length;
      if (await copia.leerPendiente() || await copia.guardarPendiente(archivo, false))
        throw Error('Se guardó sin reservar espacio');
      const primera = new copia.PrimeraInstalacion();
      if (await primera.consultar(null)) throw Error('Se esperaba un origen vacío');
      const paquete = await primera.preparar(archivo,null,true);
      if (paquete !== archivo || primera.reanudar) throw Error('Primera elección incorrecta');
      return [primera.id, await copia.leerPendiente(), n];
    }""")
    assert resultado[0] and resultado[0] == resultado[1] and not enviados, resultado
    ctx.close()
    if original == d / "muestra.apk":
        original.rename(d / "archivo-renombrado")
    ctx, p, enviados = abrir(pw, perfil)
    recibido = p.evaluate("""async () => {
      if (elegido()) throw Error('El nuevo documento retuvo un archivo en el selector');
      const primera = new copia.PrimeraInstalacion();
      if (!await primera.consultar(null)) throw Error('Falta la copia tras el cierre');
      const id = primera.id;
      const blob = await primera.preparar(null,null,true);
      if (!primera.reanudar) throw Error('Debe consultar a Android antes de instalar');
      const n = (await leer(blob,150)).length;
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()));
      return [id, Array.from(hash,v=>v.toString(16).padStart(2,'0')).join(''), n, blob.name || null];
    }""")
    assert recibido == [resultado[0], h.hexdigest(), resultado[2], None]
    print("Paquete recuperado en una sesión nueva, contenido idéntico y sin nombre. Partes", recibido[2])
    verificaciones = p.evaluate("""async () => {
      const c = copia;
      const {DISCO} = await import('./directo/almacen.mjs');
      const consulta = new c.PrimeraInstalacion();
      const reserva = DISCO+'-prueba';
      const espacio = await caches.open(reserva);
      await espacio.put('/temporal',new Response('reservado'));
      await navigator.locks.request(DISCO, async () => {
        if (!await consulta.consultar(null) || !await caches.has(reserva)) throw Error('Reserva en uso');
      });
      if (!await consulta.consultar(null) || await caches.has(reserva)) throw Error('Reserva abandonada');
      const antiguo = await c.leerPendiente();
      const blob = new Blob(['prueba']);
      const nuevo = await c.guardarPendiente(blob,true);
      if (!nuevo || await c.quitarPendiente(antiguo) || await c.recuperarPendiente(antiguo))
        throw Error('Se mezclaron las dos elecciones');
      if (await c.leerPendiente() !== nuevo) throw Error('Confirmación tardía');
      if (await consulta.consultar('1030763') || await c.leerPendiente()) throw Error('Fallo al confirmar');
      await consulta.preparar(blob,null,true);
      await consulta.terminar();
      if (await c.leerPendiente()) throw Error('Fallo al limpiar');
      const dia = 86400000, hoy = Date.now();
      const otro = await c.guardarPendiente(blob,true,hoy);
      if (await c.leerPendiente(hoy+6*dia) !== otro || await c.leerPendiente(hoy+7*dia))
        throw Error('Caducidad incorrecta');
      const id = await c.guardarPendiente(blob,true);
      const almacen = await caches.open(DISCO+'-pendiente');
      const [k] = await almacen.keys();
      const {headers} = await almacen.match(k);
      await almacen.put(k,new Response(new Blob(['cambio']),{headers}));
      if (await c.recuperarPendiente(id) || await c.leerPendiente())
        throw Error('Se aceptó una copia alterada');
      return true;
    }""")
    assert verificaciones and not enviados
    cdp = ctx.new_cdp_session(p)
    cdp.send("Storage.overrideQuotaForOrigin", {"origin": ORIGEN, "quotaSize": 64 * 1024**2})
    limite = cdp.send("Storage.getUsageAndQuota", {"origin": ORIGEN})
    assert limite["overrideActive"] and limite["quota"] == 64 * 1024**2
    print("Cuota real y estimación de la página", limite["quota"], p.evaluate("async()=>(await navigator.storage.estimate()).quota"))
    assert p.evaluate("""async()=>{
      const archivo = new Blob([new Uint8Array(72 * 1024**2)]);
      return copia.guardarPendiente(archivo,true);
    }""") is None
    assert p.evaluate("async()=>await copia.leerPendiente()") is None
    ctx.close()
    assert not enviados
    print("OK con cierre, sustitución, confirmación tardía, caducidad, alteración y cuota baja.")


if __name__ == "__main__":
    from playwright.sync_api import sync_playwright
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--paquete", type=Path, help="Paquete ARM64 real opcional. Se comprueba solo en local.")
    opciones = a.parse_args()
    with TemporaryDirectory(prefix="prueba-copia-waze-") as carpeta, sync_playwright() as pw:
        d = Path(carpeta)
        archivo = opciones.paquete
        if not archivo:
            archivo = d / "muestra.apk"
            fichero_prueba(archivo)
        probar(pw, d, archivo)
