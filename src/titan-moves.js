// The Titan's recorded moves: read from other skeletons, fitted to his (retarget.js), and played on him.
//
// The list is public/boss/moves/moves.json (shots/work/boss/moves-pick.mjs writes it): groups of moves, each either
// one of Mixamo's (a file of its own beside the list; in the game, never passed on as files) or one of Quaternius'
// (CC0, in moves-1.glb and moves-2.glb). A move is fetched and fitted the first time it is asked for.
//
// One move plays at a time and gives way to the next over a moment. The ground a move covers is not in what is
// played on him: it is handed to titan.js each frame, which moves him by it, so where he is stays one thing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Source, Target } from './retarget.js';

/** Seconds one move takes to give way to the next. */
const FADE = 0.6;

export async function loadMoves(titan, url = './boss/moves/moves.json', { world = null } = {}) {
  const list = await (await fetch(url)).json(), base = url.replace(/[^/]*$/, '');
  const all = new Map();
  for (const g of list.groups) for (const m of g.moves) all.set(m.id, { ...m, group: g.name });
  // (his own: made for him in Blender, each a file of its own)
  for (const m of list.own ?? []) all.set(m.id, { ...m, from: 'own', group: 'His own' });
  const mixer = new THREE.AnimationMixer(titan.figure);
  /** The body fitted to each kind of source, and each move made ready (id -> { m, c, f }). */
  const fit = {}, got = new Map();
  let fbx = null;
  const mixamo = async (m) => {
    fbx ??= new (await import('three/addons/loaders/FBXLoader.js')).FBXLoader();
    const o = await fbx.loadAsync(base + m.file), clip = o.animations[0];
    if (!clip) throw new Error(`no move in ${m.file}`);
    // (the first of them lends its skeleton to all: they were all recorded on one figure, made in a T-pose)
    if (!fit.mixamo) { const src = new Source(o, {}, { tpose: null, idle: null }); fit.mixamo = titan.fitted(() => new Target(titan.figure, src, mixer)); }
    fit.mixamo.source.clips[m.id] = clip;
    return fit.mixamo;
  };
  const ual = async () => {
    const packs = await Promise.all(list.ual.map((u) => new GLTFLoader().loadAsync(base + u)));
    const clips = {};
    for (const p of packs) for (const c of p.animations) clips[c.name] = c;
    fit.ual = titan.fitted(() => new Target(titan.figure, new Source(packs[0].scene, clips), mixer));
    return fit.ual;
  };
  // ---- his own moves ----
  // A move made for him in Blender (shots/work/boss/blender/fit.py): a recorded move fitted to his body there and
  // corrected once (his fist brought to the ground, his arms swung round his sun, his feet held where they stand),
  // so that nothing is left to put right as it plays. Its file has, a frame at a time, each joint's turn away from
  // how he was made and his hips' place, and the ground he covers.
  const f32 = (b64) => { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); };
  const own = async (m) => {
    const d = await (await fetch(base + m.file)).json();
    let quat = f32(d.quat);
    const pel = f32(d.pelvis), ground = f32(d.root), n = d.frames, nb = d.bones.length, times = new Float32Array(n);
    if (m.mirror) {
      // (the same move the other way round: each side's joints do what the other side's did, turned about as a
      // mirror turns them; his hips' place, the ground he covers and where it lands, left for right)
      const other = d.bones.map((name) => d.bones.indexOf(name.replace(/_(l|r)(_end)?$/, (all, side, end) => `_${side === 'l' ? 'r' : 'l'}${end ?? ''}`)));
      const q2 = new Float32Array(quat.length);
      for (let f = 0; f < n; f++) for (let i = 0; i < nb; i++) { const a = (f * nb + (other[i] >= 0 ? other[i] : i)) * 4, b = (f * nb + i) * 4; q2[b] = quat[a]; q2[b + 1] = -quat[a + 1]; q2[b + 2] = -quat[a + 2]; q2[b + 3] = quat[a + 3]; }
      quat = q2;
      for (let f = 0; f < n; f++) { pel[f * 3] = -pel[f * 3]; ground[f * 2] = -ground[f * 2]; }
      if (d.land) d.land = { ...d.land, x: -d.land.x };
      if (d.hand) d.hand = d.hand === 'l' ? 'r' : 'l';
    }
    const sun = d.sun ? f32(d.sun) : null, palms = d.palms ? f32(d.palms) : null, core = d.core ? f32(d.core) : null;
    delete d.quat; delete d.pelvis; delete d.root; delete d.sun; delete d.palms; delete d.core;
    for (let i = 0; i < n; i++) times[i] = i / d.fps;
    const clip = titan.fitted(() => {
      titan.figure.updateMatrixWorld(true);
      // (the file's joints come parents first)
      const bones = d.bones.map((name) => titan.bones[name] ?? null), at = new Map(bones.map((b, i) => [b, i]));
      const restW = bones.map((b) => b?.getWorldQuaternion(new THREE.Quaternion())), outer = bones.map((b) => (b && !at.has(b.parent) ? b.parent.getWorldQuaternion(new THREE.Quaternion()).invert() : null));
      const worlds = bones.map(() => new THREE.Quaternion()), arrs = bones.map((b) => (b ? new Float32Array(n * 4) : null)), D = new THREE.Quaternion(), L = new THREE.Quaternion();
      for (let f = 0; f < n; f++) for (let i = 0; i < nb; i++) {
        const b = bones[i];
        if (!b) continue;
        worlds[i].copy(D.fromArray(quat, (f * nb + i) * 4)).multiply(restW[i]);
        const up = at.get(b.parent);
        if (up !== undefined && bones[up]) L.copy(worlds[up]).invert().multiply(worlds[i]); else L.copy(outer[i]).multiply(worlds[i]);
        const a = arrs[i], o = f * 4;
        if (f && a[o - 4] * L.x + a[o - 3] * L.y + a[o - 2] * L.z + a[o - 1] * L.w < 0) L.set(-L.x, -L.y, -L.z, -L.w);
        L.toArray(a, o);
      }
      const tracks = bones.map((b, i) => (b ? new THREE.QuaternionKeyframeTrack(`${b.uuid}.quaternion`, times, arrs[i]) : null)).filter(Boolean);
      const hips = titan.bones.pelvis, p0 = hips.getWorldPosition(new THREE.Vector3()), inv = hips.parent.matrixWorld.clone().invert(), pos = new Float32Array(n * 3), v = new THREE.Vector3();
      for (let f = 0; f < n; f++) { v.set(p0.x + pel[f * 3], p0.y + pel[f * 3 + 1], p0.z + pel[f * 3 + 2]).applyMatrix4(inv); v.toArray(pos, f * 3); }
      tracks.push(new THREE.VectorKeyframeTrack(`${hips.uuid}.position`, times, pos));
      return new THREE.AnimationClip(`${m.id}:own`, d.dur, tracks);
    });
    const rootAt = (c, t) => { const x = Math.min(n - 1, Math.max(0, t * d.fps)), i = Math.floor(x), j = Math.min(n - 1, i + 1), k = x - i; return [ground[i * 2] * (1 - k) + ground[j * 2] * k, ground[i * 2 + 1] * (1 - k) + ground[j * 2 + 1] * k]; };
    d.gone = rootAt(null, d.contact);        // (the ground he has covered by the time it lands)
    return { m, own: d, sun, palms, core, c: { name: m.id, dur: d.dur, frames: n, inplace: clip, travel: clip, speed: 0, root: ground, end: new THREE.Vector3(ground[(n - 1) * 2], 0, ground[(n - 1) * 2 + 1]) }, f: { rootAt } };
  };
  // (one at a time: the first of a kind makes what the rest of its kind are fitted with)
  let chain = Promise.resolve();
  /** Makes a move ready (fetches and fits it, once). */
  const ensure = (id) => {
    if (got.has(id)) return Promise.resolve(got.get(id));
    const m = all.get(id);
    if (!m) return Promise.reject(new Error(`no move ${id}`));
    chain = chain.catch(() => {}).then(async () => {
      if (got.has(id)) return got.get(id);
      if (m.from === 'own') { const made = await own(m); got.set(id, made); return made; }
      const f = m.from === 'ual' ? (fit.ual ?? await ual()) : await mixamo(m);
      const c = f.get(m.from === 'ual' ? m.clip : m.id, { walk: m.walk });
      const r = { m, c, f };
      got.set(id, r);
      return r;
    });
    return chain;
  };

  // Standing and walking as one thing, as Ashen Vigil's boss went: he is told how fast he should go over the ground,
  // and gets there at his own pace; his walk is played just as fast as the ground goes by under him, so his feet hold
  // at any speed; and between standing and walking there is no move, only more or less of each.
  const gait = { on: false, idle: null, walk: null, run: null, ia: null, wa: null, ra: null, v: 0, want: 0, cruise: 6, pace: 0, pick: 1.4, into: 0, last: [0, 0], lastR: [0, 0], share: 0 };
  const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  /** Takes up a way of standing and a way of walking (both ready). */
  const stride = (idleId, walkId) => {
    const a = got.get(idleId), b = got.get(walkId);
    if (!a || !b) return false;
    const ia = mixer.clipAction(a.c.inplace), wa = mixer.clipAction(b.c.inplace);
    // (his run, if it is ready: taken up with them, or joined to them when it comes)
    const c = list.run ? got.get(list.run.id) : null, ra = c ? mixer.clipAction(c.c.inplace) : null;
    if (gait.on && gait.ia === ia && gait.wa === wa) {
      if (ra && gait.ra !== ra) { ra.reset(); ra.setLoop(THREE.LoopRepeat, Infinity); ra.setEffectiveWeight(0); ra.play(); gait.run = c; gait.ra = ra; gait.lastR = [0, 0]; }
      return true;
    }
    // (whatever he was doing gives way)
    xfEnd();
    for (const old of [cur.act, gait.ia, gait.wa, gait.ra]) if (old && old !== ia && old !== wa && old !== ra) old.fadeOut(FADE);
    cur.act = null; cur.r = null;
    for (const act of [ia, wa, ra]) if (act) { act.reset(); act.setLoop(THREE.LoopRepeat, Infinity); act.setEffectiveWeight(0); act.play(); }
    Object.assign(gait, { on: true, idle: a, walk: b, run: c, ia, wa, ra, into: 0, last: [0, 0], lastR: [0, 0] });
    titan.mover = mover;
    return true;
  };

  // ---- his fists, as they are ----
  // A hand's joint is his wrist; his fist is over a metre deep below it. So his fists are known by points of his own
  // skin: those that follow each hand and its fingers, kept in that hand's own frame, a spread of them.
  const fists = titan.fitted(() => {
    const out = { l: [], r: [] }, v = new THREE.Vector3();
    titan.figure.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, names = o.skeleton.bones.map((b) => b.name);
      for (const side of ['l', 'r']) {
        const hand = titan.bones[`hand_${side}`], mine = new Set(names.map((n, i) => (new RegExp(`^(hand|thumb|index|middle|ring|pinky)_.*${side}(_end)?$`).test(n) || n === `hand_${side}` ? i : -1)).filter((i) => i >= 0));
        const all = [];
        for (let i = 0; i < pos.count; i++) {
          let w = 0;
          for (let j = 0; j < 4; j++) if (mine.has(si.getComponent(i, j))) w += sw.getComponent(i, j);
          if (w > 0.7) all.push(i);
        }
        // (a spread of them: every so-manyth, to sixty or so)
        const step = Math.max(1, Math.floor(all.length / 60));
        for (let k = 0; k < all.length; k += step) { o.getVertexPosition(all[k], v); v.applyMatrix4(o.matrixWorld); out[side].push(hand.worldToLocal(v.clone())); }
      }
    });
    return out;
  });
  const fp = new THREE.Vector3();
  /** The lowest point of a fist now: { x, y, z } in the world. */
  const fistLow = (side, out = { x: 0, y: Infinity, z: 0 }) => {
    const hand = titan.bones[`hand_${side}`];
    hand.updateWorldMatrix(true, false);
    out.y = Infinity;
    for (const q of fists[side]) { fp.copy(q).applyMatrix4(hand.matrixWorld); if (fp.y < out.y) { out.x = fp.x; out.y = fp.y; out.z = fp.z; } }
    return out;
  };

  // ---- leaning into a blow ----
  // The blows were recorded against someone his own size: on him their fists pass far over whoever he fights. So he is
  // leant into a blow: bent forward at the hips (his legs left as they were), his back bowed, and the arm that strikes
  // brought down (degrees, at a lean of 1). Back and arm alone cannot bring a standing man's fist to the ground.
  /** How far into the ground a fist may be (a share of his height: a hand's breadth into the grass). */
  const SINK = 0.012;
  const LEAN = { hip: 40, spine: 26, arm: 24, most: 1.6 }, leaned = [], RX = new THREE.Quaternion(), PW = new THREE.Quaternion(), LEFT = new THREE.Vector3();
  /** What a lean did is taken back (before his joints are next set by a move: a joint a move does not change is not set again). */
  const unlean = () => { for (const [b, q] of leaned) b.quaternion.copy(q); leaned.length = 0; };
  /** Leans him by so much, over what a move has just set: about the line across him (he faces `yaw`). */
  let forward = 1;
  const leanBy = (k, hand, yaw) => {
    if (Math.abs(k) <= 1e-4) return;
    LEFT.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(forward);
    const turn = (name, deg) => {
      const b = titan.bones[name];
      if (!b) return;
      leaned.push([b, b.quaternion.clone()]);
      b.parent.getWorldQuaternion(PW); RX.setFromAxisAngle(LEFT, deg * Math.PI / 180);
      b.quaternion.premultiply(PW.clone().invert().multiply(RX).multiply(PW));
    };
    turn('pelvis', LEAN.hip * k); turn('thigh_l', -LEAN.hip * k); turn('thigh_r', -LEAN.hip * k);
    turn('spine_01', LEAN.spine * 0.3 * k); turn('spine_02', LEAN.spine * 0.35 * k); turn('spine_03', LEAN.spine * 0.35 * k); turn(`upperarm_${hand}`, LEAN.arm * k);
  };
  // ---- his arms and his sun ----
  // Recorded arms go where a head would let them: over it, across it. His head is a sun three metres through. Where a
  // forearm or a hand would be in it, that arm is swung out round it, a little at a time, whichever way clears it.
  const FWD = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3();
  const clearSun = (yaw) => {
    const C = titan.head, R = titan.sunRadius + 0.02 * titan.tall;
    FWD.set(Math.sin(yaw), 0, Math.cos(yaw));
    for (const side of ['l', 'r']) {
      const up = titan.bones[`upperarm_${side}`], lo = titan.bones[`lowerarm_${side}`], ha = titan.bones[`hand_${side}`];
      if (!up || !lo || !ha) continue;
      // (how far into the sun the arm is: its elbow, its wrist, and half way between)
      const depth = () => { lo.getWorldPosition(a0); ha.getWorldPosition(a1); const d = Math.min(a0.distanceTo(C), a1.distanceTo(C)); return R - Math.min(d, a0.lerp(a1, 0.5).distanceTo(C)); };
      let d = depth();
      if (d <= 0) continue;
      leaned.push([up, up.quaternion.clone()]);
      const swing = (deg) => { up.parent.getWorldQuaternion(PW); RX.setFromAxisAngle(FWD, deg * Math.PI / 180); up.quaternion.premultiply(PW.clone().invert().multiply(RX).multiply(PW)); };
      // (which way round clears it is found by trying; then out by whole steps until it is clear, and back in by
      // halves to just where it clears: so it moves as smoothly as he does, never in jumps)
      swing(2); const one = depth(); swing(-4); const other = depth(); swing(2);
      const way = one < other ? 1 : -1;
      let out = 0;
      while (out < 80 && depth() > 0) { swing(4 * way); out += 4; }
      for (let step = 2; step >= 0.125; step /= 2) { swing(-step * way); if (depth() > 0) swing(step * way); else out -= step; }
    }
  };
  // ---- his fists and the ground ----
  // The ground where a fist comes down is not the ground he stands on, and a move's own swing may carry a fist lower
  // than where it lands. Whichever fist would be under the ground has its arm raised, a little at a time, until it is
  // not (but a hand's breadth: it is driven into the grass).
  const fl = { x: 0, y: 0, z: 0 };
  const offGround = (yaw) => {
    if (!world) return;
    LEFT.set(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(forward);
    const sink = SINK * titan.tall;
    for (const side of ['l', 'r']) {
      const up = titan.bones[`upperarm_${side}`];
      let low = fistLow(side, fl), under = world.ground(low.x, low.z) - sink - low.y;
      if (under <= 0) continue;
      leaned.push([up, up.quaternion.clone()]);
      const raise = (deg) => { up.parent.getWorldQuaternion(PW); RX.setFromAxisAngle(LEFT, -deg * Math.PI / 180); up.quaternion.premultiply(PW.clone().invert().multiply(RX).multiply(PW)); };
      const deep = () => { low = fistLow(side, fl); return world.ground(low.x, low.z) - sink - low.y; };
      let up2 = 0;
      while (up2 < 60 && deep() > 0) { raise(3); up2 += 3; }
      for (let step = 1.5; step >= 0.1; step /= 2) { raise(-step); if (deep() > 0) raise(step); }
    }
  };
  // ---- a move of his own, and ground that is not level ----
  // His own moves were made on level ground. Where the ground his fist comes down on is higher or lower than the
  // ground he stands on, his back is bent that much less or more: one small turn, by as much of it as the blow has
  // come, read from the ground as he stands. (Not solved a frame at a time: there is nothing in it to catch.)
  let slope = 0, bent = 0, bentFrom = 0, bentFor = 9;
  const lie = (dt) => {
    const o = cur.r.own;
    if (!world) return;
    let ang = 0;
    const c = Math.cos(titan.at.yaw), sn = Math.sin(titan.at.yaw);
    if (o.land && !o.throw && !o.clap && !o.nova) ang = lieBy(dt, o, c, sn);
    // (a move begun out of another: what the one before had him bent by is let go over the moment they change, not at once)
    bentFor += dt; ang += bentFrom * (1 - smooth(bentFor / FADE));
    bent = ang;
    if (Math.abs(ang) < 1e-4) return;
    const b = titan.bones.spine_01;
    leaned.push([b, b.quaternion.clone()]);
    LEFT.set(c, 0, -sn); b.parent.getWorldQuaternion(PW); RX.setFromAxisAngle(LEFT, ang);
    b.quaternion.premultiply(PW.clone().invert().multiply(RX).multiply(PW));
  };
  const lieBy = (dt, o, c, sn) => {
    const k = titan.body.scale.x, most = 0.12 * titan.tall;
    // (where it will land, from where he is now: what he has covered so far is in where he is)
    const [gx, gz] = cur.r.f.rootAt(cur.r.c, cur.act.time), lx = o.land.x - gx, lz = o.land.z - gz;
    const x = titan.at.x + (lx * c + lz * sn) * k, z = titan.at.z + (-lx * sn + lz * c) * k;
    const dh = Math.min(most, Math.max(-most, world.ground(x, z) - titan.body.position.y));
    slope += (dh - slope) * Math.min(1, dt * 5);
    const t = cur.act.time, from = o.lock ?? o.contact * 0.45, hold = o.held ?? o.contact + 0.1 * o.dur;
    return -Math.atan2(slope, o.reach * k) * smooth((t - from) / Math.max(1e-3, o.contact - from)) * (1 - smooth((t - hold) / (0.3 * o.dur)));
  };
  /** For checks: how far under the ground his lower fist is now (m; nought or less is on or over it). */
  const inGround = () => { let worst = -Infinity; for (const side of ['l', 'r']) { const low = fistLow(side, fl); worst = Math.max(worst, (world ? world.ground(low.x, low.z) : 0) - low.y); } return worst; };

  /** For checks: how far into his sun his arms are now (m; nought or less is clear). */
  const inSun = () => { const C = titan.head, R = titan.sunRadius; let worst = -Infinity; for (const side of ['l', 'r']) { titan.bones[`lowerarm_${side}`].getWorldPosition(a0); titan.bones[`hand_${side}`].getWorldPosition(a1); worst = Math.max(worst, R - a0.distanceTo(C), R - a1.distanceTo(C), R - a0.lerp(a1, 0.5).distanceTo(C)); } return worst; };

  /** How much of a blow's lean he has at a moment of it: eased in over the downswing, held a breath, eased out. */
  const leanAt = (L, t, dur) => {
    const W = L.win, from = W?.in ?? L.t * 0.45, hold = W?.out0 ?? L.t + 0.1 * dur, end = W?.out1 ?? Math.min(dur, hold + 0.32 * dur);
    const fwd = smooth((t - from) / Math.max(1e-3, L.t - from)), out = 1 - smooth((t - hold) / Math.max(1e-3, end - hold));
    // (`back`: before the blow he arches back by so much, from `b0`; it is thrown off as he comes forward)
    const back = W?.back ? W.back * smooth((t - W.b0) / Math.max(1e-3, from - W.b0)) * (1 - fwd) : 0;
    return (L.lean * fwd - back) * out;
  };

  /** Where and when a ready move's blow lands, measured from the move as it plays on him: the moment a fist is lowest
   *  and furthest ahead (s into it), which hand, how much he must be leant to bring it to the ground, and where that
   *  fist then is, in his own metres and frame as he was made (x his left, y up from his soles, z ahead; the ground
   *  the move covers by then is in it). */
  const lands = (id, when = null) => {
    const r = got.get(id);
    if (!r) return null;
    // (a move of his own says where and when itself: it was measured where it was made)
    if (r.own) return (r.lands ??= { t: r.own.contact, hand: r.own.hand, lean: 0, bare: 0, y: 0, x: r.own.land.x, z: r.own.land.z, rx: r.own.gone[0], rz: r.own.gone[1], lock: r.own.lock ?? null, own: true });
    const key = when ?? 'auto';
    r.landsAt ??= {};
    if (r.landsAt[key]) return r.landsAt[key];
    const tall = titan.tall / titan.body.scale.x;
    r.landsAt[key] = titan.fitted(() => {
      const m = new THREE.AnimationMixer(titan.figure), act = m.clipAction(r.c.inplace), p = new THREE.Vector3(), best = { t: 0, score: Infinity, hand: 'r' };
      act.play();
      const n = Math.max(2, Math.round(r.c.dur * 30));
      // (`when`: the moment is given; the hand is whichever is lower then)
      if (when != null) { m.setTime(when); titan.figure.updateMatrixWorld(true); best.t = when; best.hand = titan.bones.hand_l.getWorldPosition(p).y < titan.bones.hand_r.getWorldPosition(new THREE.Vector3()).y ? 'l' : 'r'; }
      else for (let i = Math.round(n * 0.15); i <= n; i++) {
        const t = Math.min(r.c.dur - 1e-3, (i / n) * r.c.dur);
        m.setTime(t); titan.figure.updateMatrixWorld(true);
        for (const hand of ['l', 'r']) { titan.bones[`hand_${hand}`].getWorldPosition(p); const score = p.y - 0.6 * p.z; if (score < best.score) Object.assign(best, { t, score, hand }); }
      }
      // (leant by so much that the fist is at the ground: his wrist a fist's depth over it)
      // (in this frame the ground is his soles' level: nought)
      const fist = titan.bones[`hand_${best.hand}`], want = -SINK * tall, low = { x: 0, y: 0, z: 0 };
      const at = (k) => { unlean(); m.setTime(best.t + 1e-4 * k); leanBy(k, best.hand, 0); titan.figure.updateMatrixWorld(true); fist.getWorldPosition(p); return fistLow(best.hand, low).y; };
      const bare = at(0);
      // (which way round is forward for him is found by trying: a little lean must bring the fist down)
      if (at(0.15) > bare) forward = -forward;
      // (leant a little more at a time until the fist is at the ground: further, it would swing on past and up again.
      // If it never gets there, by as much as brings it lowest.)
      let lean = 0, lowest = bare;
      if (bare > want) for (let k = 0.04; k <= LEAN.most + 1e-6; k += 0.04) { const h = at(k); if (h < lowest) { lowest = h; lean = k; } if (h <= want) break; }
      const y = at(lean), [rx, rz] = r.f.rootAt(r.c, best.t), out = { t: best.t, hand: best.hand, lean, bare, y, x: p.x + rx, z: p.z + rz };
      unlean(); act.stop(); m.uncacheRoot(titan.figure);
      return out;
    });
    if (when == null) r.lands = r.landsAt[key];
    return r.landsAt[key];
  };

  const cur = { r: null, act: null, last: [0, 0], rate: 1, how: null };
  // (one blow of a string giving way to the next: their shares, eased; ended at once if anything else begins meanwhile)
  let xf = null;
  const xfEnd = () => { if (!xf) return; xf.to.setEffectiveWeight(1); xf.from.setEffectiveWeight(0); xf.from.enabled = false; xf = null; };
  let sunClear = true, grounded = true;
  const done = () => Boolean(cur.act && !cur.r.m.loop && cur.act.time >= cur.r.c.dur - 1e-3);
  /** Plays a move that is ready, at so many times its recorded speed; whatever was playing gives way to it. */
  const play = (id, rate = cur.rate, how = null, from0 = 0) => {
    const r = got.get(id);
    if (!r) return false;
    const act = mixer.clipAction(r.c.inplace), from = cur.act;
    if (from === act && !done()) { act.timeScale = rate; cur.rate = rate; return true; }
    bentFrom = cur.r?.own && cur.act && !gait.on ? bent : 0; bentFor = 0;
    xfEnd();
    act.reset(); act.setLoop(r.m.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); act.clampWhenFinished = true; act.timeScale = rate; act.setEffectiveWeight(1); act.play();
    if (from && from !== act && from0 > 0 && !gait.on) { from.stopFading(); act.setEffectiveWeight(0); xf = { from, to: act, t: 0 }; }
    else if (from && from !== act) from.crossFadeTo(act, FADE, false);
    if (gait.on) { gait.on = false; gait.ia.fadeOut(FADE); gait.wa.fadeOut(FADE); gait.ra?.fadeOut(FADE); act.fadeIn(FADE); }
    // (`how`: where and when it lands, if he is to be leant into it; `from0`: the moment of it he begins at)
    if (from0 > 0) act.time = from0;
    cur.r = r; cur.act = act; cur.rate = rate; cur.last = from0 > 0 ? r.f.rootAt(r.c, from0) : [0, 0]; cur.how = how ?? r.lands ?? null;
    titan.mover = mover;
    return true;
  };
  /** What titan.js is moved by: a frame of the move, and the ground it covered ([x, z], his own metres and frame). */
  const mover = {
    update(dt) {
      if (gait.on) {
        unlean();
        const g = gait, k = titan.body.scale.x, native = Math.max(0.01, g.walk.c.speed * k);
        // (he gathers and loses his speed at his own pace: `pick` seconds from standing to his full walk)
        // (and from a run he comes down as fast as he went up into it, not at his walk's pace)
        const by = (Math.max(g.cruise, g.want, g.v) / g.pick) * dt;
        g.v += Math.sign(g.want - g.v) * Math.min(Math.abs(g.want - g.v), by);
        // (the pace his walk is measured by: up at once, down no faster than he slows, so a hurry that ends is not taken for a run)
        g.pace = g.pace > g.cruise ? Math.max(g.cruise, g.pace - by) : g.cruise;
        g.into = Math.min(1, g.into + dt / FADE);
        const w = smooth(g.v / Math.max(0.01, 0.6 * g.pace));
        // (above his walk he runs: more of his run and less of his walk the faster he goes, each played as fast as the ground goes by)
        const r = g.ra ? smooth((g.v - 1.15 * g.pace) / (0.5 * g.pace)) : 0;
        g.share = r;
        g.wa.timeScale = Math.min(g.v, 1.7 * g.pace) / native; g.ia.timeScale = 1;
        g.ia.setEffectiveWeight((1 - w) * g.into); g.wa.setEffectiveWeight(w * (1 - r) * g.into);
        if (g.ra) { g.ra.timeScale = g.v / Math.max(0.01, g.run.c.speed * k); g.ra.setEffectiveWeight(w * r * g.into); }
        const before = g.wa.time, beforeR = g.ra ? g.ra.time : 0;
        mixer.update(dt);
        const t = g.wa.time, c = g.walk.c, p = g.walk.f.rootAt(c, t);
        let dx = p[0] - g.last[0], dz = p[1] - g.last[1];
        if (t < before - 1e-6) { dx += c.end.x; dz += c.end.z; }
        g.last = p;
        if (g.ra) {
          const tr = g.ra.time, cr = g.run.c, pr = g.run.f.rootAt(cr, tr);
          let rx = pr[0] - g.lastR[0], rz = pr[1] - g.lastR[1];
          if (tr < beforeR - 1e-6) { rx += cr.end.x; rz += cr.end.z; }
          g.lastR = pr;
          dx += (rx - dx) * r; dz += (rz - dz) * r;
        }
        return [dx, dz];
      }
      if (!cur.act) return [0, 0];
      const before = cur.act.time;
      unlean();
      if (xf) { xf.t += dt; const u = smooth(xf.t / FADE); xf.to.setEffectiveWeight(u); xf.from.setEffectiveWeight(1 - u); if (xf.t >= FADE) xfEnd(); }
      mixer.update(dt);
      // (a blow he must be leant into: by as much as this moment of it asks)
      // (a move of his own plays as it is, but for ground that is not level; a recorded move still has to be put right as it plays)
      if (cur.r.own) lie(dt);
      else {
        if (cur.how && (cur.how.lean > 0 || cur.how.win?.back)) leanBy(leanAt(cur.how, cur.act.time, cur.r.c.dur), cur.how.hand, titan.at.yaw);
        if (sunClear) clearSun(titan.at.yaw);
        if (cur.how && grounded) offGround(titan.at.yaw);
      }
      const t = cur.act.time, c = cur.r.c, p = cur.r.f.rootAt(c, t);
      let dx = p[0] - cur.last[0], dz = p[1] - cur.last[1];
      // (a move that goes round has begun again: what it covers in a round is added)
      if (cur.r.m.loop && t < before - 1e-6) { dx += c.end.x; dz += c.end.z; }
      cur.last = p;
      return [dx, dz];
    },
  };

  return {
    groups: list.groups, walks: list.walks ?? [], slams: list.slams ?? [], plant: list.plant ?? null, throw: list.throw ?? null, clap: list.clap ?? null, nova: list.nova ?? null, run: list.run ?? null, swipeR: list.swipeR ?? null, all, ensure, play, mover, stride, lands,
    /** He stands and walks again (after a move that ends): from standing. */
    settle() { gait.v = 0; gait.on = false; },
    /** His walking: how fast he should be going now (m/s over the ground), how fast his full walk is, and how long he takes to reach it (s); and how fast he is going. */
    gait: {
      set want(v) { gait.want = Math.max(0, v); }, get want() { return gait.want; },
      set cruise(v) { gait.cruise = Math.max(0.1, v); }, get cruise() { return gait.cruise; },
      set pick(v) { gait.pick = Math.max(0.1, v); }, get pick() { return gait.pick; },
      get speed() { return gait.v; }, get on() { return gait.on; },
      /** How much of his going is his run (0 to 1); his run's own speed as it was recorded, at his size (m/s). */
      get running() { return gait.on ? gait.share : 0; }, get runNative() { return gait.run ? gait.run.c.speed * titan.body.scale.x : 0; },
      /** His walk's own speed as it was recorded, at his size (m/s). */
      get native() { return gait.walk ? gait.walk.c.speed * titan.body.scale.x : 0; },
    },
    /** The playing move is put at a moment of itself (a move led a moment at a time is played at no speed). */
    seek(t) { if (cur.act) cur.act.time = Math.min(cur.r.c.dur - 1e-3, Math.max(0, t)); },
    /** Whether his arms are kept out of his sun (for checks: it can be put off to see what a move does without). */
    set sunClear(v) { sunClear = Boolean(v); }, get sunClear() { return sunClear; }, inSun,
    /** Whether his fists are kept out of the ground (for checks it can be put off); how deep the lower one is now; a fist's lowest point. */
    set grounded(v) { grounded = Boolean(v); }, get grounded() { return grounded; }, inGround, fistLow,
    /** Whether a move has been made ready. */
    has: (id) => got.has(id),
    /** How fast the playing move goes, in times its recorded speed. */
    get rate() { return cur.rate; }, set rate(v) { cur.rate = v; if (cur.act) cur.act.timeScale = v; },
    /** What is playing: its id, where in it (s) and how long it is, whether it is over, and how fast it covers ground as recorded (his own m/s). */
    get now() { return cur.r ? { id: cur.r.m.id, time: cur.act.time, dur: cur.r.c.dur, done: done(), loop: cur.r.m.loop, speed: cur.r.c.speed } : null; },
    /** A move in which he throws his sun: when he takes it and when it leaves his hands (s), and how it is going then (his own m/s and frame). */
    thrown: (id) => got.get(id)?.own?.throw ?? null,
    /** Where his sun is at a moment of such a move, from his feet's place, in his own metres and frame (x his left, y up, z ahead): false if the move has none. */
    sunAt(id, t, v) {
      const r = got.get(id); if (!r?.sun) return false;
      const n = r.c.frames, x = Math.min(n - 1, Math.max(0, t * r.own.fps)), i = Math.floor(x), j = Math.min(n - 1, i + 1), k = x - i, a = r.sun;
      v.set(a[i * 3] * (1 - k) + a[j * 3] * k, a[i * 3 + 1] * (1 - k) + a[j * 3 + 1] * k, a[i * 3 + 2] * (1 - k) + a[j * 3 + 2] * k);
      return true;
    },
    /** A move in which he draws his sun down into his hands and claps them: when it drains (s, from and to), when his hands start in and meet, where they meet (as `sunAt`), how big each small sun is (his own m). */
    clapped: (id) => got.get(id)?.own?.clap ?? null,
    /** Where the small sun over one palm (0 his left, 1 his right) is at a moment of such a move, as `sunAt`: false if the move has none. */
    palmAt(id, t, hand, v) {
      const r = got.get(id); if (!r?.palms) return false;
      const n = r.c.frames, x = Math.min(n - 1, Math.max(0, t * r.own.fps)), i = Math.floor(x) * 6 + hand * 3, j = Math.min(n - 1, Math.floor(x) + 1) * 6 + hand * 3, k = x - Math.floor(x), a = r.palms;
      v.set(a[i] * (1 - k) + a[j] * k, a[i + 1] * (1 - k) + a[j + 1] * k, a[i + 2] * (1 - k) + a[j + 2] * k);
      return true;
    },
    /** A move in which he holds his sun up, crushes it between his hands and lets it go: when his arms rise, when they come down (s, from and to), when his hands burst apart, and after. */
    novaOf: (id) => got.get(id)?.own?.nova ?? null,
    /** The place between his palms at a moment of such a move, as `sunAt`; it gives how big a ball fits there (his own m), or -1 if the move has none. */
    coreAt(id, t, v) {
      const r = got.get(id); if (!r?.core) return -1;
      const n = r.c.frames, x = Math.min(n - 1, Math.max(0, t * r.own.fps)), i = Math.floor(x) * 4, j = Math.min(n - 1, Math.floor(x) + 1) * 4, k = x - Math.floor(x), a = r.core;
      v.set(a[i] * (1 - k) + a[j] * k, a[i + 1] * (1 - k) + a[j + 1] * k, a[i + 2] * (1 - k) + a[j + 2] * k);
      return a[i + 3] * (1 - k) + a[j + 3] * k;
    },
    /** For checks: a ready move's record. */
    record: (id) => got.get(id) ?? null,
  };
}
