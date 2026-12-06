"""A small control rig, in Python, for authoring Orvane's clips on his exact skeleton (orvane_rig.blend).

Poses are given as body-level controls on key frames, each channel keyed on its own (so timing can overlap), then
solved every frame and baked to the skeleton's FK (quaternions on every bone, a key per frame):

  root    d                        travel forward (m); the Root bone moves to (0, -d, 0). He faces -Y, his left is +X.
  hips    (x, y, z)                the hips' shift from rest, in the Root's frame (m; -y is forward, +z up)
  hrot    (yaw, pitch, roll)       the hips' turn (deg): +yaw turns him to his left (his right side forward),
                                   +pitch bends forward, +roll leans to his left
  spine, chest, upper  (yaw, pitch, roll)   each on the one below it (deg)
  head    (yaw, pitch, roll)       the head's turn in the Root's frame (deg); the neck takes a share of it
  lclav, rclav  (raise, fwd)       the shoulder girdles (deg)
  lhand, rhand  ('c'|'w', (x,y,z), fingers, palm, pole)
                                   the wrist: 'c' in his upper chest's frame (from the Upper bone's head, turned with it),
                                   'w' in the Root's frame, 's' from his shoulder (the Arm bone's head) along the Root's
                                   axes (reach is 0.74 m). fingers / palm: unit-ish directions in the same frame (palm =
                                   the way the palm faces). pole: where the elbow points (same frame).
  lfoot, rfoot  ((x,y,z), yaw, heel, toe)  or  ('r', (x,y,z), yaw, heel, toe)
                                   the ball of the foot in the WORLD (m) (or, with 'r', over the Root's place at that
                                   moment, for a foot in the air while he travels), the foot's turn (deg, +out to his left), the
                                   heel's lift (deg, + toes down) and the toes' own pitch (deg, 0 flat); feet planted on
                                   the ball, so a heel lifting never slides the foot.
  knee: lknee, rknee (x,y,z)       optional extra push of the knee's pole (Root frame)

Each channel is interpolated with a monotone cubic (no overshoot; equal neighbouring keys hold), optionally lagged.
"""
import bpy, math
from mathutils import Matrix, Vector, Quaternion, Euler

RIG = 'Orvane'

def E(ypr):
    y, p, r = (math.radians(v) for v in ypr)
    return (Matrix.Rotation(y, 3, 'Z') @ Matrix.Rotation(p, 3, 'X') @ Matrix.Rotation(r, 3, 'Y'))

def frame(a, b):
    a = Vector(a).normalized(); b = Vector(b); b = (b - a * b.dot(a)).normalized(); c = a.cross(b)
    m = Matrix(((a.x, b.x, c.x), (a.y, b.y, c.y), (a.z, b.z, c.z))); return m

# ---------------------------------------------------------------- interpolation
def _mono(ts, vs, t):
    """Monotone cubic Hermite (Fritsch-Carlson) through (ts, vs) at t; clamps outside."""
    n = len(ts)
    if n == 1 or t <= ts[0]: return vs[0]
    if t >= ts[-1]: return vs[-1]
    i = max(k for k in range(n - 1) if ts[k] <= t)
    d = [(vs[k + 1] - vs[k]) / (ts[k + 1] - ts[k]) for k in range(n - 1)]
    def m(k):
        if k == 0 or k == n - 1: return 0.0
        if d[k - 1] * d[k] <= 0: return 0.0
        h0, h1 = ts[k] - ts[k - 1], ts[k + 1] - ts[k]
        w1, w2 = 2 * h1 + h0, h1 + 2 * h0
        return (w1 + w2) / (w1 / d[k - 1] + w2 / d[k])
    h = ts[i + 1] - ts[i]; u = (t - ts[i]) / h
    m0, m1 = m(i), m(i + 1)
    h00 = 2 * u ** 3 - 3 * u ** 2 + 1; h10 = u ** 3 - 2 * u ** 2 + u; h01 = -2 * u ** 3 + 3 * u ** 2; h11 = u ** 3 - u ** 2
    return h00 * vs[i] + h10 * h * m0 + h01 * vs[i + 1] + h11 * h * m1

def _flat(v):
    if isinstance(v, (int, float)): return (float(v),)
    out = []
    for x in v: out.extend(_flat(x))
    return tuple(out)

class Chan:
    def __init__(s): s.keys = {}; s.lag = 0.0
    def at(s, t, conv=None):
        """the channel at t: every key converted (conv(frame, value) -> tuple of floats, evaluated now), then
        each component interpolated."""
        fs = sorted(s.keys); t = t - s.lag
        conv = conv or (lambda f, v: _flat(v))
        vals = [tuple(conv(f, s.keys[f])) for f in fs]
        return tuple(_mono(fs, [v[k] for v in vals], t) for k in range(len(vals[0])))

class Clip:
    def __init__(s, name, frames):
        s.name, s.frames, s.ch = name, frames, {}
    def key(s, f, **kw):
        for k, v in kw.items(): s.ch.setdefault(k, Chan()).keys[f] = v
    def lag(s, name, frames): s.ch.setdefault(name, Chan()).lag = frames
    def has(s, n): return n in s.ch and s.ch[n].keys

# ---------------------------------------------------------------- the solve
class Solver:
    def __init__(s):
        s.rig = bpy.data.objects[RIG]; s.B = s.rig.data.bones; s.P = s.rig.pose.bones
        s.rest = {b.name: b.matrix_local.copy() for b in s.B}
        s.R0 = {n: m.to_3x3().normalized() for n, m in s.rest.items()}
        s.H0 = {n: m.translation.copy() for n, m in s.rest.items()}
        s.order = []
        def walk(b):
            s.order.append(b.name)
            for c in b.children: walk(c)
        for b in s.B:
            if b.parent is None: walk(b)
        s.par = {b.name: (b.parent.name if b.parent else None) for b in s.B}
        L = lambda a, b: (s.H0[b] - s.H0[a]).length
        s.len = {'arm': L('RArm', 'RFore'), 'fore': L('RFore', 'RHand'), 'thigh': L('RUpLeg', 'RLeg'), 'shin': L('RLeg', 'RFoot')}
        s.ball0 = {S: s.H0[f'{S}Toe'] - s.H0[f'{S}Foot'] for S in 'LR'}
        s.issues = []

    def solve(s, clip, f):
        C = clip.ch; get = lambda n, d: C[n].at(f) if n in C and C[n].keys else d
        R = {}; H = {}
        d = get('root', (0.0,))[0]; root = Vector((0, -d, 0))
        R['Root'] = Matrix.Identity(3); H['Root'] = s.H0['Root'] + root
        hx, hy, hz = get('hips', (0, 0, 0))
        R['Hips'] = E(get('hrot', (0, 0, 0))); H['Hips'] = s.H0['Hips'] + root + Vector((hx, hy, hz))
        def child(n, rd=None):
            p = s.par[n]; R[n] = rd if rd is not None else R[p]
            # the child's head: its rest offset in the parent's frame, carried by the parent's turn
            H[n] = H[p] + R[p] @ (s.H0[n] - s.H0[p])
        child('Spine', R['Hips'] @ E(get('spine', (0, 0, 0))))
        child('Chest', R['Spine'] @ E(get('chest', (0, 0, 0))))
        child('Upper', R['Chest'] @ E(get('upper', (0, 0, 0))))
        hw = E(get('head', (0, 0, 0)))
        rel = (R['Upper'].inverted() @ hw).to_quaternion()
        child('Neck', R['Upper'] @ Quaternion().slerp(rel, 0.42).to_matrix())
        child('Head', hw)
        for n in ('HeadEnd', 'Jaw', 'Brow'): child(n)
        for n in ('JawEnd', 'BrowEnd'): child(n)
        child('Maw'); child('MawEnd')
        # arms
        cU, cH = R['Upper'], H['Upper']
        def to_w(space, v, is_dir=False, Sh=None):
            v = Vector(v)
            if space == 'c': return cU @ v if is_dir else cH + cU @ v
            if space == 's': return v if is_dir else Sh + v
            return v if is_dir else root + v
        for S, sg in (('L', -1), ('R', 1)):
            raise_, fwd = get(f'{S.lower()}clav', (0, 0))
            child(f'{S}Clav', R['Upper'] @ Matrix.Rotation(math.radians(sg * raise_), 3, 'Y') @ Matrix.Rotation(math.radians(sg * fwd), 3, 'Z'))
            child(f'{S}Arm', R[f'{S}Clav'])  # (provisional, for its head)
            hn = f'{S.lower()}hand'
            if hn in C and C[hn].keys:
                ch = C[hn]
                Sh0 = H[f'{S}Arm']
                conv_p = lambda fr, v: tuple(to_w(v[0], v[1], Sh=Sh0))
                conv_f = lambda fr, v: tuple(to_w(v[0], v[2], True).normalized())
                conv_n = lambda fr, v: tuple(to_w(v[0], v[3], True).normalized())
                conv_o = lambda fr, v: tuple(to_w(v[0], v[4], True).normalized())
                W = Vector(ch.at(f, conv_p)); fing = Vector(ch.at(f, conv_f)); palm = Vector(ch.at(f, conv_n)); pole = Vector(ch.at(f, conv_o))
            else:
                W = H[f'{S}Arm'] + R[f'{S}Clav'] @ (s.H0[f'{S}Hand'] - s.H0[f'{S}Arm']); fing = Vector((-sg, 0, 0)); palm = Vector((0, 0, -1)); pole = Vector((0, 1, 0))
            Sh = H[f'{S}Arm']
            E_, ok = s.ik(Sh, W, s.len['arm'], s.len['fore'], pole)
            if not ok: s.issues.append((f, f'{S} arm out of reach by {s.miss}'))
            a1, a2 = (E_ - Sh).normalized(), (W - E_).normalized()
            v = (E_ - (Sh + (W - Sh).normalized() * (E_ - Sh).dot((W - Sh).normalized())))
            v = v.normalized() if v.length > 1e-4 else (pole - a1 * pole.dot(a1)).normalized()
            u = (W - Sh).normalized(); hinge = v.cross(u)
            hinge0 = Vector((0, 1, 0)).cross(Vector((-sg, 0, 0)))
            for n, a in ((f'{S}Arm', a1), (f'{S}Fore', a2)):
                a0 = (s.R0[n] @ Vector((0, 1, 0)))
                R[n] = frame(a, hinge) @ frame(a0, hinge0).transposed()
            H[f'{S}Fore'] = E_
            hand0 = s.R0[f'{S}Hand'] @ Vector((0, 1, 0))
            Rh = frame(fing, palm) @ frame(hand0, Vector((0, 0, -1))).transposed()
            # (half the hand's twist about the forearm given to the forearm, so the wrist does not wrap)
            fa0 = s.R0[f'{S}Fore'] @ Vector((0, 1, 0))
            qrel = (R[f'{S}Fore'].inverted() @ Rh).to_quaternion()
            tw = Vector((qrel.x, qrel.y, qrel.z)).project(fa0); qt = Quaternion((qrel.w, tw.x, tw.y, tw.z)).normalized()
            R[f'{S}Fore'] = R[f'{S}Fore'] @ Quaternion().slerp(qt, 0.5).to_matrix()
            H[f'{S}Hand'] = W; R[f'{S}Hand'] = Rh
            child(f'{S}HandEnd')
            for n in ('Clav2', 'Arm2', 'Fore2', 'Hand2', 'HandEnd2'): child(f'{S}{n}')
        # legs
        for S in 'LR':
            child(f'{S}UpLeg', R['Hips'])
            fn = f'{S.lower()}foot'
            if fn in C and C[fn].keys:
                # ('r', (x,y,z), yaw, heel, toe): the ball over the Root's current place (for steps in the air)
                conv_ft = lambda fr, v: (tuple(root + Vector(v[1])) + _flat(v[2:])) if isinstance(v[0], str) else _flat(v)
                bx, by, bz, yaw, heel, toe = C[fn].at(f, conv_ft)
            else:
                bx, by, bz, yaw, heel, toe = (s.H0[f'{S}Toe'].x, s.H0[f'{S}Toe'].y, s.H0[f'{S}Toe'].z, 0, 0, 0)
            Rf = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Matrix.Rotation(math.radians(heel), 3, 'X')
            ball = Vector((bx, by, bz)); A = ball - Rf @ s.ball0[S]
            fwd = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Vector((0, -1, 0))
            hip = H[f'{S}UpLeg']
            pole = fwd + Vector((0.25 if S == 'L' else -0.25, 0, 0)) + Vector(get(f'{S.lower()}knee', (0, 0, 0)))
            K_, ok = s.ik(hip, A, s.len['thigh'], s.len['shin'], pole)
            if not ok: s.issues.append((f, f'{S} leg out of reach by {s.miss}'))
            a1, a2 = (K_ - hip).normalized(), (A - K_).normalized()
            u = (A - hip).normalized(); v = (K_ - (hip + u * (K_ - hip).dot(u)))
            v = v.normalized() if v.length > 1e-4 else (pole - u * pole.dot(u)).normalized()
            hinge = v.cross(u); hinge0 = Vector((0, -1, 0)).cross(Vector((0, 0, -1)))
            for n, a in ((f'{S}UpLeg', a1), (f'{S}Leg', a2)):
                a0 = s.R0[n] @ Vector((0, 1, 0))
                R[n] = frame(a, hinge) @ frame(a0, hinge0).transposed()
            H[f'{S}Leg'] = K_; H[f'{S}Foot'] = A; R[f'{S}Foot'] = Rf
            H[f'{S}Toe'] = ball
            R[f'{S}Toe'] = Matrix.Rotation(math.radians(yaw), 3, 'Z') @ Matrix.Rotation(math.radians(toe), 3, 'X')
            child(f'{S}ToeEnd')
        return R, H

    def ik(s, S, W, l1, l2, pole):
        d = W - S; L = d.length; lim = (l1 + l2) * 0.9995; ok = True
        if L > lim:
            if L - lim > 0.01: ok = False; s.miss = round(L - lim, 3)
            L = lim
        L = max(L, abs(l1 - l2) + 1e-3)
        u = d.normalized()
        a = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = math.sqrt(max(0.0, l1 * l1 - a * a))
        v = Vector(pole) - u * Vector(pole).dot(u)
        if v.length < 1e-5: v = u.orthogonal()
        v.normalize()
        return S + u * a + v * h, ok

    def basis(s, R, H):
        """armature-space rotations/heads -> each bone's local (location, quaternion)."""
        out = {}; M = {}
        for n in s.order:
            M[n] = Matrix.Translation(H[n]) @ (R[n] @ s.R0[n]).to_4x4()
            p = s.par[n]
            if p is None: b = s.rest[n].inverted() @ M[n]
            else: b = (s.rest[p].inverted() @ s.rest[n]).inverted() @ M[p].inverted() @ M[n]
            loc, q, _ = b.decompose(); out[n] = (loc, q)
        return out, M

    def bake(s, clip, f0=0, f1=None):
        f1 = clip.frames if f1 is None else f1
        rig = s.rig; rig.animation_data_create()
        old = bpy.data.actions.get(clip.name)
        if old: bpy.data.actions.remove(old)
        act = bpy.data.actions.new(clip.name); act.use_fake_user = True
        rig.animation_data.action = act
        if rig.animation_data.action_slot is None:
            slot = next(iter(rig.animation_data.action_suitable_slots), None) or act.slots.new(id_type='OBJECT', name=rig.name)
            rig.animation_data.action_slot = slot
        prev = {}; s.mats = {}
        for f in range(f0, f1 + 1):
            R, H = s.solve(clip, f)
            out, M = s.basis(R, H); s.mats[f] = M
            for n, (loc, q) in out.items():
                pb = s.P[n]; pb.rotation_mode = 'QUATERNION'
                if n in prev and prev[n].dot(q) < 0: q = -q
                prev[n] = q
                pb.location = loc; pb.rotation_quaternion = q
                pb.keyframe_insert('location', frame=f, group=n); pb.keyframe_insert('rotation_quaternion', frame=f, group=n)
        sc = bpy.context.scene; sc.frame_start = f0; sc.frame_end = f1; sc.render.fps = 30
        for lay in act.layers:
            for st in lay.strips:
                for cb in st.channelbags:
                    for fc in cb.fcurves:
                        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        return act

    def game_fk(s, f):
        """each bone's head as the game will place it at frame f: the Hips' and Root's places, and every other bone
        carried from its parent by the parent's turn from rest alone (the game ignores bone locations)."""
        M = s.mats[f]; P = {}; Rd = {}
        for n in s.order:
            Rd[n] = M[n].to_3x3().normalized() @ s.R0[n].inverted()
            p = s.par[n]
            P[n] = M[n].translation.copy() if p is None or n == 'Hips' else P[p] + Rd[p] @ (s.H0[n] - s.H0[p])
        return P
