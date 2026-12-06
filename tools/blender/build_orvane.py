"""Orvane's armature and skinned body in Blender, from what the game builds (tools/dump-rig.mjs): his exact joints, his
mesh and the game's own skin weights, so that clips authored here play on him in the game unchanged.

  blender -b -P tools/blender/build_orvane.py -- --rig <dir with rig.json, body.json, body.bin> --out orvane_rig.blend

Axes: the game is y up, he faces +z, his left is +x. Blender is z up and a character faces -y with his left at +x:
  blender (x, y, z) = (x, -z, y) * scale  (metres)
A `Root` bone lies on the ground under him (root motion: its travel is a suggestion the game may take); `Hips` is its
child. Every bone points at its first child (or along its parent, for a leaf), roll 0: the game reads clips as each
bone's world rotation change from rest, so rolls do not matter.
"""
import bpy, json, sys, os, struct
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default
rig_dir = arg('--rig'); out = arg('--out', 'orvane_rig.blend')
R = json.load(open(os.path.join(rig_dir, 'rig.json')))
S = R['scale']
def g2b(p): return Vector((p[0] * S, -p[2] * S, p[1] * S))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
# ---- the armature
arm = bpy.data.armatures.new('Orvane')
rig = bpy.data.objects.new('Orvane', arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
heads = {b['name']: g2b(b['head']) for b in R['bones']}
children = {}
for b in R['bones']:
    children.setdefault(b['parent'], []).append(b['name'])
root = arm.edit_bones.new('Root'); root.head = Vector((0, 0, 0)); root.tail = Vector((0, -0.3, 0))
eb = {}
for b in R['bones']:
    e = arm.edit_bones.new(b['name']); e.head = heads[b['name']]; eb[b['name']] = e
for b in R['bones']:
    n = b['name']; e = eb[n]; kids = children.get(n, [])
    # (toward the first child that is not a spare chain; a leaf goes on along its parent's line)
    kid = next((k for k in kids if not k.endswith('2') and not k.startswith('Maw')), kids[0] if kids else None)
    if kid and (heads[kid] - e.head).length > 1e-4:
        e.tail = heads[kid]
    else:
        par = b['parent']
        d = (e.head - heads[par]).normalized() if par and (e.head - heads[par]).length > 1e-4 else Vector((0, 0, 1))
        e.tail = e.head + d * 0.06
    e.roll = 0
    e.parent = eb[b['parent']] if b['parent'] else root
    e.use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')
for pb in rig.pose.bones:
    pb.rotation_mode = 'QUATERNION'

# ---- his body, skinned with the game's weights
J = json.load(open(os.path.join(rig_dir, 'body.json')))
raw = open(os.path.join(rig_dir, 'body.bin'), 'rb').read()
def arr(name):
    m = J[name]; t = m['type']
    fmt = {'Float32Array': 'f', 'Uint32Array': 'I', 'Uint16Array': 'H', 'Uint8Array': 'B'}[t]
    size = struct.calcsize(fmt)
    return struct.unpack_from('<%d%s' % (m['count'], fmt), raw, m['offset'])
pos = arr('position'); idx = arr('index'); si = arr('skinIndex'); sw = arr('skinWeight')
col = arr('aCol') if 'aCol' in J else None
nv = len(pos) // 3
verts = [tuple(g2b(pos[i * 3:i * 3 + 3])) for i in range(nv)]
faces = [tuple(idx[i:i + 3]) for i in range(0, len(idx), 3)]
me = bpy.data.meshes.new('OrvaneBody'); me.from_pydata(verts, [], faces); me.update()
body = bpy.data.objects.new('OrvaneBody', me); scene.collection.objects.link(body)
names = [b['name'] for b in R['bones']]
groups = [body.vertex_groups.new(name=n) for n in names]
for v in range(nv):
    for k in range(4):
        w = sw[v * 4 + k]
        if w > 1e-4: groups[si[v * 4 + k]].add([v], w, 'ADD')
if col:
    stride = len(col) // nv
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for v in range(nv): ca.data[v].color = (col[v * stride], col[v * stride + 1], col[v * stride + 2], 1)
body.parent = rig
mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
for p in me.polygons: p.use_smooth = True
# (a plain material that shows the vertex colours, for looking at him)
mat = bpy.data.materials.new('OrvaneLook'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes.get('Principled BSDF')
if col and bsdf:
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs['Color'], bsdf.inputs['Base Color'])
me.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
print(json.dumps({'ok': True, 'bones': len(arm.bones), 'verts': nv, 'tris': len(faces), 'out': os.path.abspath(out)}))
