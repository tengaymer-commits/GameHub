"""Villager body from the bound knight body (no new generation needed).

Run:  python build_npc.py IN_knight_hd.glb OUT_npc_hd.glb

Keeps the rig, weights and clips; decimates the mesh to about half; repaints the texture so the dark
quilted gambeson reads as warm linen and wool (skin and leather keep their hue); scales it to 512 px.
The game tints it per villager (robe colour), so one body serves every NPC.
"""
import bpy, sys
import numpy as np
POS = [a for a in sys.argv[1:] if not a.startswith('--')]; IN, OUT = POS[-2], POS[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN, guess_original_bind_pose=False)
A = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE'][0]
if A.animation_data: A.animation_data.action = None
M = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
# ---- lighter mesh (vertex groups survive a collapse decimate) ----
bpy.ops.object.select_all(action='DESELECT'); M.select_set(True); bpy.context.view_layer.objects.active = M
d = M.modifiers.new('dec', 'DECIMATE'); d.ratio = 0.5
bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
for p in M.data.polygons: p.use_smooth = True
print('faces', len(M.data.polygons))
# ---- repaint: cloth to linen/wool, keep skin and leather ----
for img in bpy.data.images:
    if img.size[0] < 64: continue
    if img.size[0] > 512: img.scale(512, 512)
    w, h = img.size; px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[..., :3]; mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-4); lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
    warm = (rgb[..., 0] > rgb[..., 2] * 1.15) & (sat > 0.18)            # skin, leather, rust: keep their hue
    cloth = ~warm
    linen = np.array([0.86, 0.76, 0.6], np.float32)
    k = np.clip(lum * 2.4 + 0.08, 0, 1)[..., None]
    rgb[cloth] = (k * linen)[cloth]
    rgb[warm] = np.clip(rgb[warm] * 1.25, 0, 1)
    px[..., :3] = rgb; img.pixels[:] = px.ravel()
    img.update(); print('repainted', img.name, img.size[:], 'cloth', round(float(cloth.mean()), 2))
M.name = 'Body_NPC'
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True, export_yup=True, export_image_format='JPEG', export_jpeg_quality=75)   # clips come from knight_hd (same skeleton)
print('wrote', OUT)
