"""Hace descargas/puente-waze.zip con lo que hay en puente/, para bajarlo desde el panel del móvil. Solo código y documentación."""
import pathlib, sys, zipfile

raiz = pathlib.Path(__file__).resolve().parent.parent
FUERA = {".apk", ".apkm", ".xapk", ".aab", ".apks", ".zip", ".log", ".pyc", ".ext4", ".erofs", ".wasm", ".key", ".pem", ".jks", ".kwsnap", ".gz", ".parte"}
salida = raiz / "descargas/puente-waze.zip"
salida.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for f in sorted((raiz / "puente").rglob("*")):
        if not f.is_file() or f.suffix.lower() in FUERA or {"__pycache__", ".venv", "node_modules"} & set(f.parts):
            continue
        d = f.read_bytes()
        if f.suffix == ".cmd":
            d = d.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")  # cmd.exe puede perder las etiquetas con saltos de Unix
        i = zipfile.ZipInfo(f.relative_to(raiz).as_posix(), (2026, 12, 28, 0, 0, 0))
        i.compress_type = zipfile.ZIP_DEFLATED
        i.external_attr = 0o644 << 16
        z.writestr(i, d)
print(salida, salida.stat().st_size)
