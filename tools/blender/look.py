"""Look at Orvane's clips: Workbench renders of chosen frames from a side and a three-quarter camera, tiled into one
contact sheet with frame numbers (review before export; no GPU, no cost).
  blender -b <file.blend> -P tools/blender/look.py -- --action Jab --frames 1,6,10,14,20 --out sheet.png [--cams side,tq,front]
"""
import bpy, sys, os, json, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(n, d=None): return argv[argv.index(n) + 1] if n in argv else d
rig = bpy.data.objects['Orvane']; body = bpy.data.objects.get('OrvaneBody')
act = arg('--action'); out = os.path.abspath(arg('--out', 'look.png'))
if act: rig.animation_data_create(); rig.animation_data.action = bpy.data.actions[act]
frames = [int(f) for f in arg('--frames', '1').split(',')]
cams = arg('--cams', 'side,tq').split(',')
sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'VERTEX'
sc.display.shading.show_cavity = True; sc.display.shading.show_shadows = True
sc.render.resolution_x = 360; sc.render.resolution_y = 480; sc.render.film_transparent = False
sc.world = sc.world or bpy.data.worlds.new('W')
# a floor, to see contact
if 'Floor' not in bpy.data.objects:
    bpy.ops.mesh.primitive_plane_add(size=12); bpy.context.active_object.name = 'Floor'
cam = bpy.data.objects.get('LookCam') or bpy.data.objects.new('LookCam', bpy.data.cameras.new('LookCam'))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
sc.camera = cam; cam.data.lens = 35
# (the camera follows his hips' ground position, so travel stays in frame)
def place(kind, f):
    sc.frame_set(f)
    hp = rig.matrix_world @ rig.pose.bones['Hips'].head
    tgt = Vector((hp.x, hp.y, 1.25))
    off = {'side': Vector((6.2, 0, 0.2)), 'tq': Vector((4.2, -4.6, 0.5)), 'front': Vector((0, -6.4, 0.2)), 'back': Vector((0, 6.4, 0.4))}[kind]
    cam.location = tgt + off
    d = tgt - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
tiles = []
tmp = os.path.join(os.path.dirname(out), '_look'); os.makedirs(tmp, exist_ok=True)
for c in cams:
    for f in frames:
        place(c, f); p = os.path.join(tmp, f'{c}_{f:04d}.png'); sc.render.filepath = p; bpy.ops.render.render(write_still=True); tiles.append((c, f, p))
print(json.dumps({'tiles': [t[2] for t in tiles], 'cols': len(frames), 'out': out}))
