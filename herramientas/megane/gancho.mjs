// resuelve 'three' a la copia del repositorio para poder generar las mallas con Node
const L = new URL('../../lib/', import.meta.url).href;
export async function resolve(s, c, n) { const u = s === 'three' ? 'three.webgpu.js' : s === 'three/tsl' ? 'three.tsl.js' : s.startsWith('three/addons/') ? 'addons/' + s.slice(13) : null; return u ? { url: L + u, shortCircuit: true, format: 'module' } : n(s, c); }
export async function load(u, c, n) { return n(u, u.endsWith('.js') ? { ...c, format: 'module' } : c); }
