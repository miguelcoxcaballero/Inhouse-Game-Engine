// Comprueba que existe todo lo que importan los módulos de la página y de los workers. Uso: node pruebas/modulos.cjs
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..'), visto = new Set(); let mal = 0;
const mapa = { three: 'lib/three.webgpu.js', 'three/webgpu': 'lib/three.webgpu.js', 'three/tsl': 'lib/three.tsl.js' };
function ver(f, de) {
  if (visto.has(f)) return; visto.add(f); const a = path.join(raiz, f);
  if (!fs.existsSync(a)) { console.log('FALTA', f, 'lo pide', de); mal++; return; }
  if (f.startsWith('lib/') || !/\.m?js$/.test(f)) return; const s = fs.readFileSync(a, 'utf8');
  for (const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)) { const e = m[1], g = mapa[e] || (e.startsWith('three/addons/') ? 'lib/addons/' + e.slice(13) : e.startsWith('.') ? path.join(path.dirname(f), e) : null); if (g) ver(g, f); }
  for (const m of s.matchAll(/new URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url/g)) ver(path.join(path.dirname(f), m[1]), f);
}
ver('src/main.js', 'index.html'); console.log(mal ? `MAL   ${mal} archivos que faltan` : `OK    ${visto.size} archivos, no falta ninguno`); process.exit(mal ? 1 : 0);
