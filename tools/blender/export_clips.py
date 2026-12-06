"""Export Orvane's clips (every action with a fake user, or --actions A B) as one glTF binary of his armature alone:
one glTF animation per action, sampled at the scene's frame rate, quaternions, the Root's travel kept.
  blender -b <file.blend> -P tools/blender/export_clips.py -- --out orvane_clips.glb [--actions Jab Hammer]
"""
import bpy, sys, os, json
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out = os.path.abspath(argv[argv.index('--out') + 1]) if '--out' in argv else os.path.abspath('orvane_clips.glb')
want = argv[argv.index('--actions') + 1:] if '--actions' in argv else None
rig = bpy.data.objects['Orvane']
acts = [a for a in bpy.data.actions if (want is None and a.use_fake_user) or (want and a.name in want)]
rig.animation_data_create()
# one NLA track per clip, muted, so the exporter writes each as its own animation
for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
for a in acts:
    tr = rig.animation_data.nla_tracks.new(); tr.name = a.name
    st = tr.strips.new(a.name, int(a.frame_range[0]), a); tr.mute = True
rig.animation_data.action = None
for o in bpy.data.objects: o.select_set(o == rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=True,
    export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_step=1, export_skins=False,
    export_def_bones=False, export_anim_single_armature=True, export_yup=True, export_apply=False)
print(json.dumps({'ok': True, 'clips': [a.name for a in acts], 'out': out, 'bytes': os.path.getsize(out)}))
