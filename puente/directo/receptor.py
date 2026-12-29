# SPDX-License-Identifier: AGPL-3.0-only
# Adaptación para el simulador, 29 de diciembre de 2026.
# Fuente de referencia y fragmentos originales de android-wasm:
# SPDX-FileCopyrightText: 2026 Vladislav Benkovskiy <https://codefather.dev>
# https://github.com/codefather-labs/android-wasm (LICENSE, LICENSE-ATTRIBUTION.md)
"""Prepara una copia de la fuente del receptor virtual. No modifica la imagen ni las apps."""

import argparse
from hashlib import sha256
from pathlib import Path

REVISION = "ce3e70178dfe6d064a462acf9ac002191ee35c6b"
HUELLA = "47b0c913d2d4dcdcb974b918d599491b81e76cd2badab9b20424b76a33b92c55"
CAMBIO = """// Modificado el 29 de diciembre de 2026 para el simulador de conducción.
// Se acepta un periodo corto si lo pide Android. Se conserva solo la última
// posición del coche y se limita el tráfico auxiliar de satélites y NMEA.
"""

DECLARACIONES = """static std::condition_variable entrada;
using Reloj = std::chrono::steady_clock;
static uint64_t muestra = 0;
static Reloj::time_point ultimaEntrada;

static void recibirPosicion(const Fix& f) {
	{
		std::lock_guard<std::mutex> g(gFixLock);
		ultimaEntrada = Reloj::now();
		if (muestra && f.lat == gFix.lat && f.lon == gFix.lon && f.alt == gFix.alt &&
		    f.acc == gFix.acc && f.speed == gFix.speed && f.bearing == gFix.bearing) return;
		gFix = f;
		++muestra;
	}
	entrada.notify_one();
}
"""

# El singleton del receptor y el lector de vsock comparten el mismo cerrojo.
# Se suelta antes de llamar a Android. Una llamada lenta no crea cola de datos.
CICLO = """		using Ms = std::chrono::milliseconds;
		std::unique_lock<std::mutex> l(mLock);
		uint64_t entregada = 0;
		Reloj::time_point anterior{}, estado{};
		for (;;) {
			if (mClosed) return;
			if (!mStarted || !mCb || !muestra) {
				entregada = 0;
				mWake.wait(l);
				continue;
			}
			const auto ahora = Reloj::now();
			const int intervalo = entregada == muestra && mIntervalMs < 1000 ? 1000 : mIntervalMs;
			const auto siguiente = anterior + Ms(intervalo);
			if (entregada && ahora < siguiente) {
				mWake.wait_until(l, siguiente);
				continue;
			}
			const bool auxiliares = !entregada || ahora - estado >= Ms(1000);
			if (auxiliares) estado = ahora;
			auto cb = mCb;
			bool sv = mSv && auxiliares, nmea = mNmea && auxiliares;
			anterior = ahora;
			entregada = muestra;
			Fix f = gFix;
			if (ahora - ultimaEntrada >= Ms(1000)) f.speed = 0;
			l.unlock();
"""


def ajustar(original):
    if sha256(original).hexdigest() != HUELLA:
        raise ValueError(f"Se necesita hal/kwgnss/gnss.cpp de android-wasm {REVISION}.")
    texto = original.decode("utf-8")

    def cambiar(antes, despues):
        nonlocal texto
        if texto.count(antes) != 1:
            raise ValueError("La fuente del receptor no coincide con la prevista.")
        texto = texto.replace(antes, despues)

    cambiar("#include <chrono>", "#include <chrono>\n" + CAMBIO)
    cambiar("static Fix gFix;\n", "static Fix gFix;\n" + DECLARACIONES)
    cambiar("\t\t\t\t\t\tstd::lock_guard<std::mutex> g(gFixLock);\n\t\t\t\t\t\tgFix = f;",
            "\t\t\t\t\t\trecibirPosicion(f);")
    cambiar("std::mutex mLock;", "std::mutex& mLock = gFixLock;")
    cambiar("std::condition_variable mWake;", "std::condition_variable& mWake = entrada;")
    inicio = texto.index("\t\tstd::unique_lock<std::mutex> l(mLock);")
    final = texto.index("\t\t\tGnssLocation loc;", inicio)
    texto = texto[:inicio] + CICLO + texto[final:]
    cambiar("mIntervalMs = o.minIntervalMs >= 1000 ? o.minIntervalMs : 1000;",
            "mIntervalMs = o.minIntervalMs < 0 ? 1000 : (o.minIntervalMs < 17 ? 17 : o.minIntervalMs);\n"
            "\t\tmWake.notify_all();")
    cambiar("\t\t\tmCb = cb;", "\t\t\tmCb = cb;\n\t\t\tmWake.notify_all();")
    cambiar("\t\tmCb = nullptr;", "\t\tmCb = nullptr;\n\t\tmWake.notify_all();")
    cambiar('\t\tLOGI("stop");', '\t\tmWake.notify_all();\n\t\tLOGI("stop");')
    return texto.encode("utf-8")


def preparar(origen, destino):
    copia = ajustar(origen.read_bytes())
    with destino.open("xb") as salida:
        salida.write(copia)
    return sha256(copia).hexdigest()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("original", type=Path)
    cli.add_argument("destino", type=Path)
    args = cli.parse_args()
    print(preparar(args.original, args.destino))
