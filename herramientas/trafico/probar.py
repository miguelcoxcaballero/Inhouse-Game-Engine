"""Sirve el simulador con la flota de esta rama. Los archivos en disco quedan intactos."""
import argparse
import io
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE = Path(__file__).resolve().parents[2]
TRAFICO = BASE / 'src' / 'trafico.js'


class Aplicacion(SimpleHTTPRequestHandler):
    # En Windows las asociaciones del Registro pueden anunciar los módulos
    # como texto plano. El navegador comprueba el tipo antes del import.
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.wasm': 'application/wasm',
        '.glb': 'model/gltf-binary',
        '.onnx': 'application/octet-stream',
        '.webp': 'image/webp',
    }

    def send_head(self):
        if Path(self.translate_path(self.path)).resolve() != TRAFICO:
            return super().send_head()
        codigo = TRAFICO.read_bytes()
        origen = b"from './cars.js'"
        destino = b"from './flota.js'"
        if codigo.count(origen) + codigo.count(destino) != 1:
            self.send_error(500, "Ha cambiado la importacion de src/trafico.js")
            return None
        modificado = codigo.replace(origen, destino)
        self.send_response(200)
        self.send_header('Content-Type', 'text/javascript; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(modificado)))
        self.end_headers()
        return io.BytesIO(modificado)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--puerto', type=int, default=8123)
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.puerto), partial(Aplicacion, directory=str(BASE))) as servidor:
        print(f'Flota de tráfico activa en http://127.0.0.1:{servidor.server_port}/', flush=True)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass
