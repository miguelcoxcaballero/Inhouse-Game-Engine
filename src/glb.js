// Coche propio desde un archivo GLB, si existe `modelos/coche.glb`. Morro hacia +Z, metros, ruedas en y = 0.
// Nodos opcionales con nombre: rueda_di, rueda_dd, rueda_ti, rueda_td (giran); luz_freno, luz_izq, luz_der, luz_faro (se encienden).
import * as THREE from 'three';
export async function sustituto(url) {
  const lista = await fetch('modelos/lista.json').then(r => r.ok ? r.json() : []).catch(() => []); if (!lista.includes(url.split('/').pop())) return null;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), g = (await new GLTFLoader().loadAsync(url)).scene, L = 4.40, b = new THREE.Box3().setFromObject(g), t = b.getSize(new THREE.Vector3()), grupo = new THREE.Group(), k = L / Math.max(t.x, t.z), c = b.getCenter(new THREE.Vector3());
  g.scale.setScalar(k); g.position.set(-c.x * k, -b.min.y * k, -c.z * k); grupo.add(g); grupo.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); const n = x => g.getObjectByName(x), R = ['rueda_di', 'rueda_dd', 'rueda_ti', 'rueda_td'].map(n), luz = (o, v, col) => o?.traverse(q => { if (q.isMesh) { q.material.emissive?.set(col); q.material.emissiveIntensity = v; } }); R.forEach(r => { if (r) r.rotation.order = 'YXZ'; });
  return { grupo, glb: true, actualizar(M, S, giro, dir) { grupo.matrixAutoUpdate = false; grupo.matrix.copy(M).multiply(S); grupo.matrixWorldNeedsUpdate = true; R.forEach((r, i) => { if (r) { r.rotation.x = giro; if (i < 2) r.rotation.y = dir; } }); }, luces(f, l, i, d) { luz(n('luz_freno'), f * 5 + l, '#ff1008'); luz(n('luz_izq'), i * 8, '#ff8a10'); luz(n('luz_der'), d * 8, '#ff8a10'); luz(n('luz_faro'), l * 12, '#fff3d8'); }, capa(k) { grupo.traverse(o => o.layers.set(k)); return this; } };
}
