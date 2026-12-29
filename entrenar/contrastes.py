"""Cuatro versiones de la misma vista de autovía, sin tocar las fotos de la prueba principal."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from auditar import huella
from comun import DATOS, SALIDAS, MODELO, ENTRENO, PRUEBA, DESARROLLO, DISTANCIAS, leer, guardar
from evaluar import Motor, Clasico, correcta, errores, estimar, resumir, por_distancia, panel
from geometria import proyectar
from lote import imagen
from simulador import navegador

VARIANTES = ("control", "tunel", "obras", "salida")
# Se eligen antes de ejecutar la red. Cada semilla se usa con una iluminación.
TANDAS = ((193, "mediodia"), (197, "tarde"), (199, "anochecer"))
VERSION = 1
CANTIDAD = 20


def transiciones(datos, variante, metodo):
    """Una ganancia o pérdida requiere comparar la misma cámara en ambas condiciones."""
    cuenta = dict(ambas=0, ninguna=0, ganadas=0, perdidas=0, sin_referencia=0)
    for grupo in datos:
        a = correcta(grupo["control"][metodo])
        b = correcta(grupo[variante][metodo])
        if (a is None) != (b is None):
            raise ValueError("La variante ha cambiado el tramo de referencia")
        if a is None:
            cuenta["sin_referencia"] += 1
        elif a:
            cuenta["ambas" if b else "perdidas"] += 1
        else:
            cuenta["ganadas" if b else "ninguna"] += 1
    return cuenta


def desplazamientos(salida, ref):
    """Error lateral a 15 m en metros, positivo hacia la derecha de la imagen."""
    i = DISTANCIAS.index(15)
    par = []
    for lado in (1, 2):
        x, v = ref["control"][lado, i]
        if not (np.isfinite(x) and np.isfinite(v)):
            par.append(None)
            continue
        medida = estimar(salida[lado], v)
        par.append([] if medida is None else [float(medida - x) * 15 / ref["f"]])
    return par


def sesgo(pares):
    resultado = {}
    for lado, nombre in enumerate(("izquierda", "derecha")):
        valores = [p[lado][0] for p in pares if p[lado]]
        resultado[nombre] = dict(
            sin_referencia=sum(p[lado] is None for p in pares),
            omitidas=sum(p[lado] == [] for p in pares),
            dentro=sum(abs(x) < .20 for x in valores),
            hacia_izquierda=sum(x <= -.20 for x in valores),
            hacia_derecha=sum(x >= .20 for x in valores),
            mediana_m=round(float(np.median(valores)), 5) if valores else None,
        )
    return resultado


def directorio(semilla):
    return DATOS / "contrastes" / f"v{VERSION}" / str(semilla)


def firma(m):
    bruto = json.dumps(m, allow_nan=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(bruto.encode("utf-8")).hexdigest()


def comprobar(f, semilla, hora, vistas=None):
    m = leer(f)
    if m.pop("firma", None) != firma(m):
        raise ValueError(f"Se han alterado los datos de {f}")
    if (m["semilla"], m["hora"], m["carril"], m["via"], m["trafico"]) != (
        semilla, hora, 1, "A", False
    ):
        raise ValueError(f"{f} no corresponde al tramo pedido")
    if (
        m["version"] != 5 or m["sentido"] not in (-1, 1)
        or m["indice"] < 0 or not 330 <= m["f"] <= 590
        or not 1 <= m["altura"] <= 1.8 or m["obstaculos"] or m["refuerzo"]
        or len(m["lineas"]) != 4 or set(m["fotos"]) != set(VARIANTES)
    ):
        raise ValueError(f"Geometría o imágenes de cámara no válidas en {f}")
    vistas = vistas if vistas is not None else set()
    huellas = set()
    for variante in VARIANTES:
        ruta = f.with_name(f.stem + "-" + variante + ".jpg")
        if hashlib.sha256(ruta.read_bytes()).hexdigest() != m["fotos"][variante]:
            raise ValueError(f"Se ha dañado {ruta}")
        pixeles = huella(ruta)
        if pixeles in huellas or pixeles in vistas:
            raise ValueError(f"Se ha repetido {ruta}")
        huellas.add(pixeles)
    vistas.update(huellas)
    return m


def capturar(software):
    vistas = set()
    with navegador("gl", software) as (browser, url):
        for sem, hora in TANDAS:
            d = directorio(sem)
            d.mkdir(parents=True, exist_ok=True)
            p, inicio = None, 0
            for j in range(CANTIDAD):
                f = d / f"{j:03}.json"
                if not f.exists():
                    if p is None:
                        p = browser.new_page(viewport=dict(width=940, height=560))
                        p.on("pageerror", lambda e: print("Error de la escena", e, flush=True))
                        p.goto(
                            f"{url}/index.html?paso&gl&simple&sombras=512&hierba=0&"
                            f"hora={hora}&dpr=1&ms=0&calidad=baja&semilla={sem}&trafico=18",
                            timeout=240000,
                        )
                        p.wait_for_function("window.sim?.listo", timeout=300000)
                        p.evaluate("async()=>{window.variar=(await import('/entrenar/contrastes.js')).contrastes}")
                        if p.evaluate("sim.errores.length || sim.cielo.hora") != hora:
                            raise RuntimeError(f"No se pudo iniciar {sem}, {hora}")
                        objetos, motor = p.evaluate("[sim.sens.escena.children.length,sim.gpu]")
                    r = p.evaluate("""async n=>{
                        for(let i=n;i<n+2000;i++){
                            const vista=await variar(i);
                            if(vista)return vista;
                        }
                    }""", inicio)
                    if not r or p.evaluate("sim.sens.escena.children.length") != objetos:
                        raise ValueError("La cámara no se pudo restablecer entre escenarios")
                    m = r["m"]
                    huellas = {}
                    for variante in VARIANTES:
                        b = base64.b64decode(r["fotos"][variante], validate=True)
                        f.with_name(f.stem + "-" + variante + ".jpg").write_bytes(b)
                        huellas[variante] = hashlib.sha256(b).hexdigest()
                    ficha = dict(m, fotos=huellas, motor=motor)
                    guardar(f, dict(ficha, firma=firma(ficha)))
                m = comprobar(f, sem, hora, vistas)
                if m["indice"] < inicio:
                    raise ValueError(f"Se ha repetido una posición en {f}")
                inicio = m["indice"] + 1
                print(sem, hora, j + 1, "/", CANTIDAD, flush=True)
            if p is not None:
                p.close()


def evaluar(modelo):
    destino = SALIDAS / "contrastes"
    destino.mkdir(parents=True, exist_ok=True)
    red, datos, vistas = Motor(modelo), [], set()
    with Clasico() as clasico:
        for sem, hora in TANDAS:
            anterior = -1
            for j in range(CANTIDAD):
                f = directorio(sem) / f"{j:03}.json"
                m = comprobar(f, sem, hora, vistas)
                if m["indice"] <= anterior:
                    raise ValueError(f"Se repite el índice de {f}")
                anterior = m["indice"]
                y, control = proyectar(m)
                fila, pares = {}, []
                for caso in VARIANTES:
                    img = imagen(f.with_name(f.stem + "-" + caso + ".jpg"))
                    a, ta = red.detectar(img)
                    b, tb = clasico.detectar(img, (m["f"], m["altura"]))
                    ref = dict(control=control, f=m["f"])
                    r, c = errores(a, ref), errores(b, ref)
                    fila[caso] = dict(red=r, clasico=c, red_ms=ta, clasico_ms=tb, etiquetas=[caso])
                    fila[caso]["desvio"] = dict(red=desplazamientos(a, ref), clasico=desplazamientos(b, ref))
                    if j == 0:
                        pares.append(np.hstack((
                            panel(img, y, a, (27, 150, 255), caso + " / Red", r),
                            panel(img, y, b, (255, 215, 54), caso + " / Carril", c),
                        )))
                if pares:
                    muestra = cv2.imencode(".jpg", np.vstack(pares), [cv2.IMWRITE_JPEG_QUALITY, 94])[1]
                    (destino / f"{sem}.jpg").write_bytes(muestra.tobytes())
                datos.append(fila)
    informe = dict(
        sha256=hashlib.sha256(modelo.read_bytes()).hexdigest(),
        semillas=TANDAS, version=VERSION, posiciones=len(datos), imagenes_distintas=len(vistas),
    )
    for caso in VARIANTES:
        conjunto = [r[caso] for r in datos]
        g = informe[caso] = dict(por_distancia=por_distancia(conjunto))
        for metodo in ("red", "clasico"):
            med = resumir(conjunto, metodo)
            g[metodo] = dict(
                **med["total"], decisiones=med["decisiones_15"]["total"],
                tiempos_ms_p50_p95=med["tiempo_ms_p50_p95"],
                frente_a_control=transiciones(datos, caso, metodo),
                sesgo_15=sesgo([fila["desvio"][metodo] for fila in conjunto]),
            )
        print(caso, g["red"]["aciertos_pct"], g["clasico"]["aciertos_pct"], flush=True)
    guardar(destino / "resumen.json", informe)
    return informe


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--software", action="store_true")
    a.add_argument("--modelo", type=Path, default=MODELO)
    a.add_argument("--solo-captura", action="store_true")
    a.add_argument("--solo-evaluar", action="store_true")
    op = a.parse_args()
    if op.solo_captura and op.solo_evaluar:
        a.error("Escoge una sola fase o deja ambas activas")
    if set(x for x, _ in TANDAS) & set(ENTRENO + PRUEBA + DESARROLLO):
        raise ValueError("Este diagnóstico necesita semillas independientes")
    if not op.solo_evaluar:
        capturar(op.software)
    if not op.solo_captura:
        evaluar(op.modelo)


if __name__ == "__main__":
    main()
