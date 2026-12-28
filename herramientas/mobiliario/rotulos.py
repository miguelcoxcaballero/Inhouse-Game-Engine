"""Pictogramas, paneles de transporte y portadas ficticias de prensa local."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def banda(j):
    """Componer con la proporción real del rótulo antes de reservar su UV."""
    fondo, leche = ('#b02e38' if j == 30 else '#184d46'), '#f7ecdb'
    placa = Image.new('RGB', (1600, 320), fondo)
    d = ImageDraw.Draw(placa)
    def rotular(x, y, cadena, pt, color=leche):
        d.text((x, y), cadena, fill=color, font=ImageFont.truetype('DejaVuSans-Bold.ttf', pt),
               anchor='mm')
    if j == 30:
        rotular(421, 139, 'Intercambiador', 78)
        rotular(336, 223, 'LÍNEAS URBANAS', 52, '#f4caba')
        for i, n in enumerate(['04', '17', '28']):
            x = 919+219*i
            d.rounded_rectangle((x-99, 64, x+99, 256), 28, fill=leche)
            rotular(x, 159, n, 106, '#202e34')
    else:
        for y in (46, 274):
            d.line((93, y, 1507, y), fill='#e8cc94', width=8)
        rotular(398, 161, 'PRENSA', 123)
        d.polygon([(716, 118), (758, 159), (716, 200), (674, 159)], fill='#f1c57b')
        rotular(1108, 161, 'REVISTAS', 123)
    return np.asarray(placa.resize((256, 256), Image.Resampling.LANCZOS)).astype(float)



def ciudad(j, Tinta):
    tinta = '#192c37'
    papel = '#f1ecde'
    azul = '#1b5285'
    amarillo = '#f5bc24'
    rojo = '#b12b32'
    verde = '#246a5a'
    t = Tinta({22: '#eeeade', 23: '#bab9a7', 24: '#9fabb2', 25: amarillo,
               26: azul, 27: '#082637', 33: papel, 34: '#d3d9d3'}.get(j, papel))
    d = t.d
    txt = t.texto
    if j == 22:  # Cristal estriado de las ópticas
        d.rectangle((0, 0, 512, 512), fill='#939590')
        for y in range(5, 517, 22):
            for x in range(9 if (y//22)%2 else -4, 516, 22):
                d.ellipse((x-10, y-10, x+10, y+10), fill='#f4f4f4', outline='#717171', width=2)
                d.ellipse((x-3, y-6, x+5, y+1), fill='#cacaca')
    if j == 23:
        d.polygon([(49, 385), (257, 36), (465, 385)], outline=tinta, width=26, fill='#f8c525')
        d.polygon([(266, 151), (207, 258), (253, 258), (219, 337),
                   (322, 219), (267, 219), (309, 151)], fill=tinta)
        txt(257, 428, 'RIESGO ELÉCTRICO', 37, tinta)
    if j == 24:
        for i in range(8):
            y = 41+55*i
            d.rounded_rectangle((24, y, 488, y+43), radius=9, fill='#7d8687')
            d.rounded_rectangle((34, y+17, 479, y+46), radius=8, fill='#303737')
            d.line((27, y, 482, y), fill='#dde2de', width=8)
    if j == 25:  # Símbolo postal genérico
        d.rounded_rectangle((81, 57, 431, 264), radius=8, outline=tinta, width=13)
        for l in [1, -1]:
            x = 256+166*l
            d.line((x, 254, 256, 122), fill=tinta, width=12)
        d.polygon([(97, 77), (417, 77), (256, 231)], fill=amarillo)
        d.line((89, 73, 256, 208, 423, 73), fill=tinta, width=16)
        txt(256, 345, 'CARTAS', 78, tinta)
        txt(256, 426, 'RECOGIDA DIARIA', 38, tinta)
    if j == 26:
        d.rounded_rectangle((36, 36, 476, 476), radius=26, outline='white', width=15)
        txt(246, 244, 'P', 354, 'white')
        txt(256, 421, 'ZONA AZUL', 46, 'white')
    if j == 27:
        txt(256, 92, 'ESTACIONAMIENTO', 42, '#bcf9ff')
        d.line((37, 171, 475, 171), fill='#729fa6', width=3)
        txt(256, 254, '09  45', 109, '#a0ebee')
        for y in (237, 273):
            d.ellipse((250, y-7, 264, y+7), fill='#a0ebee')
        txt(256, 382, 'INDIQUE MATRÍCULA', 32, '#82ced2')
        d.rectangle((73, 419, 442, 438), fill='#74bea8')
    if j == 28:
        d.rectangle((19, 21, 493, 102), fill=azul)
        txt(256, 62, 'TARIFAS', 59, 'white')
        for i, titulo in enumerate(['15 min    0,35 €', '30 min    0,65 €', '60 min    1,20 €', '120 min    2,50 €']):
            txt(256, 150+i*77, titulo, 38, tinta)
            d.line((45, 193+i*77, 467, 193+i*77), fill='#aabebf', width=3)
        txt(256, 461, 'MÁXIMO 2 HORAS', 34, azul)
    if j == 29:
        d.rectangle((0, 0, 511, 80), fill=rojo)
        txt(256, 50, 'RED URBANA', 42, papel)
        for campo, puntos in [
                (verde, [(80, 107), (80, 241), (205, 241), (317, 357), (443, 357)]),
                (azul, [(126, 398), (205, 324), (205, 241), (315, 132), (439, 132)]),
                (rojo, [(62, 347), (205, 347), (319, 241), (452, 241)])]:
            d.line(puntos, fill=campo, width=12, joint='curve')
            for x, y in puntos:
                d.ellipse((x-10, y-10, x+10, y+10), fill='white', outline=campo, width=5)
        for i, c in enumerate([verde, azul, rojo]):
            d.rectangle((60+i*144, 432, 166+i*144, 468), fill=c)
            txt(113+i*144, 450, ['04', '17', '28'][i], 26, 'white')
    if j in (30, 32):
        return banda(j)
    if j == 31:
        d.rectangle((0, 0, 511, 511), fill=azul)
        d.rounded_rectangle((113, 56, 399, 370), 51, fill='white')
        d.rounded_rectangle((134, 117, 378, 260), 22, fill=azul)
        for x in [166, 346]:
            d.rounded_rectangle((x-31, 310, x+31, 404), 13, fill='white')
            d.ellipse((x-20, 294, x+20, 334), fill=azul)
        d.line((181, 90, 330, 90), fill=azul, width=11)
        txt(256, 444, 'BUS', 58, 'white')
    if j in (33, 34):
        # Expositores con ediciones inventadas. Ninguna portada es una fotografía.
        seed = np.random.default_rng(42+j)
        colores = (tinta, rojo, verde, azul, '#eb923d', '#deced3', '#326f91')
        for fila in range(2):
            for col in range(3):
                x, y = 8+col*167, 8+fila*247
                fondo = colores[(fila*3 + col + j) % 7]
                d.rectangle((x, y, x+160, y+242), fill='#faf8ed', outline='#7d827a', width=2)
                d.rectangle((x+4, y+4, x+156, y+56), fill=fondo)
                titulo = (['La Costa', 'Barrio', 'Diario', 'Crónica', 'Hoy', 'La Plana'] if j == 33 else
                          ['Ruta', 'Cine', 'Aire', 'Casas', 'Jardín', 'Fruta'])[fila*3+col]
                txt(x+80, y+31, titulo, 38, 'white', 144)
                d.rectangle((x+12, y+69, x+148, y+133), fill='#8abcd7')
                d.polygon([(x+12, y+133), (x+12, y+102), (x+57, y+82),
                           (x+119, y+114), (x+148, y+92), (x+148, y+133)], fill=colores[(col+j)%7])
                for i in range(7):
                    for z in range(2):
                        xx = x+11+z*70
                        d.line((xx, y+148+i*12, xx+int(seed.integers(30, 65)), y+148+i*12),
                               fill=tinta, width=4)
    if j == 35:
        d.rectangle((0, 0, 511, 511), fill='#f9d782')
        d.ellipse((292, 39, 462, 209), fill='#e4623a')
        d.polygon([(0, 178), (244, 101), (373, 289), (511, 244), (511, 511), (0, 511)], fill='#267975')
        for i in (0, 1, 2):
            d.arc((-124, 177+i*22, 380, 472+i*22), 190, 335, fill=papel, width=4)
        txt(202, 102, 'VERANO', 68, tinta, 316)
        txt(256, 340, 'AL AIRE LIBRE', 68, papel)
        txt(256, 413, 'JULIO · PLAZA MAYOR', 33, papel)
    if j == 36:
        d.rectangle((0, 0, 511, 511), fill=amarillo)
        d.rounded_rectangle((24, 21, 488, 491), 40, fill=amarillo, outline=tinta, width=17)
        txt(256, 174, 'OBRAS', 107, tinta)
        d.rectangle((57, 288, 455, 304), fill=tinta)
        txt(256, 391, 'PRECAUCIÓN', 60, tinta)
    if j == 37:
        d.rectangle((0, 0, 511, 511), fill=papel)
        for i in range(-2, 4):
            x = i*245
            d.polygon([(x-123, 34), (x, 34), (x+123, 256), (x, 478), (x-123, 478),
                       (x, 256)], fill='#ca3c27')
    if j == 38:
        d.rectangle((0, 0, 511, 511), fill='#f7f6ec')
        txt(256, 258, '7', 428, '#171a19')
    if j == 39:
        d.rectangle((0, 0, 511, 511), fill='#094192')
        d.rounded_rectangle((24, 21, 488, 491), 36, outline='white', width=14)
        d.rounded_rectangle((61, 58, 451, 303), 12, fill='#faf9ed')
        d.arc((126, -104, 495, 252), 99, 167, fill=tinta, width=48)
        d.polygon([(110, 82), (192, 83), (205, 154), (153, 170), (119, 125)], fill=tinta)
        d.polygon([(255, 219), (270, 167), (360, 185), (366, 261), (296, 260)], fill=tinta)
        txt(255, 386, 'SOS', 150, 'white')
    if j == 40:
        d.rounded_rectangle((18, 19, 493, 492), 12, outline=tinta, width=13)
        txt(256, 100, 'AUXILIO', 81, tinta)
        d.line((58, 173, 454, 173), fill=rojo, width=12)
        txt(256, 238, 'PULSE EL BOTÓN', 42, tinta)
        txt(256, 312, 'Y ESPERE', 55, tinta)
        txt(256, 419, 'P. K.   107,7', 58, rojo)
    if j == 41:
        d.rectangle((0, 0, 511, 511), fill='#134780')
        d.rectangle((19, 23, 492, 489), outline='white', width=9)
        for i in range(3):
            x = 56 + 150*i
            d.polygon([(x, 54), (x+72, 54), (x+116, 255), (x+72, 458),
                       (x, 458), (x+44, 255)], fill='#fffdf8')
    if j == 42:
        d.rectangle((22, 23, 489, 490), outline='#151515', width=17)
        for s, y, h in [('COTO', 108, 121), ('PRIVADO', 244, 98), ('DE CAZA', 384, 82)]:
            txt(256, y, s, h, '#171512', 397)
    if j == 43:
        d.rounded_rectangle((25, 28, 487, 485), 21, fill='#343c42', outline='#efebd9', width=7)
        for i, frase in enumerate(['LÍNEA  20 kV', 'A · 0274', 'APOYO  19']):
            txt(256, 119+i*133, frase, 77, '#f4e7cd', 378)
    return t.fin()
