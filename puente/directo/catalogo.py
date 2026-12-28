"""Genera el índice público de integridad sin copiar el sistema ni las apps."""
import json
from pathlib import Path
from directo.sistema import DISCO, SISTEMA, verificar


def catalogo(indice):
    nucleo = SISTEMA['assets/unkernel-LNvgrJy9.wasm']
    assert indice['sha'] == SISTEMA[DISCO][1]
    return ('// Generado desde el Android base. Solo tamaños y sumas SHA-256.\n'
            'const CATALOGO = ' +
            json.dumps(dict(indice, nucleo=nucleo), sort_keys=True, indent=1) + ';\n')


if __name__ == '__main__':
    import sys
    salida = Path(__file__).with_suffix('.js')
    salida.write_text(catalogo(verificar(Path(sys.argv[1]))), encoding='utf-8')
