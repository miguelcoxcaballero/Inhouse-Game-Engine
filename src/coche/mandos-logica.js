// Lógica de los mandos sin gráficos: agujas, palanca en H, pedales, freno de mano, intermitentes y testigos. Se prueba en Node (pruebas/mandos.mjs).
import { clamp, lerp } from '../util.js';
export const RELACION = 16.5; // vueltas del aro por vuelta de rueda
export const ADELANTO = 1.03; // el velocímetro marca un 3 % de más, como los de serie; la ley solo admite error por arriba
// Ángulos medidos en la foto del cuadro: grados, 0 = a la derecha, positivo en sentido antihorario visto por el conductor.
// El cuentavueltas de la foto empieza en «5» (500 rpm) a 210° y acaba en «70» a -30°, repartido por igual.
export const ANGULO = { vel: k => 220 - clamp(k, 0, 250), rpm: r => 210 - 240 * (clamp(r, 440, 7150) - 500) / 6500, gasolina: f => lerp(-48, 48, clamp(f, 0, 1)), temp: f => lerp(229, 131, clamp(f, 0, 1)) };
// Rejilla: lado -1 izquierda, 0 centro, 1 derecha; largo 1 hacia delante, -1 hacia atrás. 1-3-5 delante, 2-4-R detrás.
export const REJILLA = { 0: [0, 0], 1: [-1, 1], 2: [-1, -1], 3: [0, 1], 4: [0, -1], 5: [1, 1], '-1': [1, -1] };
const hacia = (a, b, q) => a + clamp(b - a, -q, q);
class Aguja { constructor(x, w, z) { this.x = x; this.v = 0; this.w = w; this.z = z; } paso(t, dt) { for (let n = Math.ceil(dt * 240), h = dt / n; n-- > 0;) { this.v += (this.w * this.w * (t - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }
export class Logica {
  constructor() {
    this.t = 0; this.aVel = new Aguja(220, 11, .92); this.aRpm = new Aguja(212, 17, .85); this.aGas = new Aguja(-52, 2.2, 1); this.aTemp = new Aguja(231, 1.6, 1);
    this.total = 77133.2; this.parcial = 276.9; this.litros = 41; this.temp = .22; this.consumo = 0; this.palanca = { lado: 0, largo: 0, marcha: 0 }; this.ped = { gas: 0, freno: 0, embrague: 0 }; this.mano = 0; this.aro = 0; this.inter = 0; this.luz = 0; this.noche = 0; this.claxon = 0; this.limpia = 0; this.armado = 0; this.test = {};
  }
  // e: coche de fisica.js; x: { izq, der, on, faros, claxon, limpia }
  paso(e, dt, x = {}) {
    if (this.t < .01 && Math.abs(e.vx || 0) > 1) { this.t = 5; this.aVel.x = ANGULO.vel(Math.abs(e.vx) * 3.6 * ADELANTO); this.aRpm.x = ANGULO.rpm(e.rpm); this.aGas.x = ANGULO.gasolina(this.litros / 60); this.temp = .52; this.aTemp.x = ANGULO.temp(.52); } /* si la partida empieza en marcha, el motor ya estaba caliente y arrancado */ this.t += dt; const v = Math.abs(e.vx || 0), k = v * 3.6 * ADELANTO, motor = this.t > 1.7, rpm = motor ? e.rpm : 0; this.marca = k;
    this.angVel = this.aVel.paso(ANGULO.vel(k), dt); this.angRpm = this.aRpm.paso(ANGULO.rpm(rpm), dt); const km = v * dt / 1000; this.total += km; this.parcial = (this.parcial + km) % 10000;
    const kW = motor ? Math.max(0, e.gas) * e.rpm / 6000 * 79 : 0, corta = e.gas < .02 && e.rpm > 1500, lh = !motor || corta ? 0 : .8 + kW * .30; this.litros = Math.max(3, this.litros - lh * dt / 3600); this.consumo = lerp(this.consumo, v > 1.5 ? Math.min(99.9, lh / (v * 3.6) * 100) : 0, 1 - Math.exp(-dt * 2)); this.temp += (.52 - this.temp) * (1 - Math.exp(-dt / 90)) * (motor ? 1 : 0);
    this.angGas = this.aGas.paso(ANGULO.gasolina(this.litros / 60), dt); this.angTemp = this.aTemp.paso(ANGULO.temp(this.temp), dt);
    // palanca: siempre sale por punto muerto, cambia de calle y entra en la marcha nueva
    const p = this.palanca, m = e.atras ? -1 : e.marcha ?? 0, [L, F] = REJILLA[m]; let q = 13 * dt; p.marcha = m; if (Math.abs(p.lado - L) > 1e-6) { const a = Math.abs(p.largo); p.largo = hacia(p.largo, 0, q); q -= a; if (q > 0) { const b = Math.abs(p.lado - L); p.lado = hacia(p.lado, L, q); q -= b; } } if (q > 0 && Math.abs(p.lado - L) < 1e-6) p.largo = hacia(p.largo, F, q); p.metida = Math.abs(p.lado - L) + Math.abs(p.largo - F) < .01;
    for (const [n, a] of [['gas', e.gas], ['freno', e.freno], ['embrague', e.embrague]]) this.ped[n] = lerp(this.ped[n], clamp(a || 0, 0, 1), 1 - Math.exp(-dt * 26)); this.mano = hacia(this.mano, e.mano > .05 ? 1 : 0, dt * 5.5); this.aro = (e.dir || 0) * RELACION;
    this.inter = lerp(this.inter, x.der ? 1 : x.izq ? -1 : 0, 1 - Math.exp(-dt * 24)); this.luz = lerp(this.luz, x.faros ? 1 : 0, 1 - Math.exp(-dt * 16)); this.noche = lerp(this.noche, x.faros ? 1 : 0, 1 - Math.exp(-dt * 8)); this.claxon = lerp(this.claxon, x.claxon ? 1 : 0, 1 - Math.exp(-dt * 40)); this.limpia = lerp(this.limpia, x.limpia || 0, 1 - Math.exp(-dt * 20));
    // contacto: todo encendido al principio y cada testigo se apaga a su hora
    const c = this.t; this.test = { stop: c < 2.0, serv: c < 2.6, aceite: c < 2.05, bateria: c < 1.95, airbag: c < 3.4, mano: c < 1.7 || e.mano > .5, reserva: c < 1.7 || this.litros < 7, izq: !!(x.on && x.izq), der: !!(x.on && x.der), cruce: !!x.faros, largas: false };
    this.lcd = c % 36 > 29 && v > 3 ? { consumo: this.consumo.toFixed(1) } : { total: String(Math.floor(this.total)), parcial: this.parcial.toFixed(1) }; return this;
  }
  // devuelve true cuando la leva de la columna suelta el intermitente: hay que girar hacia ese lado y volver
  suelta(izq, der) { const l = der ? 1 : izq ? -1 : 0; if (!l || l !== this.lInt) { this.lInt = l; this.armado = 0; if (!l) return false; } const a = this.aro * l; this.armado = Math.max(this.armado, a); if (this.armado > 1 && a < Math.min(.45, this.armado * .35)) { this.armado = 0; return true; } return false; }
}
