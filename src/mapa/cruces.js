// Qué cruces llevan semáforo. Sin three: lo usan el worker (líneas de detención) y el hilo principal (luces y tráfico) con los mismos datos, y por eso coinciden.
const urb = (v, i) => v.urb ? v.urb[i] : v.sec[i].urb, contra = (v, i) => { const k = Math.min(i + 1, v.n - 1); return v.car ? v.car[k * 2 + 1] : v.sec[k].nb; }, ramal = v => v.pr % 10 >= 5, clase = v => Math.floor(v.pr / 10);
const glorieta = v => { if (contra(v, 0) || v.L > 500 || v.L < 18) return false; let g = 0; for (let i = 0; i + 2 < v.n; i++) { const a = Math.atan2(v.z[i + 2] - v.z[i + 1], v.x[i + 2] - v.x[i + 1]) - Math.atan2(v.z[i + 1] - v.z[i], v.x[i + 1] - v.x[i]); g += Math.atan2(Math.sin(a), Math.cos(a)); } const n = v.n - 1; return g < -3.9 && Math.hypot(v.x[n] - v.x[0], v.z[n] - v.z[0]) < v.L * .3; };
export function esCruce(l) { // l = [{ v, i }]: las vías que pasan por un nudo
  let b = 0, m = null; const F = []; for (const { v, i } of l) { if (ramal(v) || clase(v) < 5 || clase(v) > 7 || !urb(v, Math.min(i, v.n - 2)) || v.br[Math.min(i, v.n - 2)] || v.br[Math.max(0, i - 1)]) continue; if (glorieta(v)) return false; F.push([v, i]); b += (i > 0) + (i < v.n - 1); if (!m || v.pr > m[0].pr) m = [v, i]; }
  return !!m && b > 2 && clase(m[0]) >= 6 && F.some(([v, i]) => Math.abs(v.tx[i] * m[0].tx[m[1]] + v.tz[i] * m[0].tz[m[1]]) < .75); }
export function interior(v, i, s, sem, id) { // ¿el que llega al nudo i en el sentido s viene ya de dentro del mismo cruce?
  for (let k = i - s; k >= 0 && k < v.n && Math.abs(v.s[k] - v.s[i]) < 32; k -= s) if (sem.has(id(k))) return true; return false; }
