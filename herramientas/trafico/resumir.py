"""Verifica el JSON del detector y reproduce los recuentos de la comparación."""
import argparse
import csv
import json
from itertools import product
from pathlib import Path

TIPOS = ('utilitario', 'compacto', 'berlina', 'familiar', 'suv', 'furgoneta', 'autobus', 'camion')
VISTAS = ('frontal', 'trasera')
DISTANCIAS = (15, 30, 60)
VERSIONES = ('antes', 'despues')


def iou(a, b):
    if b is None:
        return 0

    def area(c):
        return (c['x1'] - c['x0']) * (c['y1'] - c['y0'])

    x = max(0, min(a['x1'], b['x1']) - max(a['x0'], b['x0']))
    y = max(0, min(a['y1'], b['y1']) - max(a['y0'], b['y0']))
    return x * y / (area(a) + area(b) - x * y)


def validar(datos):
    if (datos['camara']['w'], datos['camara']['h']) != (640, 360) or datos['umbralIoU'] != .5:
        raise ValueError('Se esperaba una cámara de 640 × 360 y un umbral de 0,50')
    casos = len(datos['casos'])
    if not 1 <= casos <= 8:
        raise ValueError('Número de escenarios incorrecto')
    esperados = set(product(TIPOS, range(casos), VISTAS, DISTANCIAS))
    for p in datos['pares']:
        clave = (p['tipo'], p['caso'], p['vista'], p['d'])
        if clave not in esperados:
            raise ValueError(f'Escenario duplicado o inesperado {clave}')
        esperados.remove(clave)
        for version in VERSIONES:
            r = p[version]
            det = r['detectado']
            if det is not None and (det['cl'] not in ('coche', 'bus', 'camion') or not 0 <= det['p'] <= 1):
                raise ValueError(f'Clase o confianza inesperada en {clave} {version}')
            interseccion = iou(p['ref'], det)
            if abs(r['iou'] - interseccion) > 1e-6 or (interseccion >= .5) != r['acierto']:
                raise ValueError(f'IoU o acierto incoherente en {clave} {version}')
    if esperados:
        raise ValueError(f'Faltan {len(esperados)} escenarios')


def recuento(pares):
    n = len(pares)
    a, b = [sum(p[k]['acierto'] for p in pares) for k in VERSIONES]
    return f'{a}/{n} ({a/n:.1%}) → {b}/{n} ({b/n:.1%})  {(b-a)*100/n:+.1f} pp'.replace('.', ',')


def resumir(datos):
    pares = datos['pares']
    print(datos['motor'], '·', recuento(pares))
    for vista, d in product(VISTAS, DISTANCIAS):
        grupo = [p for p in pares if p['vista'] == vista and p['d'] == d]
        print(f'{vista:8} {d} m  {recuento(grupo)}')
    for tipo in TIPOS:
        grupo = [p for p in pares if p['tipo'] == tipo and p['d'] == 60]
        print(f'{tipo:11} 60 m  {recuento(grupo)}')


def guardar(datos, destino):
    # La interfaz numera los escenarios a partir de 1. El JSON los indexa desde 0.
    with destino.open('w', encoding='utf-8', newline='') as archivo:
        salida = csv.writer(archivo, lineterminator='\n')
        cab = ['motor', 'tipo', 'escenario', 'vista', 'distancia_m', 'color', 'ancho_px', 'alto_px']
        salida.writerow(cab + [k + '_' + campo for k in VERSIONES for campo in ('clase', 'p', 'iou', 'acierto')])
        for p in datos['pares']:
            ref = p['ref']
            fila = [datos['motor'], p['tipo'], p['caso'] + 1, p['vista'], p['d'], p['color'],
                    round(ref['x1'] - ref['x0'], 3), round(ref['y1'] - ref['y0'], 3)]
            for k in VERSIONES:
                r = p[k]
                det = r['detectado']
                fila.extend([det['cl'] if det else '', round(det['p'], 6) if det else '',
                             round(r['iou'], 6), int(r['acierto'])])
            salida.writerow(fila)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('json', type=Path, help='archivo descargado en medir.html')
    parser.add_argument('--csv', type=Path, help='guardar una tabla de todos los pares')
    args = parser.parse_args()
    datos = json.loads(args.json.read_text(encoding='utf-8'))
    validar(datos)
    resumir(datos)
    if args.csv:
        if args.csv.resolve() == args.json.resolve():
            parser.error('Elige otro archivo para el CSV')
        guardar(datos, args.csv)


if __name__ == '__main__':
    main()
