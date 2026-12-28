// Teclado y ratón con los controles de GTA V.
import { clamp, lerp, sstep } from './util.js';
export class Entrada {
  constructor(el) {
    this.t = new Set(); this.ev = []; this.dir = 0; this.gas = 0; this.freno = 0; this.mx = 0; this.my = 0; this.tRaton = 9; this.ultAbajo = -1; this.pul = new Set(); this.nue = new Set(); this.sinAtras = false;
    addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'F1'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.t.add(e.code); this.nue.add(e.code); if (e.code === 'ArrowDown') { const n = e.timeStamp; /* hora de la pulsación, no la del fotograma */ if (n - this.ultAbajo < 380) { this.ev.push('piloto'); this.ultAbajo = -1; } else this.ultAbajo = n; } else this.ev.push(e.code); });
    addEventListener('keyup', e => this.t.delete(e.code)); addEventListener('blur', () => this.t.clear());
    el.addEventListener('click', () => { el.requestPointerLock?.()?.catch?.(() => { }); }); addEventListener('mousemove', e => { if (document.pointerLockElement || e.buttons) { this.mx += e.movementX; this.my += e.movementY; this.tRaton = 0; } });
  }
  sacar() { const e = this.ev; this.ev = []; this.pul = this.nue; this.nue = new Set(); return e; }
  k(c) { return this.t.has(c) || this.pul.has(c); } // un toque más corto que un fotograma también cuenta
  paso(dt, coche) { // convierte teclas en mandos progresivos
    const w = this.k('KeyW'), s = this.k('KeyS'), g = (this.k('KeyD') ? 1 : 0) - (this.k('KeyA') ? 1 : 0), v = coche.vx, av = Math.abs(v); this.tRaton += dt;
    if (!s) this.sinAtras = false; if (s && !w && v < .6 && !coche.atras && !this.sinAtras) coche.atras = true; if (w && coche.atras && v > -1.0) coche.atras = false; const gas = coche.atras ? s : w, fr = coche.atras ? w && v < -1 : s;
    this.gas += clamp((gas ? 1 : 0) - this.gas, -6 * dt, 3.2 * dt); this.freno += clamp((fr ? 1 : 0) - this.freno, -9 * dt, 4.2 * dt);
    const max = lerp(.58, .040, Math.pow(sstep(0, 1, clamp(av / 46, 0, 1)), .42)), vel = (g ? (Math.sign(g) !== Math.sign(this.dir) && this.dir ? 5.2 : 2.6) : 4.4) * lerp(1, .8, clamp(av / 40, 0, 1)); this.dir += clamp(g - this.dir, -vel * dt, vel * dt);
    let d = this.dir * max; if (av > 6 && !coche.atras) { const des = Math.atan2(coche.vy, av); d += clamp(des, -.35, .35) * .75; } // contravolante asistido, como en Forja
    return { gas: this.gas, freno: this.freno, dir: d, mano: this.k('Space') ? 1 : 0, gira: g !== 0, frena: s || fr, acelera: w && !s };
  }
}
