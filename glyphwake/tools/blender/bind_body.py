"""Bind a generated character mesh to the Monarch rig so it plays every existing animation.

Run:  python bind_body.py GENERATED.glb OUT.glb

1. Pose the Monarch rig in its game rest pose (arms down) and bake its body meshes in that pose.
2. Keep one figure of the generated mesh (Tripo can return a front/back turnaround), face it forward,
   scale it to the Monarch's height and centre it on the rig.
3. Give each vertex the skin weights of the nearest point on the Monarch body (barycentric blend, top 4 bones).
4. Skin it to the rig. The rig is imported with its node pose as rest (the game's rest pose), so no un-posing.
The Monarch's own meshes are dropped; animations and bones are kept, so the game's clips play unchanged.
"""
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

POS = [a for a in sys.argv[1:] if not a.startswith("--")]; GEN, OUT = POS[-2], POS[-1]
MON = __file__.rsplit('/tools/', 1)[0] + '/assets/models/monarch.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=MON, guess_original_bind_pose=False)   # rest = the file's node pose = the game's rest (arms down)
A = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE'][0]
acts = list(bpy.data.actions)
if A.animation_data: A.animation_data.action = None
for pb in A.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
bpy.context.view_layer.update()
mons = [o for o in bpy.context.scene.objects if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
def bake_monarch():
    """The Monarch body in the rig's current pose: world positions, triangles, per-vertex weights."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    P, T, W = [], [], []
    for o in mons:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); base = len(P)
        gn = {g.index: g.name for g in o.vertex_groups}
        for v, v0 in zip(me.vertices, o.data.vertices):
            P.append(o.matrix_world @ v.co); W.append({gn[g.group]: g.weight for g in v0.groups if g.weight > 0.001 and g.group in gn})
        me.calc_loop_triangles()
        for t in me.loop_triangles: T.append(tuple(base + i for i in t.vertices))
        ev.to_mesh_clear()
    return P, T, W
P, T, W = bake_monarch()
zs = [p.z for p in P]; mlo, mhi = min(zs), max(zs)
head = (A.matrix_world @ A.pose.bones['Head'].head)
print('monarch posed z', round(mlo, 3), round(mhi, 3), 'head bone', tuple(round(x, 3) for x in head))

# ---- the generated figure ----
before = set(bpy.context.scene.objects)
bpy.ops.import_scene.gltf(filepath=GEN)
gs = [o for o in bpy.context.scene.objects if o not in before and o.type == 'MESH']
for o in bpy.context.view_layer.objects: o.select_set(False)
for o in gs: o.select_set(True)
bpy.context.view_layer.objects.active = gs[0]
if len(gs) > 1: bpy.ops.object.join()
G = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = G.data
# split a turnaround into figures (connected islands grouped by which side of the widest axis they sit) and keep the front one
vs = [v.co for v in me.vertices]
ext = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in range(3)]
if ext[1] > ext[0] * 2.5 or ext[0] > ext[1] * 2.5:
    ax = 1 if ext[1] > ext[0] else 0
    bm = bmesh.new(); bm.from_mesh(me)
    kill = [v for v in bm.verts if v.co[ax] > 0]
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(me); bm.free()
    vs = [v.co for v in me.vertices]
    # the kept figure faces the other horizontal axis; turn it so it faces Blender -Y (the rig's front)
    face = 'X' if ax == 1 else 'Y'
    print('turnaround split on axis', ax)
    if ax == 1: me.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))   # +X front -> -Y
if '--face-x' in sys.argv: me.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))   # a single figure facing +X: turn it to -Y
FLIP = '--flip' in sys.argv
if FLIP: me.transform(Matrix.Rotation(math.pi, 4, 'Z'))
vs = [v.co for v in me.vertices]
lo = Vector([min(v[i] for v in vs) for i in range(3)]); hi = Vector([max(v[i] for v in vs) for i in range(3)])
# height: the Monarch without its crown is about 0.2 above the head bone
target = (head.z + 0.19) - mlo
s = target / (hi.z - lo.z)
cx, cy = (lo.x + hi.x) / 2, (lo.y + hi.y) / 2
me.transform(Matrix.Translation((0, 0, mlo)) @ Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -cy, -lo.z)))
# centre on the hips bone in x / y
hips = A.matrix_world @ A.pose.bones['Hips'].head
me.transform(Matrix.Translation((hips.x, hips.y, 0)))
me.update()
print('generated', len(me.vertices), 'verts, scaled', round(s, 3))

# ---- swing the Monarch's arms onto the new figure's arms, so each arm takes weights from an arm (not the hip) ----
def tip(points, sgn):
    arm = [p for p in points if p.x * sgn > 0.17 and 0.6 < p.z < 1.25]
    return min(arm, key=lambda p: p.z) if arm else None
Gv = [v.co.copy() for v in me.vertices]
TIPS = {}
for side, sgn in (() if '--noswing' in sys.argv else (('L', 1), ('R', -1))):
    tg, tm = tip(Gv, sgn), tip(P, sgn)
    TIPS[side] = tg
    if not tg or not tm: continue
    pb = A.pose.bones['UpperArm.' + side]; sh = A.matrix_world @ pb.head
    a, b = (tm - sh).normalized(), (tg - sh).normalized()
    q = a.rotation_difference(b)                                   # world-space swing
    Rw = A.matrix_world.to_3x3().inverted() @ q.to_matrix() @ A.matrix_world.to_3x3()   # into armature space
    m = pb.matrix.copy(); loc = m.translation.copy(); m3 = Rw @ m.to_3x3(); pb.matrix = Matrix.Translation(loc) @ m3.to_4x4()
    bpy.context.view_layer.update()
    print('swung arm', side, 'by', round(math.degrees(a.angle(b)), 1), 'deg')
P, T, W = bake_monarch()
bvh = BVHTree.FromPolygons(P, T)
# ---- arm capsules: only what lies along an arm may follow it; straps, sheaths and skirt beside a hand follow the body ----
ARMK = ('Shoulder', 'UpperArm', 'LowerArm', 'Wrist') + ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
def is_arm(bn): return bn.split('.')[0].rstrip('0123456789') in ARMK and bn != 'Shoulder.L' and bn != 'Shoulder.R'
armd = [sum(w for bn, w in W[i].items() if is_arm(bn)) for i in range(len(P))]
TB = [t for t in T if max(armd[i] for i in t) < 0.3]
bvh_body = BVHTree.FromPolygons(P, TB)
CAPS = {}
for side in ('L', 'R'):
    pts = [A.matrix_world @ A.pose.bones[n + '.' + side].head for n in ('UpperArm', 'LowerArm', 'Wrist')]
    if TIPS.get(side): pts.append(TIPS[side])
    CAPS[side] = (pts, [0.16, 0.125, 0.1, 0.085][:len(pts)])
def in_arm(p):
    for side, (pts, rs) in CAPS.items():
        for k in range(len(pts) - 1):
            a, b = pts[k], pts[k + 1]; d = b - a; t = max(0.0, min(1.0, (p - a).dot(d) / (d.dot(d) or 1e-9)))
            if (p - (a + d * t)).length < rs[k] + (rs[k + 1] - rs[k]) * t: return True
    return False
HIPX = (A.matrix_world @ A.pose.bones['Hips'].head).x
# ---- skin weights from the nearest point on the Monarch body ----
def bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01 or 1e-12
    v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den
    return max(0, 1 - v - w), max(0, v), max(0, w)
VW = []
FING = ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
for v in me.vertices:
    # nearest surface that faces the same way: a skirt's outer face never takes the hand's inner face, one leg never the other
    best, bs = None, 1e9
    for loc, nrm, ti, dist in bvh.find_nearest_range(v.co, 0.12):
        sc = dist + 0.09 * (1 - v.normal.dot(nrm))
        if sc < bs: bs, best = sc, (loc, ti)
    if best is None: loc, nrm, ti, dist = bvh.find_nearest(v.co); best = (loc, ti)
    loc, ti = best; TT = T
    if max(armd[i] for i in T[ti]) > 0.05 and not in_arm(v.co):   # beside an arm but not on it: take the body under it
        bb_, bsc = None, 1e9
        for l2, n2, t2, d2 in bvh_body.find_nearest_range(v.co, 0.2):
            sc = d2 + 0.09 * (1 - v.normal.dot(n2))
            if sc < bsc: bsc, bb_ = sc, (l2, t2)
        if bb_ is None: l2, n2, t2, d2 = bvh_body.find_nearest(v.co); bb_ = (l2, t2)
        loc, ti = bb_; TT = TB
    tri = TT[ti]; bw = bary(loc, P[tri[0]], P[tri[1]], P[tri[2]]); acc = {}
    for k in range(3):
        for bn, w in W[tri[k]].items():
            if bn.split('.')[0].rstrip('0123456789') in FING: bn = 'Wrist.' + bn.split('.')[1]   # rigid hands: the old fist's fingers don't fit
            acc[bn] = acc.get(bn, 0) + w * bw[k]
    # sides: a vertex on the left half never follows the right leg or arm (and the reverse); that goes to the hips/chest
    hx = v.co.x - HIPX
    if abs(hx) > 0.025:
        other = 'R' if hx > 0 else 'L'
        for bn in [b for b in acc if b.endswith('.' + other) and not b.startswith('Shoulder')]:
            w = acc.pop(bn); tgt = 'Hips' if bn.split('.')[0] in ('UpperLeg', 'LowerLeg', 'Foot', 'PT') else 'Chest'; acc[tgt] = acc.get(tgt, 0) + w
    top = sorted(acc.items(), key=lambda x: -x[1])[:4]; t = sum(w for _, w in top) or 1
    VW.append([(bn, w / t) for bn, w in top])

# ---- skirt: cloth hanging between the thighs follows the hips more than either leg (no stretching sheet when running) ----
Mw = A.matrix_world
def seg(a, b): return (Mw @ A.pose.bones[a].head, Mw @ A.pose.bones[b].head)
def dseg(p, ab):
    a, b = ab; d = b - a; t = max(0.0, min(1.0, (p - a).dot(d) / (d.dot(d) or 1e-9))); return (p - (a + d * t)).length
TH = {'L': seg('UpperLeg.L', 'LowerLeg.L'), 'R': seg('UpperLeg.R', 'LowerLeg.R')}
hipz = (Mw @ A.pose.bones['Hips'].head).z; kneez = max(TH['L'][1].z, TH['R'][1].z)
for i, v in enumerate(me.vertices):
    if not (kneez + 0.04 < v.co.z < hipz + 0.02): continue
    dl, dr = dseg(v.co, TH['L']), dseg(v.co, TH['R']); d = min(dl, dr)
    t = max(0.0, min(1.0, (d - 0.075) / 0.05)) * 0.85
    if t <= 0: continue
    acc = {bn: w * (1 - t) for bn, w in VW[i]}
    acc['Hips'] = acc.get('Hips', 0) + t * 0.65; nb = 'UpperLeg.' + ('L' if dl < dr else 'R'); acc[nb] = acc.get(nb, 0) + t * 0.35
    top = sorted(acc.items(), key=lambda x: -x[1])[:4]; tt = sum(w for _, w in top) or 1; VW[i] = [(bn, w / tt) for bn, w in top]

bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
# ---- smooth the weights a little over the surface (two passes of neighbour averaging) ----
nbr = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
for it in range(2):
    nw = []
    for i, vw in enumerate(VW):
        acc = {bn: w * 0.5 for bn, w in vw}; n = len(nbr[i])
        for j in nbr[i]:
            for bn, w in VW[j]: acc[bn] = acc.get(bn, 0) + w * 0.5 / max(1, n)
        top = sorted(acc.items(), key=lambda x: -x[1])[:4]; tt = sum(w for _, w in top) or 1; nw.append([(bn, w / tt) for bn, w in top])
    VW = nw
bm.to_mesh(me); bm.free(); me.update()

# ---- un-pose: v_rest = (sum w_i * Pose_i * Rest_i^-1)^-1 * v (armature space); only the swung arms really move ----
Ainv = A.matrix_world.inverted()
SK = {pb.name: pb.matrix @ A.data.bones[pb.name].matrix_local.inverted() for pb in A.pose.bones}
for v, vw in zip(me.vertices, VW):
    M = Matrix(((0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)))
    for bn, w in vw:
        mm = SK.get(bn, Matrix.Identity(4))
        for r in range(4):
            for c in range(4): M[r][c] += mm[r][c] * w
    v.co = A.matrix_world @ (M.inverted_safe() @ (Ainv @ v.co))
me.update()
for pb in A.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.rotation_euler = (0, 0, 0); pb.scale = (1, 1, 1)
bpy.context.view_layer.update()
# (no un-posing needed: with the node pose as rest, the fitted mesh is already in the bind pose; the exporter writes
#  inverse bind matrices for it, and the clips are absolute node transforms, so they play the same)
# ---- skin it to the rig and drop the old meshes ----
for o in mons: bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH' and o is not G: bpy.data.objects.remove(o, do_unlink=True)
G.name = 'Body_HD'; me.name = 'Body_HD'
if '--nearest' in sys.argv:
  for v, vw in zip(me.vertices, VW):
    for bn, w in vw:
        g = G.vertex_groups.get(bn) or G.vertex_groups.new(name=bn); g.add([v.index], w, 'REPLACE')
if '--nearest' not in sys.argv:   # default: bone heat on a closed proxy
    # bone-heat weights need a closed surface: compute them on a voxel-remeshed copy, then copy them onto the real mesh
    for g in list(G.vertex_groups): G.vertex_groups.remove(g)
    for b in A.data.bones: b.use_deform = b.name not in ('Root', 'Body', 'PT.L', 'PT.R') and not b.name.split('.')[0].rstrip('0123456789') in ('Index', 'Middle', 'Ring', 'Pinky', 'Thumb')
    for vox in (0.014, 0.02, 0.026, 0.01, 0.032):   # heat can fail on a given remesh; try a few voxel sizes
        PX = G.copy(); PX.data = G.data.copy(); bpy.context.scene.collection.objects.link(PX)
        rm = PX.modifiers.new('vox', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = vox; rm.use_smooth_shade = True
        bpy.ops.object.select_all(action='DESELECT'); PX.select_set(True); bpy.context.view_layer.objects.active = PX
        bpy.ops.object.modifier_apply(modifier='vox')
        # keep only the largest piece (loose voxel islands make the heat solve fail)
        bm2 = bmesh.new(); bm2.from_mesh(PX.data); bm2.verts.ensure_lookup_table(); seen = set(); best = []
        for v0 in bm2.verts:
            if v0.index in seen: continue
            comp, stack = [], [v0]; seen.add(v0.index)
            while stack:
                x = stack.pop(); comp.append(x)
                for e in x.link_edges:
                    y = e.other_vert(x)
                    if y.index not in seen: seen.add(y.index); stack.append(y)
            if len(comp) > len(best): best = comp
        keep = set(v.index for v in best); bmesh.ops.delete(bm2, geom=[v for v in bm2.verts if v.index not in keep], context='VERTS'); bm2.to_mesh(PX.data); bm2.free()
        bpy.ops.object.select_all(action='DESELECT'); PX.select_set(True); A.select_set(True); bpy.context.view_layer.objects.active = A
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        un = sum(1 for v in PX.data.vertices if not v.groups)
        print('voxel', vox, 'proxy verts', len(PX.data.vertices), 'unweighted', un)
        if un < len(PX.data.vertices) * 0.02: break
        bpy.data.objects.remove(PX, do_unlink=True)
    pm = PX.data; print('proxy verts', len(pm.vertices), 'unweighted', sum(1 for v in pm.vertices if not v.groups))
    pg = {g.index: g.name for g in PX.vertex_groups}
    PW = [{pg[g.group]: g.weight for g in v.groups if g.weight > 0.001} for v in pm.vertices]
    pm.calc_loop_triangles(); PT_ = [tuple(t.vertices) for t in pm.loop_triangles]; PP = [PX.matrix_world @ v.co for v in pm.vertices]
    pbvh = BVHTree.FromPolygons(PP, PT_)
    RC = {}
    for side in ('L', 'R'):
        ua, la, wr = (A.matrix_world @ A.pose.bones[n + '.' + side].head for n in ('UpperArm', 'LowerArm', 'Wrist'))
        RC[side] = ([ua, la, wr, wr + (wr - la) * 0.75], [0.15, 0.115, 0.095, 0.08])
    def in_arm_rest(p):
        for side, (pts, rs) in RC.items():
            for k in range(len(pts) - 1):
                a_, b_ = pts[k], pts[k + 1]; d = b_ - a_; t = max(0.0, min(1.0, (p - a_).dot(d) / (d.dot(d) or 1e-9)))
                if (p - (a_ + d * t)).length < rs[k] + (rs[k + 1] - rs[k]) * t: return True
        return False
    for v in me.vertices:
        loc, nrm, ti, dist = pbvh.find_nearest(v.co); tri = PT_[ti]; bw = bary(loc, PP[tri[0]], PP[tri[1]], PP[tri[2]]); acc = {}
        for k in range(3):
            for bn, w in PW[tri[k]].items(): acc[bn] = acc.get(bn, 0) + w * bw[k]
        # the remesh can fuse a hanging forearm to the hip: on an arm, drop hip/leg weights; off every arm, drop forearm/hand ones
        if in_arm_rest(v.co):
            for bn in [b for b in acc if b in ('Hips', 'Abdomen') or b.split('.')[0] in ('UpperLeg', 'LowerLeg', 'Foot')]: acc.pop(bn)
        if not acc: acc = {'Chest': 1.0}
        top = sorted(acc.items(), key=lambda x: -x[1])[:4]; tt = sum(w for _, w in top) or 1
        for bn, w in top:
            g = G.vertex_groups.get(bn) or G.vertex_groups.new(name=bn); g.add([v.index], w / tt, 'REPLACE')
    bpy.data.objects.remove(PX, do_unlink=True)
    for b in A.data.bones: b.use_deform = True
    G.parent = A; G.matrix_parent_inverse = A.matrix_world.inverted()
    m = G.modifiers.new('Armature', 'ARMATURE'); m.object = A
else:
    G.parent = A; G.matrix_parent_inverse = A.matrix_world.inverted()
    m = G.modifiers.new('Armature', 'ARMATURE'); m.object = A
for p in me.polygons: p.use_smooth = True
if G.data.materials: G.data.materials[0].name = 'HD'
# 1024 px is plenty under the glyph pass and keeps the bundled page small
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations='--noanims' not in sys.argv, export_skins=True, export_yup=True, export_image_format='WEBP' if '--webp' in sys.argv else 'JPEG', export_jpeg_quality=78)
print('wrote', OUT)
