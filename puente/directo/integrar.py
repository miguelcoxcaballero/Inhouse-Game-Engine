"""Genera para revisión el cambio del móvil integrado. Nunca ejecuta git ni modifica el juego."""
from __future__ import annotations

import argparse
import difflib
import hashlib
from pathlib import Path
import re

FUENTES = Path(__file__).resolve().parent
CARPETA = "puente/directo"
REFERENCIA = "4f10b093f951d69be0a4b1a089cfe45408bb63c7"
# El móvil publicado tiene su propia gestión de espacio, recuperación y conectividad.
# Conviene detenerse si quien mantiene el juego ya cambió alguna de esas piezas.
HUELLAS = {
    "motor.mjs": "5882cd57060d62494ff7290c1ff18ba3f779ae6a14af1f293f90ee78a9b061ff",
    "movil.mjs": "8c175ce80bf2c6ba178da9683b964b6abc442cf31e6c82e84895bc0aa340c1ae",
    "publico.mjs": "32b050f7724811f048ef7da544d8bcaefb4b66a79de510275ef8618663df1d11",
    "publico.css": "803833402f4a64faba470631cff7d5b6815fbe5b8296ac77b49d01cecf08f732",
    "cuadros.mjs": "4552413dbbf3dd628eed0874f3d6d2bfcfe7bb9cc1904205f35d0002f590596e",
    "plano.mjs": "0a5b79bb0c5c2a45eb63b891b1b24d1ca5e8b58b817bad84bcbd51e8001a7e4f",
    "pintar-plano.mjs": "aa4ee213f322bbfbd03cc6ac9482dbba26119db757219533621e597fd2b53549",
    "terminal.mjs": "4d2bfdf9a20ff03138c31eafdcc5ac63bfefba1dabe793c7b4c65e30c4f7f424",
    "almacen.mjs": "97989c18b7595b08896f2c149934808de7acfbde25d24d1999297676d39436e8",
    "tactil.js": "eab086a0775cff75f3878e0352c4a0738030c87a4f5f88a74745b81f9aa2ed32",
    "diario.mjs": "e82279064885d0d20582e328dab21d73dffe3d08dc25eac07ea347da37bb190f",
    "publica.js": "c334343d13af7241c6a8f0acff8734b6302b396f3887c7f1666cae656b76c7d3",
    "recibir.mjs": "3556accc63e9800a12d022d4433813dc28dde3308b6bc5e44b4bb4dd9da961b7",
    "movil.html": "ac5f05644e8f11f86643ff7006fb590e2d1a459f201235b3f71c88dd37b950b4",
    "movil.css": "8c488921f26e54bfa29c46fdddcc65ba8fc15e81459fe3efdb24c69a92a20022",
    "rele.mjs": "dfb5084855a53c1ecceab89efba2210308f4102067afffc043666fb194f5e365",
    "catalogo.js": "d4fc03f79adacf05209a6bc688f807a29eb5df1e43adc1d53e0507466cfe99ef",
    "aislar.js": "8a23761b6c1708acb3655d71a3804f21617725bc79524f9d84c10a28bf59edcf",
}
SUSTITUIR = ("publico.mjs", "publico.css", "cuadros.mjs", "plano.mjs",
             "pintar-plano.mjs", "terminal.mjs")
INCORPORAR = ("espera.mjs", "pendiente.mjs")
DESCARGAS = ("recibir.mjs", "aislar.js", "pendiente.mjs", "movil.mjs")


def texto(ruta: Path) -> str:
    if ruta.is_symlink() or not ruta.is_file():
        raise ValueError(f"Se necesita un archivo normal en {ruta}")
    # Tanto la comparación como el parche usan saltos LF, también desde Windows.
    return ruta.read_text(encoding="utf-8")


def cambiar(fuente: str, buscado: str, nuevo: str) -> str:
    if fuente.count(buscado) != 1:
        raise ValueError("No hay una coincidencia única. Revisa las versiones antes de integrar.")
    return fuente.replace(buscado, nuevo, 1)


def aplicar_carga(movil: str, guia: str) -> str:
    """Lee únicamente los cambios de líneas de movil.mjs del ejemplo de CARGA.md."""
    archivo = CARPETA + "/movil.mjs"
    marca = "```diff\n--- a/" + archivo + "\n+++ b/" + archivo + "\n"
    if guia.count(marca) != 1:
        raise ValueError("Falta el cambio de la primera instalación")
    bloque, cierre, _ = guia.split(marca)[1].partition("\n```")
    if not cierre:
        raise ValueError("Ejemplo incompleto")
    return aplicar_lineas(movil, bloque)


def aplicar_descargas(original: dict[str, str], guia: str) -> dict[str, str]:
    """Solo acepta las cuatro rutas del cambio opcional, en el orden previsto."""
    inicio = "```diff\n"
    if guia.count(inicio) != 1:
        raise ValueError("Se necesita un ejemplo de descarga")
    bloque, cierre, _ = guia.split(inicio)[1].partition("\n```")
    partes = re.split(r"^--- a/", bloque, flags=re.MULTILINE)
    if not cierre or partes[0] or len(partes) != 1 + len(DESCARGAS):
        raise ValueError("Falta alguno de los cambios de descarga")
    salida = {}
    for nombre, parte in zip(DESCARGAS, partes[1:]):
        ruta = CARPETA + "/" + nombre
        cabecera = ruta + "\n+++ b/" + ruta + "\n"
        if not parte.startswith(cabecera):
            raise ValueError(f"Se esperaba el cambio de {nombre}")
        salida[nombre] = aplicar_lineas(original[nombre], parte[len(cabecera):])
    return salida


def aplicar_lineas(texto_original: str, bloque: str) -> str:
    lineas = bloque.splitlines()
    fuente = texto_original.splitlines()
    resultado = []
    pos = i = 0
    while i < len(lineas):
        cab = re.fullmatch(r"@@ -(\d+),(\d+) \+(\d+),(\d+) @@", lineas[i])
        if not cab:
            raise ValueError("Cabecera de cambio no reconocida")
        inicio, n, destino, m = map(int, cab.groups())
        if not pos < inicio <= len(fuente):
            raise ValueError("Cambio fuera de orden")
        resultado.extend(fuente[pos:inicio-1])
        i += 1
        antes, despues = [], []
        while i < len(lineas) and not lineas[i].startswith("@@ "):
            # Markdown puede suprimir el único espacio de una línea de contexto vacía.
            linea = lineas[i] or " "
            if linea.startswith((" ", "-")):
                antes.append(linea[1:])
            if linea.startswith((" ", "+")):
                despues.append(linea[1:])
            if not linea.startswith((" ", "+", "-")):
                raise ValueError("El ejemplo incluye una línea no reconocida")
            i += 1
        pos = inicio - 1 + n
        if (len(antes) != n or len(despues) != m or destino != len(resultado)+1
                or fuente[inicio-1:pos] != antes):
            raise ValueError("El cambio no coincide con la versión del móvil")
        resultado.extend(despues)
    if not pos:
        raise ValueError("Ejemplo vacío")
    return "\n".join(resultado + fuente[pos:]) + "\n"


def interfaz(movil: str, guia: str) -> str:
    nuevo = aplicar_carga(movil, guia)
    nuevo = "import { vigilarArranque } from './espera.mjs';\n" + nuevo
    nuevo = cambiar(nuevo, "worker.onmessage = manejar;", """worker.onmessage = manejar;
  const dejarEspera = vigilarArranque(worker, $('avance'), $('apagar'));""")
    nuevo = cambiar(nuevo, "  await fin;", "  try { await fin; } finally { dejarEspera(); }")
    nuevo = cambiar(nuevo, "poner('medidas', (m.coche ?",
                    "poner('medidas', (m.enPausa ? 'GPS en pausa' : m.coche ?")
    return cambiar(nuevo, "' s · Puedes seguir conduciendo'", "' s'")


def motor(publicado: str, candidato: str) -> str:
    # Mantener la conexión de esta revisión y las dos opciones del cargador.
    inicio = publicado.index("// La imagen trae un wifi simulado")
    fin = publicado.index("export async function arrancar", inicio)
    wifi = publicado[inicio:fin]
    nuevo = cambiar(candidato, "export async function arrancar", wifi+"export async function arrancar")
    nuevo = cambiar(nuevo, "integrado = false }, eventos)",
                    "integrado = false, guardar = true, memoria = 3072 }, eventos)")
    nuevo = cambiar(nuevo, "persist: DISCO", "persist: guardar ? DISCO : undefined")
    nuevo = cambiar(nuevo, "memoryMiB: 3072", "memoryMiB: memoria")
    conectar, = [l for l in publicado.splitlines() if "await conectarWifi" in l]
    despertar = "    await teclado.despertar();\n    if (apagado)"
    return cambiar(nuevo, despertar, conectar + "\n" + despertar)


def preparar(juego: Path, *, ahorrar_descargas: bool = False) -> tuple[dict[str, str], dict[str, str]]:
    base = juego / CARPETA
    original = {}
    for nombre, esperada in HUELLAS.items():
        valor = texto(base / nombre)
        if hashlib.sha256(valor.encode()).hexdigest() != esperada:
            raise ValueError(f"Ha cambiado {nombre} respecto a {REFERENCIA[:7]}. Revisa la integración.")
        original[nombre] = valor
    for nombre in INCORPORAR:
        if (base / nombre).is_symlink() or (base / nombre).exists():
            raise ValueError(f"Ya existe {nombre}. Revisa la integración.")
    propuesto = {n: texto(FUENTES / n) for n in SUSTITUIR + INCORPORAR}
    propuesto["motor.mjs"] = motor(original["motor.mjs"], texto(FUENTES / "motor.mjs"))
    propuesto["movil.mjs"] = interfaz(original["movil.mjs"], texto(FUENTES / "CARGA.md"))
    if ahorrar_descargas:
        propuesto.update(aplicar_descargas({**original, **propuesto}, texto(FUENTES / "CUOTA.md")))
    return original, propuesto


def parche(juego: Path, *, ahorrar_descargas: bool = False) -> str:
    original, propuesto = preparar(juego, ahorrar_descargas=ahorrar_descargas)
    cambios = []
    for nombre, nuevo in sorted(propuesto.items()):
        ruta = CARPETA + "/" + nombre
        anterior = original.get(nombre, "")
        if not nuevo.endswith("\n") or (anterior and not anterior.endswith("\n")):
            raise ValueError(f"Falta el salto de línea final en {nombre}")
        cambios.extend(difflib.unified_diff(
            anterior.splitlines(True), nuevo.splitlines(True),
            fromfile="a/"+ruta if nombre in original else "/dev/null", tofile="b/"+ruta))
    return "".join(cambios)


def guardar(juego: Path, salida: Path, *, ahorrar_descargas: bool = False) -> None:
    destino = salida.resolve()
    if (salida.suffix.lower() not in {".diff", ".patch"} or salida.is_symlink()
            or destino.is_relative_to(juego.resolve()) or destino.is_relative_to(FUENTES.parent)):
        raise ValueError("Elige otro archivo .diff o .patch fuera del juego y de puente")
    datos = parche(juego, ahorrar_descargas=ahorrar_descargas).encode("utf-8")
    with salida.open("xb") as f:
        f.write(datos)


def principal():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("juego", type=Path, help=f"Carpeta del juego {REFERENCIA[:7]}")
    cli.add_argument("salida", type=Path, help="Archivo nuevo .diff o .patch para revisar")
    cli.add_argument("--ahorrar-descargas", action="store_true",
                     help="Compartir las descargas pendientes y reutilizar el espacio de la primera instalación")
    args = cli.parse_args()
    try:
        guardar(args.juego, args.salida, ahorrar_descargas=args.ahorrar_descargas)
    except (OSError, ValueError) as e:
        cli.error(str(e))
    print("Cambio preparado para revisar en", args.salida)


if __name__ == "__main__":
    principal()
