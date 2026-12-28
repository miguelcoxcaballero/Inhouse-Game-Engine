// Falla si el piloto importa algo del simulador o toca su estado. El piloto solo puede importar su propia carpeta.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/piloto'); let mal = 0;
for (const f of fs.readdirSync(dir, { recursive: true }).filter(f => /\.m?js$/.test(f))) { const t = fs.readFileSync(path.join(dir, f), 'utf8'), src = t.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|importScripts\s*\(\s*)(['"`])([^'"`]+)\1/g)) { const r = path.resolve(path.dirname(path.join(dir, f)), m[2]), ok = m[2].startsWith('.') && r.startsWith(dir + path.sep) || (['detector.js', path.join('openpilot', 'modelo.js')].includes(f) && r.startsWith(path.join(dir, '../../lib/ort') + path.sep)); if (!ok) { console.log(`FALLO ${f} importa ${m[2]}`); mal++; } }
  for (const p of [/\bwindow\b/, /\bsim\s*\./, /\bdocument\b/, /\bSharedArrayBuffer\b/, /\bBroadcastChannel\b/, /\blocalStorage\b/, /\bindexedDB\b/]) if (p.test(src)) { console.log(`FALLO ${f} usa ${p}`); mal++; } }
const pu = fs.readFileSync(path.join(dir, '../puente.js'), 'utf8'), k = [...pu.matchAll(/\bmanda\(\s*\{\s*k:\s*'(\w+)'/g)].map(m => m[1]), perm = ['ini', 'gps', 'del', 'tras', 'activar', 'tic', 'interm', 'fija']; for (const q of k) if (!perm.includes(q)) { console.log(`FALLO el puente envía «${q}»`); mal++; }
console.log(mal ? `${mal} fallos` : `OK    piloto aislado: solo recibe ${[...new Set(k)].join(', ')}`); process.exit(mal ? 1 : 0);
