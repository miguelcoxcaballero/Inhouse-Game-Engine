"""Verifica el contrato entre el exportador de Blender y Fleet. Solo biblioteca estándar."""
import json
from pathlib import Path
from struct import unpack_from

BASE = Path(__file__).resolve().parents[2] / 'recursos/modelos/trafico'
TIPOS = ('utilitario', 'compacto', 'berlina', 'familiar', 'suv', 'furgoneta', 'autobus', 'camion')


def comprobar(condicion, mensaje):
    if not condicion:
        raise ValueError(mensaje)


def leer(tipo):
    datos = (BASE / (tipo + '.glb')).read_bytes()
    magic, version, largo, n, bloque = unpack_from('<4sIII4s', datos)
    comprobar((magic, version, largo, bloque) == (b'glTF', 2, len(datos), b'JSON'), tipo + ' · cabecera')
    g = json.loads(datos[20:20+n])
    tam, nombre = unpack_from('<I4s', datos, 20+n)
    binario = datos[28+n:]
    comprobar(nombre == b'BIN\x00' and tam == len(binario), tipo + ' · binario')
    return g, binario


def validar(tipo):
    g, binario = leer(tipo)
    extra = g['extras']
    comprobar(extra['tipo'] == tipo and extra['muestras'] > 0, tipo + ' · metadatos de horneado')
    comprobar(len(g['scenes']) == 6, tipo + ' · dos perfiles de tres escenas')
    comprobar(len(extra['ejes']) == (5 if tipo == 'camion' else 2), tipo + ' · ejes')
    comprobar(extra['via'] > 0 and extra['ejes'][0] > extra['ejes'][1], tipo + ' · orientación')
    totales, luces = [], {}

    def bytes_de(i):
        vista = g['bufferViews'][g['accessors'][i]['bufferView']]
        k = vista['byteOffset']
        return memoryview(binario)[k:k+vista['byteLength']]

    for lod, escena in enumerate(g['scenes']):
        piezas, total, ruedas, canales = set(), 0, [], set()
        for indice in escena['nodes']:
            nodo = g['nodes'][indice]
            malla = g['meshes'][nodo['mesh']]
            piezas.add(malla['name'])
            p = malla['primitives'][0]
            atributos = p['attributes']
            for attr in ['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0', '_ACABADO']:
                comprobar(attr in atributos, tipo + ' · atributo ' + attr)
            acabado = g['accessors'][atributos['_ACABADO']]
            comprobar(formato_correcto(acabado), tipo + ' · disposición de _ACABADO')
            valores = bytes_de(atributos['_ACABADO'])
            pos = bytes_de(atributos['POSITION']).cast('f')
            indices = bytes_de(p['indices']).cast('H')
            comprobar(len(indices) % 3 == 0 and max(indices) < acabado['count'], tipo + ' · índices')
            activos = set()
            # Hay vértices compartidos con el nivel completo que no se dibujan.
            # Verificar solo las caras activas, incluidas las luces del remolque.
            for j in range(0, len(indices), 3):
                cara = indices[j:j+3]
                tag = valores[cara[0] * 4 + 2]
                comprobar(tag == valores[cara[1] * 4 + 2] == valores[cara[2] * 4 + 2],
                          tipo + ' · canal interpolado entre dos piezas')
                canales.add(tag)
                if tag in (2, 3, 4, 6):
                    activos.add((tag, sum(pos[i * 3] for i in cara) < 0))
            clave = (malla['name'][:-1], lod % 3)
            if lod < 3:
                luces[clave] = activos
            else:
                comprobar(activos == luces[clave], f'{tipo} · {clave} · faltan luces')
            if nodo['name'].startswith('chapa'):
                comprobar(min(valores[4*i+3] for i in indices) < 245, tipo + ' · oclusión ambiental')
            if nodo['name'].startswith('rueda'):
                ruedas.append(nodo['mesh'])
                x, y, z = nodo['translation']
                comprobar(abs(x) == extra['via'] and y > 0 and z in extra['ejes'], tipo + ' · eje de rueda')
                if lod % 3 == 2:
                    suelo = y + min(pos[i*3+1] for i in indices)
                    comprobar(abs(suelo) < .0001, tipo + ' · contacto de la rueda lejana')
            total += g['accessors'][p['indices']]['count'] // 3
        nombres = {parte + str(lod) for parte in ['chapa', 'cristal', 'rueda']}
        if tipo == 'camion':
            nombres.add('remolque' + str(lod))
        comprobar(piezas == nombres, tipo + ' · faltan piezas')
        comprobar(len(ruedas) == len(extra['ejes']) * 2 and len(set(ruedas)) == 1, tipo + ' · ruedas')
        comprobar({1, 2, 3, 5, 10} <= canales and canales & {4, 6}, f'{tipo} · LOD {lod} · canales {canales}')
        if lod < 3:
            previsto = [40000, 8000, 1200][lod]
            comprobar(.84 * previsto < total < 1.16 * previsto, tipo + ' · presupuesto de detalle')
        else:
            comprobar(0 < total < [25000, 4000, 400][lod-3], tipo + ' · presupuesto de juego')
        totales.append(total)
    comprobar(totales == extra['triangulos'] + extra['juego'], tipo + ' · conteo por escena')
    print(f'{tipo:12}', ' '.join(f'{v:6}' for v in totales))


def formato_correcto(acabado):
    return acabado['type'] == 'VEC4' and acabado['componentType'] == 5121 and acabado['normalized']


if __name__ == '__main__':
    atlas = (BASE / 'atlas.png').read_bytes()
    comprobar(atlas[:8] == b'\x89PNG\r\n\x1a\n' and unpack_from('>2I', atlas, 16) == (2048, 2048), 'atlas')
    print('Tipo          Estudio               Juego')
    for tipo in TIPOS:
        validar(tipo)
    tamano = sum(p.stat().st_size for p in BASE.iterdir() if p.is_file())
    comprobar(tamano < 25_000_000, 'presupuesto de descarga')
    print(tamano, 'bytes de modelos y atlas')
