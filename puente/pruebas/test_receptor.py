# SPDX-License-Identifier: AGPL-3.0-only
"""Pruebas del reloj del receptor con una aplicación de prueba en lugar del Binder."""

import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from directo import receptor

CABECERA = r"""
#include <cassert>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <mutex>
#include <thread>
#include <vector>
using namespace std::chrono_literals;
struct Fix { double lat=0, lon=0, alt=0, acc=3, speed=0, bearing=0; };
static std::mutex gFixLock;
static Fix gFix;
"""
SIMULACION = r"""
static std::mutex &mLock=gFixLock;
static std::condition_variable &mWake=entrada;
static int mIntervalMs=17;
static bool mStarted=false, mClosed=false, mCb=true, mSv=true, mNmea=true;
static std::condition_variable aviso;
static std::mutex cerrojo;
static std::vector<Fix> datos;
static std::vector<bool> cielo;
static bool ocupado=true;

static void prueba() {
"""
APLICACION = r"""
            {
                std::unique_lock<std::mutex> acceso(cerrojo);
                assert(cb);
                datos.push_back(f);
                cielo.push_back(sv && nmea);
                aviso.notify_one();
                // La aplicación aún no ha terminado la primera lectura.
                if (datos.size()==1)
                    assert(aviso.wait_for(acceso, 4s, []{ return !ocupado; }));
            }
            l.lock();
        }
}
static void enviar(int k) {
    Fix f;
    f.lat=39.47; f.lon=-0.376+k*.00001; f.speed=10;
    recibirPosicion(f);
}
static void activar(bool activo) {
    std::lock_guard<std::mutex> l(mLock);
    mStarted=activo;
    mWake.notify_all();
}
static void aguardar(unsigned n) {
    std::unique_lock<std::mutex> l(cerrojo);
    assert(aviso.wait_for(l, 4s, [n]{return datos.size()>=n;}));
}
int main() {
    std::thread t(prueba);
    enviar(0);
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(!aviso.wait_for(l,50ms,[]{return !datos.empty();}));
    }
    activar(true);
    aguardar(1);
    // El callback bloqueado no debe bloquear a quien actualiza el coche.
    for(int k=1; k<=50; ++k) enviar(k);
    {
        std::lock_guard<std::mutex> l(cerrojo);
        ocupado=false;
        aviso.notify_one();
    }
    aguardar(2);
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(datos[0].lon==-0.376 && datos[1].lon==-0.376+50*.00001);
        assert(cielo[0] && !cielo[1]);
        // Varias repeticiones del mismo punto no son movimientos.
        for(int i=0; i<10; ++i) enviar(50);
        assert(!aviso.wait_for(l,70ms,[]{return datos.size()>2;}));
    }
    // La última repetición puede caer justo después de la lectura 2.
    // El primer latido puede tener menos de un segundo sin señal.
    unsigned n;
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(aviso.wait_for(l,4s,[]{return datos.back().speed==0;}));
        n=datos.size();
        assert(n>=3 && n<=4 && datos.back().lon==datos[1].lon);
        assert(cielo.back());
    }
    activar(false);
    enviar(51);
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(!aviso.wait_for(l,60ms,[n]{return datos.size()>n;}));
    }
    // Al volver el lector no puede quedar atrapado en una espera larga
    // de la petición anterior. En medio se pierde y recupera la suscripción.
    {
        std::lock_guard<std::mutex> l(mLock);
        mIntervalMs=2147483647;
    }
    activar(true);
    aguardar(++n);
    enviar(52);
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(datos.back().lon==-0.376+51*.00001);
        assert(!aviso.wait_for(l,60ms,[n]{return datos.size()>n;}));
    }
    {
        std::lock_guard<std::mutex> l(mLock);
        mIntervalMs=17;
        mWake.notify_all();
    }
    aguardar(++n);
    {
        std::lock_guard<std::mutex> l(cerrojo);
        assert(datos.back().lon==-0.376+52*.00001);
    }
    activar(false);
    {
        std::lock_guard<std::mutex> l(mLock);
        mCb=false;
    }
    enviar(53);
    activar(true);
    {
        std::unique_lock<std::mutex> l(cerrojo);
        assert(!aviso.wait_for(l,60ms,[n]{return datos.size()>n;}));
    }
    {
        std::lock_guard<std::mutex> l(mLock);
        mCb=true;
        mWake.notify_all();
    }
    aguardar(++n);
    {
        std::lock_guard<std::mutex> l(cerrojo);
        assert(datos.back().lon==-0.376+53*.00001);
    }
    {
        std::lock_guard<std::mutex> l(mLock);
        mClosed=true;
        mWake.notify_all();
    }
    t.join();
}
"""


class Receptor(unittest.TestCase):
    def test_fuente_distinta(self):
        with tempfile.TemporaryDirectory() as carpeta:
            original = Path(carpeta) / "otro.cpp"
            original.write_bytes(b"// otra revision\n")
            destino = Path(carpeta) / "nuevo.cpp"
            with self.assertRaises(ValueError):
                receptor.preparar(original, destino)
            self.assertFalse(destino.exists())

    @unittest.skipUnless(os.environ.get("ANDROID_WASM"), "sin las fuentes de android-wasm")
    def test_fuente_de_referencia(self):
        fuente = Path(os.environ["ANDROID_WASM"]) / "hal" / "kwgnss" / "gnss.cpp"
        with tempfile.TemporaryDirectory() as carpeta:
            salida = Path(carpeta) / "gnss.cpp"
            suma = receptor.preparar(fuente, salida)
            self.assertEqual(hashlib.sha256(salida.read_bytes()).hexdigest(), suma)
            self.assertEqual(suma, "1de114f714d884d0e51a13d1a89879f46912210b3033ea9d76b21b749bd6cfc5")
            self.assertIn(receptor.CICLO, salida.read_text(encoding="utf-8"))
            with self.assertRaises(FileExistsError):
                receptor.preparar(fuente, salida)
            self.assertEqual(hashlib.sha256(fuente.read_bytes()).hexdigest(), receptor.HUELLA)

    @unittest.skipUnless(os.name == "posix" and shutil.which("c++"), "requiere C++17 y pthread")
    def test_entrega_solo_el_ultimo_dato_y_frena_sin_senal(self):
        with tempfile.TemporaryDirectory() as carpeta:
            programa = Path(carpeta) / "prueba.cpp"
            lector = Path(carpeta) / "prueba"
            codigo = CABECERA + receptor.DECLARACIONES + SIMULACION + receptor.CICLO + APLICACION
            programa.write_text(codigo, encoding="utf-8")
            subprocess.run(["c++", "-std=c++17", "-pthread", "-o", str(lector), str(programa)],
                           check=True, timeout=60)
            subprocess.run([str(lector)], check=True, timeout=15)
