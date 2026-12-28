// Sonido sintetizado: motor, viento, rodadura, chirrido, intermitente, claxon y avisos del piloto.
import { clamp, lerp } from './util.js';
export class Sonido {
  constructor() { this.a = null; const f = () => { this.iniciar(); if (this.a.state === 'suspended') this.a.resume(); }; addEventListener('keydown', f); addEventListener('pointerdown', f); }
  iniciar() {
    if (this.a) return; const A = this.a = new (window.AudioContext || window.webkitAudioContext)(), M = this.m = A.createGain(); M.gain.value = .55; const cp = A.createDynamicsCompressor(); M.connect(cp).connect(A.destination);
    const N = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = N.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ruido = (tipo, f, q) => { const s = A.createBufferSource(); s.buffer = N; s.loop = true; const b = A.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(M); s.start(); return { b, g }; };
    // motor de cuatro cilindros: armónicos del orden 2 con algo de los órdenes 1 y 4
    const n = 24, re = new Float32Array(n), im = new Float32Array(n); [0, .10, 1, .10, .55, .08, .34, .05, .22, .04, .13, .03, .09].forEach((v, i) => { im[i] = v; re[i] = v * .3 * Math.sin(i * 2.1); }); const w = A.createPeriodicWave(re, im); this.o = A.createOscillator(); this.o.setPeriodicWave(w); this.fm = A.createBiquadFilter(); this.fm.type = 'lowpass'; this.gm = A.createGain(); this.gm.gain.value = 0; const ws = A.createWaveShaper(), c = new Float32Array(257); for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 2.2); ws.curve = c; this.o.connect(ws).connect(this.fm).connect(this.gm).connect(M); this.o.start(); this.adm = ruido('bandpass', 320, 1.2); this.vi = ruido('bandpass', 700, .5); this.ro = ruido('lowpass', 240, .4); this.ch = ruido('bandpass', 950, 7);
    const h = A.createGain(); h.gain.value = 0; for (const f of [415, 523]) { const q = A.createOscillator(); q.type = 'sawtooth'; q.frequency.value = f; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; q.connect(lp).connect(h); q.start(); } h.connect(M); this.cl = h;
  }
  paso(c, claxon, dentro) { if (!this.a) return; const t = this.a.currentTime, v = Math.hypot(c.vx, c.vy), s = (p, x, k = .05) => p.setTargetAtTime(x, t, k); s(this.o.frequency, c.rpm / 60, .03); s(this.fm.frequency, 260 + c.gas * 1500 + c.rpm * .16); s(this.gm.gain, (.05 + c.gas * .10 + c.rpm / 6500 * .06) * (dentro ? .8 : 1)); s(this.adm.b.frequency, 180 + c.rpm * .11); s(this.adm.g.gain, c.gas * .07 * c.rpm / 6000); s(this.vi.g.gain, Math.pow(v / 45, 2) * .22); s(this.vi.b.frequency, 420 + v * 16); s(this.ro.g.gain, clamp(v / 34, 0, 1) * (c.fuera ? .5 : .17)); s(this.ro.b.frequency, c.fuera ? 420 : 150 + v * 5); s(this.ch.g.gain, clamp((c.derrape - .02) * 2.2, 0, .28)); s(this.cl.gain, claxon ? .09 : 0, .01); if (c.choque > .8) this.golpe(c.choque); }
  tono(f, t0, d, vol = .16, tipo = 'sine') { if (!this.a) return; const A = this.a, o = A.createOscillator(), g = A.createGain(), t = A.currentTime + t0; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(this.m); o.start(t); o.stop(t + d + .05); }
  golpe(v) { const k = clamp(v / 14, .1, 1); this.tono(70, 0, .35, .5 * k, 'triangle'); this.tono(180, 0, .12, .2 * k, 'square'); }
  tic(on) { this.tono(on ? 1500 : 1150, 0, .028, .10, 'square'); }
  ruido(f, q, t0, d, vol) { if (!this.a) return; const A = this.a, t = A.currentTime + t0, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); if (!this.bl) { this.bl = A.createBuffer(1, A.sampleRate >> 1, A.sampleRate); const x = this.bl.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } s.buffer = this.bl; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + d); s.connect(b).connect(g).connect(this.m); s.start(t, Math.random() * .2); s.stop(t + d + .02); }
  cambio(k = 1) { this.ruido(900, 1.5, 0, .05, .16 * k); this.ruido(420, 1.2, .17, .08, .30 * k); this.ruido(1700, 3, .18, .03, .10 * k); } // sale la marcha, entra la nueva
  palanca(k = 1) { this.ruido(2100, 3, 0, .03, .30 * k); }
  pedal(k = 1) { this.ruido(160, 1, 0, .09, .35 * k); }
  carraca(sube, k = 1) { if (sube) for (let i = 0; i < 6; i++) this.ruido(1500 + i * 90, 5, i * .028, .022, .34 * k); else { this.ruido(1100, 3, 0, .04, .26 * k); this.ruido(300, 1.2, .11, .08, .30 * k); } }
  goma(k = 1) { this.ruido(620, 1.4, 0, .16, .05 * k); }
  activar() { this.tono(587, 0, .22); this.tono(880, .11, .4); }
  desactivar() { this.tono(740, 0, .2); this.tono(494, .12, .42); }
  fija(sube) { this.tono(sube ? 1050 : 840, 0, .05, .07); }
  rechazo() { this.tono(330, 0, .12, .16, 'triangle'); this.tono(330, .17, .16, .16, 'triangle'); }
  aviso() { for (let i = 0; i < 3; i++) this.tono(960, i * .22, .16, .24, 'triangle'); }
}
