"""Ejecuta el visor Android en el navegador y el transporte local del simulador."""

import argparse
import asyncio
import logging
from pathlib import Path
import webbrowser

from navegador.movil import Navegador
from navegador.pagina import pagina
from navegador.recursos import CARPETA, preparar
from servidor import Puente

PUERTO_WEB = 8766
PUERTO_INTERNO = 8767


async def ejecutar(carpeta: Path, abrir=True, red=True):
    # El panel del simulador sigue hablando exclusivamente por el puerto 8765.
    origen = f"http://127.0.0.1:{PUERTO_WEB}"
    movil = Navegador(origen, red)
    puente = Puente(movil)
    movil.cantidad = lambda: len(puente.clientes)
    async with movil.interno(PUERTO_INTERNO), puente.servidor():
        with pagina(PUERTO_WEB, PUERTO_INTERNO, movil.token, carpeta, red):
            print(f"Android en Chrome o Edge: {origen}/", flush=True)
            print("Ruta de prueba: http://127.0.0.1:8765/prueba.html", flush=True)
            print("Deja abierta esta ventana. Ctrl+C detiene el puente.", flush=True)
            if abrir:
                await asyncio.to_thread(webbrowser.open_new_tab, origen + "/")
            async with asyncio.TaskGroup() as grupo:
                grupo.create_task(movil.vigilar())
                grupo.create_task(puente.gps())
                grupo.create_task(puente.video())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--sin-abrir", action="store_true", help="Mostrar la URL sin abrir el navegador"
    )
    parser.add_argument(
        "--sin-red", action="store_true", help="Desconectar Android de Internet"
    )
    parser.add_argument(
        "--preparar",
        action="store_true",
        help="Solo comprobar o descargar los componentes",
    )
    args = parser.parse_args()
    logging.getLogger("websockets.server").setLevel(logging.CRITICAL)
    try:
        preparar()
        if not args.preparar:
            asyncio.run(ejecutar(CARPETA, not args.sin_abrir, not args.sin_red))
    except OSError as e:
        if e.errno in (98, 48, 10048) or getattr(e, "winerror", 0) == 10048:
            raise SystemExit(
                "Cierra el puente que ya está abierto. Se necesitan libres 8765, 8766 y 8767."
            ) from e
        raise SystemExit(str(e)) from e
    except (KeyboardInterrupt, EOFError):
        print("\nPuente detenido.")


if __name__ == "__main__":
    main()
