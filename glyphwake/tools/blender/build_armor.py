"""Glyphwake knight armour, modelled with Blender's Python API and fitted to the Monarch rig.

Run:  python build_armor.py OUT.glb

Every piece is modelled in the rig's model space (metres, feet at the origin) in its rest pose,
using the bone positions measured from the game (BONES below, in three.js coordinates).
Objects are named  arm__<Bone>__<piece>; the game attaches each to that bone, so it follows the
animation. Material names: plate, plateDark, mail, leather, cloth, trim, void.
"""
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix, noise

OUT = sys.argv[-1] if sys.argv[-1].endswith('.glb') else '/tmp/armor.glb'

# bone heads in the rig's rest pose (three.js: x right, y up, z forward), measured in-game
B = {"Hips": [0.016, 0.909, 0.059], "Abdomen": [0.009, 1.019, 0.046], "Torso": [0.005, 1.189, 0.039], "Chest": [0.005, 1.414, 0.069],
     "Neck": [0.004, 1.553, 0.085], "Head": [0.004, 1.633, 0.093],
     "UpperArm.L": [0.165, 1.481, 0.095], "LowerArm.L": [0.238, 1.316, 0.034], "Wrist.L": [0.273, 1.071, 0.043],
     "UpperArm.R": [-0.155, 1.48, 0.094], "LowerArm.R": [-0.24, 1.314, 0.051], "Wrist.R": [-0.236, 1.089, 0.152],
     "UpperLeg.L": [0.121, 0.982, -0.013], "LowerLeg.L": [0.215, 0.538, 0.007], "Foot.L": [0.127, 0.024, -0.12],
     "UpperLeg.R": [-0.104, 0.982, 0.103], "LowerLeg.R": [-0.078, 0.56, 0.271], "Foot.R": [-0.072, 0.024, 0.258]}

def T(p):  # three.js -> Blender (x, -z, y)
    return Vector((p[0], -p[2], p[1]))
FWD = Vector((0, -1, 0))  # three.js +z (the knight's front) in Blender

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(n):
    if n not in MATS:
        m = bpy.data.materials.new(n); MATS[n] = m
    return MATS[n]

def new_obj(bm, name, material):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat(material))
    for p in me.polygons: p.use_smooth = True
    return ob

def apply(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def bevel(ob, w=0.006, segs=2):
    m = ob.modifiers.new('bv', 'BEVEL'); m.width = w; m.segments = segs; m.limit_method = 'ANGLE'; apply(ob)

def boolean(ob, cutter, op='DIFFERENCE'):
    m = ob.modifiers.new('b', 'BOOLEAN'); m.operation = op; m.object = cutter; m.solver = 'EXACT'; apply(ob)
    bpy.data.objects.remove(cutter, do_unlink=True)

def lathe(profile, segs, name, material, center, sx=1.0, sy=1.0, arc=None):
    """profile: [(radius, height)], revolved around +Z, squashed by sx (left-right) and sy (front-back)."""
    bm = bmesh.new()
    a0, a1 = (0, 2 * math.pi) if arc is None else arc
    closed = arc is None
    n = segs if closed else segs + 1
    rings = []
    for (r, h) in profile:
        ring = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / segs
            ring.append(bm.verts.new((center.x + math.cos(a) * r * sx, center.y + math.sin(a) * r * sy, center.z + h)))
        rings.append(ring)
    for j in range(len(rings) - 1):
        for i in range(segs):
            i2 = (i + 1) % n if closed else i + 1
            bm.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
    if profile[-1][0] < 1e-4 and closed:
        pass
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return new_obj(bm, name, material)

def solidify(ob, t=0.006):
    m = ob.modifiers.new('s', 'SOLIDIFY'); m.thickness = t; m.offset = 0; apply(ob)

def box(name, size, loc, material, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    ob = new_obj(bm, name, material); ob.location = loc; ob.rotation_euler = rot
    return ob

def cyl(name, r, h, loc, material, segs=12, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r, depth=h)
    ob = new_obj(bm, name, material); ob.location = loc; ob.rotation_euler = rot
    return ob

def sphere(name, r, loc, material, seg=8):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=r)
    ob = new_obj(bm, name, material); ob.location = loc
    return ob

def bake(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

def join(objs, name):
    for o in objs: bake(o)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.name = name
    return ob

def tube(name, p0, p1, r0, r1, material, segs=14, flare=0.0, ridge=0.0, sy=0.85, rings=6):
    """Tapered plate tube from p0 to p1 (Blender coords), slightly flattened front-back,
    with an optional flared lower edge and a raised centre ridge on the front."""
    d = (p1 - p0); L = d.length
    prof = []
    for k in range(rings + 1):
        t = k / rings
        r = r0 + (r1 - r0) * t
        if k == rings: r += flare
        prof.append((r, t * L))
    ob = lathe(prof, max(segs, 24), name, material, Vector((0, 0, 0)), 1.0, sy)
    if ridge > 0:
        for v in ob.data.vertices:
            a = math.atan2(v.co.y, v.co.x)
            v.co += Vector((math.cos(a), math.sin(a), 0)) * ridge * max(0.0, math.cos(a + math.pi / 2)) ** 8
    solidify(ob, 0.008); refine(ob); weather(ob, 0.0015, 0.04, int(L * 100))
    # align +Z to the segment, keep the front (−Y) facing the knight's front
    z = d.normalized(); x = FWD.cross(z); x = x.normalized() if x.length > 1e-4 else Vector((1, 0, 0)); y = z.cross(x)
    R = Matrix((x, y, z)).transposed().to_4x4()
    ob.matrix_world = Matrix.Translation(p0) @ R
    bake(ob)
    return ob

PIECES = []  # (bone, object)

def refine(ob, levels=1):
    m = ob.modifiers.new('sub', 'SUBSURF'); m.levels = levels; m.render_levels = levels; apply(ob)

def weather(ob, amt=0.0025, scale=0.035, seed=0):
    off = Vector((seed * 3.1, seed * 1.7, seed * 2.3))
    for v in ob.data.vertices:
        n = noise.noise((v.co + off) / scale) * 0.7 + noise.noise((v.co + off) * 3.0 / scale) * 0.3
        v.co += v.normal * n * amt

def flute(ob, center, count, amp, z0=-9, z1=9, phase=0.0):
    for v in ob.data.vertices:
        rel = v.co - center
        if not (z0 < rel.z < z1): continue
        a = math.atan2(rel.y, rel.x) + phase
        k = 1 + amp * max(0.0, math.cos(a * count)) ** 6
        v.co.x = center.x + rel.x * k; v.co.y = center.y + rel.y * k

def roll(name, center, r, z, sx, sy, minor, material='plate', segs=40):
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=False, segments=segs, radius=1.0)
    ob = new_obj(bm, name, material)
    for v in ob.data.vertices: v.co = Vector((center.x + v.co.x * r * sx, center.y + v.co.y * r * sy, center.z + z))
    m = ob.modifiers.new('sk', 'SKIN'); apply_skin = True
    for sv in ob.data.skin_vertices[0].data: sv.radius = (minor, minor)
    apply(ob)
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def cup(name, c, r, depth, material, wing_dir, segs=24):
    """Shaped elbow/knee cup: a shallow domed plate with a fan-shaped side wing."""
    d = lathe([(0.0, depth), (r * 0.55, depth * 0.85), (r * 0.9, depth * 0.35), (r, 0.0), (r * 1.05, -depth * 0.25)], segs, name, material, Vector((0, 0, 0)), 1.0, 1.0)
    solidify(d, 0.007)
    # fan wing: a thin curved plate on one side
    bm = bmesh.new(); pts = []
    for i in range(7):
        a = -0.9 + 1.8 * i / 6
        pts.append((math.cos(a) * r * 1.9, math.sin(a) * r * 1.9))
    vs = [bm.verts.new((0, 0, 0))] + [bm.verts.new((x, y, -abs(y) * 0.25)) for x, y in pts]
    for i in range(1, 7): bm.faces.new((vs[0], vs[i], vs[i + 1]))
    w = new_obj(bm, name + 'w', material); solidify(w, 0.006)
    w.rotation_euler = (0, math.pi / 2, 0); bake(w)
    flute(w, Vector((0, 0, 0)), 3, 0.0)
    ob = join([d, w], name)
    return ob

KEY = {'helm': 'greathelm', 'helmtrim': 'greathelm', 'visor': 'greathelm',
       'breastplate': 'knightplate', 'gorget': 'knightplate', 'belt': 'knightplate', 'faulds': 'knightplate', 'tabard': 'knightplate', 'tabardcross': 'knightplate',
       'pauldron': 'pauldrons', 'rerebrace': 'pauldrons', 'vambrace': 'gauntlets', 'couter': 'gauntlets', 'gauntlet': 'gauntlets',
       'cuisse': 'greaves', 'tasset': 'greaves', 'poleyn': 'greaves', 'greave': 'greaves', 'sabaton': 'sabatons', 'cloak': 'cloak'}
def add(bone, ob, piece, key=None):
    """Objects are named arm__<Bone>__<piece>__<gear key>: the game shows a piece only while that gear is worn."""
    ob.name = 'arm__%s__%s__%s' % (bone.replace('.', '_'), piece, key or KEY[piece])
    PIECES.append(ob)

# ---------------------------------------------------------------- helm
hc = T(B['Head']) + Vector((0, -0.01, 0.085))
helm = lathe([(0.0, 0.23), (0.06, 0.225), (0.105, 0.2), (0.135, 0.15), (0.145, 0.07), (0.148, -0.02), (0.146, -0.11), (0.14, -0.15)],
             48, 'helm', 'plate', hc, 1.0, 1.08)
flute(helm, hc, 8, 0.035, z0=0.08, z1=0.24)
solidify(helm, 0.012)
slit = box('slit', (0.24, 0.12, 0.022), hc + Vector((0, -0.14, 0.03)), 'plate'); boolean(helm, slit)
for i in range(6):
    hole = cyl('hole', 0.0075, 0.1, hc + Vector((0.035 + (i % 3) * 0.024, -0.14, -0.035 - (i // 3) * 0.028)), 'plate', segs=6, rot=(math.pi / 2, 0, 0)); boolean(helm, hole)
refine(helm); weather(helm, 0.0018, 0.04, 1)
add('Head', helm, 'helm')
ridge = box('ridge', (0.016, 0.3, 0.02), hc + Vector((0, 0.0, 0.215)), 'plate', rot=(0, 0, 0))
ridge2 = box('ridge2', (0.018, 0.02, 0.27), hc + Vector((0, -0.154, 0.0)), 'trim')
brow = box('brow', (0.25, 0.02, 0.018), hc + Vector((0, -0.153, 0.062)), 'trim')
rim = roll('rim', hc, 0.15, -0.15, 1.0, 1.08, 0.008, 'trim', 48)
dark = box('visor_dark', (0.23, 0.01, 0.02), hc + Vector((0, -0.135, 0.03)), 'void')
rivets = [sphere('rv', 0.008, hc + Vector((math.cos(a) * 0.15, math.sin(a) * 0.162, -0.13)), 'trim', 6) for a in [i * math.pi / 6 for i in range(12)]]
add('Head', join([ridge, ridge2, brow, rim] + rivets, 'trim'), 'helmtrim')
add('Head', dark, 'visor')
NECK = T(B['Neck'])

# ---------------------------------------------------------------- torso
cc = T([0.005, 1.0, 0.06])
breast = lathe([(0.15, 0.0), (0.165, 0.06), (0.175, 0.16), (0.195, 0.3), (0.2, 0.4), (0.185, 0.48), (0.14, 0.54), (0.085, 0.57)],
               48, 'breast', 'plate', cc, 1.0, 0.72)
for v in breast.data.vertices:   # centre ridge on the chest, slight barrel on the front
    rel = v.co - cc; a = math.atan2(rel.y, rel.x)
    front = max(0.0, -math.sin(a))
    v.co.y -= 0.022 * front ** 6 * (1 if 0.12 < rel.z < 0.5 else 0.3)
solidify(breast, 0.012); refine(breast); weather(breast, 0.002, 0.04, 3)
brim = roll('brim', cc, 0.088, 0.57, 1.0, 0.9, 0.007)
breast = join([breast, brim], 'breast')
add('Chest', breast, 'breastplate')
gorget = lathe([(0.095, 0.0), (0.085, 0.05), (0.075, 0.09)], 20, 'gorget', 'plate', T(B['Neck']) + Vector((0, 0.0, -0.05)), 1.0, 0.95); solidify(gorget, 0.01)
add('Neck', gorget, 'gorget')
belt = lathe([(0.178, 0.0), (0.178, 0.045)], 28, 'belt', 'leather', cc + Vector((0, 0, -0.01)), 1.0, 0.75); solidify(belt, 0.012)
buckle = box('buckle', (0.05, 0.015, 0.05), cc + Vector((0, -0.14, 0.012)), 'trim')
add('Hips', join([belt, buckle], 'belt'), 'belt')
# faulds: three overlapping lames below the breastplate
hc2 = T(B['Hips'])
lames = []
for k in range(3):
    lm = lathe([(0.18 + k * 0.012, 0.0), (0.195 + k * 0.012, -0.07)], 26, 'fauld%d' % k, 'plate', hc2 + Vector((0, 0, 0.06 - k * 0.055)), 1.0, 0.78)
    solidify(lm, 0.008); lames.append(lm)
add('Hips', join(lames, 'faulds'), 'faulds')
tab = box('tabard', (0.2, 0.012, 0.42), hc2 + Vector((0, -0.17, -0.19)), 'cloth', rot=(-0.06, 0, 0))
tabb = box('tabard_b', (0.22, 0.012, 0.44), hc2 + Vector((0, 0.16, -0.2)), 'cloth', rot=(0.06, 0, 0))
crossv = box('cv', (0.035, 0.014, 0.24), hc2 + Vector((0, -0.178, -0.16)), 'trim', rot=(-0.06, 0, 0))
crossh = box('ch', (0.13, 0.014, 0.035), hc2 + Vector((0, -0.178, -0.1)), 'trim', rot=(-0.06, 0, 0))
add('Hips', join([tab, tabb], 'tabard'), 'tabard')
add('Hips', join([crossv, crossh], 'cross'), 'tabardcross')

# ---------------------------------------------------------------- arms
for s in ('L', 'R'):
    sg = 1 if s == 'L' else -1
    ua, la, wr = T(B['UpperArm.' + s]), T(B['LowerArm.' + s]), T(B['Wrist.' + s])
    # layered pauldron: three domed lames stepping down the shoulder
    paul = []
    for k in range(3):
        c = ua + Vector((sg * 0.015, 0, 0.03 - k * 0.055))
        dome = lathe([(0.0, 0.07 - k * 0.01), (0.035, 0.068 - k * 0.01), (0.07, 0.055 - k * 0.01), (0.1 - k * 0.006, 0.02), (0.112 - k * 0.006, -0.03)], 36, 'p%d' % k, 'plate', c, 1.0, 1.05)
        flute(dome, c, 6, 0.06, phase=0.3)
        solidify(dome, 0.009); refine(dome); weather(dome, 0.0018, 0.04, k + 5)
        paul.append(dome); paul.append(roll('pr%d' % k, c, 0.112 - k * 0.006, -0.03, 1.0, 1.05, 0.006))
    pt = roll('ptrim', ua + Vector((sg * 0.015, 0, 0.03)), 0.118, -0.03, 1.0, 1.05, 0.007, 'trim')
    add('UpperArm.' + s, join(paul + [pt], 'paul'), 'pauldron')
    add('UpperArm.' + s, tube('rere', ua, la, 0.052, 0.046, 'plate', ridge=0.0), 'rerebrace')
    add('LowerArm.' + s, tube('vamb', la, wr, 0.045, 0.04, 'plate', flare=0.012, ridge=0.006), 'vambrace')
    couter = cup('couter', la, 0.05, 0.035, 'plate', sg)
    couter.matrix_world = Matrix.Translation(la + Vector((0, 0.03, 0))) @ Matrix.Rotation(math.pi / 2, 4, 'X'); bake(couter)
    add('LowerArm.' + s, couter, 'couter')
    d = (wr - la).normalized()
    cuff = tube('cuff', wr - d * 0.07, wr + d * 0.01, 0.046, 0.058, 'plateDark', segs=20, flare=0.008)
    hand = []
    side = Vector((sg, 0, 0)); fwd = FWD
    hand.append(box('back', (0.075, 0.03, 0.07), wr + d * 0.05 + fwd * 0.0, 'plateDark'))
    for f in range(4):
        for k in range(3):
            hand.append(box('f%d%d' % (f, k), (0.016, 0.022, 0.024), wr + d * (0.1 + k * 0.026) + side * (-0.028 + f * 0.019), 'plateDark'))
    hand.append(box('thumb', (0.018, 0.022, 0.05), wr + d * 0.06 - side * 0.045 + fwd * 0.015, 'plateDark'))
    g = join(hand, 'hand'); bevel(g, 0.003, 1)
    add('Wrist.' + s, join([cuff, g], 'gauntlet'), 'gauntlet')

# ---------------------------------------------------------------- legs
for s in ('L', 'R'):
    sg = 1 if s == 'L' else -1
    ul, ll, ft = T(B['UpperLeg.' + s]), T(B['LowerLeg.' + s]), T(B['Foot.' + s])
    ankle = ft + Vector((0, 0, 0.09))
    add('UpperLeg.' + s, tube('cuisse', ul + (ll - ul) * 0.12, ll, 0.085, 0.062, 'plate', ridge=0.008), 'cuisse')
    tasset = tube('tasset', ul + Vector((sg * 0.02, -0.05, 0.02)), ul + (ll - ul) * 0.42 + Vector((sg * 0.02, -0.05, 0)), 0.1, 0.105, 'plate', segs=14, sy=0.6)
    add('UpperLeg.' + s, tasset, 'tasset')
    knee = cup('poleyn', ll, 0.062, 0.045, 'plate', sg)
    knee.matrix_world = Matrix.Translation(ll + Vector((0, -0.045, 0))) @ Matrix.Rotation(-math.pi / 2, 4, 'X'); bake(knee)
    add('LowerLeg.' + s, knee, 'poleyn')
    add('LowerLeg.' + s, tube('greave', ll, ankle, 0.058, 0.045, 'plate', flare=0.01, ridge=0.006), 'greave')
    # sabaton: segmented plates over the foot, pointing forward
    sab = []
    for k in range(4):
        sab.append(box('sab%d' % k, (0.085 - k * 0.008, 0.06, 0.045 - k * 0.006), ft + Vector((0, -0.02 - k * 0.05, 0.05 - k * 0.008)), 'plate', rot=(0.25, 0, 0)))
    sab.append(box('sole', (0.09, 0.24, 0.018), ft + Vector((0, -0.06, 0.009)), 'leather'))
    add('Foot.' + s, join(sab, 'sabaton'), 'sabaton')

# ---------------------------------------------------------------- cloak (hangs from the shoulders, attached to Chest)
cl = T([0.0, 1.47, -0.04])
bm = bmesh.new()
W_, H_, nx, ny = 0.5, 1.08, 20, 20
grid = []
for j in range(ny + 1):
    row = []
    t = j / ny
    for i in range(nx + 1):
        u = i / nx - 0.5
        w = (0.34 + 0.32 * t)                      # widens toward the hem
        x = u * w * 2 * 0.5 / 0.5 * 0.5
        y = 0.06 + 0.1 * t + (0.045 * math.sin(u * 14.0 + t * 1.5) + 0.015 * math.sin(u * 31.0)) * (0.3 + t) + 0.12 * (u * 2) ** 2 * (1 - t * 0.6)   # folds and wrap
        z = -H_ * t
        row.append(bm.verts.new(cl + Vector((x * 1.0, y, z))))
    grid.append(row)
for j in range(ny):
    for i in range(nx):
        bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
cloak = new_obj(bm, 'cloak', 'cloth'); solidify(cloak, 0.01); refine(cloak)
add('Chest', cloak, 'cloak')

# ================================================================ every other gear piece, one set per gear key
# (material 'main' takes the piece's own colour and forged metal in the game; 'leather', 'trim', 'void' stay fixed)

def dens(prof, n=4):
    """Linearly add n-1 rings between each profile point, so displacement has rings to work on."""
    out = []
    for i in range(len(prof) - 1):
        (r0, h0), (r1, h1) = prof[i], prof[i + 1]
        for k in range(n): t = k / n; out.append((r0 + (r1 - r0) * t, h0 + (h1 - h0) * t))
    out.append(prof[-1]); return out

def mailify(ob, amp=0.0016, rows=260.0):
    """Rows of riveted rings: a fine ripple over the surface that the mail glyphs pick up."""
    for v in ob.data.vertices:
        v.co += v.normal * amp * (math.sin(v.co.z * rows) * 0.6 + math.sin((v.co.x + v.co.y) * rows * 0.7) * 0.4)

def scales(ob, center, row=0.032, amp=0.05, count=22):
    """Overlapping scales: each row bulges out at its lower edge, rows offset like bricks."""
    for v in ob.data.vertices:
        rel = v.co - center; a = math.atan2(rel.y, rel.x)
        col = math.floor((a + math.pi) / (2 * math.pi) * count)
        ph = (rel.z / row + 0.5 * (col % 2)) % 1.0
        cell = ((a + math.pi) / (2 * math.pi) * count) % 1.0
        bump = (1 - ph) * (0.55 + 0.45 * math.sin(cell * math.pi))
        k = 1 + amp * bump
        v.co.x = center.x + rel.x * k; v.co.y = center.y + rel.y * k

def stitch(ob, center, angles, depth=0.004, width=0.05):
    """Sewn seams: a shallow groove down the piece at each angle (radians round +Z, front is -pi/2)."""
    for v in ob.data.vertices:
        rel = v.co - center; a = math.atan2(rel.y, rel.x)
        for s_ in angles:
            d = abs(math.atan2(math.sin(a - s_), math.cos(a - s_)))
            if d < width:
                k = 1 - depth * (1 - d / width) / max(0.05, math.hypot(rel.x, rel.y)); v.co.x = center.x + rel.x * k; v.co.y = center.y + rel.y * k

def horn(name, pts, r0, r1, material='main'):
    """A curved horn or rib: a chain of points skinned with a tapering radius, then smoothed."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in pts]
    for i in range(len(vs) - 1): bm.edges.new((vs[i], vs[i + 1]))
    ob = new_obj(bm, name, material); ob.modifiers.new('sk', 'SKIN')
    n = len(pts)
    for i, sv in enumerate(ob.data.skin_vertices[0].data): r = r0 + (r1 - r0) * i / (n - 1); sv.radius = (r, r)
    ob.data.skin_vertices[0].data[0].use_root = True
    apply(ob); refine(ob); weather(ob, 0.002, 0.03, n)
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def rbox(name, size, loc, material, taper=None, levels=2):
    """A rounded block (subdivided cube): hands, mittens, boot feet. taper(v) may reshape it first."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper: taper(v.co)
    ob = new_obj(bm, name, material); refine(ob, levels); ob.location = loc; bake(ob)
    return ob

def drape(name, center, prof, material='main', sy=0.9, folds=0.0, nfold=7, segs=40, arc=None):
    ob = lathe(dens(prof, 3), segs, name, material, center, 1.0, sy, arc)
    if folds:
        for v in ob.data.vertices:
            rel = v.co - center; a = math.atan2(rel.y, rel.x); depth = max(0.0, -rel.z) * 6
            k = 1 + folds * math.sin(a * nfold) * min(1.0, depth); v.co.x = center.x + rel.x * k; v.co.y = center.y + rel.y * k
    solidify(ob, 0.008); refine(ob)
    return ob

def slit_cut(ob, c, w=0.22, z=0.03):
    boolean(ob, box('slit', (w, 0.12, 0.022), c + Vector((0, -0.14, z)), 'main'))

# ---------------------------------------------------------------- helms
# sallet: a rounded bowl swept into a long tail at the back, a chin bevor below the eye slit
sal = lathe(dens([(0.0, 0.19), (0.08, 0.18), (0.125, 0.13), (0.142, 0.05), (0.146, -0.03), (0.15, -0.08)], 3), 44, 'sallet', 'main', hc, 1.0, 1.1)
for v in sal.data.vertices:
    rel = v.co - hc; back = max(0.0, rel.y / 0.16)
    if rel.z < 0.03: v.co.y += (0.03 - rel.z) * 0.9 * back ** 1.5; v.co.z -= (0.03 - rel.z) * 0.15 * back
solidify(sal, 0.011); slit_cut(sal, hc, 0.24, 0.035); refine(sal); weather(sal, 0.0015, 0.04, 11)
add('Head', sal, 'sallet', 'sallet')
bev = lathe(dens([(0.15, 0.0), (0.145, -0.08), (0.12, -0.15), (0.07, -0.19)], 3), 30, 'bevor', 'main', hc + Vector((0, -0.01, 0.0)), 1.0, 1.05, (-math.pi / 2 - 1.25, -math.pi / 2 + 1.25))
solidify(bev, 0.01); refine(bev); add('Head', bev, 'bevor', 'sallet')
add('Head', roll('salrim', hc, 0.15, -0.08, 1.0, 1.12, 0.006, 'trim', 44), 'salrim', 'sallet')
add('Head', box('saldark', (0.23, 0.01, 0.02), hc + Vector((0, -0.135, 0.035)), 'void'), 'visor', 'sallet')

# coif: a mail hood with the face open, its skirt of rings falling over the shoulders
coif = lathe(dens([(0.0, 0.175), (0.09, 0.165), (0.138, 0.1), (0.152, 0.0), (0.152, -0.1), (0.14, -0.16)], 3), 40, 'coif', 'main', hc, 1.0, 1.08)
solidify(coif, 0.01); boolean(coif, box('face', (0.17, 0.2, 0.19), hc + Vector((0, -0.15, -0.025)), 'main')); refine(coif); mailify(coif)
add('Head', coif, 'coif', 'coif')
cskirt = drape('coifskirt', hc + Vector((0, 0.005, -0.15)), [(0.13, 0.02), (0.145, -0.04), (0.175, -0.09), (0.2, -0.14)], 'main', 0.84, 0.02, 9)
mailify(cskirt); add('Head', cskirt, 'coifskirt', 'coif')

# hood: a leather cowl with a peak drawn back, a face opening, a mantle with soft folds
hood = lathe(dens([(0.0, 0.185), (0.095, 0.175), (0.142, 0.11), (0.158, 0.0), (0.154, -0.11), (0.145, -0.16)], 3), 40, 'hood', 'main', hc, 1.0, 1.08)
for v in hood.data.vertices:
    rel = v.co - hc
    if rel.z > 0.08: v.co.y += (rel.z - 0.08) * 0.8 * max(0.0, 0.3 + rel.y / 0.17); v.co.z += (rel.z - 0.08) * 0.12
solidify(hood, 0.01); boolean(hood, box('face', (0.19, 0.22, 0.21), hc + Vector((0, -0.16, -0.02)), 'main')); refine(hood); weather(hood, 0.003, 0.05, 12)
add('Head', hood, 'hood', 'hood')
add('Head', drape('hoodmantle', hc + Vector((0, 0.01, -0.15)), [(0.14, 0.02), (0.155, -0.04), (0.19, -0.1), (0.22, -0.16)], 'main', 0.84, 0.035, 7), 'hoodmantle', 'hood')

# Warden-bone helm: a ribbed skull bowl, a heavy brow, cheek guards and two curling horns
hb = lathe(dens([(0.0, 0.2), (0.1, 0.185), (0.145, 0.1), (0.152, -0.02), (0.14, -0.13)], 3), 44, 'bonehelm', 'main', hc, 1.0, 1.08)
flute(hb, hc, 7, 0.05, z0=0.06, z1=0.25); solidify(hb, 0.013); slit_cut(hb, hc, 0.23, 0.03); refine(hb); weather(hb, 0.004, 0.03, 13)
add('Head', hb, 'bonehelm', 'horned')
brow2 = roll('bonebrow', hc + Vector((0, -0.005, 0)), 0.152, 0.07, 1.0, 1.09, 0.016, 'main', 40); weather(brow2, 0.004, 0.02, 14)
add('Head', brow2, 'bonebrow', 'horned')
for sg in (1, -1):
    base = hc + Vector((sg * 0.12, 0.01, 0.1))
    pts = [base + Vector((sg * (0.07 * t + 0.1 * t * t), 0.05 * t + 0.1 * t ** 3, 0.08 * t + 0.13 * t * t - 0.12 * t ** 4)) for t in [i / 7 for i in range(8)]]
    add('Head', horn('horn', pts, 0.038, 0.004), 'horn' + ('L' if sg > 0 else 'R'), 'horned')
    ck = lathe([(0.15, 0.0), (0.15, -0.07), (0.12, -0.15)], 10, 'cheek', 'main', hc, 1.0, 1.08, ((-0.95 if sg > 0 else -math.pi + 0.35), (-0.35 if sg > 0 else -math.pi + 0.95)))
    solidify(ck, 0.012); refine(ck); add('Head', ck, 'cheek' + ('L' if sg > 0 else 'R'), 'horned')
add('Head', box('bonedark', (0.22, 0.01, 0.02), hc + Vector((0, -0.14, 0.03)), 'void'), 'visor', 'horned')

# ---------------------------------------------------------------- body garments
def torso(name, prof, material='main', sy=0.74):
    ob = lathe(dens(prof, 4), 48, name, material, cc, 1.0, sy)
    for v in ob.data.vertices:   # a little chest and a narrower waist, like the breastplate
        rel = v.co - cc; a = math.atan2(rel.y, rel.x); front = max(0.0, -math.sin(a))
        v.co.y -= 0.014 * front ** 4 * (1 if 0.2 < rel.z < 0.48 else 0.2)
    return ob
TORSO = [(0.162, -0.02), (0.168, 0.06), (0.178, 0.16), (0.198, 0.3), (0.203, 0.4), (0.19, 0.48), (0.145, 0.54), (0.09, 0.57)]
def thigh_skirt(name, s, f1, r0, r1, material='main', key=None):
    ul, ll = T(B['UpperLeg.' + s]), T(B['LowerLeg.' + s])
    return tube(name, ul + Vector((0, 0, 0.03)), ul + (ll - ul) * f1, r0, r1, material, segs=26, sy=0.95, rings=8)

# mail hauberk: shirt of rings to the knee, short sleeves, a leather belt
hau = torso('hauberk', TORSO, 'main', 0.76); solidify(hau, 0.01); refine(hau); mailify(hau); add('Chest', hau, 'hauberk', 'hauberk')
add('Hips', drape('hauskirt', hc2 + Vector((0, 0, 0.1)), [(0.168, 0.0), (0.176, -0.07), (0.18, -0.12)], 'main', 0.78), 'hauskirt', 'hauberk')
hb2 = lathe([(0.185, 0.0), (0.185, 0.04)], 32, 'haubelt', 'leather', cc + Vector((0, 0, -0.03)), 1.0, 0.8); solidify(hb2, 0.012)
add('Hips', join([hb2, box('hbuckle', (0.045, 0.016, 0.045), cc + Vector((0, -0.15, -0.01)), 'trim')], 'haubelt'), 'haubelt', 'hauberk')
for s in ('L', 'R'):
    ua, la = T(B['UpperArm.' + s]), T(B['LowerArm.' + s])
    sl = tube('hsleeve', ua + Vector((0, 0, 0.02)), ua + (la - ua) * 0.7, 0.066, 0.068, 'main', segs=22, flare=0.01, rings=6); mailify(sl)
    add('UpperArm.' + s, sl, 'hsleeve', 'hauberk')
    sk = thigh_skirt('hskirt', s, 0.55, 0.098, 0.104); mailify(sk); add('UpperLeg.' + s, sk, 'hskirt', 'hauberk')

# leather jerkin: panels sewn down the front and sides, a high collar, belt, and short skirts over the hips
jer = torso('jerkin', TORSO[:-1] + [(0.12, 0.55)], 'main', 0.76)
stitch(jer, cc, [-math.pi / 2 - 0.45, -math.pi / 2 + 0.45, 0.0, math.pi, math.pi / 2], 0.006, 0.06)
solidify(jer, 0.012); refine(jer); weather(jer, 0.003, 0.05, 21); add('Chest', jer, 'jerkin', 'leather')
col = lathe([(0.1, 0.0), (0.095, 0.05), (0.1, 0.08)], 28, 'jcollar', 'main', NECK + Vector((0, 0, -0.06)), 1.0, 0.95); solidify(col, 0.012); refine(col)
add('Neck', col, 'jcollar', 'leather')
jb = lathe([(0.188, 0.0), (0.188, 0.05)], 32, 'jbelt', 'leather', cc + Vector((0, 0, -0.03)), 1.0, 0.8); solidify(jb, 0.014)
add('Hips', join([jb, box('jbuckle', (0.05, 0.016, 0.05), cc + Vector((0, -0.155, -0.005)), 'trim')], 'jbelt'), 'jbelt', 'leather')
for s in ('L', 'R'):
    sk = thigh_skirt('jskirt', s, 0.34, 0.1, 0.104); add('UpperLeg.' + s, sk, 'jskirt', 'leather')

# wyrmscale coat: rows of overlapping scales over a leather lining, skirts of scale to mid-thigh
sc = torso('scale', TORSO, 'main', 0.78); scales(sc, cc, 0.03, 0.055, 26); solidify(sc, 0.01); refine(sc); add('Chest', sc, 'scalecoat', 'scale')
add('Neck', roll('scollar', NECK + Vector((0, 0, -0.04)), 0.1, 0.0, 1.0, 0.95, 0.014, 'leather', 28), 'scollar', 'scale')
sbelt = lathe([(0.19, 0.0), (0.19, 0.045)], 32, 'sbelt', 'leather', cc + Vector((0, 0, -0.03)), 1.0, 0.8); solidify(sbelt, 0.012); add('Hips', sbelt, 'sbelt', 'scale')
for s in ('L', 'R'):
    ul, ll = T(B['UpperLeg.' + s]), T(B['LowerLeg.' + s])
    sk = lathe(dens([(0.1, 0.0), (0.103, -0.12), (0.106, -0.22)], 6), 30, 'sskirt', 'main', ul + Vector((0, 0, 0.03)), 1.0, 0.95)
    scales(sk, ul + Vector((0, 0, 0.05)), 0.03, 0.06, 16); solidify(sk, 0.009); refine(sk); add('UpperLeg.' + s, sk, 'sskirt', 'scale')

# ---------------------------------------------------------------- shoulders
for s in ('L', 'R'):
    sg = 1 if s == 'L' else -1
    ua = T(B['UpperArm.' + s]); c0 = ua + Vector((sg * 0.015, 0, 0.03))
    # leather pads: two stitched lames
    pads = []
    for k in range(2):
        c = c0 + Vector((0, 0, -k * 0.06))
        d = lathe(dens([(0.0, 0.06 - k * 0.01), (0.05, 0.055 - k * 0.01), (0.09, 0.03), (0.105 - k * 0.005, -0.025)], 2), 32, 'pad%d' % k, 'main', c, 1.0, 1.05)
        solidify(d, 0.012); refine(d); weather(d, 0.003, 0.04, 30 + k); pads.append(d)
        pads.append(roll('padrim%d' % k, c, 0.105 - k * 0.005, -0.025, 1.0, 1.05, 0.006, 'leather', 32))
    add('UpperArm.' + s, join(pads, 'pads'), 'pads', 'pads')
    # bone spaulders: a ribbed dome with three great ribs arching over the shoulder
    bd = lathe(dens([(0.0, 0.075), (0.05, 0.07), (0.095, 0.045), (0.12, 0.0), (0.125, -0.04)], 2), 36, 'bdome', 'main', c0, 1.0, 1.05)
    flute(bd, c0, 5, 0.1); solidify(bd, 0.012); refine(bd); weather(bd, 0.004, 0.03, 40)
    ribs = [bd]
    for k in range(3):
        y0 = (k - 1) * 0.06
        pts = [c0 + Vector((sg * (-0.02 + 0.14 * t), y0 * (1 - 0.3 * t), 0.06 + 0.07 * math.sin(t * math.pi) - 0.1 * t * t)) for t in [i / 6 for i in range(7)]]
        ribs.append(horn('rib', pts, 0.02, 0.006))
    add('UpperArm.' + s, join(ribs, 'bspaul'), 'bonespaul', 'bonespaulders')
# mail mantle: a short cape of rings round the neck and over both shoulders
mant = drape('mantle', NECK + Vector((0, 0.005, -0.03)), [(0.095, 0.03), (0.13, -0.02), (0.19, -0.07), (0.225, -0.14)], 'main', 0.8, 0.025, 11)
mailify(mant); add('Chest', mant, 'mantle', 'mantle')

# ---------------------------------------------------------------- gloves
for s in ('L', 'R'):
    sg = 1 if s == 'L' else -1
    la, wr = T(B['LowerArm.' + s]), T(B['Wrist.' + s]); d = (wr - la).normalized(); side = Vector((sg, 0, 0))
    # leather wraps: a strap wound up the forearm, the hand bound across the knuckles
    fw = tube('wrap', la + (wr - la) * 0.5, wr + d * 0.01, 0.044, 0.041, 'main', segs=22, rings=14)
    for v in fw.data.vertices:
        rel = v.co - wr; a = math.atan2(rel.y, rel.x); ph = (rel.dot(d) / 0.024 + a / (2 * math.pi)) % 1.0
        v.co += v.normal * 0.004 * (1 if ph < 0.55 else -0.4)
    add('LowerArm.' + s, fw, 'wrap', 'wraps')
    hand = rbox('whand', (0.08, 0.038, 0.085), wr + d * 0.055, 'main')
    band = rbox('wband', (0.085, 0.044, 0.022), wr + d * 0.085, 'leather', levels=1)
    add('Wrist.' + s, join([hand, band], 'whand'), 'whand', 'wraps')
    # mail mitts: a ringed cuff flaring over the wrist and a mitten with a separate thumb
    cf = tube('mcuff', la + (wr - la) * 0.55, wr + d * 0.02, 0.046, 0.056, 'main', segs=22, flare=0.008); mailify(cf)
    add('LowerArm.' + s, cf, 'mcuff', 'mitts')
    mit = rbox('mitt', (0.088, 0.045, 0.11), wr + d * 0.07, 'main'); thumb = rbox('mthumb', (0.025, 0.028, 0.06), wr + d * 0.055 - side * 0.05 - FWD * 0.012, 'main', levels=1)
    m2 = join([mit, thumb], 'mitt'); mailify(m2); add('Wrist.' + s, m2, 'mitt', 'mitts')

# ---------------------------------------------------------------- legs
for s in ('L', 'R'):
    sg = 1 if s == 'L' else -1
    ul, ll, ft = T(B['UpperLeg.' + s]), T(B['LowerLeg.' + s]), T(B['Foot.' + s]); ankle = ft + Vector((0, 0, 0.09))
    # leather trousers: seamed on the outside, a patch over the knee
    th = tube('trouser', ul + (ll - ul) * 0.08, ll + (ll - ul) * 0.04, 0.09, 0.066, 'main', segs=24)
    stitch(th, ul, [0.0 if sg > 0 else math.pi], 0.004, 0.08); add('UpperLeg.' + s, th, 'trouser', 'trousers')
    sh = tube('trshin', ll, ankle + Vector((0, 0, 0.04)), 0.064, 0.052, 'main', segs=24); add('LowerLeg.' + s, sh, 'trshin', 'trousers')
    kp = lathe([(0.0, 0.03), (0.035, 0.025), (0.055, 0.0)], 20, 'kpatch', 'leather', Vector((0, 0, 0)), 1.0, 1.0); solidify(kp, 0.008); refine(kp)
    kp.matrix_world = Matrix.Translation(ll + Vector((0, -0.05, 0))) @ Matrix.Rotation(-math.pi / 2, 4, 'X'); bake(kp); add('LowerLeg.' + s, kp, 'kpatch', 'trousers')
    # mail chausses: ringed leggings tied below the knee
    ch = tube('chausse', ul + (ll - ul) * 0.08, ll + (ll - ul) * 0.05, 0.092, 0.068, 'main', segs=24); mailify(ch); add('UpperLeg.' + s, ch, 'chausse', 'chausses')
    cs = tube('chshin', ll, ankle + Vector((0, 0, 0.03)), 0.066, 0.052, 'main', segs=24); mailify(cs); add('LowerLeg.' + s, cs, 'chshin', 'chausses')
    add('LowerLeg.' + s, roll('chtie', ll + (ankle - ll) * 0.1, 0.068, 0.0, 1.0, 0.95, 0.007, 'leather', 24), 'chtie', 'chausses')

# ---------------------------------------------------------------- boots
def boot_foot(name, ft, material, s):
    def tp(co):   # narrower, lower toe; a raised heel
        if co.y < -0.06: co.x *= 0.82; co.z *= 0.8
    return rbox(name, (0.095, 0.25, 0.085), ft + Vector((0, -0.055, 0.045)), material, tp)
for s in ('L', 'R'):
    ll, ft = T(B['LowerLeg.' + s]), T(B['Foot.' + s]); ankle = ft + Vector((0, 0, 0.09))
    # travelling boots: soft leather shaft with a turned-down cuff, a sturdy sole
    shaft = tube('bshaft', ankle - Vector((0, 0, 0.03)), ankle + (ll - ankle) * 0.5, 0.058, 0.061, 'main', segs=24); weather(shaft, 0.003, 0.03, 50)
    cuff = roll('bcuff', ankle + (ll - ankle) * 0.48, 0.066, 0.0, 1.0, 0.95, 0.012, 'leather', 28)
    add('LowerLeg.' + s, join([shaft, cuff], 'bshaft'), 'bshaft', 'shoes')
    add('Foot.' + s, join([boot_foot('bfoot', ft, 'main', s), box('bsole', (0.1, 0.255, 0.02), ft + Vector((0, -0.055, 0.008)), 'leather')], 'bfoot'), 'bfoot', 'shoes')
    # mail boots: a ringed shaft and instep over a leather boot
    ms = tube('mshaft', ankle - Vector((0, 0, 0.03)), ankle + (ll - ankle) * 0.62, 0.06, 0.064, 'main', segs=24, flare=0.006); mailify(ms)
    add('LowerLeg.' + s, ms, 'mshaft', 'mailboots')
    mf = boot_foot('mfoot', ft, 'leather', s)
    inst = rbox('minstep', (0.1, 0.15, 0.06), ft + Vector((0, -0.04, 0.07)), 'main'); mailify(inst)
    add('Foot.' + s, join([mf, inst, box('msole', (0.1, 0.255, 0.02), ft + Vector((0, -0.055, 0.008)), 'leather')], 'mfoot'), 'mfoot', 'mailboots')

# ---------------------------------------------------------------- the wolfpelt mantle's fur collar
fc = roll('fur', T([0.0, 1.47, -0.0]), 0.17, 0.0, 1.0, 0.9, 0.05, 'main', 40); refine(fc)
for v in fc.data.vertices: v.co += v.normal * 0.012 * noise.noise(v.co * 60.0)
add('Chest', fc, 'furcollar', 'furcloak')

# ---------------------------------------------------------------- export
for o in PIECES: bake(o)
# keep the file small: collapse to about 40% of the faces (the shapes survive; the game draws them as glyph cells anyway)
for o in PIECES:
    if len(o.data.polygons) > 400:
        m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = 0.4; apply(o)
        for p_ in o.data.polygons: p_.use_smooth = True
faces = sum(len(o.data.polygons) for o in PIECES)
print('pieces', len(PIECES), 'faces', faces)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT', export_texcoords=False)
print('wrote', OUT)
