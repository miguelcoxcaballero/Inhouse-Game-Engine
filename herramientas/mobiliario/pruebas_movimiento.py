"""Contrasta desde disco el movimiento y las normales con el esqueleto original."""
import json
import numpy as np
from caminar import FOTOGRAMAS, ZANCADA, posar
from forma import Forma, unidad
from personas import PERSONAS, PIE, TINTE, viandante
from verificar import BASE, leer, animacion


def reconstruir(b, origen, rango):
    """Decodificación independiente del horneado. Iguales canales que en TSL."""
    b = b.astype(float)
    xyz = ((b[:, :, :3]*256 + b[:, :, 4:7])/32767.5 - 1)*rango + origen
    v = b[:, :, [3, 7]]/127.5 - 1
    z = 1 - np.abs(v).sum(-1, keepdims=True)
    dorso = (1 - np.abs(v[:, :, ::-1])) * np.where(v >= 0, 1, -1)
    n = unidad(np.concatenate([np.where(z >= 0, v, dorso), z], axis=2))
    return xyz, n


def medir(persona, ficha):
    doc, attr = leer(BASE/ficha['archivo'])
    a = ficha['andar']
    mapa = animacion(ficha)
    assert a['fotogramas'] == FOTOGRAMAS
    assert abs(a['zancada'] - ZANCADA*persona.escala) < 1e-6
    inicio = 0
    errores = []
    for nivel in range(3):
        m = Forma(nivel)
        viandante(m, persona)
        vert, caras, anclas = m.datos()
        prim = doc['meshes'][nivel]['primitives'][0]
        origen = attr(prim['attributes']['POSITION'])
        assert np.array_equal(attr(prim['indices']).reshape(-1, 3), caras)
        assert np.allclose(origen, vert[:, :3], atol=1e-7, rtol=0)
        final = inicio + len(vert)
        xyz, n = reconstruir(mapa[:, inicio:final], origen, a['rango'])
        inicio = final
        referencia = np.stack([posar(persona, vert, anclas, j/FOTOGRAMAS)
                               for j in range(FOTOGRAMAS)] + [posar(persona, vert, anclas, None)])
        diferencia = np.max(np.abs(xyz - referencia[:, :, :3]))
        cosenos = (n*referencia[:, :, 3:6]).sum(-1)
        grados = np.rad2deg(np.arccos(cosenos.clip(-1, 1))).max()
        # Descontar la marcha del cuerpo para medir el deslizamiento del pie.
        # Solo la fase plana, sin el giro intencionado del talón y la puntera.
        deslizamiento = 0.
        for lado, inicio_paso in [(1, 0), (-1, FOTOGRAMAS//2)]:
            cuadros = np.arange(3, 10) + inicio_paso
            pie = xyz[cuadros][:, anclas % TINTE == PIE+lado]
            assert len(pie[0]) > 0
            pie[:, :, 2] += (cuadros*a['zancada']/FOTOGRAMAS)[:, None]
            assert np.max(np.abs(pie[:, :, 1].min(axis=1))) < .000015
            deslizamiento = max(deslizamiento, np.ptp(pie, axis=0).max())
        errores.append((diferencia, grados, deslizamiento))
        assert diferencia < .000014 and grados < 1 and deslizamiento < .00003, (
            persona.id, nivel, errores[-1])
    assert inicio == mapa.shape[1]
    return np.max(errores, axis=0)


if __name__ == '__main__':
    fichas = json.loads((BASE/'catalogo.json').read_text('utf-8'))['familias']
    ids = {x['id']: x for x in fichas if 'andar' in x}
    assert {p.id for p in PERSONAS} == set(ids)
    resultados = [medir(p, ids[p.id]) for p in PERSONAS]
    pos, ang, pie = np.max(resultados, axis=0)
    print(f'{len(ids)} personas × 3 niveles × {FOTOGRAMAS+1} poses verificadas')
    print(f'Máximos por eje en mm: posición {pos*1000:.5f}, pie {pie*1000:.5f}. '
          f'Error de normal {ang:.3f}°.')
