import * as THREE from 'three';
// junta piezas sencillas: coloca cada geometría y la guarda en la lista L; hue es una caja redondeada
export const taller = () => { const P = []; const add = (q, x, y, z, rx = 0, ry = 0, rz = 0, L = P) => { q = q.index ? q.toNonIndexed() : q; q.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); q.deleteAttribute('uv'); L.push(q); }; return { P, add }; };
export const hue = (w, h, d, e = .45) => { const q = new THREE.SphereGeometry(.5, 24, 16), A = q.attributes.position; for (let i = 0; i < A.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v) * 2, e) / 2; A.setXYZ(i, f(A.getX(i)) * w, f(A.getY(i)) * h, f(A.getZ(i)) * d); } q.computeVertexNormals(); return q; };
