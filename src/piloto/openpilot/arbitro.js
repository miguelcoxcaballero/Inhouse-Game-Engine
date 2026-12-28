// Lo que hace el piloto con el modelo de openpilot. Propio (no viene de openpilot).
// Coche de delante: segunda opinión contra las frenadas fantasma. Si openpilot, que mira la escena entera y 6 segundos de memoria, no ve a nadie delante, un objeto nuevo, dudoso o plano (una sombra) no hace frenar.
// Nunca quita a uno que se lleva viendo bien un rato, ni a uno muy cercano y claro; y si su última respuesta es vieja, no opina.
export const PA = { edad: .5, min: 5, no: .3, si: .5, cerca: 12, n: 30, p: .6, plano: .42, ...(globalThis.process?.env?.PA ? JSON.parse(process.env.PA) : {}) };
export class Arbitro {
  constructor() { this.h = []; this.d = null; this.t = -9; this.n = 0; this.v = new Map(); this.quita = 0; }
  pon(t, n, d) { if (!d) return; if (t < this.t) this.h = []; this.d = d; this.t = t; this.n = n; this.h.push({ t, p: Math.max(d.lider[0].p, d.lider[1].p) }); while (this.h[0].t < t - .31) this.h.shift(); this.p = Math.max(...this.h.map(q => q.p)); }
  fresco(t) { return !!this.d && this.n >= PA.min && t - this.t < PA.edad && t >= this.t - .01; }
  lider(t, v) { if (!this.fresco(t)) return null; const l = this.d.lider[0]; return l.p > PA.si ? { g: (l.x - 1.7) / 1.07 - (v - l.v) * (t - this.t), v: l.v, y: l.y, p: l.p, sx: l.sx, sv: l.sv } : null; } // hueco desde el paragolpes; medido: ve las distancias un 7 % largas
  mira(q) { let m = this.v.get(q.id); if (!m) { if (this.v.size > 200) this.v.clear(); this.v.set(q.id, m = { p: q.p, n: q.n, pl: 0 }); } if (q.n !== m.n) { m.n = q.n; m.p += (q.p - m.p) * .15; const c = q.caja; if (c) m.pl += (((c.y1 - c.y0) < PA.plano * (c.x1 - c.x0) ? 1 : 0) - m.pl) * .2; } return m; }
  serio(q, t) { const m = this.mira(q); return !this.fresco(t) || this.p > PA.no || (m.p > PA.p && m.pl < .5 && q.n >= 12); } // para los que se juntan desde el carril de al lado, que openpilot no cuenta como líder: al menos que se vean bien
  // ¿se puede frenar por el objeto q, que está a g metros? t = ahora, v = velocidad propia
  deja(q, g, t, v) {
    if (!this.fresco(t)) return true; const m = this.mira(q);
    const plano = m.pl > .5, claro = m.p > PA.p && !plano; if (claro && (g < PA.cerca || q.n >= PA.n)) return true;
    const l = this.lider(t, v); if (l) { if (g > l.g * .6 - 4) return true; } else if (this.p > PA.no) return true;
    this.quita++; return false;
  }
}
