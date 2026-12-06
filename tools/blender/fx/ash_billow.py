# The Ashen Verdict's ash billow: a puff of ash and smoke rendered as a volume in Cycles, frame by frame, twice
# (lit from above by the day, and from below by the fire it came out of), and packed into one 8x8 flipbook:
#   R  lit from above (the day)        G  lit from below (ember)        B  how thick it is (0..1)       A  coverage
# The game cel-steps these (king-verdict-fx.js `smoke`), so the render only has to give a good, billowing shape.
#
#   blender -b -P tools/blender/fx/ash_billow.py -- <out dir for frames>
#   python tools/blender/fx/pack_atlas.py <frames dir> public/king/fx/ash_billow.webp
import bpy, math, sys, os

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'ash_frames')
N, RES = 64, 128
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
cy = sc.cycles
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == kind
                cy.device = 'GPU'; break
        except Exception: pass
except Exception: pass
cy.samples = 48
cy.use_denoising = True
cy.volume_step_rate = 0.5
cy.volume_max_steps = 512
cy.max_bounces = 4; cy.volume_bounces = 2
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = RES
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'
sc.world = bpy.data.worlds.new('black'); sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0

# the camera: orthographic, looking along +Y, Z up
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.3
cam.location = (0, -6, 0.05); cam.rotation_euler = (math.radians(90), 0, 0)
sc.collection.objects.link(cam); sc.camera = cam

# the domain, and its volume
bpy.ops.mesh.primitive_cube_add(size=2.3)
dom = bpy.context.active_object
mat = bpy.data.materials.new('ash'); mat.use_nodes = True
nt = mat.node_tree; nd = nt.nodes; lk = nt.links
for n in list(nd): nd.remove(n)
out = nd.new('ShaderNodeOutputMaterial')
vol = nd.new('ShaderNodeVolumePrincipled'); vol.inputs['Color'].default_value = (0.9, 0.9, 0.9, 1); vol.inputs['Anisotropy'].default_value = 0.25
lk.new(vol.outputs['Volume'], out.inputs['Volume'])
tc = nd.new('ShaderNodeTexCoord')
# p' = p * (1, 1, 0.85) - (0, 0, lift): the puff rises and leans a little as it goes
mp = nd.new('ShaderNodeMapping'); mp.vector_type = 'POINT'
lk.new(tc.outputs['Object'], mp.inputs['Vector'])
noise = nd.new('ShaderNodeTexNoise'); noise.noise_dimensions = '4D'
noise.inputs['Scale'].default_value = 1.55; noise.inputs['Detail'].default_value = 7.0; noise.inputs['Roughness'].default_value = 0.58
lk.new(mp.outputs['Vector'], noise.inputs['Vector'])
noise2 = nd.new('ShaderNodeTexNoise'); noise2.noise_dimensions = '4D'
noise2.inputs['Scale'].default_value = 5.5; noise2.inputs['Detail'].default_value = 3.0
lk.new(mp.outputs['Vector'], noise2.inputs['Vector'])
# the round of it: 1 - |p - centre| / R
ctr = nd.new('ShaderNodeVectorMath'); ctr.operation = 'SUBTRACT'
lk.new(tc.outputs['Object'], ctr.inputs[0])
ln = nd.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; lk.new(ctr.outputs['Vector'], ln.inputs[0])
div = nd.new('ShaderNodeMath'); div.operation = 'DIVIDE'; lk.new(ln.outputs['Value'], div.inputs[0])
inv = nd.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1.0; lk.new(div.outputs['Value'], inv.inputs[1])
# billow: (noise - 0.5) * 2.4 + round * 1.5 + (noise2 - 0.5) * 0.6 - thr
a1 = nd.new('ShaderNodeMath'); a1.operation = 'MULTIPLY_ADD'; a1.inputs[1].default_value = 3.6; a1.inputs[2].default_value = -1.8
lk.new(noise.outputs['Fac'], a1.inputs[0])
a2 = nd.new('ShaderNodeMath'); a2.operation = 'MULTIPLY_ADD'; a2.inputs[1].default_value = 1.25
lk.new(inv.outputs['Value'], a2.inputs[0]); lk.new(a1.outputs['Value'], a2.inputs[2])
a3 = nd.new('ShaderNodeMath'); a3.operation = 'MULTIPLY_ADD'; a3.inputs[1].default_value = 0.9; a3.inputs[2].default_value = 0.0
lk.new(noise2.outputs['Fac'], a3.inputs[0]); lk.new(a2.outputs['Value'], a3.inputs[2])
sub = nd.new('ShaderNodeMath'); sub.operation = 'SUBTRACT'; lk.new(a3.outputs['Value'], sub.inputs[0])
cl = nd.new('ShaderNodeMath'); cl.operation = 'MULTIPLY'; cl.use_clamp = False; lk.new(sub.outputs['Value'], cl.inputs[0])
mx = nd.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0.0; lk.new(cl.outputs['Value'], mx.inputs[0])
lk.new(mx.outputs['Value'], vol.inputs['Density'])
dom.data.materials.append(mat)

# two suns: the day from above, the fire from below (one on at a time)
def sun(name, rot, power):
    o = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); o.data.energy = power; o.data.angle = math.radians(12)
    o.rotation_euler = tuple(math.radians(a) for a in rot); sc.collection.objects.link(o); return o
top = sun('top', (-28, 22, 0), 5.0)
bot = sun('bot', (180 + 25, -10, 0), 5.0)

def ease_out(x): return 1 - (1 - x) ** 2.2

for i in range(N):
    t = i / (N - 1)
    R = 0.34 + 0.52 * ease_out(min(1.0, t * 1.25))
    lift = 0.0 + 0.32 * t
    ctr.inputs[1].default_value = (0, 0, -0.06 + 0.22 * t)
    div.inputs[1].default_value = R
    mp.inputs['Scale'].default_value = (1.0, 1.0, 0.85)
    mp.inputs['Location'].default_value = (0.0, 0.0, -lift)
    noise.inputs['W'].default_value = t * 1.6
    noise2.inputs['W'].default_value = 3.0 + t * 2.4
    # (thick at first, thinning out from the inside and its edges as it goes)
    sub.inputs[1].default_value = 0.1 + 1.25 * t ** 1.6
    cl.inputs[1].default_value = 14.0 * (1.0 - 0.55 * t)
    for name, on, off in (('top', top, bot), ('bot', bot, top)):
        on.hide_render = False; off.hide_render = True
        sc.render.filepath = os.path.join(OUT, f'{name}_{i:02d}.png')
        bpy.ops.render.render(write_still=True)
    print(f'frame {i + 1}/{N}', flush=True)
