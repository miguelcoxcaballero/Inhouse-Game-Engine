// Adaptador para el módulo Movil del simulador servido junto al teléfono.
// El canal lleva solo posiciones. Ni el lienzo ni el APK abandonan el navegador.
export class Movil {
  constructor(donde) {
    this.donde = donde;
    this.on = false;
    this.n = { gps: 0 };
    if (parent === window) return;
    document.body.style.setProperty('--m', '0px');
    const sitio = document.getElementById('movil');
    if (sitio) sitio.style.display = 'none';
    const canal = new MessageChannel();
    this.puerto = canal.port1;
    parent.postMessage({ k: 'telefono.coche' }, location.origin, [canal.port2]);
    // Solo puede haber una posición en vuelo. Si se satura un hilo se
    // descartan las intermedias y se lee de nuevo el estado del coche.
    this.puerto.onmessage = () => { this.ocupado = false; };
    this.reloj = setInterval(() => this.enviar(), 30);
    addEventListener('pagehide', () => {
      clearInterval(this.reloj);
      this.puerto.postMessage(null);
      this.puerto.close();
    }, { once: true });
  }
  mostrar(si) {
    this.on = !!si;
    if (parent !== window) parent.postMessage({ k: 'telefono.ver', ver: this.on }, location.origin);
    if (!si) this.puerto?.postMessage(null);
    else this.enviar();
  }
  enviar() {
    if (!this.puerto || !this.on || this.ocupado) return;
    const g = this.donde();
    if (!g) return;
    const { lat, lon, alt, vel, rumbo } = g;
    this.ocupado = true;
    this.n.gps++;
    this.puerto.postMessage({ lat, lon, alt, vel, rumbo, t: performance.timeOrigin + performance.now() });
  }
}
