"""Abre el catálogo local de calle con la biblioteca estándar de Python."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
from urllib.parse import urlsplit
import webbrowser

CARPETA = Path(__file__).resolve().parent
RAIZ = CARPETA.parents[1]
VISOR = 'herramientas/mobiliario/'
CALLE = 'recursos/modelos/calle/'
ARCHIVOS = ('index.html', 'visor.css', 'calle.svg', 'visor.js', 'escaparate.js',
            'vistas.js', 'suelo.js', 'viviendas.js', 'peatones.js', 'iconos.js')
LIBROS = ('three.core.js', 'three.nodes.js', 'three.webgpu.js', 'three.tsl.js',
          'addons/loaders/GLTFLoader.js', 'addons/utils/BufferGeometryUtils.js',
          'addons/utils/SkeletonUtils.js', 'LICENSE-three')
TIPO = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
        '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream',
        '.svg': 'image/svg+xml', '.webp': 'image/webp'}


def archivos():
    catalogo = RAIZ / CALLE / 'catalogo.json'
    if not catalogo.is_file():
        raise FileNotFoundError('Falta el catálogo. Extrae el ZIP completo antes de abrirlo.')
    datos = json.loads(catalogo.read_text('utf-8'))
    modelos = [*datos['mapas'].values(), 'catalogo.json']
    for ficha in datos['familias']:
        modelos.append(ficha['archivo'])
        if 'andar' in ficha:
            modelos.append(ficha['andar']['archivo'])
    rutas = [VISOR + x for x in ARCHIVOS] + ['lib/' + x for x in LIBROS]
    for nombre in modelos:
        if not nombre or Path(nombre).name != nombre or Path(nombre).suffix not in TIPO:
            raise ValueError('Archivo de catálogo inválido')
        rutas.append(CALLE + nombre)
    faltan = [x for x in rutas if not (RAIZ/x).is_file()]
    if faltan:
        raise FileNotFoundError('Falta ' + faltan[0] +
                                '. Usa la rama completa o el paquete portátil con three.js.')
    return rutas


class Servidor(ThreadingHTTPServer):
    request_queue_size = 48


class Estatica(BaseHTTPRequestHandler):
    def do_GET(self):
        self.enviar(True)

    def do_HEAD(self):
        self.enviar(False)

    def enviar(self, cuerpo):
        ruta = urlsplit(self.path).path
        if ruta == '/':
            self.send_response(302)
            self.send_header('Location', '/' + VISOR)
            self.end_headers()
            return
        if ruta == '/' + VISOR:
            ruta += 'index.html'
        archivo = self.server.rutas.get(ruta)
        if archivo is None:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', TIPO.get(archivo.suffix, 'text/plain'))
        self.send_header('Content-Length', str(archivo.stat().st_size))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        if cuerpo:
            try:
                with archivo.open('rb') as f:
                    shutil.copyfileobj(f, self.wfile)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass

    def log_request(self, code='-', size='-'):
        if isinstance(code, int) and code >= 400:
            super().log_request(code, size)


def iniciar():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument('--puerto', type=int, default=0, help='0 elige un puerto libre')
    a.add_argument('--sin-abrir', action='store_true', help='Solo muestra la dirección')
    a.add_argument('--webgl', action='store_true', help='Forzar WebGL2')
    op = a.parse_args()
    rutas = {'/' + ruta: RAIZ/ruta for ruta in archivos()}
    with Servidor(('127.0.0.1', op.puerto), Estatica) as s:
        s.rutas = rutas
        url = f'http://127.0.0.1:{s.server_port}/{VISOR}' + ('?webgl' if op.webgl else '')
        print('Calle · Mobiliario y peatones', url, sep='\n', flush=True)
        print('Deja esta ventana abierta mientras usas el visor. Pulsa Ctrl+C para terminar.', flush=True)
        if not op.sin_abrir:
            webbrowser.open(url)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    iniciar()
