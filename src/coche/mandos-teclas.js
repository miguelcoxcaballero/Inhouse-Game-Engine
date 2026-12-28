// Teclas y sonidos de los mandos: cambio manual (G, Z, X), limpiaparabrisas (L), antiniebla (N), retorno del intermitente y golpes de palanca, pedal y freno de mano.
const VEL = [0, 1 / 1.35, 1 / .85]; // barridos por segundo: parado, lento, rápido
export class MandosTeclas {
  constructor(S, di) { this.S = S; this.di = di; this.limpia = 0; this.niebla = 0; this.fase = 0; this.mano = 0; this.freno = 0; this.marcha = null; this.barrido = 0; }
  evento(e) { // true si la tecla es suya
    const S = this.S, c = S.coche; if (e === 'KeyG') { const m = c.alternarCambio(); this.di(m ? 'Cambio manual: Z baja, X sube' + (S.auto ? '. El piloto sigue en automático' : '') : 'Cambio automático', 3); }
    else if (e === 'KeyZ' || e === 'KeyX') { if (S.auto) this.di('El piloto lleva el cambio', 2); else if (!c.manual) this.di('Cambio automático: pulsa G para el manual', 2); else { const no = c.cambiar(e === 'KeyX' ? 1 : -1); if (no) { S.son.rechazo(); this.di(no, 2); } } }
    else if (e === 'KeyL') { this.limpia = (this.limpia + 1) % 3; S.son.palanca(.5); this.di('Limpiaparabrisas: ' + ['parado', 'lento', 'rápido'][this.limpia], 1.5); }
    else if (e === 'KeyN') { this.niebla = this.niebla ? 0 : 1; S.son.palanca(.4); this.di('Antiniebla: ' + (this.niebla ? 'encendido' : 'apagado'), 1.5); } else return false; return true;
  }
  paso(dt) {
    const S = this.S, c = S.coche, l = S.luces, M = S.yo.mandos, u = S.yo.u, son = S.son, k = S.cam.modo === 3 ? 1 : .35; if (!M) return;
    M.paso(c, dt, { izq: l.izq, der: l.der, on: l.on, faros: l.faros, claxon: S.ent.k('KeyE'), limpia: this.limpia }); if (u?.marcha) u.marcha.value = c.atras ? 1 : 0; if (u?.niebla) u.niebla.value = this.niebla;
    if (M.logica.suelta(l.izq, l.der) && !S.auto) { l.izq = l.der = 0; S.pue.intermitente(0); son.palanca(.4 * k); }
    const m = c.atras ? -1 : c.marcha; if (this.marcha !== null && m !== this.marcha) son.cambio(k); this.marcha = m; const h = c.mano > .5 ? 1 : 0; if (h !== this.mano) { son.carraca(h, k); this.mano = h; } const f = c.freno > .92 ? 1 : c.freno < .5 ? 0 : this.freno; if (f && !this.freno && c.gas < .1) son.pedal(k); this.freno = f;
    // limpiaparabrisas: siempre termina el barrido y vuelve a su sitio antes de parar
    if (this.limpia || this.fase > 0) { const a = this.fase; this.fase += dt * VEL[this.limpia || 1]; if (this.fase >= 1) this.fase = this.limpia ? this.fase % 1 : 0; if (this.limpia && a < .5 !== this.fase < .5) son.goma(k); } this.barrido = .5 - .5 * Math.cos(this.fase * 2 * Math.PI); for (const o of S.yo.limpias || []) o.rotation.z = this.barrido * (o.userData.barrido ?? 1.5);
  }
}
