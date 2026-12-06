"""Present a character design the same way every time, so directions are judged on design, not on staging.
  blender -b <design.blend> -P tools/blender/present.py -- --out <dir> [--poses Idle,Coil,Apex] [--only sil,lit,dusk,scale,face]
Renders into <dir> (field = a sunlit meadow under a blue sky, as in the game): silhouettes (flat black on white, front/tq/side/back + each action pose, and a 64 px readability
strip), lit studio and dusk turnarounds (Eevee), a face close-up, and a gameplay-distance shot beside a 1.75 m player.
Then tile: for each line of <dir>/sheets.jsonl run `python tools/blender/sheet.py '<line>'`.
Poses: actions named in --poses that exist are used (first frame); a missing one falls back to a plain arms-down stand.
Everything visible is the design except objects whose names start with '_' (helpers). Armature 'Orvane', faces -Y, z up.
"""
import bpy, sys, os, json, math
from mathutils import Vector, Quaternion
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(n, d=None): return argv[argv.index(n) + 1] if n in argv else d
out = os.path.abspath(arg('--out', 'present')); os.makedirs(out, exist_ok=True)
poses = arg('--poses', 'Idle,Coil,Apex').split(','); only = set(arg('--only', 'sil,lit,dusk,field,scale,face').split(','))
sc = bpy.context.scene; rig = bpy.data.objects['Orvane']; rig.animation_data_create()
design = [o for o in sc.objects if not o.name.startswith('_') and o.type in {'MESH', 'CURVE', 'SURFACE', 'META', 'FONT'}]
lines = []

def stand():
    """(a plain stand when no Idle pose exists: arms down 15 degrees off the body)"""
    rig.animation_data.action = None
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.rotation_quaternion = Quaternion()
    for s, k in (('L', 1), ('R', -1)):
        pb = rig.pose.bones.get(f'{s}Arm')
        if not pb: continue
        m = pb.bone.matrix_local.to_3x3(); have = (m @ Vector((0, 1, 0))).normalized()
        want = Vector((math.sin(math.radians(15)) * k, 0, -math.cos(math.radians(15))))
        pb.rotation_quaternion = (m.inverted() @ have.rotation_difference(want).to_matrix() @ m).to_quaternion()

def pose(name):
    a = bpy.data.actions.get(name)
    if a: rig.animation_data.action = a; sc.frame_set(int(a.frame_range[0]))
    else: stand(); sc.frame_set(2); sc.frame_set(1)
    bpy.context.view_layer.update()
    return bool(a)

def helper(name, make):
    o = bpy.data.objects.get(name)
    if not o: o = make(); o.name = name
    return o

def floor():
    def mk():
        bpy.ops.mesh.primitive_plane_add(size=60); o = bpy.context.active_object
        m = bpy.data.materials.new('_floor'); m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.17, 0.15, 1); o.data.materials.append(m); return o
    return helper('_Floor', mk)

def player():
    def mk():
        bpy.ops.mesh.primitive_cylinder_add(radius=0.28, depth=1.75, location=(-0.9, -8, 0.875)); o = bpy.context.active_object
        m = bpy.data.materials.new('_player'); m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.35, 0.6, 1); o.data.materials.append(m); return o
    return helper('_Player', mk)

cam = bpy.data.objects.get('_Cam') or bpy.data.objects.new('_Cam', bpy.data.cameras.new('_Cam'))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
sc.camera = cam

def aim(loc, tgt, lens):
    cam.location = Vector(loc); cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat('-Z', 'Y').to_euler()

VIEWS = {'front': ((0, -7.2, 1.7), 40), 'tq': ((4.9, -5.3, 2.0), 40), 'side': ((7.2, 0, 1.7), 40), 'back': ((0, 7.2, 1.9), 40)}
def shoot(path, view, tgt=(0, 0, 1.45)):
    loc, lens = VIEWS[view] if isinstance(view, str) else view
    aim(loc, tgt, lens); sc.render.filepath = path; bpy.ops.render.render(write_still=True); return path

def show(objs, on):
    for o in objs: o.hide_render = not on

def world(rgb, strength=1.0):
    w = bpy.data.worlds.get('_W') or bpy.data.worlds.new('_W'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*rgb, 1); bg.inputs[1].default_value = strength
    w.color = rgb

def lights(kind):
    for o in [o for o in sc.objects if o.name.startswith('_L_')]: bpy.data.objects.remove(o)
    def add(name, typ, energy, colour, rot, loc=(0, 0, 0), size=None):
        d = bpy.data.lights.new(name, typ); d.energy = energy; d.color = colour
        if size is not None: d.angle = size
        o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in rot]; o.location = loc
    if kind == 'studio':
        add('_L_key', 'SUN', 3.2, (1.0, 0.95, 0.88), (50, 0, 35), size=0.2)
        add('_L_rim', 'SUN', 4.0, (0.75, 0.85, 1.0), (60, 0, 200), size=0.1)
        add('_L_fill', 'SUN', 0.6, (0.8, 0.85, 1.0), (70, 0, -60), size=0.5)
        world((0.30, 0.31, 0.33), 0.6)
    elif kind == 'field':
        add('_L_sun', 'SUN', 3.6, (1.0, 0.93, 0.8), (48, 0, 30), size=0.08)
        world((0.42, 0.58, 0.86), 1.0)
    else:
        add('_L_sun', 'SUN', 3.0, (1.0, 0.55, 0.28), (78, 0, 140), size=0.05)
        add('_L_sky', 'SUN', 0.5, (0.45, 0.55, 0.9), (40, 0, -30), size=0.8)
        world((0.10, 0.12, 0.22), 0.8)

def eevee():
    for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try: sc.render.engine = e; break
        except TypeError: pass
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    sc.render.film_transparent = False

def sheet(name, tiles, cols):
    lines.append(json.dumps({'tiles': tiles, 'cols': cols, 'out': os.path.join(out, name + '.png')}))

posed = [p for p in poses if bpy.data.actions.get(p)]
if 'sil' in only:
    sc.render.engine = 'BLENDER_WORKBENCH'; d = sc.display.shading
    d.light = 'FLAT'; d.color_type = 'SINGLE'; d.single_color = (0, 0, 0); d.show_cavity = False; d.show_shadows = False
    d.background_type = 'WORLD'; world((1, 1, 1)); sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 420, 560
    show([floor(), player()], False); tiles = []
    pose(poses[0])
    for v in ('front', 'tq', 'side', 'back'): tiles.append(shoot(os.path.join(out, f'_sil_{v}.png'), v))
    for p in posed[1:]:
        pose(p); tiles.append(shoot(os.path.join(out, f'_sil_{p}.png'), 'tq'))
    sheet('silhouette', tiles, len(tiles))
    # (readability: the same silhouettes at the size he is on screen at 25 m, 64 px tall, then scaled back up blocky)
    sc.render.resolution_x, sc.render.resolution_y = 48, 64; small = []
    pose(poses[0])
    for v in ('front', 'tq', 'side'): small.append(shoot(os.path.join(out, f'_tiny_{v}.png'), v))
    for p in posed[1:]: pose(p); small.append(shoot(os.path.join(out, f'_tiny_{p}.png'), 'tq'))
    sheet('silhouette_tiny', small, len(small))

def ground(rgb):
    floor().data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb, 1)

def lit(kind):
    eevee(); lights(kind); show([floor()], True); show([player()], False)
    # (the field: the game's own world, a sunlit meadow under a blue sky, so his values are judged where he stands)
    ground((0.13, 0.26, 0.07) if kind == 'field' else (0.16, 0.17, 0.15))
    sc.render.resolution_x, sc.render.resolution_y = 600, 800; tiles = []
    pose(poses[0])
    for v in ('front', 'tq', 'side', 'back'): tiles.append(shoot(os.path.join(out, f'_{kind}_{v}.png'), v))
    for p in posed[1:]: pose(p); tiles.append(shoot(os.path.join(out, f'_{kind}_{p}.png'), 'tq'))
    sheet(kind, tiles, len(tiles))
if 'lit' in only: lit('studio')
if 'dusk' in only: lit('dusk')
if 'field' in only: lit('field')
if 'face' in only:
    eevee(); lights('studio'); show([floor(), player()], False); sc.render.resolution_x, sc.render.resolution_y = 700, 700
    pose(poses[0]); rig_head = rig.matrix_world @ rig.pose.bones['Head'].head; h = (rig_head.x, rig_head.y, rig_head.z + 0.12)
    tiles = [shoot(os.path.join(out, '_face_front.png'), ((h[0], h[1] - 2.4, h[2] + 0.05), 70), h),
             shoot(os.path.join(out, '_face_tq.png'), ((h[0] + 1.6, h[1] - 1.8, h[2] + 0.15), 70), h),
             shoot(os.path.join(out, '_face_side.png'), ((h[0] + 2.4, h[1], h[2] + 0.05), 70), h)]
    sheet('face', tiles, 3)
if 'scale' in only:
    eevee(); lights('field'); ground((0.13, 0.26, 0.07)); show([floor(), player()], True); sc.render.resolution_x, sc.render.resolution_y = 960, 540
    tiles = []
    for p in [poses[0]] + posed[1:]:
        pose(p); tiles.append(shoot(os.path.join(out, f'_scale_{p}.png'), ((-1.4, -12.8, 3.4), 35), (0, 0, 1.5)))
    sheet('gameplay', tiles, min(3, len(tiles)))
show([floor(), player()], False)
open(os.path.join(out, 'sheets.jsonl'), 'w').write('\n'.join(lines) + '\n')
print(json.dumps({'ok': True, 'out': out, 'sheets': len(lines), 'posed': posed}))
