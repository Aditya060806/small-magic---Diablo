# Orvane's authored body, out of a design .blend into the game: a skinned glTF on his exact skeleton.
#
#   blender -b <design.blend> -P tools/blender/export_model.py -- --out public/king/orvane_model.glb
#           [--budget 40000] [--materials 6] [--no-synth] [--report report.json]
#           [--targets Body=8500,Mask=2000,...] [--merge lining=cloth,metal=obsidian]
#
# What it does (on the open file, never saved):
#   - per-object triangle targets: an object's own `game_tris` custom property, else --targets, else a share of what
#     the budget leaves (by the square root of its weight); where a mesh carries painted `fissure`, the painted lines
#     and a ring about them are kept at full density (a decimate weighted by a vertex group), so they stay crisp;
#   - stands the armature at rest; every shape key to 0 (its basis is what is exported, the keys as morph targets);
#   - each visible mesh: its non-armature modifiers applied (solidify, mirror, ...), a bone-parented one made skinned
#     (all of it on its parent bone), triangulated; over the triangle budget, the heaviest are decimated (shape keys
#     carried across by the nearest point of the mesh before it was decimated);
#   - material slots read by ROLE (skin, mask, obsidian, metal, cloth, lining, ember, halo): a slot named so, or one of
#     the design's own names (ALIAS); the role is written into the glTF material's extras;
#   - the `fissure` colour attribute (R ember at rest, G the forearm warning, B the eye cue) kept, or, where the design
#     has none yet, made from what it has (ember/halo slots, its `kw` kindle weight, the eye-glow slot);
#   - `char` (0..1, how charred) kept as `_char`;
#   - the appended bones of the handoff contract (Halo, MantleL/R1..3, Tabard1..2), when the design has none, made
#     (`--no-synth` not to) from where its halo, mantle and tabard are, and those parts weighted onto them;
#   - weights: only the game's bones (Root's go to Hips) and appended bones, at most 4 a vertex, summing to 1;
#   - checks and reports: bones, weights, triangles, materials, attributes; one JSON line at the end (`REPORT {...}`),
#     also written into the glTF scene's extras (`orvane_model`), with each appended bone's tail.
import bpy, bmesh, sys, json, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default
OUT = arg('--out', 'orvane_model.glb')
BUDGET = int(arg('--budget', '40000'))
MAX_MATS = int(arg('--materials', '6'))
SYNTH = '--no-synth' not in argv
TARGETS = {k: int(v) for k, v in (x.split('=') for x in arg('--targets', '').split(',') if '=' in x)}
# (roles counted as one material for the budget; the game draws all of him in one call either way, and keeps each
# slot's own look by its name)
MERGE = {k: v for k, v in (x.split('=') for x in arg('--merge', 'lining=cloth,metal=obsidian').split(',') if '=' in x)}
REPORT_PATH = arg('--report')

# the game's skeleton (src/king-body.js ORDER), and Root, which the rig has and the game does not
GAME = ['Hips', 'Spine', 'Chest', 'Upper', 'Neck', 'Head', 'HeadEnd',
        'LClav', 'LArm', 'LFore', 'LHand', 'LHandEnd', 'RClav', 'RArm', 'RFore', 'RHand', 'RHandEnd',
        'LClav2', 'LArm2', 'LFore2', 'LHand2', 'LHandEnd2', 'RClav2', 'RArm2', 'RFore2', 'RHand2', 'RHandEnd2',
        'LUpLeg', 'LLeg', 'LFoot', 'LToe', 'LToeEnd', 'RUpLeg', 'RLeg', 'RFoot', 'RToe', 'RToeEnd',
        'Jaw', 'JawEnd', 'Maw', 'MawEnd', 'Brow', 'BrowEnd']
ROLES = ['skin', 'mask', 'obsidian', 'metal', 'cloth', 'lining', 'ember', 'halo']
# (the Eclipse Regent v1's own material names, until its slots are named by role)
ALIAS = {'M_CharredSkin': 'skin', 'M_Porcelain': 'mask', 'M_Obsidian': 'obsidian', 'M_Void': 'obsidian',
         'M_BurntMetal': 'metal', 'M_SigilGold': 'metal', 'M_AshCloth': 'cloth', 'M_EmberRust': 'lining',
         'M_EmberFissure': 'ember', 'M_EyeGlow': 'ember', 'M_Corona': 'halo'}
EYE_SLOTS = {'M_EyeGlow'}
log, problems = [], []
def say(*a):
    s = ' '.join(str(x) for x in a); log.append(s); print('[export]', s)
def problem(s):
    problems.append(s); print('[export] !', s)

def role_of(mat):
    if mat is None: return None
    n = mat.name.split('.')[0]
    if n.lower() in ROLES: return n.lower()
    if n in ALIAS: return ALIAS[n]
    for r in ROLES:
        if r in n.lower(): return r
    return None

# ---------------------------------------------------------------------------------------------------- the armature
arms = [o for o in bpy.data.objects if o.type == 'ARMATURE']
arm = bpy.data.objects.get('Orvane') if bpy.data.objects.get('Orvane') in arms else (arms[0] if arms else None)
if arm is None: raise SystemExit('no armature')
if (arm.matrix_world - arm.matrix_world.Identity(4)).to_scale().length > 1e-4 or arm.matrix_world.translation.length > 1e-4:
    problem(f'armature {arm.name} is not at the origin unturned: its transform is baked into the meshes')
arm.data.pose_position = 'REST'
names = [b.name for b in arm.data.bones]
missing = [b for b in GAME if b not in names]
if missing: problem(f'game bones missing from the armature: {missing}')
appended0 = [b for b in names if b not in GAME and b != 'Root']
say(f'armature {arm.name}: {len(names)} bones ({len(appended0)} appended: {appended0})')
for o in bpy.data.objects:
    if o.type == 'MESH' and o.data.shape_keys:
        for k in o.data.shape_keys.key_blocks: k.value = 0.0
bpy.context.view_layer.update()

parts = [o for o in bpy.data.objects if o.type == 'MESH' and o.visible_get() and not o.hide_render]
say(f'{len(parts)} visible meshes')

# ---------------------------------------------------------------------------------------------------- evaluation
def evaluated(o, extra_mods_off=()):
    """The object's mesh with its non-armature modifiers applied, in the world, at rest (a new mesh datablock)."""
    saved = []
    for m in o.modifiers:
        if m.type == 'ARMATURE' or m.name in extra_mods_off:
            saved.append((m, m.show_viewport)); m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    for m, v in saved: m.show_viewport = v
    me.transform(o.matrix_world)
    if o.matrix_world.determinant() < 0: me.flip_normals()
    return me

def tri_count(me): return sum(len(p.vertices) - 2 for p in me.polygons)

work = []   # { src, obj, keys: {name: [Vector delta per vertex]} }
for o in parts:
    me = evaluated(o)
    ob = bpy.data.objects.new('X_' + o.name, me)
    bpy.context.scene.collection.objects.link(ob)
    for g in o.vertex_groups: ob.vertex_groups.new(name=g.name)
    if len(me.materials) != len(o.material_slots):
        me.materials.clear()
        for s in o.material_slots: me.materials.append(s.material)
    # (bone-parented: skinned, all of it on that bone)
    if o.parent == arm and o.parent_type == 'BONE' and o.parent_bone:
        vg = ob.vertex_groups.get(o.parent_bone) or ob.vertex_groups.new(name=o.parent_bone)
        vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
        say(f'{o.name}: bone-parented to {o.parent_bone}, made skinned')
    elif not any(m.type == 'ARMATURE' for m in o.modifiers):
        problem(f'{o.name}: neither skinned nor bone-parented (put on Hips)')
        vg = ob.vertex_groups.get('Hips') or ob.vertex_groups.new(name='Hips')
        vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    keys = {}
    if o.data.shape_keys:
        kb = o.data.shape_keys.key_blocks
        for k in kb[1:]:
            k.value = 1.0
            mk = evaluated(o)
            if len(mk.vertices) == len(me.vertices):
                keys[k.name] = [mk.vertices[i].co - me.vertices[i].co for i in range(len(me.vertices))]
            else: problem(f'{o.name}: shape key {k.name} changes the topology after modifiers; dropped')
            bpy.data.meshes.remove(mk); k.value = 0.0
    work.append({'src': o, 'obj': ob, 'keys': keys, 'tris0': tri_count(me)})

# ---------------------------------------------------------------------------------------------------- the budget
total0 = sum(w['tris0'] for w in work)
say(f'triangles as designed: {total0}')
target = int(BUDGET * 0.96)
if total0 > target:
    SMALL = 1200
    for w in work:
        t = w['src'].get('game_tris', TARGETS.get(w['src'].name))
        w['fixed'] = int(t) if t is not None else None
    fixed = sum(min(w['fixed'], w['tris0']) for w in work if w['fixed'] is not None)
    small = sum(w['tris0'] for w in work if w['fixed'] is None and w['tris0'] <= SMALL) + fixed
    big = [w for w in work if w['fixed'] is None and w['tris0'] > SMALL]
    # (the heavy ones share what is left, each by the square root of its weight: a 150k voxel body gives up most)
    room = max(target - small, 300 * len(big))
    wts = {id(w): math.sqrt(w['tris0']) for w in big}
    alloc = {}
    for _ in range(6 if big else 0):
        sw = sum(wts.values())
        alloc = {id(w): min(w['tris0'], room * wts[id(w)] / sw) for w in big}
        if sum(alloc.values()) >= room * 0.98: break
        spare = room - sum(alloc.values())
        for w in big:
            if alloc[id(w)] < w['tris0']: wts[id(w)] *= 1 + spare / room
    for w in work:
        if w['fixed'] is not None: alloc[id(w)] = min(w['fixed'], w['tris0'])
    for w in [w for w in work if id(w) in alloc]:
        want = alloc[id(w)]
        if want >= w['tris0'] * 0.97: continue
        ob = w['obj']
        basis = None
        if w['keys']:
            # (before it is decimated: a tree of its triangles at rest, and each key's offsets, to carry across)
            bm0 = bmesh.new(); bm0.from_mesh(ob.data); bmesh.ops.triangulate(bm0, faces=bm0.faces[:])
            basis = (BVHTree.FromBMesh(bm0), [[v.index for v in f.verts] for f in bm0.faces], [v.co.copy() for v in bm0.verts])
            bm0.free()
        md = ob.modifiers.new('dec', 'DECIMATE'); md.decimate_type = 'COLLAPSE'
        md.ratio = max(0.005, want / w['tris0']); md.use_collapse_triangulate = True
        md.use_symmetry = True; md.symmetry_axis = 'X'
        # (painted lines kept: the lit vertices and three rings about them, fading, hold their density)
        fa = ob.data.color_attributes.get('fissure')
        if fa is not None and fa.domain == 'POINT':
            me = ob.data
            wt = [1.0 if max(fa.data[i].color[:3]) > 0.02 else 0.0 for i in range(len(me.vertices))]
            if any(wt):
                adj = [[] for _ in me.vertices]
                for e in me.edges: a, b = e.vertices; adj[a].append(b); adj[b].append(a)
                for _ in range(3):
                    w2 = list(wt)
                    for i, x in enumerate(wt):
                        if x > 0:
                            for j in adj[i]: w2[j] = max(w2[j], x * 0.6)
                    wt = w2
                g = ob.vertex_groups.new(name='_keep')
                for i, x in enumerate(wt):
                    if x > 0: g.add([i], x, 'REPLACE')
                md.vertex_group = '_keep'; md.invert_vertex_group = True; md.vertex_group_factor = 10.0
                w['kept'] = sum(1 for x in wt if x >= 1.0)
        old = ob.data
        dg = bpy.context.evaluated_depsgraph_get(); dg.update()
        ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        ob.modifiers.remove(md)
        if basis:
            tree, faces, cos = basis
            for kn, d in list(w['keys'].items()):
                nd = []
                for v in ob.data.vertices:
                    hit = tree.find_nearest(v.co)
                    if hit[0] is None: nd.append(Vector()); continue
                    f = faces[hit[2]]; a, b, c = (cos[i] for i in f)
                    # barycentric of the nearest point
                    p = hit[0]; v0, v1, v2 = b - a, c - a, p - a
                    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
                    den = d00 * d11 - d01 * d01 or 1e-12
                    bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den; bu = 1 - bv - bw
                    nd.append(d[f[0]] * bu + d[f[1]] * bv + d[f[2]] * bw)
                w['keys'][kn] = nd
        bpy.data.meshes.remove(old)
        if ob.vertex_groups.get('_keep'): ob.vertex_groups.remove(ob.vertex_groups['_keep'])
        fa = ob.data.color_attributes.get('fissure')
        lit = sum(1 for d in fa.data if max(d.color[:3]) > 0.3) if fa is not None else 0
        say(f'{w["src"].name}: decimated {w["tris0"]} -> {tri_count(ob.data)}' + (f' (painted lines kept: {lit} lit vertices)' if fa is not None else ''))

# triangulate all
for w in work:
    bm = bmesh.new(); bm.from_mesh(w['obj'].data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(w['obj'].data); bm.free()

# ---------------------------------------------------------------------------------------------------- appended bones
appended = list(appended0)
tails = {}
def pts_of(o_names, pred=lambda co: True):
    out = []
    for w in work:
        if w['src'].name in o_names: out += [v.co.copy() for v in w['obj'].data.vertices if pred(v.co)]
    return out

def add_bone(name, parent, head, tail):
    eb = arm.data.edit_bones.new(name); eb.head = head; eb.tail = tail; eb.parent = arm.data.edit_bones[parent]; eb.use_connect = False
    appended.append(name); tails[name] = list(tail)

chains = []   # (bone names, object names, z0 where the chain takes over, side split)
if SYNTH:
    want_halo = 'Halo' not in names and any(w['src'].parent_type == 'BONE' and 'halo' in w['src'].name.lower() for w in work)
    want_mantle = not any(n.startswith('Mantle') for n in names) and any(w['src'].name == 'Mantle' for w in work)
    want_tabard = not any(n.startswith('Tabard') for n in names) and any(w['src'].name == 'Tabard' for w in work)
    if want_halo or want_mantle or want_tabard:
        bpy.context.view_layer.objects.active = arm
        for o in bpy.context.selected_objects: o.select_set(False)
        arm.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        if want_halo:
            hp = pts_of([w['src'].name for w in work if 'halo' in w['src'].name.lower()])
            c = sum(hp, Vector()) / len(hp)
            add_bone('Halo', 'Upper', c, c + Vector((0, 0.12, 0)))
            for w in work:
                if 'halo' in w['src'].name.lower():
                    ob = w['obj']
                    for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
                    ob.vertex_groups.new(name='Halo').add(list(range(len(ob.data.vertices))), 1.0, 'REPLACE')
            say(f'made Halo (child of Upper) at {tuple(round(x, 3) for x in c)}; the halo weighted to it')
        if want_mantle:
            mp = pts_of(['Mantle'])
            z0 = 1.86
            zs = [z0, 1.32, 0.74, 0.08]
            for S, k in (('L', 1), ('R', -1)):
                joints = []
                for z in zs:
                    near = [p for p in mp if abs(p.z - z) < 0.09 and 0.06 < p.x * k < 0.26]
                    y = (sum(p.y for p in near) / len(near)) if near else 0.3
                    joints.append(Vector((0.16 * k, y + 0.02, z)))
                bn = [f'Mantle{S}{i}' for i in (1, 2, 3)]
                for i, b in enumerate(bn): add_bone(b, 'Chest' if i == 0 else bn[i - 1], joints[i], joints[i + 1])
            chains.append({'bones': {'L': ['MantleL1', 'MantleL2', 'MantleL3'], 'R': ['MantleR1', 'MantleR2', 'MantleR3']}, 'objs': ['Mantle', 'MantleHemGlow', 'AshFlakes'], 'zs': zs, 'split': 0.1})
            say('made MantleL1..3 / MantleR1..3 (from Chest) down the back of the mantle; its lower part weighted to them')
        if want_tabard:
            tp = pts_of(['Tabard'])
            zs = [1.12, 0.68, 0.25]
            joints = []
            for z in zs:
                near = [p for p in tp if abs(p.z - z) < 0.08 and abs(p.x) < 0.08]
                y = (sum(p.y for p in near) / len(near)) if near else -0.15
                joints.append(Vector((0, y - 0.01, z)))
            add_bone('Tabard1', 'Hips', joints[0], joints[1]); add_bone('Tabard2', 'Tabard1', joints[1], joints[2])
            chains.append({'bones': {'C': ['Tabard1', 'Tabard2']}, 'objs': ['Tabard', 'Sigil'], 'zs': zs, 'split': None, 'front': True})
            say('made Tabard1..2 (from Hips) down the tabard; its lower part (and the sigil on it) weighted to them')
        bpy.ops.object.mode_set(mode='OBJECT')

def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

for ch in chains:
    zs = ch['zs']; n = len(zs) - 1
    for w in work:
        if w['src'].name not in ch['objs']: continue
        ob = w['obj']; me = ob.data
        for b in [b for side in ch['bones'].values() for b in side]:
            if not ob.vertex_groups.get(b): ob.vertex_groups.new(name=b)
        gi = {g.index: g.name for g in ob.vertex_groups}
        for v in me.vertices:
            co = v.co
            if ch.get('front') and co.y > -0.07: continue          # (only the tabard's front, not what is behind it)
            if ch.get('front') and abs(co.x) > 0.14: continue
            take = sstep(zs[0] + 0.02, zs[0] - 0.3, co.z)          # 0 above the chain's top .. 1 well below it
            if take <= 0: continue
            # (the parameter down the chain, by height; the side by x, blended across the middle)
            t = 0.0
            for i in range(n):
                if co.z <= zs[i] and co.z >= zs[i + 1]: t = i + (zs[i] - co.z) / (zs[i] - zs[i + 1]); break
                if co.z < zs[n]: t = n - 1e-3
            i = min(int(t), n - 1); f = t - i; s = sstep(0.6, 1.0, f) if i + 1 < n else 0.0
            if ch['split'] is None: sides = [(ch['bones']['C'], 1.0)]
            else:
                r = sstep(-ch['split'], ch['split'], co.x)            # 1 on his left (+x)
                sides = [(ch['bones']['L'], r), (ch['bones']['R'], 1 - r)]
            new = {}
            for g in v.groups:
                new[gi[g.group]] = new.get(gi[g.group], 0) + g.weight * (1 - take)
            for bones, sk in sides:
                if sk <= 0: continue
                new[bones[i]] = new.get(bones[i], 0) + take * sk * (1 - s)
                if s > 0: new[bones[i + 1]] = new.get(bones[i + 1], 0) + take * sk * s
            for g in list(v.groups): ob.vertex_groups[g.group].remove([v.index])
            for nm, wv in new.items():
                if wv > 1e-4: ob.vertex_groups[nm].add([v.index], wv, 'REPLACE')

# tails of bones the design itself appended
for b in arm.data.bones:
    if b.name in appended and b.name not in tails: tails[b.name] = list(arm.matrix_world @ b.tail_local)

# ---------------------------------------------------------------------------------------------------- weights
KNOWN = set(GAME) | set(appended)
stats = {'verts': 0, 'unweighted': 0, 'over4': 0, 'foreign': {}}
for w in work:
    ob = w['obj']; me = ob.data
    gname = {g.index: g.name for g in ob.vertex_groups}
    if not ob.vertex_groups.get('Hips'): ob.vertex_groups.new(name='Hips')
    gi = {g.name: g for g in ob.vertex_groups}
    for v in me.vertices:
        stats['verts'] += 1
        ws = {}
        for g in v.groups:
            nm = gname.get(g.group)
            if g.weight <= 1e-5 or nm is None: continue
            if nm == 'Root': nm = 'Hips'
            if nm not in KNOWN:
                stats['foreign'][nm] = stats['foreign'].get(nm, 0) + 1; continue
            ws[nm] = ws.get(nm, 0) + g.weight
        if len(ws) > 4: stats['over4'] += 1
        top = sorted(ws.items(), key=lambda x: -x[1])[:4]
        tot = sum(x[1] for x in top)
        if tot <= 1e-6: stats['unweighted'] += 1; top, tot = [('Hips', 1.0)], 1.0
        for g in list(v.groups): ob.vertex_groups[g.group].remove([v.index])
        for nm, wv in top:
            (gi.get(nm) or ob.vertex_groups.new(name=nm)).add([v.index], wv / tot, 'REPLACE')
            gi = {g.name: g for g in ob.vertex_groups}
    # (groups that are not bones would be exported as joints that do not exist)
    for g in list(ob.vertex_groups):
        if g.name not in KNOWN: ob.vertex_groups.remove(g)
if stats['unweighted']: problem(f"{stats['unweighted']} vertices had no weight on a known bone (put on Hips)")
if stats['foreign']: problem(f"weights on bones the game does not have, dropped: {stats['foreign']}")
say(f"weights: {stats['verts']} vertices; {stats['over4']} had more than 4 bones (kept the 4 largest); all now <= 4 summing to 1")

# ---------------------------------------------------------------------------------------------------- roles, fissure, char
role_mats = {}
unknown = set()
for w in work:
    for m in w['obj'].data.materials:
        r = role_of(m)
        if r is None: unknown.add(m.name if m else '(empty slot)')
        elif m: role_mats.setdefault(MERGE.get(r, r), set()).add(m.name); m['role'] = r
if unknown: problem(f'material slots with no role (drawn as cloth): {sorted(unknown)}')
derived = []
for w in work:
    ob = w['obj']; me = ob.data; src = w['src'].data
    have = me.color_attributes.get('fissure')
    if have is None:
        kw = me.attributes.get('kw')
        fa = me.color_attributes.new('fissure', 'FLOAT_COLOR', 'CORNER')
        mats = [role_of(m) for m in me.materials]
        eye = [m is not None and m.name.split('.')[0] in EYE_SLOTS for m in me.materials]
        any_on = False
        for p in me.polygons:
            r = mats[p.material_index] if p.material_index < len(mats) else None
            for li in p.loop_indices:
                vi = me.loops[li].vertex_index
                k = 0.0
                if kw is not None:
                    k = kw.data[li].color[0] if kw.domain == 'CORNER' else kw.data[vi].color[0]
                R = G = B = 0.0
                if r in ('ember', 'halo'):
                    R = 0.55 + 0.45 * min(1.0, k * 1.4) if r == 'ember' else 1.0
                    # (the warning lights the right forearm and the two fingers: kw 1 there, and on his right)
                    G = 1.0 if (r == 'ember' and k >= 0.85 and me.vertices[vi].co.x < -0.25) else 0.0
                if p.material_index < len(eye) and eye[p.material_index]: B = 1.0; R = max(R, 0.6)
                if R or G or B: any_on = True
                fa.data[li].color = (R, G, B, 1.0)
        if any_on: derived.append(w['src'].name)
        else: me.color_attributes.remove(fa)
    ch = me.attributes.get('char')
    if ch is not None:
        vals = [0.0] * len(me.vertices)
        if ch.domain == 'POINT':
            for i, d in enumerate(ch.data): vals[i] = d.color[0] if hasattr(d, 'color') else d.value
        a = me.attributes.new('_char', 'FLOAT', 'POINT')
        for i, v in enumerate(vals): a.data[i].value = v
    # (anything the glTF writer would turn into a stray attribute, gone)
    for nm in [a.name for a in me.attributes if a.name in ('kw', 'char', 'sharp_face')]:
        me.attributes.remove(me.attributes[nm])
# every mesh needs the same attributes for the exporter's colour: one with none gets an unlit `fissure`
for w in work:
    me = w['obj'].data
    if me.color_attributes.get('fissure') is None:
        fa = me.color_attributes.new('fissure', 'FLOAT_COLOR', 'CORNER')
        for d in fa.data: d.color = (0, 0, 0, 1)
    me.color_attributes.active_color = me.color_attributes['fissure']
    me.color_attributes.render_color_index = me.color_attributes.find('fissure')
if derived: say(f'fissure made from the design (no `fissure` attribute yet) on: {derived}')

# shape keys back on (as morph targets)
keys_out = set()
for w in work:
    if not w['keys']: continue
    ob = w['obj']
    ob.shape_key_add(name='Basis', from_mix=False)
    for kn, d in w['keys'].items():
        if len(d) != len(ob.data.vertices): problem(f'{w["src"].name}: key {kn} lost'); continue
        kb = ob.shape_key_add(name=kn, from_mix=False)
        for i, v in enumerate(ob.data.vertices): kb.data[i].co = v.co + d[i]
        keys_out.add(kn)

# ---------------------------------------------------------------------------------------------------- export
for w in work:
    ob = w['obj']; ob.name = w['src'].name + '_x'; ob.data.name = w['src'].name
    ob.parent = arm; ob.matrix_parent_inverse = arm.matrix_world.inverted()
    md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = arm
for o in bpy.context.view_layer.objects: o.select_set(False)
for w in work: w['obj'].select_set(True)
arm.select_set(True)
for o in bpy.data.objects:   # (the design's own meshes stay out of it)
    if o.type == 'MESH' and o not in [w['obj'] for w in work]: o.hide_set(True)

tris = sum(tri_count(w['obj'].data) for w in work)
roles = sorted(role_mats)
report = {
    'source': bpy.data.filepath, 'out': OUT, 'bones': len(arm.data.bones), 'game_bones_missing': missing,
    'appended': appended, 'tails': {k: [round(x, 4) for x in v] for k, v in tails.items()},
    'triangles': tris, 'triangles_designed': total0, 'budget': BUDGET,
    'materials': len(role_mats), 'slots': sum(len(v) for v in role_mats.values()), 'roles': {r: sorted(role_mats[r]) for r in roles},
    'unknown_materials': sorted(unknown), 'fissure_derived': derived, 'shape_keys': sorted(keys_out),
    'weights': {'verts': stats['verts'], 'over4_fixed': stats['over4'], 'unweighted': stats['unweighted'], 'foreign': stats['foreign']},
    'problems': problems,
}
if tris > BUDGET: problem(f'{tris} triangles: over the budget of {BUDGET}')
if report['materials'] > MAX_MATS: problem(f"{report['materials']} materials after merging (budget {MAX_MATS})")
report['problems'] = problems
bpy.context.scene['orvane_model'] = json.dumps(report)

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', use_selection=True, export_apply=False, export_yup=True,
    export_skins=True, export_influence_nb=4, export_all_influences=False, export_def_bones=False,
    export_rest_position_armature=True, export_morph=True, export_morph_normal=False, export_morph_animation=False,
    export_animations=False, export_vertex_color='NAME', export_vertex_color_name='fissure', export_all_vertex_colors=False,
    export_attributes=True, export_extras=True, export_materials='EXPORT', export_image_format='NONE',
    export_tangents=False, export_normals=True)
import os
report['bytes'] = os.path.getsize(OUT)
if REPORT_PATH:
    with open(REPORT_PATH, 'w') as f: json.dump(report, f, indent=1)
print('REPORT ' + json.dumps({k: report[k] for k in ('triangles', 'triangles_designed', 'materials', 'roles', 'appended', 'shape_keys', 'fissure_derived', 'bytes')}))
print('PROBLEMS ' + json.dumps(problems))
