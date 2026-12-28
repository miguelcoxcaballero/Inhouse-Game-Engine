# Blender como módulo: reduce mallas conservando las costuras de textura. python diezma.py entrada.npz salida.npz
# entrada: por malla k, k_v (vértices soldados), k_f (triángulos), k_u (uv por esquina), k_t (triángulos pedidos por nivel), k_a (ángulo de arista viva, grados)
import bpy, sys, numpy as np
E = np.load(sys.argv[1]); S = {}
for k in sorted({n.rsplit('_', 1)[0] for n in E.files}):
    v, f, u, T, a = [E[f'{k}_{c}'] for c in 'vfuta']; m = bpy.data.meshes.new(k); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.astype(np.float32).ravel()); m.loops.add(len(f) * 3); m.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3, dtype=np.int32)); m.uv_layers.new(name='u').data.foreach_set('uv', u.astype(np.float32).ravel()); m.update(calc_edges=True); m.validate(clean_customdata=False)
    o = bpy.data.objects.new(k, m); bpy.context.scene.collection.objects.link(o)
    for l, t in enumerate(T):
        o.modifiers.clear(); q = o.modifiers.new('d', 'DECIMATE'); q.ratio = min(1, float(t) / max(1, len(m.polygons))); q.use_collapse_triangulate = True
        if len(m.polygons) <= t: o.modifiers.clear()
        w = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); w.shade_smooth()
        if float(a) < 179: w.set_sharp_from_angle(angle=np.radians(float(a)))
        w.calc_loop_triangles(); n = len(w.loop_triangles); L = np.empty(n * 3, np.int32); w.loop_triangles.foreach_get('loops', L); vi = np.empty(len(w.loops), np.int32); w.loops.foreach_get('vertex_index', vi); uv = np.empty(len(w.loops) * 2, np.float32); w.uv_layers[0].data.foreach_get('uv', uv); P = np.empty(len(w.vertices) * 3, np.float32); w.vertices.foreach_get('co', P); N = np.empty(len(w.loops) * 3, np.float32); w.corner_normals.foreach_get('vector', N)
        S[f'{k}_{l}_p'] = P.reshape(-1, 3)[vi[L]]; S[f'{k}_{l}_u'] = uv.reshape(-1, 2)[L]; S[f'{k}_{l}_n'] = N.reshape(-1, 3)[L]; print(k, l, len(f), '->', n, flush=True); bpy.data.meshes.remove(w)
    bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
np.savez(sys.argv[2], **S)
