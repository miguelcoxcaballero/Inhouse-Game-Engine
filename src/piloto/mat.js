// Álgebra mínima del piloto. Este directorio no importa nada del simulador (lo vigila pruebas/aislamiento.mjs).
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function inversa(A, n) { // Gauss-Jordan con pivote, matriz plana n×n
  const M = Float64Array.from(A), I = new Float64Array(n * n); for (let i = 0; i < n; i++) I[i * n + i] = 1;
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r * n + c]) > Math.abs(M[p * n + c])) p = r; if (Math.abs(M[p * n + c]) < 1e-30) return null; if (p !== c) for (let k = 0; k < n; k++) { let t = M[c * n + k]; M[c * n + k] = M[p * n + k]; M[p * n + k] = t; t = I[c * n + k]; I[c * n + k] = I[p * n + k]; I[p * n + k] = t; } const d = 1 / M[c * n + c]; for (let k = 0; k < n; k++) { M[c * n + k] *= d; I[c * n + k] *= d; } for (let r = 0; r < n; r++) if (r !== c) { const f = M[r * n + c]; if (f) for (let k = 0; k < n; k++) { M[r * n + k] -= f * M[c * n + k]; I[r * n + k] -= f * I[c * n + k]; } } }
  return I;
}
