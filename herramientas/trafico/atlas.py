"""Atlas original de 2048 px. Requiere Pillow, sin tipografías ni imágenes externas."""
from pathlib import Path
from math import cos, sin, tau, pi
from random import Random

from PIL import Image, ImageDraw

SALIDA = Path(__file__).resolve().parents[2] / 'recursos/modelos/trafico'
g = Random(13423)
imagen = Image.new('RGB', (2048, 2048), '#ffffff')

# Trazos propios en cuadrícula condensada para los números y las letras.
TRAZOS = {
    '0': '105061675818070110', '1': '02303038 1858', '2': '0210506163080868',
    '3': '0050616354245465675808', '4': '5058 40600565',
    '5': '600004546566580807', '6': '5010010718586765541405', '7': '00606128',
    '8': '105061635414030110 145465675818070514',
    '9': '0858676150100103145463',
    'A': '080210506268 0565', 'B': '080050616354045465675808', 'C': '6150100107185867',
    'D': '08004062664808', 'E': '60000868 0454', 'F': '600008 0454',
    'G': '61501001071858676434', 'H': '0008 0464 6068', 'I': '0060 3038 0868',
    'J': '6067581807', 'K': '0008 6005 2468', 'L': '000868', 'M': '0800346068',
    'N': '08006860', 'P': '08005061635404', 'R': '08005061635404 3468',
    'S': '615010010314546567581807', 'T': '0060 3038', 'U': '000718586760',
    'V': '0004386460', 'W': '0008356860', 'X': '0068 6008', 'Y': '003460 3438',
    'Z': '00600868', ' ': ''
}


def rotulo(d, cadena, x, y, escala, grosor, color, avance=8):
    for c in cadena:
        for l in TRAZOS[c].split():
            puntos = [(x + int(a) * escala[0], y + int(b) * escala[1])
                      for a, b in zip(l[::2], l[1::2])]
            d.line(puntos, fill=color, width=grosor, joint='curve')
        x += avance * escala[0]


def placa(num, letras):
    s = 4
    m = Image.new('RGB', (248 * s, 52 * s), '#f2f2eb')
    d = ImageDraw.Draw(m)
    d.rectangle((0, 0, 23 * s, 52 * s), fill='#113788')
    for j in range(12):
        t = j * tau / 12
        x, y = 11 * s + 7 * s * cos(t), 14 * s + 7 * s * sin(t)
        d.ellipse((x - 4, y - 4, x + 4, y + 4), fill='#f8d52c')
    rotulo(d, 'E', 7 * s, 29 * s, (1.45 * s, 1.75 * s), 8, '#ffffff')
    rotulo(d, '%04d' % num, 33 * s, 7 * s, (3.4 * s, 4.63 * s), 20, '#10131a', 8.6)
    rotulo(d, letras, 159 * s, 7 * s, (3.4 * s, 4.63 * s), 20, '#10131a', 8.6)
    d.rounded_rectangle((1, 1, m.width - 1, m.height - 1), radius=13, outline='#525457', width=4)
    return m.resize((248, 52), Image.Resampling.LANCZOS)


def pieza(rect, color):
    x, y, r, b = rect
    img = Image.new('RGB', (r - x, b - y), color)
    return img, ImageDraw.Draw(img)


def pegar(img, x, y, margen=6):
    w, h = img.size
    imagen.paste(img, (x, y))
    for j in range(1, margen + 1):
        imagen.paste(img.crop((0, 0, 1, h)), (x - j, y))
        imagen.paste(img.crop((w - 1, 0, w, h)), (x + w + j - 1, y))
        imagen.paste(img.crop((0, 0, w, 1)), (x, y - j))
        imagen.paste(img.crop((0, h - 1, w, h)), (x, y + h + j - 1))


def crear():
    for k in range(128):
        letras = g.choice('BCDFGHJKLMN') + ''.join(g.choice('BCDFGHJKLMNPRSTVWXYZ') for _ in range(2))
        pegar(placa(g.randrange(10000), letras), k % 8 * 256 + 4, k // 8 * 60 + 4, 4)
    neum, d = pieza((8, 970, 1016, 1160), '#303234')
    for x in range(-18, 1024, 18):
        for i in range(2):
            y = 10 + i * 92
            d.line([(x, y - 15), (x + 8, y + 29), (x, y + 58), (x + 8, y + 82)],
                   fill='#17181a', width=5)
    for y in [33, 75, 115, 156]:
        d.line((0, y + 4, 1008, y + 4), fill='#454647', width=2)
        d.line((0, y, 1008, y), fill='#0b0c0d', width=8)
    pegar(neum, 8, 970)
    parrilla, d = pieza((8, 1176, 1016, 1440), '#090a0d')
    for j in range(20):
        for i in range(53):
            x = i * 20 + (j % 2) * 10
            y = j * 15
            puntos = [(x + 10 * cos(tau * a / 6 + pi / 6), y + 10 * sin(tau * a / 6 + pi / 6))
                      for a in range(6)]
            d.line(puntos + [puntos[0]], fill='#28292d', width=3)
            d.line(puntos[:3], fill='#56565a', width=1)
    pegar(parrilla, 8, 1176)
    bus, d = pieza((8, 1456, 1016, 1616), '#090d0d')
    rotulo(d, '126   VALENCIA', 28, 24, (8.5, 13), 14, '#fdae25')
    for y in range(0, 160, 6):
        d.line((0, y, 1008, y), fill='#131610', width=1)
    for x in range(0, 1008, 6):
        d.line((x, 0, x, 160), fill='#131610', width=1)
    pegar(bus, 8, 1456)
    trama, d = pieza((8, 1632, 1016, 2024), '#f0eff0')
    d.polygon([(0, 0), (423, 0), (328, 392), (0, 392)], fill='#204854')
    d.polygon([(431, 0), (515, 0), (420, 392), (336, 392)], fill='#e8a541')
    d.polygon([(523, 0), (561, 0), (466, 392), (428, 392)], fill='#45737c')
    pegar(trama, 8, 1632)
    lona, d = pieza((1032, 970, 2032, 1288), '#f1f0eb')
    for y in range(318):
        p = 1 - y / 318
        v = int(211 + 33 * p ** .56)
        d.line((0, y, 1000, y), fill=(v, v, v - 4))
    d.polygon([(0, 213), (680, 213), (612, 274), (0, 274)], fill='#204854')
    d.polygon([(711, 213), (794, 213), (724, 274), (642, 274)], fill='#e1a33f')
    for i in range(26):
        x = i * 40
        d.line((x, 0, x, 318), fill='#919494', width=1)
        d.line((x + 1, 0, x + 1, 208), fill='#f6f7f6', width=1)
    pegar(lona, 1032, 970)
    flanco, d = pieza((1032, 1304, 1544, 1816), '#27282a')
    for r in (167, 174, 178, 236, 239, 248):
        d.ellipse((256 - r, 256 - r, 256 + r, 256 + r), outline='#343639', width=2)
    rotulo(d, '215 55 R16', 135, 38, (3.1, 3.2), 3, '#4b4c4e')
    rotulo(d, 'RADIAL', 176, 448, (3.5, 3.0), 3, '#4b4c4e')
    pegar(flanco, 1032, 1304)
    motor, d = pieza((1560, 1304, 2032, 1816), '#242629')
    for y in range(0, 512, 38):
        d.rectangle((0, y, 472, y + 24), fill='#141618')
        d.line((0, y + 24, 472, y + 24), fill='#43464d', width=4)
    pegar(motor, 1560, 1304)
    led, d = pieza((1032, 1832, 2032, 1960), '#a50916')
    for i in range(44):
        for j in range(6):
            x, y = 23 * i, 22 * j
            d.rounded_rectangle((x, y, x + 17, y + 14), 3, fill='#d62524')
            d.line((x + 4, y + 11, x + 12, y + 11), fill='#ff7766', width=2)
    pegar(led, 1032, 1832)
    # A más de 90 m el disco ocupa unos pocos píxeles. Conservar su dibujo
    # en el atlas evita enviar geometría individual de radios y tornillos.
    for j, radios in enumerate((5, 7, 8, 9, 10)):
        llanta, d = pieza((0, 0, 224, 224), '#303338')
        for r, color in [(110, '#c8c9cc'), (104, '#73787c'), (99, '#171a21'),
                         (78, '#52575b'), (71, '#5e6164'), (63, '#515453')]:
            d.ellipse((112 - r, 112 - r, 112 + r, 112 + r), fill=color)
        for k in range(radios):
            a = tau * k / radios
            def pos(r, t):
                return 112 + r * cos(t + a), 112 + r * sin(t + a)
            for signo in ((-1, 1) if radios == 5 else (1,)):
                t = signo * (.172 if radios == 5 else .089)
                e = .132 if radios == 9 else .092
                d.polygon([pos(24, -.24), pos(99, t - e), pos(99, t + e), pos(24, .24)], fill='#cacdd2')
                d.line([pos(25, -.24), pos(99, t - e)], fill='#808388', width=4)
            x, y = pos(21, 0)
            d.ellipse((x - 3, y - 3, x + 3, y + 3), fill='#212329')
        d.ellipse((97, 97, 127, 127), fill='#565b5f', outline='#cacbcf', width=3)
        pegar(llanta.resize((56, 56), Image.Resampling.LANCZOS), 1032 + j * 72, 1976)
    SALIDA.mkdir(exist_ok=True, parents=True)
    imagen.save(SALIDA / 'atlas.png', optimize=True)


if __name__ == '__main__':
    crear()
