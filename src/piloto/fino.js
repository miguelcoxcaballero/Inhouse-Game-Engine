// Centro de la imagen delantera sin reducir: de dónde sale y cómo se juntan sus cajas con las de la imagen entera.
export function recortar(px, c, o) { // está debajo de la imagen entera, pegado a la izquierda
  const F = c.fino, n = F.w * 4; o ||= new Uint8ClampedArray(n * F.h); for (let y = 0; y < F.h; y++) { const i = (c.h + y) * c.w * 4; o.set(px.subarray(i, i + n), y * n); } return o;
}
const area = q => (q.x1 - q.x0) * (q.y1 - q.y0), cruce = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
export const PF = { grande: 90, chica: 30, sola: .45 };
export function juntar(todo, cerca, c) { // todo en píxeles de la imagen entera; .fina = medida en el centro, con la mitad de error
  const F = c.fino, x0 = c.w / 2 - F.w / F.k / 2, y0 = c.h / 2 - F.h / F.k / 2, x1 = c.w - x0, y1 = c.h - y0, C = [];
  for (const q of cerca) if (q.x0 > 4 && q.x1 < F.w - 4 && q.y0 > 1 && q.y1 < F.h - 3) C.push({ ...q, x0: x0 + q.x0 / F.k, x1: x0 + q.x1 / F.k, y0: y0 + q.y0 / F.k, y1: y0 + q.y1 / F.k, fina: true }); // lo que el borde corta se deja a la imagen entera
  const R = [], usa = new Set(); for (const q of todo) {
    let m = null, b = .4; for (const f of C) { const i = cruce(q, f), v = Math.max(i / (area(q) + area(f) - i), i / Math.min(area(q), area(f)) - .35); if (v > b) { b = v; m = f; } }
    if (m && q.x1 - q.x0 < PF.grande) continue; if (m) { usa.add(m); R.push(q); continue; } // de lejos manda el centro; de cerca, la entera
    if (q.x1 - q.x0 < PF.chica && q.x0 > x0 + 6 && q.x1 < x1 - 6 && q.y0 > y0 + 6 && q.y1 < y1 - 6 && q.p < PF.sola) continue; // algo pequeño que al mirarlo de cerca no está
    R.push(q);
  }
  for (const f of C) if (!usa.has(f)) R.push(f); return R;
}
