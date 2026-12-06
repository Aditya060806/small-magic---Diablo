// Plays Quaternius' clips (Universal Animation Library, CC0) on any humanoid: here, on the Titan (titan.js).
// From patch-lab's animation lab (lab/retarget.js), without its props; a hand's roll may be read from the middle or
// ring finger where a body has no index finger (the Titan has four fingers a hand).
// Each bone turns, in world space, the way its source bone turns away from the T-pose,
// so differing bone axes, rest poses and proportions don't matter. Baked per body and clip at the clip's own 30 fps.
import * as THREE from 'three';

const FPS = 30;
// the chain each bone points along, used to line a body's rest pose up with the source's T-pose
const SIDES = ['l', 'r'];
const AIM = {};
for (const s of SIDES) {
  Object.assign(AIM, {
    [`clavicle_${s}`]: `upperarm_${s}`, [`upperarm_${s}`]: `lowerarm_${s}`, [`lowerarm_${s}`]: `hand_${s}`, [`hand_${s}`]: `middle_01_${s}`,
    [`thigh_${s}`]: `calf_${s}`, [`calf_${s}`]: `foot_${s}`, // feet stand flat in every rest pose already, and lining up their pitch would tilt soles through the floor
  });
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) { AIM[`${f}_01_${s}`] = `${f}_02_${s}`; AIM[`${f}_02_${s}`] = `${f}_03_${s}`; }
}
// bones with nothing to aim at take the turn of the bone before them
const INHERIT = {};
for (const s of SIDES) { INHERIT[`ball_${s}`] = `foot_${s}`; INHERIT[`hand_${s}`] = `lowerarm_${s}`;  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) INHERIT[`${f}_03_${s}`] = `${f}_02_${s}`; }

export const CANON = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...SIDES.flatMap((s) => [`clavicle_${s}`, `upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, `thigh_${s}`, `calf_${s}`, `foot_${s}`, `ball_${s}`, ...['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((f) => ['01', '02', '03'].map((n) => `${f}_${n}_${s}`))])];

const clean = (n) => n.toLowerCase().replace(/mixamorig\d*|^def[-_.]?|bip0*1|armature|cc_base_|valvebiped/g, '').replace(/[\s:._|-]/g, '');
// a side is a whole word (`thigh_l`, `L_Arm`, `LeftArm`) or a capital against a lower-case word (`lShldr`, `ArmL`), never a word's own first letter
const SIDE_MARK = /(?:^|[._\s|:-])([lLrR])(?=$|[._\s|:-])|^([lr])(?=[A-Z])|(?<=[a-z])([LR])$/;
const sideOf = (raw, c) => {
  if (/left/.test(c)) return 'l'; if (/right/.test(c)) return 'r';
  const m = raw.match(SIDE_MARK);
  return (m?.[1] ?? m?.[2] ?? m?.[3])?.toLowerCase() ?? null;
};
/** Finds a body's bones by name, whatever rig it came from: returns canonical name -> bone. */
export function mapBones(allBones) {
  const out = {}; const spines = [];
  for (const b of allBones) {
    const raw = b.userData?.name ?? b.name; // the loader strips dots from names, which can take a side marker with them
    const c = clean(raw), sd = sideOf(raw, c), base = clean(raw.replace(SIDE_MARK, "")).replace(/left|right/g, '');
    const fing = c.match(/(index|middle|ring|pinky|little|thumb)[a-z]*?0*([123])/);
    if (fing && sd) { const f = fing[1] === 'little' ? 'pinky' : fing[1]; out[`${f}_0${fing[2]}_${sd}`] ??= b; continue; }
    if (/index|middle|ring|pinky|little|thumb|finger/.test(c)) continue;
    if (/twist|roll|ik|pole|target|end$/.test(c)) continue;
    if (sd) {
      const part = /clavicle|shoulder|collar/.test(base) && !/upper/.test(base) ? 'clavicle' : /upperarm|^arm$|shldr/.test(base) ? 'upperarm' : /lowerarm|forearm|elbow/.test(base) ? 'lowerarm' : /hand|wrist/.test(base) ? 'hand'
        : /thigh|upleg|upperleg/.test(base) ? 'thigh' : /calf|shin|lowerleg|^leg$|knee/.test(base) ? 'calf' : /foot|ankle/.test(base) ? 'foot' : /ball|toe/.test(base) ? 'ball' : null;
      if (part) { out[`${part}_${sd}`] ??= b; continue; }
    }
    if (/^(pelvis|hips?)$/.test(c)) { out.pelvis ??= b; continue; }
    if (/^(spine|abdomen|chest|torso|upperchest)/.test(c)) { spines.push(b); continue; }
    if (/^neck/.test(c)) { out.neck_01 ??= b; continue; }
    if (/^head$/.test(c)) { out.Head ??= b; continue; }
  }
  // a rig's spine may have more or fewer bones than the source's three: spread them over it
  if (spines.length) { const names = ['spine_01', 'spine_02', 'spine_03']; const ordered = spines.slice().sort((a, b) => depth(a) - depth(b)); ordered.forEach((b, i) => { out[names[Math.round((i / Math.max(1, ordered.length - 1)) * 2)]] ??= b; }); }
  return out;
}
const depth = (b) => { let d = 0; for (let o = b; o; o = o.parent) d++; return d; };
const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const wp = (o) => o.getWorldPosition(new THREE.Vector3());
const facing = (m) => { const a = wp(m.thigh_l).sub(wp(m.thigh_r)).setY(0).normalize(); return new THREE.Vector3().crossVectors(a, new THREE.Vector3(0, 1, 0)).normalize(); };

export class Source {
  /** Holds a copy of the skeleton that plays the original clips. It's never drawn. `tpose`: the clip whose first frame
   *  is the T-pose, or null where the skeleton is made in one (Mixamo's). `idle`: a clip with relaxed fingers, if any. */
  constructor(scene, clips, { tpose = 'A_TPose', idle = 'Idle_Loop' } = {}) {
    this.scene = scene; this.clips = clips;
    const all = []; scene.traverse((o) => { if (o.isBone) all.push(o); });
    const named = Object.fromEntries(all.map((b) => [b.name, b]));
    // (the library's own skeleton is named as the moves are read; any other is found by what its joints are)
    this.bones = named.pelvis && named.thigh_l ? named : mapBones(all);
    this.mixer = new THREE.AnimationMixer(scene);
    const a = tpose && clips[tpose] ? this.mixer.clipAction(clips[tpose]) : null;
    if (a) { a.play(); this.mixer.setTime(0); }
    scene.updateMatrixWorld(true);
    this.restW = {}; this.restP = {};
    for (const n in this.bones) { this.restW[n] = wq(this.bones[n]); this.restP[n] = wp(this.bones[n]); }
    a?.stop();
    // hands for clips that have no finger tracks: the idle's relaxed fingers, not the T-pose's flat ones
    this.fingers = [];
    if (idle && clips[idle]) {
      const i = this.mixer.clipAction(clips[idle]); i.play(); this.mixer.setTime(0);
      for (const n in this.bones) if (/^(index|middle|ring|pinky|thumb)_/.test(n)) this.fingers.push([this.bones[n], this.bones[n].quaternion.clone()]);
      i.stop();
    }
    this.face = facing(this.bones);
    this.pelvisY = this.restP.pelvis.y; this.leg = this.restP.thigh_l.distanceTo(this.restP.calf_l) + this.restP.calf_l.distanceTo(this.restP.foot_l);
  }
}

export class Target {
  constructor(root, source, mixer = null) {
    this.root = root; this.source = source;
    root.updateMatrixWorld(true);
    this.all = []; root.traverse((o) => { if (o.isBone) this.all.push(o); });
    this.map = mapBones(this.all);
    this.missing = CANON.filter((n) => !this.map[n]);
    const m = this.map;
    for (const need of ['pelvis', 'thigh_l', 'thigh_r', 'foot_l', 'foot_r', 'upperarm_l', 'upperarm_r', 'hand_l', 'hand_r']) if (!m[need]) throw new Error('this body has no bone for ' + need);
    this.byBone = new Map(Object.entries(m).map(([k, b]) => [b, k]));
    // parents before children
    this.order = this.all.slice().sort((a, b) => depth(a) - depth(b));
    this.restLocal = new Map(this.all.map((b) => [b, b.quaternion.clone()]));
    this.restWorld = new Map(this.all.map((b) => [b, wq(b)]));
    this.outerW = new Map(this.all.filter((b) => !b.parent?.isBone).map((b) => [b, b.parent ? wq(b.parent) : new THREE.Quaternion()]));
    // a turn that takes the source's facing to this body's
    const f = facing(m);
    this.C = new THREE.Quaternion().setFromUnitVectors(source.face, f);
    if (source.face.dot(f) < -0.999) this.C.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
    this.Ci = this.C.clone().invert();
    // the world rotation each bone would have with this body standing in the source's T-pose
    this.tpose = {};
    const A = {};
    const pos = (n) => wp(m[n]);
    const srcDir = (a, b) => source.restP[b].clone().sub(source.restP[a]).normalize().applyQuaternion(this.C);
    for (const n in m) {
      const c = AIM[n];
      if (c && m[c] && source.bones[c]) {
        const have = pos(c).sub(pos(n)).normalize(), want = srcDir(n, c);
        A[n] = new THREE.Quaternion().setFromUnitVectors(have, want);
      }
    }
    // a hand also has a roll to match, or palms face the wrong way
    for (const s of SIDES) {
      const i = [`index_01_${s}`, `middle_01_${s}`, `ring_01_${s}`].find((n) => m[n] && source.restP[n]), [p, h] = [`pinky_01_${s}`, `hand_${s}`];
      if (i && m[p] && A[h]) {
        const have = pos(i).sub(pos(p)).applyQuaternion(A[h]).normalize();
        const want = source.restP[i].clone().sub(source.restP[p]).normalize().applyQuaternion(this.C);
        const axis = srcDir(h, `middle_01_${s}`);
        have.addScaledVector(axis, -have.dot(axis)).normalize(); want.addScaledVector(axis, -want.dot(axis)).normalize();
        const ang = Math.atan2(new THREE.Vector3().crossVectors(have, want).dot(axis), have.dot(want));
        A[h] = new THREE.Quaternion().setFromAxisAngle(axis, ang).multiply(A[h]);
      }
    }
    for (const n in m) {
      let a = A[n]; if (!a && INHERIT[n]) a = A[INHERIT[n]];
      this.tpose[n] = (a ? a.clone() : new THREE.Quaternion()).multiply(wq(m[n]));
    }
    this.ankle = wp(m.foot_l).y; this.pelvisY = wp(m.pelvis).y;
    // moves scale with leg length, so a bent knee stays a bent knee on any body
    this.leg = wp(m.thigh_l).distanceTo(wp(m.calf_l)) + wp(m.calf_l).distanceTo(wp(m.foot_l));
    this.scale = this.leg / source.leg;
    // height from the skinned vertices themselves: a body's helper bones and bounds can't be trusted
    let top = 0; const v = new THREE.Vector3();
    root.traverse((o) => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const c = o.geometry.attributes.position.count; for (let i = 0; i < c; i += 7) { o.getVertexPosition(i, v); top = Math.max(top, v.applyMatrix4(o.matrixWorld).y); } });
    this.height = top || wp(m.Head ?? m.pelvis).y * 1.15;
    this.pelvisParentInv = m.pelvis.parent.matrixWorld.clone().invert();
    this.cache = new Map();
    this.mixer = mixer ?? new THREE.AnimationMixer(root);
  }

  /** One clip on this body: { travel, inplace, root, speed, dur }. `travel` keeps root motion; `inplace` leaves it out. */
  get(name, { walk = false } = {}) {
    if (this.cache.has(name)) return this.cache.get(name);
    const S = this.source, clip = S.clips[name];
    if (!clip) throw new Error('no clip ' + name);
    const n = Math.max(2, Math.round(clip.duration * FPS) + 1), times = new Float32Array(n);
    const quats = new Map(this.order.filter((b) => this.byBone.has(b)).map((b) => [b, new Float32Array(n * 4)]));
    const posT = new Float32Array(n * 3), posI = new Float32Array(n * 3), root = new Float32Array(n * 3);
    S.mixer.stopAllAction(); const act = S.mixer.clipAction(clip); act.play();
    const noFingers = S.fingers.length > 0 && !clip.tracks.some((t) => /^(index|middle|ring|pinky|thumb)_/.test(t.name));
    // (each frame's hips, root and feet as the source has them: the ground covered is worked out after)
    const P = new Float32Array(n * 3), R = new Float32Array(n * 3), FL = new Float32Array(n * 3), FR = new Float32Array(n * 3), fp = new THREE.Vector3();
    const worlds = new Map(); const q = new THREE.Quaternion(), d = new THREE.Quaternion(), inv = new THREE.Quaternion(), r0 = new THREE.Vector3(), rp = new THREE.Vector3(), pp = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const t = Math.min(i / FPS, clip.duration - 1e-4); times[i] = i / FPS;
      S.mixer.setTime(t);
      if (noFingers) for (const [b, q0] of S.fingers) b.quaternion.copy(q0);
      S.scene.updateMatrixWorld(true);
      worlds.clear();
      for (const b of this.order) {
        const canon = this.byBone.get(b);
        const parentW = b.parent?.isBone ? worlds.get(b.parent) : this.outerW.get(b);
        const sb = canon && S.bones[canon];
        if (!sb) { worlds.set(b, parentW.clone().multiply(this.restLocal.get(b))); continue; }
        sb.getWorldQuaternion(q);
        d.copy(q).multiply(inv.copy(S.restW[canon]).invert());
        const w = this.C.clone().multiply(d).multiply(this.Ci).multiply(this.tpose[canon]);
        worlds.set(b, w);
        const local = parentW.clone().invert().multiply(w);
        // keep the sign steady so a track never takes the long way round
        const arr = quats.get(b); if (i) { const dot = arr[(i - 1) * 4] * local.x + arr[(i - 1) * 4 + 1] * local.y + arr[(i - 1) * 4 + 2] * local.z + arr[(i - 1) * 4 + 3] * local.w; if (dot < 0) local.set(-local.x, -local.y, -local.z, -local.w); }
        arr.set([local.x, local.y, local.z, local.w], i * 4);
      }
      S.bones.pelvis.getWorldPosition(pp); P.set([pp.x, pp.y, pp.z], i * 3);
      if (S.bones.root) { S.bones.root.getWorldPosition(rp); if (!i) r0.copy(rp); R.set([rp.x - r0.x, rp.y - r0.y, rp.z - r0.z], i * 3); }
      // (the ball of each foot: it stays where it is put for the whole of a step, heel up or down)
      (S.bones.ball_l ?? S.bones.foot_l).getWorldPosition(fp); FL.set([fp.x, fp.y, fp.z], i * 3); (S.bones.ball_r ?? S.bones.foot_r).getWorldPosition(fp); FR.set([fp.x, fp.y, fp.z], i * 3);
    }
    // (`est`: the hips were recorded on the spot and the ground is added to them, not taken out of them)
    let est = false;
    if (!S.bones.root) {
      // No root joint (Mixamo): the ground covered is a straight run from where the hips begin to where they end,
      // and the hips keep the rest of their own going, so the feet are where they were recorded.
      const last = (n - 1) * 3; let vx = (P[last] - P[0]) / clip.duration, vz = (P[last + 2] - P[2]) / clip.duration;
      if (walk && Math.hypot(P[last] - P[0], P[last + 2] - P[2]) < 0.15 * S.leg) {
        // (a walk fetched in place: how fast the ground goes by is read from whichever foot is down, as it is drawn back)
        let sx = 0, sz = 0, k = 0, low = Infinity;
        for (let i = 0; i < n; i++) low = Math.min(low, FL[i * 3 + 1], FR[i * 3 + 1]);
        const down = low + 0.03 * S.leg;
        for (let i = 1; i < n; i++) for (const F of [FL, FR]) {
          if (F[i * 3 + 1] > down || F[i * 3 - 2] > down) continue;
          sx -= (F[i * 3] - F[i * 3 - 3]) * FPS; sz -= (F[i * 3 + 2] - F[i * 3 - 1]) * FPS; k++;
        }
        if (!k) k = 1;
        vx = sx / k; vz = sz / k; est = true;
      }
      for (let i = 0; i < n; i++) { R[i * 3] = vx * times[i]; R[i * 3 + 2] = vz * times[i]; }
    }
    for (let i = 0; i < n; i++) {
      pp.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      const s = this.scale;
      // ground travel scaled to this body; height measured as a change from standing, so feet stay on the floor
      const off = new THREE.Vector3(pp.x, 0, pp.z).applyQuaternion(this.C).multiplyScalar(s);
      const y = this.pelvisY + (pp.y - S.pelvisY) * s;
      const rootD = new THREE.Vector3(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]).applyQuaternion(this.C).multiplyScalar(s);
      root.set([rootD.x, rootD.y, rootD.z], i * 3);
      const t1 = new THREE.Vector3(off.x + (est ? rootD.x : 0), y, off.z + (est ? rootD.z : 0)).applyMatrix4(this.pelvisParentInv);
      posT.set([t1.x, t1.y, t1.z], i * 3);
      const t2 = new THREE.Vector3(off.x - (est ? 0 : rootD.x), y, off.z - (est ? 0 : rootD.z)).applyMatrix4(this.pelvisParentInv);
      posI.set([t2.x, t2.y, t2.z], i * 3);
    }
    act.stop();
    const rots = [...quats].map(([b, v]) => new THREE.QuaternionKeyframeTrack(`${b.uuid}.quaternion`, times, v));
    const pelvis = this.map.pelvis.uuid + '.position';
    let path = 0; for (let i = 1; i < n; i++) path += Math.hypot(root[i * 3] - root[i * 3 - 3], root[i * 3 + 2] - root[i * 3 - 1]);
    const out = {
      name, dur: clip.duration, root, frames: n,
      travel: new THREE.AnimationClip(name + ':travel', clip.duration, [...rots, new THREE.VectorKeyframeTrack(pelvis, times, posT)]),
      inplace: new THREE.AnimationClip(name + ':inplace', clip.duration, [...rots, new THREE.VectorKeyframeTrack(pelvis, times, posI)]),
      speed: path / clip.duration,
      end: new THREE.Vector3(root[(n - 1) * 3], root[(n - 1) * 3 + 1], root[(n - 1) * 3 + 2]),
    };
    this.cache.set(name, out);
    return out;
  }
  /** Ground travel at a time in the clip, for moving a character by a one-shot's root motion. */
  rootAt(c, t) { const f = Math.min(c.frames - 1, Math.max(0, t * FPS)), i = Math.floor(f), j = Math.min(c.frames - 1, i + 1), k = f - i; return [c.root[i * 3] * (1 - k) + c.root[j * 3] * k, c.root[i * 3 + 2] * (1 - k) + c.root[j * 3 + 2] * k]; }
}
