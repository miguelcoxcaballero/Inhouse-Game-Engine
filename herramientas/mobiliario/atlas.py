"""Atlas común. Microrelieve, desgaste y rótulos propios dibujados a resolución doble."""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BASE = Path(__file__).resolve().parents[2] / 'recursos' / 'modelos' / 'calle'
N = 256
# 0-7 plástico, chapa, neumático, listón, cinc, hormigón, hierro y pintura pulida
# 8-15 rótulos de residuos, bandas reflectantes, ficha de servicio y perforaciones
# 16-23 suciedad vertical, madera de testa, óxido, piedra, vidrio, rejilla y papel
# 24-37 alumbrado, servicios, terraza y obras. 38-43 arcenes y señalización rural.
# 44-47 mampostería, paja longitudinal, testa de la paca y cubierta de teja.
# 48-49 caliza y musgo. 50-55 denim, tejido, cuero, piel, pelo y punto.
Y, X = np.mgrid[0:N, 0:N].astype(float) / N
CARTEL = [
    ('RESTO', 'NO RECICLABLE', '#545e67'),
    ('ENVASES', 'LATAS Y BRICS', '#efbe20'),
    ('PAPEL', 'Y CARTÓN', '#1760a8'),
    ('VIDRIO', 'SOLO ENVASES', '#18774c'),
    ('ORGÁNICA', 'BIORRESIDUOS', '#815237'),
]


def matriz(rng, w, h=None):
    f = rng.standard_normal((h or w, w)).astype('f')
    return np.asarray(Image.fromarray(f).resize((N, N), Image.Resampling.BICUBIC))


def material(j):
    rng = np.random.default_rng(31241+j)
    gris, relieve, rough = 239., 0., 0.65
    polvo, medio, poro = matriz(rng, 6), matriz(rng, 42), matriz(rng, N)
    rayas = matriz(rng, 5, 216)
    if j in (0, 1, 2, 6, 7, 16):
        # Bordes rozados, polvo acumulado abajo, arañazos con dirección coherente.
        marcas = Image.new('L', (N, N))
        pincel = ImageDraw.Draw(marcas)
        for _ in range((56 if j != 7 else 9)):
            x, y = rng.integers(0, N, 2)
            v = rng.integers(4, 45)
            pincel.line((x, y, x+v, y+rng.integers(-12, 12)), int(rng.integers(24, 145)))
        ara = np.asarray(marcas, dtype=float)/255
        rug = {0: .54, 1: .44, 2: .86, 6: .68, 7: .25, 16: .57}[j]
        pie = np.clip(Y**5 * (1+.31*matriz(rng, 31, 4)+.14*poro), 0, 2)
        goteo = np.maximum(0, matriz(rng, 100, 4)-.64)*np.clip(.77-Y+.15*medio, 0, 1)
        gris = 242 + 2.8*polvo + 2.4*medio + 2.8*poro + 26*ara - (10 if j!=16 else 29)*pie
        gris -= (12 if j!=16 else 31)*goteo + (2 if j!=1 else 4.5)*rayas
        relieve = (.032 if j not in (2, 6) else .089)*poro - .28*ara+.06*medio
        rough = rug+.024*polvo+.041*poro+.18*ara+.1*pie
    elif j in (3, 17):
        v = (Y + .042*matriz(rng, 3, 8)+.014*matriz(rng, 5, 32))
        for cx, cy in [(.21, .59), (.74, .24), (.52, .87)]:
            v += .05*np.exp(-((X-cx)**2*110 + (Y-cy)**2*360))
        if j == 17:
            v = ((X-.65)**2 + (Y-.18)**2)**.5 + .032*polvo
        veta = np.sin(v * 123 + 2*polvo + .3*medio)
        grieta = np.clip(-rayas - 1.48, 0, 1)
        gris = 218 + 13*polvo+11*veta+10*rayas+5*poro-58*grieta
        relieve = veta*.21 + .11*rayas - .47*grieta + .07*poro
        rough = .59+.07*polvo - .036*veta + .16*grieta
    elif j == 4:
        celda = np.asarray(Image.fromarray(rng.standard_normal((55, 55)).astype('f'))
                           .resize((N, N), Image.Resampling.NEAREST))
        gris = 231 + 9*celda + 10*medio+7*poro+4*rayas
        rough = .42+.073*celda+.08*polvo+.05*poro
        relieve = celda*.07+poro*.05
    elif j in (5, 18, 19):
        hueco = np.maximum(0, matriz(rng, 128)+.4*medio-1.6)
        gris = 224 + 9*polvo + 11*medio + 14*poro - 42*hueco
        relieve = 1.43*polvo + .32*medio + .15*poro - .85*hueco
        rough = .79+.03*polvo+.06*poro
        if j == 18:
            ox = np.clip(.46*matriz(rng, 18)+.42*polvo, 0, 1)
            gris = np.stack((gris*(1-.39*ox), gris*(1-.67*ox), gris*(1-.81*ox)), axis=2)
            rough = .51 + .4*ox + .03*poro
    elif j in (15, 21):
        u, v = X*28, Y*12
        dis = ((u+np.floor(v)*.5)%1-.5)**2+((v%1)-.5)**2
        hueco = np.clip((.091-dis)*38, 0, 1)
        relieve = .04*poro - hueco*2.15
        gris = 248 - hueco*201 + 3*poro
        rough = .54 + .3*hueco + .03*poro
    elif j == 20:
        gris = 231 + 2*poro + 14*polvo - 58*Y
        rough = .14 + .008*poro
        relieve = .004*medio
    elif j == 44:
        # Hiladas irregulares con junta seca oscura. El modelo cercano usa
        # piedras independientes con textura 19 y un núcleo de mampostería.
        bandas = (Y + .013*polvo + .003*medio)*5
        piso = np.floor(bandas)
        u = (X+.01*polvo+.004*medio)*(8.3+1.12*np.cos(piso*1.6)) + piso*.57
        distancia = np.minimum(.5-np.abs(u%1-.5), .55-1.11*np.abs(bandas%1-.5))
        hueco = np.clip(1.02-13*distancia+.14*medio+.062*poro, 0, 1)
        relieve = 1.4*polvo + .44*medio + .17*poro - 2.9*hueco
        variacion = np.cos(np.floor(u)*37+piso*44)
        gris = 208.+19*polvo+17*medio+10*poro+15*variacion-104*hueco
        rough = .84+.034*poro+.09*hueco
    elif j in (45, 46):
        veta = matriz(rng, 213, 11)
        if j == 46:
            radio = np.hypot(X-.5, Y-.5)
            onda = np.sin(241*radio+.8*polvo+medio*.32)
            tiras = .8*onda+.44*poro+.27*medio + .13*veta
        else:
            tiras = veta + .64*matriz(rng, 241, 53) + .29*poro
        gris = 217 + 12*polvo + 17*tiras + 16*poro + 7*medio
        relieve = .26*tiras + .15*poro + .32*polvo
        rough = .86+.04*poro
    elif j == 47:
        hilada = Y*9
        onda = np.cos(X*2*math.pi*11)
        labio = np.maximum(0, 1-10*(hilada%1))
        grieta = np.clip(1.15-1.6*(1-onda), 0, 1)
        gris = 211+11*polvo+6*medio+11*poro-67*labio+16*onda-14*grieta
        relieve = 1.3*onda+.12*poro+.08*medio-1.26*labio
        rough = .67+.04*polvo+.042*poro
    elif j in (48, 49):
        cristal = matriz(rng, 94, 135)
        veta = matriz(rng, 9, 15)
        cal = np.clip(veta+.32*medio+.6*polvo, -.5, .5)
        poros = np.clip(-1.21+.8*cristal+.6*medio+.7*poro, 0, 1)
        grieta = np.clip(1.05-np.abs(veta+.52*polvo+.087*medio)*7, 0, 1)
        relieve = 1.05*polvo + .47*veta + .44*medio + .17*cristal - .9*poros - .56*grieta
        gris = 224+12*polvo+18*cal+12*medio+13*poro+11*cristal-56*poros-17*grieta
        rough = .84+.047*cristal+.094*poros
        if j == 49:
            musgo = np.clip((matriz(rng, 6, 9)-.98)*2.1+.37*medio+.32*poro, 0, 1)
            gris = np.stack((gris*(1-.45*musgo), gris*(1-.34*musgo), gris*(1-.55*musgo)), axis=2)
    elif 50 <= j <= 55:
        urdimbre = np.sin(2*math.pi*(X*73+Y*43)) * np.cos(2*math.pi*(X*31-Y*26))
        pliegue = matriz(rng, 25, 4)
        if j==50:
            roto = np.maximum(0, .56*polvo+.29*pliegue)
            gris = 214+19*roto+13*urdimbre+6*medio+9*poro
            relieve = .08*poro+.24*urdimbre+.26*polvo
            rough = .82+.042*poro
        if j==51:
            gris = 232+7*urdimbre+3*pliegue+3*medio+6*poro
            relieve = .09*urdimbre+.16*pliegue+.043*poro
            rough = .78+.04*poro
        if j==52:
            surco = np.maximum(0, .85-np.abs(medio)*2.5)
            gris = 229+6*polvo-13*surco+6*poro
            relieve = .12*medio-.17*surco+.06*poro
            rough = .45+.06*polvo+.09*surco
        if j==53:
            gris = 247+1.4*polvo+1.3*medio+2.7*poro
            relieve = .017*poro
            rough = .62+.017*medio
        if j==54:
            mechon = matriz(rng, 127, 6)
            gris = 217+12*mechon+12*pliegue+6*poro
            relieve = .18*mechon+.32*pliegue+.043*poro
            rough = .54+.054*pliegue
        if j==55:
            punto = np.sin(X*366 + 2.4*np.sin(Y*310))
            gris = 224+13*punto+5*pliegue+8*poro
            relieve = .13*punto+.08*poro+.07*polvo
            rough = .86+.04*poro
    else:
        gris = 246 + .85*poro
    return gris, relieve, rough


class Tinta:
    def __init__(self, base='#f7f5eb'):
        self.im = Image.new('RGB', (512, 512), base)
        self.d = ImageDraw.Draw(self.im)

    def texto(self, x, y, frase, tam, color, ancho=434, fuente='DejaVuSans-Bold.ttf'):
        while tam > 8:
            f = ImageFont.truetype(fuente, tam)
            if f.getlength(frase) < ancho:
                break
            tam -= 1
        self.d.text((x, y), frase, fill=color, font=f, anchor='mm')

    def fin(self):
        return np.asarray(self.im.resize((N, N), Image.Resampling.LANCZOS)).astype(float)


def etiqueta(j):
    t = Tinta()
    d = t.d
    txt = '#202936'
    if j in range(8, 13):
        k = j-8
        nombre, detalle, tono = CARTEL[k]
        tint = txt if k == 1 else 'white'
        d.rounded_rectangle((24, 23, 488, 489), radius=36, fill=tono, outline='white', width=8)
        d.rounded_rectangle((44, 44, 468, 468), radius=22, outline=tint, width=3)
        t.texto(256, 357, nombre, 78, tint, 400)
        t.texto(256, 423, detalle, 37, tint, 379)
        if k == 0:  # Bolsa con nudo
            d.polygon([(222, 113), (206, 80), (261, 96), (297, 78), (287, 113)], fill=tint)
            d.polygon([(224, 132), (285, 132), (343, 229), (173, 229)], fill=tint)
            d.rounded_rectangle((171, 197, 343, 287), 44, fill=tint)
            d.line((228, 172, 206, 223, 204, 242), fill=tono, width=8)
        if k == 1:  # Botella de plástico y lata
            d.rectangle((181, 73, 226, 94), fill=tint)
            d.polygon([(183, 104), (224, 104), (250, 149), (250, 274), (157, 274), (157, 149)], fill=tint)
            for y in range(166, 244, 22):
                d.line((167, y, 237, y), fill=tono, width=7)
            d.rounded_rectangle((270, 143, 357, 277), 13, fill=tint)
            d.line((273, 163, 354, 163), fill=tono, width=7)
            d.line((273, 255, 354, 255), fill=tono, width=7)
        if k == 2:
            d.polygon([(147, 127), (226, 83), (368, 120), (283, 165)], fill=tint)
            d.polygon([(147, 141), (275, 178), (275, 283), (147, 243)], fill=tint)
            d.polygon([(289, 178), (367, 134), (367, 237), (289, 283)], fill=tint)
            d.line((212, 101, 249, 112, 173, 150, 173, 177), fill=tono, width=10)
        if k == 3:
            d.rounded_rectangle((157, 149, 235, 286), 21, fill=tint)
            d.rectangle((178, 71, 214, 181), fill=tint)
            d.rectangle((170, 72, 222, 88), fill=tint)
            d.rounded_rectangle((256, 178, 354, 285), 22, fill=tint)
            d.rectangle((260, 151, 350, 168), fill=tint)
            d.line((180, 189, 180, 258), fill=tono, width=7)
            d.line((278, 208, 278, 256), fill=tono, width=7)
        if k == 4:
            d.polygon([(174, 245), (170, 190), (211, 132), (342, 74),
                       (330, 195), (297, 245), (226, 260)], fill=tint)
            d.line((176, 262, 281, 156), fill=tono, width=11)
            d.line((144, 294, 180, 258), fill=tint, width=11)
            d.line((231, 211, 278, 205), fill=tono, width=11)
        return t.fin()
    if j == 13:
        for i in range(-2, 4):
            x = i * 198
            d.polygon([(x, 512), (x+92, 512), (x+404, 0), (x+312, 0)], fill='#d94232')
        d.rectangle((21, 21, 491, 491), outline='#ded9ce', width=8)
    if j == 14:
        d.rectangle((21, 21, 491, 491), outline=txt, width=5)
        t.texto(256, 98, 'LIMPIEZA URBANA', 50, txt)
        d.line((56, 144, 456, 144), fill=txt, width=5)
        t.texto(256, 215, 'Nº  0473', 84, txt)
        for i in range(62, 457, 6):
            if (i * 13 + i**3) % 31 > 9:
                d.line((i, 290, i, 384), fill=txt, width=i % 5 + 2)
        t.texto(256, 424, 'SERVICIO MUNICIPAL', 32, txt)
    return t.fin()


def compilar():
    color, normal, rugo = [Image.new('RGB', (8*N, 8*N), p)
                           for p in ['white', (128, 128, 255), (255, 156, 0)]]
    from rotulos import ciudad
    for j in range(56):
        gris, altura, rug = material(j)
        if 8 <= j <= 14:
            gris = etiqueta(j) * (gris/250)[..., None]
        if 22 <= j <= 43:
            gris = ciudad(j, Tinta) * (gris/249)[..., None]
        if gris.ndim == 2:
            gris = np.repeat(gris[:, :, None], 3, axis=2)
        v, u = np.gradient(np.broadcast_to(altura, (N, N)))
        n = np.stack((-u, v, np.ones_like(u)), axis=2)
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        a = np.ones_like(u)
        for img, pix in [(color, gris), (normal, 127.5*(1+n)),
                         (rugo, 255*np.stack((a, rug*a, a*0), axis=2))]:
            rec = Image.fromarray(np.uint8(np.clip(pix+.5, 0, 255)))
            img.paste(rec, ((j % 8)*N, (j//8)*N))
    BASE.mkdir(parents=True, exist_ok=True)
    for nombre, img, calidad in [('color', color, 91), ('normal', normal, 83), ('rugosidad', rugo, 86)]:
        img.save(BASE/(nombre+'.webp'), quality=calidad, method=5, exact=True)


if __name__ == '__main__':
    compilar()
