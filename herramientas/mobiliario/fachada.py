"""Piezas de vivienda en metros. Y es vertical y +Z sale hacia la calle."""
from functools import partial
from math import atan2, cos, sin, pi
import numpy as np
from forma import CERO

MARFIL = 'f1ebda'
BLANCO = 'f7f6eb'
HIERRO = '393c3b'
PAVON = '232b30'
CINC = '979e9f'
ALUMINIO = 'c0c6c5'
BRONCE = '9b7646'
GOMA = '34393b'
PINO = '966045'


def adosar(m, fn):
    """El punto de montaje es el centro inferior proyectado sobre la pared.

    Dejar 4 mm libres delante del muro evita que el fondo del objeto compita
    con la pared. El centrado horizontal lo determina cada módulo.
    """
    fn(m)
    y, z = np.min([p[:, 1:3].min(0) for p in m.partes], axis=0)
    for p in m.partes:
        p[:, 1] -= y
        p[:, 2] += .004 - z


def panel(m, x, y, z, w, h, color, mat=1):
    m.parche((x, y, z), (w, h), mat, color)


def banda(m, p, a, b, color, mat, pasos=24):
    """Anillo plano frontal, con radios a y b. Un radio nulo permite crear un disco."""
    x, y, z = p
    puntos, uv, caras = [], [], []
    for i in range(pasos+1):
        t = i*2*pi/pasos
        for r in (a, b):
            puntos.append((x + cos(t)*r, y + sin(t)*r, z))
            uv.append((.5+.5*cos(t)*r/b, .5-.5*sin(t)*r/b))
        if i:
            j = 2*i
            caras.extend((j-2, j-1, j+1))
            if a:
                caras.extend((j-2, j+1, j))
    m.pieza(puntos, [(0, 0, 1)]*len(puntos), uv, caras, color, mat)


def perfil_horizontal(m, p, tam, color, mat):
    """Larguero repetible sin solapar las tapas de sus dos vecinos."""
    w, h, d = tam
    with m.grupo(p):
        for lado in (-1, 1):
            m.parche((0, 0, lado*d/2), (w, h), mat, color, (0, (1-lado)*pi/2, 0))
            m.parche((0, lado*h/2, 0), (w, d), mat, color, (-lado*pi/2, 0, 0))


def ventilador(m, p, radio, detalle):
    """Aspas detrás de una parrilla de anillos y tirantes."""
    with m.grupo(p):
        k = 24 if detalle else 14
        banda(m, CERO, 0, radio, '303a39', 21, k)
        banda(m, (0, 0, .002), .921*radio, radio, 'cbcabb', 1, k)
        if detalle:
            for j in range(3):
                with m.grupo(r=(0, 0, j*2*pi/3)):
                    # El borde de salida de la pala se ensancha hacia el aro.
                    fila = [(0, .1), (.11, .33), (.09, .57), (-.09, .875),
                            (-.33, .77), (-.35, .63), (-.20, .31), (-.07, .1)]
                    m.pieza([(a*radio, b*radio, .003) for a,b in fila],
                            [(0,0,1)]*8, [(.5+a,b) for a,b in fila],
                            [1,2,6, 2,5,6, 2,4,5, 2,3,4, 0,1,6, 0,6,7], '58605d', 1)
            for i, f in enumerate((.39, .595, .785)):
                r = radio*f
                banda(m, (0, 0, .006), r-.0035, r, 'aeada0', 4, 16+4*i)
        for j in range(4 if detalle else 2):
            m.parche((0, 0, .009+j*.00025), (.006, radio*1.88), 4, 'bfc0b6', (0, 0, j*pi/4))
        banda(m, (0, 0, .012), 0, .225*radio, 'a09f92', 1, 12 if detalle else 8)


def clima(m, grande):
    """Split exterior apoyado en dos escuadras, con drenaje y tubo aislado."""
    w, h, d = (1.01, .793, .372) if grande else (.783, .527, .29)
    y, z = .147+h/2, .073+d/2
    frente = z+d/2
    wfan = min(h*.435,w*.337)
    xf = -w*.148
    m.caja((0, y, z), (w, h, d), MARFIL, 1, .014 if m.n==0 else 0)
    if m.n == 2:
        banda(m, (xf, y, frente+.003), 0, wfan, '404847', 21, 12)
        for x in (-.314*w, .314*w):
            m.parche((x, .075, z/2), (.045, np.hypot(.15,z)), 4, CINC, (atan2(z,.15),0,0))
        return
    ventilador(m, (xf, y, frente+.002), wfan, not m.n)
    panel(m, .319*w, y, frente+.003, .009, .95*h, 'a6a69e')
    panel(m, .39*w, y+.32*h, frente+.003, w*.115, .052, '647981')
    for s in (-1, 1):
        x = w*.314*s
        m.caja((x, .135, z), (.067, .036, d+.046), CINC, 4)
        m.caja((x, .164, .017), (.055, .328, .034), CINC, 4)
        if m.n == 0:
            m.tabla((x, .012, .023), (x, .123, d*.85), .035, .017, CINC, 4)
            m.caja((x, .084, z), (.035,.066,d+.038), '828886',4)
            for y1 in (.027, .293):
                m.barra((x, y1, .031), (x, y1, .043), .011, '7c807a', 4, 6, (False,True))
    # La salida en codo se mete en el plano del muro, a la derecha del equipo.
    a = w*.496
    m.tubo([(a,.255,z), (a+.051,.255,z), (a+.074,.281,z-.036),
            (a+.08,.367,.065), (a+.08,.378,.014)], .023, 'd9d4c6', 0,
            k=7 if not m.n else 4, lado=(0, 1, 0), tapas=False)
    if m.n == 0:
        m.tubo([(.426*w,.151,z), (.426*w,.053,z), (.42*w,.023,z-.056),
                (.42*w,.021,.011)], .011, 'aaa89c', 2, k=6, lado=(1,0,0), tapas=False)
        for s in (-1, 1):
            m.parche((s*(w*.5+.002), y+.021, z), (d*.74,h*.76), 21, '7e8580', (0,s*pi/2,0))
        for i in range(6):
            panel(m, .395*w, y-.26*h+.012*i, frente+.003, w*.116, .005, '989c96')
        panel(m,.39*w,y+.32*h,frente+.005,.078*w,.008,MARFIL)

def barandilla(m, tipo):
    """Tramo de medio metro. Eje X paralelo a la cornisa del balcón."""
    vidrio = tipo == 'vidrio'
    metal, mat = (ALUMINIO, 4) if vidrio else (HIERRO, 6)
    if m.n == 2:
        if vidrio:
            m.caja((0, .523, .036), (.496, .979, .014), '94abb0', 20)
        else:
            for x in (-.1875, -.0625, .0625, .1875):
                panel(m, x, .526, .021, .021, 1.052, metal, mat)
        perfil_horizontal(m, (0, 1.054, .029), (.5, .044, .058), metal, mat)
        perfil_horizontal(m, (0, .028, .03), (.5, .056, .04), metal, mat)
        return
    perfil_horizontal(m, (0, 1.056, .036), (.5, .04, .072), metal, mat)
    perfil_horizontal(m, (0, .052, .036), (.5, .04, .044), metal, mat)
    if vidrio:
        m.caja((0,.546,.046), (.492,.906,.012), '8fa4ac', 20)
        m.caja((-.227,.518,.018), (.042,1.036,.036), ALUMINIO,4)
        for y in (.16,.925):
            m.caja((-.217,y,.041),(.063,.032,.041),'969f9e',1)
        if not m.n:
            for y in (.16, .925):
                m.barra((-.203,y,.06),(-.203,y,.067),.009,CINC,4,8,(False,True))
            perfil_horizontal(m,(0,1.034,.037),(.5,.008,.052),GOMA,2)
            perfil_horizontal(m,(0,.074,.037),(.5,.01,.042),GOMA,2)
            panel(m,0,.979,.053,.48,.008,'d0dede',20)
            panel(m,0,.115,.053,.48,.016,'586b73',20)
            m.caja((-.216,.015,.028),(.065,.03,.046),CINC,4,.006)
        return
    for i in range(4):
        x = -.1875+i*.125
        m.caja((x,.520,.035),(.016,1.04,.019),PAVON,6)
        if m.n==0:
            for y in (.219, .828):
                m.torno((x,y,.035), [(-.019,.011),(-.009,.017),(.009,.017),(.018,.011)],
                        '4c4a43',6,k=5,tapas=False,suave=False)
    if tipo=='aros':
        # Cada óvalo es una pletina continua sobre un par de barrotes.
        for x in (-.125, .125):
            k = 20 if not m.n else 7
            t = np.linspace(0, 2*pi, k+1)
            m.tubo([(x+.107*sin(a),.524+.309*cos(a),.049) for a in t],
                   .010,HIERRO,6,k=5 if not m.n else 4,tapas=False)
            if not m.n:
                m.caja((x,.524,.046),(.216,.015,.013),HIERRO,6)
                m.barra((x,.524,.029),(x,.524,.075),.037,'7d6843',6,10)
    else:
        for i in (-1,1):
            t = np.linspace(0, 1, 21 if not m.n else 7)
            m.tubo([(i*.11*sin(a*2*pi), .213+.623*a, .049+i*.011) for a in t],
                   .011,HIERRO,6,k=5 if not m.n else 4,tapas=False)
        if not m.n:
            for j in (0,1):
                m.barra((0,.213+j*.623,.025),(0,.213+j*.623,.079),.031,'59544a',6,10)


def galeria(m):
    """Mirador cantábrico cerrado, con cuarterones y zócalo de madera pintada."""
    z = .693
    if m.n == 2:
        m.caja((0, 1.35, z/2), (.999,2.7,z), MARFIL,1)
        panel(m,0,.052,z+.004,1.,.102,'dedad0')
        panel(m,0,1.58,z+.004,.90,2.02,'7f9399',20)
        panel(m,0,1.58,z+.011,.042,2.04,BLANCO)
        panel(m,0,2.10,z+.009,.92,.05,BLANCO)
        return
    # El fondo se mantiene oscuro detrás de los cristales. Los dos
    # costados quedan cerrados también en el extremo de una fila.
    m.caja((0,1.349,.32),(.996,2.675,.64),'6a7b80',20)
    for x in (-.470, 0, .470):
        w = .051 if x else .047
        m.caja((x,1.355,.663),(w,2.56,.082), BLANCO,7)
    for y, h in ((.049,.098),(.521,.071),(2.09,.064),(2.644,.112)):
        perfil_horizontal(m,(0,y,.665),(1.,h,.088),BLANCO,7)
    for x in (-.236,.236):
        m.caja((x,.289,.656),(.425,.39,.044),MARFIL,1)
        if not m.n:
            panel(m,x,.292,.681,.367,.315,'bebaaa')
            m.caja((x,.292,.683),(.344,.288,.021),BLANCO,7,.009)
        for fila,(y,h) in enumerate(((1.304,1.51),(2.351,.470))):
            panel(m,x,y,.654,.43,h,'9aadb6' if fila else ('87969a' if x<0 else '788d93'),20)
            if not m.n:
                for s in (-1,1):
                    m.caja((x+.196*s,y,.663),(.019,h,.022),'d7d4cb',7)
                    m.caja((x,y+s*(h/2-.022),.667),(.383,.026,.031),'deddd5',7)
                if fila:
                    m.caja((x,y,.675),(.029,h,.029),BLANCO,7)
    if m.n==0:
        for y in (.554, 2.118, 2.668):
            perfil_horizontal(m,(0,y,.715),(1,.028,.064),'dddcd4',7)
            perfil_horizontal(m,(0,y-.022,.707),(1,.014,.028),'acaea6',7)
        for x in (-.467,.467):
            for y in (.73, 1.846, 2.315):
                m.barra((x,y-.04,.714),(x,y+.04,.714),.01,'898679',4,6)
        for x in (-.067,.067):
            for y in (1.2,1.285):
                m.barra((x,y,.651),(x,y,.702),.008,BRONCE,4,6,False)
            m.barra((x,1.195,.701),(x,1.29,.701),.009,BRONCE,4,6)

LONAS = (('2d6553','356b58'), ('dfb46b','f7edd1'))


def tela(m, x0, x1, perfil, tinte, reves=False):
    """Faja de lona entre dos costuras. El perfil sigue el despliegue en Y y Z."""
    for j, ((ya,za), (yb,zb)) in enumerate(zip(perfil, perfil[1:])):
        p = [(x0,ya,za), (x1,ya,za), (x1,yb,zb), (x0,yb,zb)]
        i = [0,2,1, 0,3,2]
        eje = np.hypot(zb-za, yb-ya)
        n = (0,(zb-za)/eje,(ya-yb)/eje)
        v, w = j/(len(perfil)-1), (j+1)/(len(perfil)-1)
        uv = [(0,v), (1,v), (1,w), (0,w)]
        m.pieza(p, [n]*4, uv, i, tinte, 51)
        if reves:
            m.pieza(p, [-np.array(n)]*4, uv, i[::-1], tinte, 51)


def faldon(m, x0, x1, y, z, color):
    if m.n:
        panel(m,(x0+x1)/2,y-.09,z,x1-x0,.18,color,51)
        return
    # El bajo remata cada franja con un festón y una cinta de ribete.
    for j in range(4):
        a,b = j/4,(j+1)/4
        xa,xb = x0+(x1-x0)*a,x0+(x1-x0)*b
        ya,yb = y-.134-.048*sin(a*pi),y-.134-.048*sin(b*pi)
        for p,q,c in ((y,y,color),(ya,yb,'ecdeb9')):
            l,r = (ya,yb) if p==y else (ya-.012,yb-.012)
            pts = [(xa,p,z),(xb,q,z),(xb,r,z),(xa,l,z)]
            uv = [(a,0),(b,0),(b,1),(a,1)]
            m.pieza(pts, [(0,0,1)]*4, uv, [0,2,1,0,3,2], c, 51)
            if p==y:
                m.pieza(pts, [(0,0,-1)]*4, uv, [0,1,2,0,2,3], c, 51)


def toldo(m, rayas, abierto):
    """Toldo de balcón de brazo articulado, eje de recogida y faldón ondulado."""
    colores = LONAS[int(rayas)]
    w, z, y = 2.54, (1.51 if abierto else .215), .212
    trozos = 5 if m.n==2 else 10
    for j in range(trozos):
        a, b = w*(j/trozos-.5), w*((j+1)/trozos-.5)
        tinte = colores[j%2]
        if abierto:
            pasos = 1 if m.n else 4
            curva = [(.867-.643*u-.035*sin(pi*u),.065+u*(z-.065))
                     for u in np.linspace(0,1,pasos+1)]
            tela(m,a,b,curva,tinte,True)
        elif m.n:
            tela(m,a,b,[(.316,.013),(.277,z),(.206,z)],tinte)
        else:
            m.barra((a,y+.012,.121),(b,y+.012,.121),.094,tinte,51,
                    14, (j==0, j+1==trozos))
        faldon(m,a,b,y+.008,z+.001,tinte)
    if m.n==2:
        return
    if abierto:
        k = 6 if m.n else 12
        m.barra((-1.29,.825,.082),(1.29,.825,.082),.055,ALUMINIO,1,k,tapas=False)
        m.barra((-1.29,.199,z-.028),(1.29,.199,z-.028),.028,MARFIL,1,k,tapas=False)
    for s in (-1, 1):
        m.caja((1.286*s,.766 if abierto else .197,.066),
               (.057,.204,.132),BLANCO,1,.005 if not m.n else 0)
        a = (s*1.263,.791 if abierto else .178,.102)
        b = (s*1.23,.181 if abierto else .19,z-.034)
        c = (s*1.01,.428,.713) if abierto else (s*.52,.138,.113)
        for p,q in ((a,c),(c,b)):
            m.tabla(p,q,.029,.041,ALUMINIO,4)
        if not m.n:
            for x1,y1,z1 in (a,b,c):
                m.barra((x1-.024,y1,z1),(x1+.024,y1,z1),.027,'918d7e',4,k=7)
            m.barra((s*1.287,.747 if abierto else .157,.015),a,.012,CINC,4,5,False)

def prenda(m, x, y, z, w, h, color, fase, tipo):
    """Tela con pinzas, pliegues y peso en el bajo. El aire separa el dobladillo del muro."""
    k = (6, 4, 1)[m.n]
    filas = (4, 1, 1)[m.n]
    puntos, normales, uv, indices = [], [], [], []
    for j in range(filas+1):
        v = j/filas
        for i in range(k+1):
            u = i/k
            s = (u-.5)*w
            rizo = 4*pi*u+fase
            xx = x+s*(1+.08*v)+.023*v*sin(fase)
            yy = y-h*v-(.011*sin(pi*u)+.007*cos(rizo))*(1-.5*v)
            zz = z+v*v*.048+(.006+.016*v)*sin(rizo+.4*v)
            puntos.append((xx,yy,zz))
            normales.append((-(.006+.016*v)*4*pi*cos(rizo+.4*v)/w,.096*v/h,1))
            uv.append((u,v))
            if i*j:
                a = len(puntos)-1
                indices.extend([a-k-2,a-1,a,a-k-2,a,a-k-1])
    capa = 50 if tipo=='pantalon' else 51
    m.pieza(puntos,normales,uv,indices,color,capa)
    if m.n < 2:
        m.pieza(puntos,-np.array(normales),uv,indices[::-1],color,capa)
    if not m.n:
        for i in (-1,1):
            m.caja((x+i*.43*w,y+.008,z+.008),(.014,.059,.022),PINO,3,r=(.17,0,.2*i))
    if tipo=='camisa':
        for s in (-1,1):
            m.parche((x+s*.575*w,y-h*.221,z+.012),(.136,.205),capa,color,(0,0,s*.38))
    if tipo=='toalla' and not m.n:
        for j in range(k):
            a = (filas-1)*(k+1)+j
            b = a+k+1
            r = np.array([puntos[a],puntos[a+1]])
            t = np.array([puntos[b],puntos[b+1]])
            p = np.vstack((r*.41+t*.59,r*.30+t*.70))
            p[:,2] += .003
            m.pieza(p,[(0,0,1)]*4,[(0,0),(1,0),(0,1),(1,1)],[0,2,3,0,3,1],'ecdfc8',51)


def tendedero(m):
    """Par de ménsulas de ventana, poleas y dos cuerdas combadas."""
    if m.n == 2:
        for s in (-1,1):
            m.parche((s*.90,.798,.228),(.456,.031),4,CINC,(0,s*pi/2,0))
    else:
        for x in (-.90,.90):
            m.caja((x,.798,.228),(.032,.026,.456),ALUMINIO,4)
            if not m.n:
                m.tabla((x,.57,.018),(x,.788,.371),.025,.024,CINC,4)
                m.caja((x,.703,.013),(.069,.292,.026),CINC,4)
                m.barra((x,.777,.416),(x,.814,.416),.032,'e3dcbf',2,9)
    for z in (.18,.417):
        if m.n==2:
            panel(m,0,.803,z,1.8,.015,CINC)
        else:
            pasos = 4 if not m.n else 2
            linea = [(x,.803-.038*(1-(x/.9)**2),z) for x in np.linspace(-.9,.9,pasos+1)]
            m.tubo(linea,.0048,'647165',2,k=4,lado=(0,0,1),tapas=False)
    for j,(x,z,w,h,tinte,tipo) in enumerate((
        (-.591,.417,.352,.481,'d6e4ec','camisa'),
        (.00,.417,.546,.671,'c37651','toalla'),
        (.48,.417,.198,.746,'375871','pantalon'),
        (.707,.417,.189,.753,'32526d','pantalon'),
        (-.217,.18,.43,.562,'e6e5d6','toalla'),
    )):
        y = .803-.038*(1-(x/.9)**2)
        prenda(m,x,y,z,w,h,tinte,1.7*j,tipo)


def antena(m):
    """Antena Yagi en mástil con reflector inclinado, bajada de coaxial y dos abrazaderas."""
    if m.n==2:
        m.caja((0,1.10,.324),(.04,2.2,.04),CINC,4)
        m.caja((0,2.105,.324),(1.72,.04,.034),ALUMINIO,4)
        panel(m,-.781,2.105,.355,.029,.546,CINC)
        for s in (-1,1):
            m.parche((s*.015,1.14,.162),(.324,.04),4,CINC,(0,s*pi/2,0))
        return
    if m.n:
        for y in (.16,1.14):
            m.caja((0,y,.162),(.06,.046,.324),CINC,4)
    m.barra((0,0,.324),(0,2.2,.324),.023,CINC,4,10 if not m.n else 5)
    m.caja((0,2.105,.324),(1.72,.033,.031),CINC,1)
    for x in np.linspace(-.405,.83,10 if not m.n else 6):
        d = .186-.039*x
        m.barra((x,2.13,.324-d),(x,2.13,.324+d),.0075,ALUMINIO,4,
                7 if not m.n else 4,tapas=False)
    for s in (-1,1):
        m.tabla((-.746,2.105,.324),(-.867,2.105+s*.261,.324),.023,.023,CINC,4)
        for t in ((.08,.38,.68,1.) if not m.n else (.12,1.)):
            x, y = -.746-.121*t, 2.105+s*.261*t
            m.barra((x,y,.039),(x,y,.609),.0095,ALUMINIO,4,7 if not m.n else 4,tapas=False)
    m.caja((-.538,2.102,.324),(.118,.079,.084),'9c5437',2)
    if not m.n:
        for y in (.16,1.14):
            m.caja((0,y,.145),(.052,.04,.29),CINC,4)
            m.barra((0,y-.025,.324),(0,y+.025,.324),.036,ALUMINIO,1,7)
            m.caja((0,y,.015),(.15,.077,.03),CINC,4)
        m.tubo([(-.544,2.07,.319),(-.519,1.962,.321),(-.368,1.92,.323),
                (-.109,1.949,.325),(-.025,1.887,.325),(-.022,.031,.331)],
               .008,'464846',2,k=5,tapas=False)
        m.caja((0,2.105,.348),(.105,.092,.03),'8d8c85',4)


def plato(m, radio):
    """Reflector con curvatura parabólica y normales analíticas en su eje local."""
    k, secciones = ((24,3),(10,1),(7,1))[m.n]
    p, uv, n = [(0,0,0)], [(.5,.5)], [(0,0,1)]
    f = []
    for j in range(1,secciones+1):
        u = j/secciones
        for i in range(k):
            x,y = u*cos(2*pi*i/k),u*sin(2*pi*i/k)
            p.append((radio*x,radio*y,.103*u*u))
            n.append((-.206*x/radio,-.206*y/radio,1))
            uv.append((.5+.5*x,.5-.5*y))
            a,b = 1+k*(j-1)+i, 1+k*(j-1)+(i+1)%k
            if j==1:
                f.extend([0,a,b])
            else:
                f.extend([a-k,a,b,a-k,b,b-k])
    m.pieza(p,n,uv,f,MARFIL,1)
    atras = np.subtract(p,(0,0,.009))
    m.pieza(atras,-np.array(n),uv,f[::-1],'b0afa7',1)
    if not m.n:
        m.torno((0,0,.097),[(-.013,radio*.99),(-.006,radio+.004),
                            (.008,radio+.004),(.012,radio-.006)],CINC,4,
                k=k,r=(pi/2,0,0),tapas=False)


def parabolica(m):
    """Parábola de 72 cm con brazo de alimentación, receptor y soporte a pared."""
    with m.grupo((0,.348,.224),(-.313,0,0)):
        plato(m,.36)
        if m.n==2:
            m.tabla((0,-.337,.092),(0,-.162,.446),.033,.033,HIERRO,1)
        else:
            m.tabla((0,-.30,.025),(0,-.185,.459),.025,.031,CINC,4)
            m.barra((0,-.185,.437),(0,-.124,.352),.032,HIERRO,2,9 if not m.n else 5)
            if not m.n:
                m.barra((0,-.126,.354),(0,-.12,.345),.034,BLANCO,0,10)
                m.caja((0,-.12,-.02),(.126,.285,.081),CINC,4,.008)
    if m.n==0:
        m.caja((0,.191,.013),(.131,.234,.026),CINC,4,.006)
        m.tubo([(0,.107,.016),(0,.107,.114),(0,.145,.154),(0,.311,.154)],
               .026,CINC,4,k=9,tapas=False,lado=(1,0,0))
    elif m.n==1:
        m.caja((0,.198,.109),(.087,.25,.218),CINC,4)
    else:
        for s in (-1,1):
            m.parche((s*.027,.226,.115),(.23,.135),4,CINC,(0,s*pi/2,0))


def chimenea(m):
    """Sombrerete prefabricado de hormigón sobre conducto de ventilación."""
    alto = .942 if m.n==2 else .827
    m.caja((0,alto/2,.238),(.438,alto,.432),'d3b798',16,.011 if not m.n else 0)
    if m.n==2:
        m.caja((0,1.025,.238),(.517,.191,.504),'92755e',5)
        return
    m.caja((0,.95,.238),(.329,.205,.317),'4f463c',6)
    for j in range(4):
        m.caja((0,.823+.091*j,.238),(.527,.047,.514),
               'b9a489',5,.009 if not m.n else 0)
    for x in (-.188,.188):
        for z in (.063,.412):
            m.caja((x,.952,z),(.047,.262,.044),'a49681',5)
    if not m.n:
        m.caja((0,.043,.238),(.511,.086,.51),'746d60',4,.007)
        for y in (.224,.432,.655):
            m.caja((0,y,.238),(.444,.006,.44),'aa926f',5)
        m.caja((0,1.117,.238),(.507,.023,.494),'cab89e',5,.006)

def persiana(m):
    """Cajón exterior y paño a medio bajar, con ranuras de ventilación."""
    # Dos guías verticales conservan la altura de la ventana al cambiar de nivel.
    if m.n==2:
        for x in (-.58,.58):
            panel(m,x,.733,.004,.046,1.466,MARFIL)
        m.caja((0,1.124,.039),(1.152,.794,.066),'d5d1bf',16)
        m.caja((0,1.492,.072),(1.226,.148,.144),MARFIL,1)
        return
    for x in (-.58,.58):
        m.caja((x,.729,.033),(.049,1.458,.066),'d9d7c8',1)
        if not m.n:
            panel(m,x-.016*np.sign(x),.704,.068,.009,1.406,'aba896')
    m.caja((0,1.492,.072),(1.226,.148,.144),MARFIL,1,.019 if not m.n else 0)
    m.caja((0,1.074,.039),(1.118,.703,.039),'b3aea2',16)
    m.caja((0,.711,.05),(1.121,.038,.047),'a39d92',4)
    for j in range(16):
        y = .753+.043*j
        if not m.n:
            m.caja((0,y,.057),(1.116,.041,.018),MARFIL,1,r=(-.18,0,0))
            if j<5:
                for x in np.linspace(-.492,.492,21):
                    panel(m,x,y-.014,.071,.023,.004,'918f87')
        else:
            panel(m,0,y,.061,1.116,.037,MARFIL)
    if not m.n:
        for x in (-.413,.413):
            m.barra((x,.71,.064),(x,.71,.098),.013,GOMA,2,k=8)
        m.caja((0,1.439,.145),(1.173,.015,.014),CINC,4)


def mallorquina(m):
    """Hoja de madera con lamas inclinadas, montantes, bisagras y pestillo."""
    madera = '50614f'
    if m.n==2:
        m.caja((0,.746,.028),(.574,1.492,.056),madera,3)
        for y in (.364,1.106):
            panel(m,0,y,.059,.438,.578,'394c3d',3)
        return
    for x in (-.251,.251):
        m.caja((x,.746,.035),(.072,1.492,.07),madera,3,.004 if not m.n else 0)
    for y,h in ((.052,.104),(.733,.095),(1.447,.09)):
        m.caja((0,y,.035),(.432,h,.069),madera,3)
    for inicio in (.126,.806):
        for j in range(12):
            y = inicio+j*.05
            if m.n:
                m.parche((0,y,.049),(.43,.066),3,'566954',(-.615,0,0))
            else:
                m.caja((0,y,.042),(.437,.065,.012),'62735f',3,r=(-.615,0,0))
                panel(m,0,y-.026,.066,.426,.006,'718072',3)
    if not m.n:
        for y in (.15,1.346):
            m.barra((-.296,y-.06,.05),(-.296,y+.06,.05),.014,PAVON,6,8)
            m.caja((-.227,y,.075),(.153,.032,.01),HIERRO,6)
            for x in (-.254,-.201,-.16):
                m.barra((x,y,.078),(x,y,.085),.005,CINC,4,5,(False,True))
        m.caja((.247,.728,.078),(.053,.102,.016),HIERRO,6)
        m.barra((.248,.751,.092),(.248,.674,.116),.009,CINC,6,6)


def portal(m):
    """Portal de aluminio anodizado con dos hojas de vidrio, zócalo e interfono."""
    mate, claro = '615443','b19c7e'
    m.caja((0,1.32,.031),(1.82,2.64,.062),mate,4)
    if m.n==2:
        for x in (-.393,.393):
            panel(m,x,1.208,.067,.713,1.802,'657677',20)
        panel(m,0,2.407,.068,1.64,.332,'869491',20)
        for x in (-.106,.106):
            panel(m,x,1.02,.079,.031,.436,claro,4)
        return
    for x in (-.846,0,.846):
        m.caja((x,1.32,.076),(.067 if x==0 else .126,2.638,.052),mate,4)
    for y,h in ((.034,.068),(.287,.046),(2.176,.082),(2.601,.077)):
        m.caja((0,y,.084),(1.81,h,.055),claro,4)
    for x in (-.411,.411):
        reflejo = '677b7e' if x<0 else '788789'
        panel(m,x,1.217,.073,.706,1.811,reflejo,20)
        panel(m,x,2.396,.073,.706,.318,'8a999b',20)
        panel(m,x,.163,.068,.717,.184,'9e8d77',16)
        a = .128*np.sign(x)
        m.barra((a,.786,.202),(a,1.332,.202),.019,ALUMINIO,4,k=10 if not m.n else 5)
        if not m.n:
            for d in (-1,1):
                m.caja((x+d*.352,1.217,.086),(.018,1.832,.036),claro,4)
                m.caja((x+d*.359,2.395,.084),(.021,.337,.029),claro,4)
                y = 1.051+d*.19
                m.barra((a,y,.065),(a,y,.203),.016,ALUMINIO,4,7,tapas=False)
                m.barra((a,y,.07),(a,y,.087),.033,mate,4,10)
            m.caja((x,.823,.096),(.739,.022,.031),mate,4)
            for j in range(4):
                panel(m,x,.107+.033*j,.072,.624,.003,mate,4)
    if m.n==0:
        m.caja((.841,1.276,.116),(.109,.324,.032),ALUMINIO,4,.006)
        panel(m,.841,1.365,.134,.08,.08,'585b53',21)
        for j in range(6):
            panel(m,.832,1.159+.026*j,.135,.043,.016,MARFIL)
            m.barra((.876,1.159+.026*j,.132),(.876,1.159+.026*j,.142),.008,PAVON,2,6,(False,True))
        m.caja((0,.018,.116),(1.79,.036,.055),'989e9c',4)


def garaje(m):
    """Portón seccional con tres ojos de buey, vierteaguas y cierre a ras."""
    verde = '65736c'
    m.caja((0,1.19,.041),(3.102,2.38,.082),'4a534f',16)
    if m.n==2:
        panel(m,0,1.162,.089,2.934,2.29,verde)
        for x in (-.85,0,.85):
            panel(m,x,1.894,.095,.395,.186,'3c4c51',20)
        return
    for x in (-1.526,1.526):
        m.caja((x,1.176,.069),(.068,2.352,.109),CINC,4)
    m.caja((0,2.353,.096),(3.136,.068,.178),ALUMINIO,1)
    for j in range(6):
        y = .216+j*.383
        m.caja((0,y,.083),(2.972,.375,.026),verde,1)
        if not m.n:
            for i in (-1,0,1):
                m.caja((0,y+i*.093,.096),(2.96,.008,.009),'76847d',1)
    for x in (-.845,0,.845):
        y=1.756
        if m.n:
            panel(m,x,y,.109,.413,.18,'293a42',20)
        else:
            m.caja((x,y,.11),(.431,.205,.03),PAVON,2,.014,k=3)
            panel(m,x,y,.127,.391,.17,'51646b',20)
    if not m.n:
        m.caja((0,.674,.119),(.188,.074,.035),PAVON,2,.006)
        m.barra((-.071,.676,.139),(.071,.676,.139),.011,CINC,4,8)
        m.caja((0,.03,.096),(2.953,.06,.034),GOMA,2)

def contadores(m):
    """Envolvente de acometida con mirillas, respiros y cierres."""
    m.caja((0,.375,.071),(.643,.75,.142),'b2ada3',16,.013 if m.n==0 else 0)
    if m.n==2:
        panel(m,0,.485,.145,.422,.141,'544f4a',20)
        return
    m.caja((0,.377,.142),(.591,.696,.027),'d0cabd',16,.006 if m.n==0 else 0)
    for x in (-.123,.123):
        m.caja((x,.489,.16),(.212,.155,.018),'696862',2)
        panel(m,x,.49,.172,.189,.133,'545754',20)
        if not m.n:
            panel(m,x,.468,.175,.094,.035,'b9b6a8')
            m.barra((x,.509,.173),(x,.509,.179),.021,'898b77',4,8,(False,True))
    for j in range(5):
        for x in (-.15,.15):
            altura = .108+.021*j
            if m.n:
                panel(m,x,altura,.157,.16,.008,'6b685d',16)
            else:
                m.caja((x,altura,.159),(.161,.013,.012),'aba699',1,r=(-.36,0,0))
                panel(m,x,altura-.004,.165,.148,.005,'625f56',1)
    if not m.n:
        for x in (-.236,.236):
            m.barra((x,.338,.15),(x,.338,.17),.014,'777972',4,6,(False,True))
        for y in (.212,.575):
            m.caja((-.291,y,.156),(.019,.087,.013),CINC,4)
        m.caja((0,.743,.09),(.67,.018,.172),'c4c0b9',4)


def bajante(m):
    """Conducción de PVC de 11 cm. La junta sale una vez por cada piso."""
    tubo = '98938b'
    k = (16,8,4)[m.n]
    m.barra((0,0,.091),(0,3,.091),.055,tubo,16,k,tapas=False)
    if m.n==2:
        m.caja((0,2.51,.035),(.059,.037,.07),CINC,4)
        return
    m.torno((0,.263,.091), [(-.044,.055),(-.035,.068),(.063,.068),(.071,.055)],
            'a6a19a',1,k=k,tapas=False)
    for y in (.583,2.538):
        m.barra((0,y-.018,.091),(0,y+.018,.091),.063,CINC,4,k=k)
        m.caja((0,y,.024),(.064,.046,.048),HIERRO,6)
        if not m.n:
            for x in (-.071,.071):
                m.caja((x,y,.092),(.022,.035,.01),'6e7471',6)
                m.barra((x,y,.074),(x,y,.113),.007,CINC,4,6)
    if not m.n:
        for y in (.291,.315):
            m.barra((0,y-.005,.091),(0,y+.005,.091),.071,'898479',4,16)


def farol(m):
    """Farol de pared con tejadillo, ménsula de fundición y difusor cálido."""
    k = 6
    m.caja((0,.354,.022),(.116,.342,.044),HIERRO,6,.007 if not m.n else 0)
    if m.n==2:
        m.torno((0,0,.361),[(0,.077),(.333,.16)],'eed9a3',7,k=4,tapas=False,suave=False)
        m.torno((0,0,.361),[(.333,.19),(.504,.015)],HIERRO,6,k=4,tapas=False,suave=False)
        m.parche((0,.548,.193),(.37,.111),6,HIERRO,(0,-pi/2,0))
        return
    m.torno((0,0,.361), [(.041,.094),(.318,.157)],'f8e3b4',7,k=k,tapas=False,suave=False)
    m.torno((0,0,.361), [(.316,.18),(.351,.18),(.457,.044),(.502,.013)],
            HIERRO,6,k=k,suave=False,fase=0)
    m.torno((0,0,.361), [(0,.028),(.033,.107),(.054,.103)],HIERRO,6,k=k,suave=False)
    for j in range(k):
        x,z = sin(2*pi*j/k),cos(2*pi*j/k)
        m.barra((.092*x,.038,.361+.092*z),(.157*x,.318,.361+.157*z),.009,
                PAVON,6,k=6 if not m.n else 4,tapas=False)
    m.tubo([(0,.481,.025),(0,.57,.113),(0,.617,.232),
            (0,.591,.338),(0,.548,.361),(0,.48,.361)],.022,HIERRO,6,
           k=9 if not m.n else 4,lado=(1,0,0),tapas=False)
    if not m.n:
        for y in (.231,.477):
            m.barra((0,y,.04),(0,y,.061),.018,BRONCE,4,8,(False,True))
        arco = np.linspace(.27, 1.91*pi, 18)
        m.tubo([(0,.452-.105*cos(t),.133+.107*sin(t)) for t in arco],
               .013,HIERRO,6,k=6,lado=(1,0,0))
        m.barra((0,.571,.213),(0,.611,.213),.023,BRONCE,4,8)
        m.torno((0,0,.361),[(.339,.179),(.347,.189),(.355,.181)],'635743',6,k=k,tapas=False)


# Identificadores estables para que el simulador seleccione el tipo de hueco,
# detalle y tamaño. Los repetibles declaran el paso de montaje en el catálogo.
PIEZAS = [
    ('clima', 'Unidad exterior de aire acondicionado', partial(clima, grande=False)),
    ('clima_grande', 'Aire acondicionado grande', partial(clima, grande=True)),
    ('forja_aros', 'Barandilla de óvalos', partial(barandilla, tipo='aros')),
    ('forja_ondas', 'Barandilla de ondas', partial(barandilla, tipo='ondas')),
    ('antepecho', 'Barandilla de aluminio y vidrio', partial(barandilla, tipo='vidrio')),
    ('galeria', 'Mirador acristalado del norte', galeria),
    ('toldo_verde', 'Toldo verde extendido', partial(toldo, rayas=False, abierto=True)),
    ('toldo_verde_recogido', 'Toldo verde recogido', partial(toldo, rayas=False, abierto=False)),
    ('toldo_rayas', 'Toldo listado extendido', partial(toldo, rayas=True, abierto=True)),
    ('toldo_rayas_recogido', 'Toldo listado recogido', partial(toldo, rayas=True, abierto=False)),
    ('tendedero', 'Tendedero de ventana', tendedero),
    ('antena', 'Antena de televisión', antena),
    ('parabolica', 'Antena parabólica', parabolica),
    ('chimenea', 'Chimenea de ventilación', chimenea),
    ('persiana', 'Persiana a media altura', persiana),
    ('mallorquina', 'Contraventana mallorquina', mallorquina),
    ('portal', 'Portal con interfono', portal),
    ('garaje', 'Portón de garaje', garaje),
    ('contadores', 'Caja de contadores', contadores),
    ('bajante', 'Bajante de pluviales', bajante),
    ('farol', 'Farol de pared', farol),
]
FACHADAS = [(i, t, partial(adosar,fn=fn), 'fachada', None) for i,t,fn in PIEZAS]
PASO_X = {'forja_aros':.5, 'forja_ondas':.5, 'antepecho':.5, 'galeria':1.}
PASO_Y = {'bajante':3., 'galeria':2.7}
