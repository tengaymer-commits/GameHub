"""Clean up a bound body's skin weights (and optionally its shape) without rebinding it.

Run:  python fix_body.py IN.glb OUT.glb [--strap] [--slim-pauldrons] [--noanims]

--strap            belt ends, sheaths and tunic pieces that hang beside a hand often pick up forearm weights and stretch
                   out when the arm swings. Any connected piece whose centre is near the body's centre line gives its
                   forearm, hand and finger weights to the spine bone at each vertex's height.
--slim-pauldrons   pull the plates that stand out over each upper arm in toward the arm, so the shoulder reads as a
                   quilted sleeve (for villagers built from the knight body).
"""
import bpy, sys, math
from mathutils import Vector
POS = [a for a in sys.argv[1:] if not a.startswith('--')]; IN, OUT = POS[-2], POS[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN, guess_original_bind_pose=False)   # rest = the game's rest pose, the mesh undeformed
A = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE'][0]
if A.animation_data: A.animation_data.action = None
G = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; me = G.data
M = A.matrix_world; head = lambda n: M @ A.data.bones[n].head_local
Wm = G.matrix_world
def seg_d(p, a, b):
    d = b - a; t = max(0.0, min(1.0, (p - a).dot(d) / (d.dot(d) or 1e-9))); return (p - (a + d * t)).length, t
gname = {g.index: g.name for g in G.vertex_groups}
FORE = ('LowerArm', 'Wrist', 'Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
if '--strap' in sys.argv:
    # by connected piece: generated meshes are made of separate pieces. A piece whose centre is near the body's centre
    # line (belt, tunic front, straps) is body, not arm: its forearm and hand weights go to the spine bone at each
    # vertex's height. Arm, hand and finger pieces sit well out to the side and are left alone.
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    comp = [-1] * len(bm.verts); n = 0
    for v0 in bm.verts:
        if comp[v0.index] >= 0: continue
        st = [v0]; comp[v0.index] = n
        while st:
            x = st.pop()
            for e in x.link_edges:
                y = e.other_vert(x)
                if comp[y.index] < 0: comp[y.index] = n; st.append(y)
        n += 1
    bm.free()
    cx = {}; mid = head('Hips').x
    for v in me.vertices: c = cx.setdefault(comp[v.index], [0.0, 0]); c[0] += (Wm @ v.co).x - mid; c[1] += 1
    spine = sorted(((head(b).z, b) for b in ('Hips', 'Abdomen', 'Torso', 'Chest')))
    def spine_at(z):
        best = spine[0][1]
        for bz, b in spine:
            if z >= bz - 0.06: best = b
        return best
    moved = 0
    for v in me.vertices:
        c = cx[comp[v.index]]
        if abs(c[0] / c[1]) >= 0.17: continue
        take = 0.0
        for g in list(v.groups):
            nm = gname.get(g.group, '')
            if nm.split('.')[0].rstrip('0123456789') in FORE and g.weight > 0:
                take += g.weight; G.vertex_groups[nm].remove([v.index])
        if take > 0:
            b = spine_at((Wm @ v.co).z); grp = G.vertex_groups.get(b) or G.vertex_groups.new(name=b); grp.add([v.index], take, 'ADD'); moved += 1
    print('strap: moved forearm weights to the spine on', moved, 'vertices of', n, 'pieces')
if '--slim-pauldrons' in sys.argv:
    pulled = 0
    for side in ('L', 'R'):
        ua, la, sh = head('UpperArm.' + side), head('LowerArm.' + side), head('Shoulder.' + side)
        axis0 = sh + (ua - sh) * 0.5
        for v in me.vertices:
            p = Wm @ v.co
            if p.z < la.z + 0.05 or p.z > ua.z + 0.14: continue
            d, t = seg_d(p, axis0, la)
            if (p.x - axis0.x) * (1 if side == 'L' else -1) < -0.035: continue   # only the outer side of the arm
            r0 = 0.066 + 0.016 * (1 - t)
            if d > r0:
                q = (axis0 + (la - axis0) * t); k = (r0 + (d - r0) * 0.1) / d
                v.co = Wm.inverted() @ (q + (p - q) * k); pulled += 1
    print('pauldrons: pulled in', pulled, 'vertices')
    me.update()
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations='--noanims' not in sys.argv, export_skins=True, export_yup=True, export_image_format='JPEG', export_jpeg_quality=78)
print('wrote', OUT)
