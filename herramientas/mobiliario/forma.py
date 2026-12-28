"""Modelado en metros, +Y arriba y +Z al frente. Todos los ángulos están en radianes."""
from contextlib import contextmanager
from functools import lru_cache
from math import cos, sin, pi
import numpy as np


def unidad(v):
    return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))


def rotar(r):
    if isinstance(r, np.ndarray):
        return r
    a, b, c = r
    return (np.array([[cos(b), 0, sin(b)], [0, 1, 0], [-sin(b), 0, cos(b)]])
            @ np.array([[1, 0, 0], [0, cos(a), -sin(a)], [0, sin(a), cos(a)]])
            @ np.array([[cos(c), -sin(c), 0], [sin(c), cos(c), 0], [0, 0, 1]]))


def orientar(eje, lado=(1, 0, 0)):
    y = unidad(np.array(eje, float))
    if abs(y @ lado) > .999:
        lado = (0, 0, -1)
    z = unidad(np.cross(lado, y))
    return np.stack((np.cross(y, z), y, z), axis=1)


@lru_cache(maxsize=256)
def lineal(hexadecimal):
    rgb = np.array(list(bytes.fromhex(hexadecimal.lstrip('#')))) / 255.
    return np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)


def baldosa(num, uv):
    """Orígenes glTF en la esquina superior izquierda. Margen para mipmaps."""
    return ((np.array([num % 8, num // 8]) + .035 + .93 * np.asarray(uv)) / 8)


CERO = (0, 0, 0)


class Forma:
    def __init__(self, nivel):
        self.n = nivel
        self.R, self.P = np.eye(3), np.zeros(3)
        self.partes, self.caras, self.cuenta = [], [], 0
        self.ancla, self.anclas = 0, []

    @contextmanager
    def grupo(self, p=CERO, r=CERO, ancla=None):
        giro, pos, a = self.R, self.P, self.ancla
        self.R, self.P = giro @ rotar(r), pos + giro @ p
        if ancla is not None:
            self.ancla = ancla
        try:
            yield
        finally:
            self.R, self.P, self.ancla = giro, pos, a

    def pieza(self, p, normal, uv, indices, color, mat):
        p = np.asarray(p).reshape(-1, 3) @ self.R.T + self.P
        n = unidad(np.asarray(normal).reshape(-1, 3) @ self.R.T)
        tex = baldosa(mat, np.asarray(uv).reshape(-1, 2))
        rgb = lineal(color) if isinstance(color, str) else color
        rgb = np.broadcast_to(rgb, p.shape)
        f = np.array(indices, dtype=int).reshape(-1, 3)
        self.caras.append(f + self.cuenta)
        self.partes.append(np.column_stack((p, n, tex, rgb)))
        self.anclas.append(np.full(len(p), self.ancla, dtype=int))
        self.cuenta += len(p)

    def parche(self, p, tam, mat, color='ffffff', r=CERO, uv=(0, 0, 1, 1)):
        """Cara simple. En el atlas la cara pintada se ve desde +Z."""
        x, y = np.array(tam) / 2
        a, b, c, d = uv
        with self.grupo(p, r):
            self.pieza([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)],
                       [(0, 0, 1)] * 4, [(a, d), (c, d), (c, b), (a, b)],
                       [0, 1, 2, 0, 2, 3], color, mat)

    def caja(self, p, tam, color, mat=0, b=0, r=CERO, k=1):
        """Bloque de cantos vivos o con bisel y radios en los cuatro montantes."""
        w, h, d = tam
        if b:
            b = min(b, min(tam)*.42)
            t = min(b * .55, h * .33)
            self.perfil(p, [(-h/2, w-t*2, d-t*2, b-t), (-h/2+t, w, d, b),
                            (h/2-t, w, d, b), (h/2, w-t*2, d-t*2, b-t)],
                        color, mat, k=k, r=r, suave=False)
            return
        with self.grupo(p, r):
            for i in (-1, 1):
                self.parche((0, 0, i*d/2), (w, h), mat, color, (0, (i-1)*pi/2, 0))
                self.parche((i*w/2, 0, 0), (d, h), mat, color, (0, i*pi/2, 0))
                self.parche((0, i*h/2, 0), (w, d), mat, color, (-i*pi/2, 0, 0))

    def tabla(self, a, b, w, d, color, mat=0, bisel=0, lado=(1, 0, 0)):
        v = np.subtract(b, a)
        self.caja(a + v/2, (w, np.linalg.norm(v), d), color, mat, bisel, orientar(v, lado))

    def superficie(self, filas, color, mat, tapas, suave=True, ns=None):
        """Contornos cerrados. Recorrido frontal → derecha → trasera → izquierda."""
        f = np.asarray(filas, dtype=float)
        m, l = f.shape[:2]
        giro = unidad(np.roll(f, -1, axis=1)-f)
        du = unidad(giro + np.roll(giro, 1, axis=1))
        if ns is not None:
            du = np.asarray(ns)
        v = np.linalg.norm(np.diff(f, axis=0), axis=2).mean(axis=1)
        v = np.r_[0, np.cumsum(v)]
        v = 1 - v / max(v[-1], 1e-8)
        u = np.linalg.norm(f-np.roll(f, 1, axis=1), axis=2).mean(axis=0)
        u = np.r_[0, np.cumsum(np.roll(u, -1))]
        u = u / max(u[-1], 1e-8)
        uv = np.stack(np.meshgrid(u, v), axis=2)
        def unir(pos, norm, coord):
            i = np.arange(len(pos)*(l+1)).reshape(-1, l+1)[:-1, :-1].ravel()
            ids = i[:, None] + [0, 1, l+2, 0, l+2, l+1]
            self.pieza(np.concatenate((pos, pos[:, :1]), axis=1),
                       np.concatenate((norm, norm[:, :1]), axis=1), coord, ids, color, mat)
        dy = unidad(np.diff(f, axis=0))
        if suave:
            dv = np.concatenate((dy[:1], unidad(dy[1:]+dy[:-1]), dy[-1:]))
            unir(f, np.cross(du, dv), uv)
        else:
            for j in range(m-1):
                unir(f[j:j+2], np.cross(du[j:j+2], dy[j:j+1]), uv[j:j+2])
        if isinstance(tapas, bool):
            tapas = (tapas, tapas)
        for j, cerrar in zip((0, -1), tapas):
            if not cerrar:
                continue
            pts = f[j]
            n = unidad(np.cross(pts[1]-pts[0], pts[-1]-pts[0]))
            ix = np.arange(1, l-1)
            ids = np.stack((ix*0, ix, ix+1), axis=-1)
            if j == 0:
                n, ids = -n, ids[:, ::-1]
            e = unidad(pts[1] - pts[0])
            xy = pts @ np.stack((e, np.cross(e, n)), axis=1)
            uv2 = (xy - xy.min(axis=0)) / np.maximum(np.ptp(xy, axis=0), 1e-10)
            self.pieza(pts, [n] * l, uv2, ids, color, mat)

    def perfil(self, p, contornos, color, mat=0, k=2, r=CERO, tapas=True, suave=True):
        """Contornos (altura, ancho, fondo, radio [, desplazamiento x, z])."""
        filas, derivadas = [], []
        for y, w, d, radio, *offset in contornos:
            cx, cz = offset or (0, 0)
            a, b = w/2, d/2
            radio = min(radio, min(a, b)*.999)
            fila, tu = [], []
            for j, (i, l) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))):
                for h in range(k+1):
                    ang = (j + h/k) * pi/2
                    fila.append([cx+i*(a-radio)+radio*sin(ang), y, cz+l*(b-radio)+radio*cos(ang)])
                    tu.append([cos(ang), 0, -sin(ang)])
            filas.append(fila)
            derivadas.append(tu)
        with self.grupo(p, r):
            self.superficie(filas, color, mat, tapas, suave, derivadas)

    def torno(self, p, perfil, color, mat=0, k=16, r=CERO, tapas=True, suave=True, fase=0):
        """Cada anillo es (altura, radio en X [, radio en Z, dx, dz])."""
        a = np.arange(k)*2*pi/k + fase
        filas = []
        for y, rx, *otros in perfil:
            rz = otros[0] if otros else rx
            x, z = otros[1:] if len(otros) > 1 else (0, 0)
            filas.append(np.column_stack((x+rx*np.sin(a), np.full(k, y), z+rz*np.cos(a))))
        with self.grupo(p, r):
            self.superficie(filas, color, mat, tapas, suave)

    def barra(self, a, b, radio, color, mat=0, k=12, tapas=True, bisel=0):
        v = np.subtract(b, a)
        h = np.linalg.norm(v)
        fila = [(0, radio), (h, radio)]
        if bisel:
            t = min(h/3, radio*.55, bisel)
            fila = [(0, radio-t), (t, radio), (h-t, radio), (h, radio-t)]
        self.torno(a, fila, color, mat, k=k, r=orientar(v), tapas=tapas, suave=not bisel)

    def tubo(self, puntos, radio, color, mat=0, k=10, lado=(0, 0, 1), tapas=True):
        """Recorre una trayectoria plana conservando una referencia perpendicular."""
        p = np.array(puntos, float)
        d = unidad(np.diff(p, axis=0))
        tangentes = np.concatenate((d[:1], unidad(d[1:]+d[:-1]), d[-1:]))
        a = np.arange(k)*2*pi/k
        sec = radio * np.column_stack((np.sin(a), a*0, np.cos(a)))
        filas = [pos+sec@orientar(t, lado).T for pos, t in zip(p, tangentes)]
        self.superficie(filas, color, mat, tapas)

    def datos(self):
        vert = np.concatenate(self.partes)
        f = np.concatenate(self.caras)
        i, j, k = vert[f, :3].transpose(1, 0, 2)
        vale = np.linalg.norm(np.cross(j-i, k-i), axis=1) > 5e-11
        f = f[vale]
        usados, orden = np.unique(f, return_inverse=True)
        return vert[usados], orden.reshape(-1, 3), np.concatenate(self.anclas)[usados]
