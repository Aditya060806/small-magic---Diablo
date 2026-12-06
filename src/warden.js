// The Warden: the figure every player is seen as, made here in code, bones, coat, moves and all, so that nothing of
// him has to be fetched (wizard.js plays him as it played the old wizard).
//
// He keeps the lanterns of the dusk country, and walks between them by the dark itself. He is dressed for the road: a
// slate coat to his knees, open down the front and lined in deep teal, a line of silver at its edges and plain at its
// hem; a deep, rounded hood, edged in leather; a teal scarf wound about his throat and up over his mouth and nose,
// its two ends hanging down his back, so that of his face only his eyes are seen, and they are alight; ash-pale hair
// under the hood. Under the coat a close tunic of dark umber, a leather bandolier from his right shoulder to his left
// hip with three steel buckles, a round clasp at his breast with a rune burning in it, and a broad belt. His left
// shoulder is under a plate of steel; his forearms are bound in leather bracers, each with two lines of rune-light;
// his gloves and boots are brown leather, his shins wrapped, his knees capped in steel. In his right hand the
// ward-blade: a broad straight blade of grey steel, a line of light burning down its fuller with whatever he casts.
//
// His bones are named and laid out as Mixamo's are, so that wizard.js finds his hands, his fingers and his hips as
// it found the wizard's. He stands as Mixamo's figures stand to be skinned, arms out, facing +Z, his left toward +X.
// His moves are not recordings but worked out: each is a function of time that says where his feet and hands go and
// how his back and head are turned, and is read off thirty times a second into the same moves the wizard had, under
// the same names, at the same moments (a spell thrown at once is a cut of the blade; one gathered lifts it).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AIR } from './air.js';

const D = Math.PI / 180, TAU = Math.PI * 2;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const SIDES = [['Left', 1], ['Right', -1]];

// ---- his bones: where each is as he stands, arms out (m) ----
const REST = {}, PARENT = {}, ORDER = [];
function joint(name, parent, x, y, z) { REST[name] = v3(x, y, z); PARENT[name] = parent; ORDER.push(name); }
joint('Hips', null, 0, 0.99, 0);
joint('Spine', 'Hips', 0, 1.09, 0);
joint('Spine1', 'Spine', 0, 1.2, 0.005);
joint('Spine2', 'Spine1', 0, 1.32, 0.005);
joint('Neck', 'Spine2', 0, 1.5, 0);
joint('Head', 'Neck', 0, 1.585, 0.008);
joint('HeadTop_End', 'Head', 0, 1.77, 0.01);
const FINGERS = { Index: [0.805, 1.445, 0.032, [0.038, 0.024, 0.02]], Middle: [0.81, 1.445, 0.01, [0.042, 0.026, 0.022]], Ring: [0.805, 1.443, -0.012, [0.038, 0.024, 0.02]], Pinky: [0.793, 1.44, -0.032, [0.03, 0.019, 0.017]] };
const THUMB = [[0.735, 1.43, 0.028], [0.762, 1.424, 0.056], [0.786, 1.42, 0.073], [0.806, 1.418, 0.086]];
for (const [S, k] of SIDES) {
  joint(`${S}Shoulder`, 'Spine2', 0.05 * k, 1.45, 0);
  joint(`${S}Arm`, `${S}Shoulder`, 0.18 * k, 1.445, -0.005);
  joint(`${S}ForeArm`, `${S}Arm`, 0.455 * k, 1.445, -0.005);
  joint(`${S}Hand`, `${S}ForeArm`, 0.71 * k, 1.445, 0);
  for (const [f, [x, y, z, L]] of Object.entries(FINGERS)) {
    let px = x;
    joint(`${S}Hand${f}1`, `${S}Hand`, px * k, y, z);
    for (let i = 0; i < 3; i++) { px += L[i]; joint(`${S}Hand${f}${i + 2}`, `${S}Hand${f}${i + 1}`, px * k, y, z); }
  }
  THUMB.forEach(([x, y, z], i) => joint(`${S}HandThumb${i + 1}`, i ? `${S}HandThumb${i}` : `${S}Hand`, x * k, y, z));
}
for (const [S, k] of SIDES) {
  joint(`${S}UpLeg`, 'Hips', 0.09 * k, 0.94, 0);
  joint(`${S}Leg`, `${S}UpLeg`, 0.09 * k, 0.5, 0.008);
  joint(`${S}Foot`, `${S}Leg`, 0.09 * k, 0.075, -0.012);
  joint(`${S}ToeBase`, `${S}Foot`, 0.09 * k, 0.015, 0.115);
  joint(`${S}Toe_End`, `${S}ToeBase`, 0.09 * k, 0.015, 0.2);
}
// (and two that are not Mixamo's: the skirts of his coat, left and right, turning about his waist, to throw them out)
joint('CoatL', 'Hips', 0, 0.97, 0);
joint('CoatR', 'Hips', 0, 0.97, 0);
// (feel/anim: and the two tails of his scarf, down his back, so that they can stream out behind him as he slips; no
// move turns them, wizard.js swings them by how he goes)
joint('Scarf1', 'Spine2', 0.012, 1.48, -0.13);
joint('Scarf2', 'Scarf1', 0.03, 1.25, -0.17);
joint('ScarfEnd', 'Scarf2', 0.05, 1.04, -0.18);
const INDEX = Object.fromEntries(ORDER.map((b, i) => [b, i]));
// (each bone runs to its first child; a hand runs to the root of its middle finger)
const TAIL = {};
for (const b of ORDER) { const c = ORDER.find((x) => PARENT[x] === b); if (c) TAIL[b] = c; }
for (const [S] of SIDES) TAIL[`${S}Hand`] = `${S}HandMiddle1`;
const DIR = {}, LONG = {};
for (const [b, t] of Object.entries(TAIL)) { const d = REST[t].clone().sub(REST[b]); LONG[b] = d.length(); DIR[b] = d.normalize(); }

// ---- a pose, made into the turn of every joint ----
// A pose says: where his hips are (root, m) and how his back, neck and head are turned (degrees: forward, to his
// left, to his right side); for each arm (L, R) where the wrist is to go (at, as he faces, with the elbow toward
// `pole`) or which way the upper arm and forearm point (arm, fore, as his chest faces), the hand's way and roll,
// and how curled the fingers are; for each leg (legL, legR) where the ankle goes (at, as he faces) and how the foot
// is pitched, or which way the thigh and shin point (thigh, shin, as his hips face).
const eul = (a) => Q().setFromEuler(new THREE.Euler((a?.[0] ?? 0) * D, (a?.[1] ?? 0) * D, (a?.[2] ?? 0) * D, 'YXZ'));
const vec = (a) => (a.isVector3 ? a.clone() : v3(a[0], a[1], a[2]));
function reach(t, L1, L2, pole) {
  const dn = t.clone().normalize(), d = clamp(t.length(), Math.abs(L1 - L2) + 1e-3, (L1 + L2) * 0.999);
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const p = pole.clone().addScaledVector(dn, -pole.dot(dn));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(dn, -dn.z);
  p.normalize();
  const upper = dn.clone().multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a));
  const lower = dn.multiplyScalar(d).addScaledVector(upper, -L1).normalize();
  return [upper, lower];
}
function solve(s) {
  const L = {}, W = { body: Q() }, P = {};
  const put = (b, local) => {
    L[b] = local;
    const p = PARENT[b];
    W[b] = p ? W[p].clone().multiply(local) : local.clone();
    P[b] = p ? P[p].clone().add(REST[b].clone().sub(REST[p]).applyQuaternion(W[p])) : vec(s.root);
  };
  // (a bone pointed along `dir`, which is as `ref` faces, with so much roll about itself)
  const aim = (b, ref, dir, twist = 0) => {
    const r = Q().setFromUnitVectors(DIR[b], vec(dir).normalize());
    if (twist) r.multiply(Q().setFromAxisAngle(DIR[b], twist * D));
    put(b, W[PARENT[b]].clone().invert().multiply(W[ref].clone().multiply(r)));
  };
  const into = (ref, v) => vec(v).applyQuaternion(W[ref].clone().invert());
  put('Hips', eul(s.hips));
  // (the skirts: thrown out to the side by so much, and back; mirrored, so that the same numbers throw both out)
  const cs = s.coat ?? [0, 0, 0];
  put('CoatL', eul([cs[0], 0, cs[1] + (cs[2] ?? 0)])); put('CoatR', eul([cs[0], 0, -cs[1] + (cs[2] ?? 0)]));
  for (const b of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) put(b, eul(s[b.toLowerCase()]));
  put('Scarf1', eul(s.scarf)); put('Scarf2', eul(s.scarf2)); // (feel/anim)
  for (const [S, k] of SIDES) {
    const a = s[S[0]] ?? {};
    put(`${S}Shoulder`, eul(a.sh));
    let fore;
    if (a.at) {
      const from = P[`${S}Shoulder`].clone().add(REST[`${S}Arm`].clone().sub(REST[`${S}Shoulder`]).applyQuaternion(W[`${S}Shoulder`]));
      const [up, lo] = reach(vec(a.at).sub(from), LONG[`${S}Arm`], LONG[`${S}ForeArm`], vec(a.pole ?? [0.3 * k, -1, -0.5]));
      aim(`${S}Arm`, 'body', up); aim(`${S}ForeArm`, 'body', lo, a.roll ?? 0);
      fore = into('Spine2', lo);
    } else {
      aim(`${S}Arm`, 'Spine2', a.arm ?? [0.16 * k, -1, -0.03]);
      fore = vec(a.fore ?? [0.08 * k, -1, 0.12]);
      aim(`${S}ForeArm`, 'Spine2', fore, a.roll ?? 0);
    }
    aim(`${S}Hand`, 'Spine2', a.hand ?? fore, a.twist ?? 0);
    const c = a.curl ?? 18;
    for (const f of Object.keys(FINGERS)) for (let i = 1; i <= 3; i++) put(`${S}Hand${f}${i}`, eul([0, 0, -k * c * (i === 1 ? 0.7 : 1.1)]));
    for (let i = 1; i <= 3; i++) put(`${S}HandThumb${i}`, eul([0, 0, 0]));
  }
  for (const [S, k] of SIDES) {
    const g = s[`leg${S[0]}`] ?? {};
    if (g.at) {
      const from = P.Hips.clone().add(REST[`${S}UpLeg`].clone().sub(REST.Hips).applyQuaternion(W.Hips));
      const [up, lo] = reach(into('Hips', vec(g.at).sub(from)), LONG[`${S}UpLeg`], LONG[`${S}Leg`], vec(g.pole ?? [0.06 * k, 0, 1]));
      aim(`${S}UpLeg`, 'Hips', up); aim(`${S}Leg`, 'Hips', lo);
    } else {
      aim(`${S}UpLeg`, 'Hips', g.thigh ?? [0.02 * k, -1, 0]);
      aim(`${S}Leg`, 'Hips', g.shin ?? [0.02 * k, -1, 0]);
    }
    // (the foot: level with the ground as he faces, pitched toes-down by so much, unless it goes as his hips do)
    aim(`${S}Foot`, g.footRef ?? 'body', DIR[`${S}Foot`].clone().applyAxisAngle(v3(1, 0, 0), (g.pitch ?? 0) * D));
    put(`${S}ToeBase`, eul([g.toe ?? 0, 0, 0]));
  }
  return { L, root: vec(s.root) };
}

/** A move: read off `pose(t)` thirty times a second for `seconds`, under `name`. */
function move(name, seconds, pose) {
  const n = Math.max(2, Math.round(seconds * 30) + 1), times = [], rot = {}, root = [];
  for (let i = 0; i < n; i++) {
    const t = (seconds * i) / (n - 1), { L, root: r } = solve(pose(t));
    times.push(t); root.push(r.x, r.y, r.z);
    for (const [b, q] of Object.entries(L)) {
      const a = (rot[b] ??= []);
      // (each turn the near way round from the last)
      if (a.length && a[a.length - 4] * q.x + a[a.length - 3] * q.y + a[a.length - 2] * q.z + a[a.length - 1] * q.w < 0) a.push(-q.x, -q.y, -q.z, -q.w);
      else a.push(q.x, q.y, q.z, q.w);
    }
  }
  const tracks = [new THREE.VectorKeyframeTrack('Hips.position', times, root)];
  for (const [b, a] of Object.entries(rot)) tracks.push(new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, a));
  return new THREE.AnimationClip(name, seconds, tracks);
}
// (from one value to the next at the times given, eased between: each value a number or a list of them)
function keys(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    const [t1, b] = list[i], [t0, a] = list[i - 1];
    if (t <= t1) { const u = ease((t - t0) / Math.max(t1 - t0, 1e-6)); return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], u)) : lerp(a, b, u); }
  }
  return list[list.length - 1][1];
}

// ---- how he stands, and the parts of him every move begins from ----
const ROOT_Y = 0.965;
const stand = () => ({ legL: { at: [0.12, 0.075, 0.035] }, legR: { at: [-0.11, 0.075, -0.06] } });
const leftArm = (swing = 0, bend = 14) => ({ arm: [0.15, -Math.cos(swing * D), Math.sin(swing * D) - 0.03], fore: [0.08, -Math.cos((swing + bend) * D), Math.sin((swing + bend) * D)], curl: 24 });
// (the sword arm: hanging, the forearm a little behind, so that the blade, which stands out of the thumb's side of
// his fist, points ahead of him and a little down)
const swordArm = (swing = 0, bend = 6) => ({ arm: [-0.17, -Math.cos(swing * D), Math.sin(swing * D) - 0.05], fore: [-0.07, -Math.cos((swing + bend) * D), Math.sin((swing + bend) * D) - 0.08], curl: 0 });

function idle(t) {
  const b = Math.sin((TAU * t) / 3.2);
  return { root: [0, ROOT_Y + 0.004 * b, 0], spine: [1 + b, 0, 0], spine1: [1.5 + 0.8 * b, 0, 0], spine2: [0.5 * b, 0, 0], neck: [3, 0, 0], head: [5 - b, -3, 0], coat: [1, 3 + b, 0], L: leftArm(1.5 * b), R: swordArm(-1 * b), ...stand() };
}

// Going over the ground: each foot planted while the hips go over it (so it does not slide), then lifted and swung
// ahead. `way` is which way he goes as he faces; S how far one round of both steps takes him (m); sf how much of the
// round each foot is down for.
function going({ T, S, way, sf, lift, bob, base, lean = 0, swing = 18, bend = 14, side = 0.1, run = false, twist = 6 }) {
  const w = v3(...way);
  return (t) => {
    const u = t / T;
    const root = [w.x * S * u, base + (run ? -bob : bob) * Math.cos(TAU * 2 * (u - sf / 2)), w.z * S * u];
    const foot = (off, k) => {
      const p = (((u + off) % 1) + 1) % 1;
      let o, h = 0, pitch = 0, toe = 0;
      if (p < sf) {
        const q = p / sf;
        o = S * (sf / 2 - p);
        pitch = lerp(-10, 0, smooth(q, 0, 0.25)) + 26 * smooth(q, 0.72, 1);
        toe = -Math.max(0, pitch) * 0.85;
        h = 0.11 * Math.sin(Math.max(0, pitch) * D);
      } else {
        const q = (p - sf) / (1 - sf);
        o = S * (-sf / 2 + sf * ease(q));
        h = Math.max(lift * Math.sin(Math.PI * q), 0.11 * Math.sin(26 * D) * (1 - smooth(q, 0, 0.25)));
        pitch = keys(q, [[0, 26], [0.45, 12], [0.9, -10], [1, -10]]);
      }
      return { at: [root[0] + k * side + w.x * o, 0.075 + h, root[2] + w.z * o], pitch, toe };
    };
    const c = Math.cos(TAU * u), fwd = w.z;
    return {
      root,
      hips: [lean * 0.3, -twist * c * fwd, 0], spine: [lean * 0.35, twist * 0.5 * c * fwd, 0], spine1: [lean * 0.3, twist * 0.4 * c * fwd, 0], spine2: [lean * 0.2, twist * 0.3 * c * fwd, 0],
      neck: [2, 0, 0], head: [5 - lean * 0.7, 0, 0],
      // (the skirts stream back as he goes, the faster the more, and swing with his stride)
      coat: [2 + lean * 1.1 + (run ? 6 : 0) - (w.z < 0 ? 10 : 0), 3 + (run ? 6 : 1) + 2 * Math.abs(Math.sin(TAU * u * 2)), (w.x ? -8 * w.x : 4 * c * fwd) * (run ? 1.6 : 1)],
      L: leftArm(-swing * c * fwd, bend), R: swordArm(swing * 0.55 * c * fwd, bend * 0.6),
      legL: foot(0, 1), legR: foot(0.5, -1),
    };
  };
}

function jump(t) {
  const crouch = t < 0.22 ? ease(t / 0.22) : 1 - ease((t - 0.22) / 0.2), tuck = smooth(t, 0.38, 0.7) * (1 - smooth(t, 1.0, 1.28)), land = smooth(t, 1.24, 1.32) * (1 - smooth(t, 1.32, 1.4));
  return {
    coat: [10 * crouch - 12 * tuck, 6 + 22 * tuck, 0],
    root: [0, ROOT_Y - 0.15 * crouch - 0.1 * land, 0], hips: [8 * crouch + 6 * tuck, 0, 0], spine: [6 * crouch + 4 * tuck, 0, 0], spine1: [4 * tuck, 0, 0], head: [6 - 10 * tuck, 0, 0],
    L: leftArm(-20 * crouch + 50 * tuck, 20 + 40 * tuck), R: swordArm(-25 * crouch + 25 * tuck, 10 + 20 * tuck),
    legL: { at: [0.12, 0.075 + 0.34 * tuck, 0.035 + 0.12 * tuck], pitch: 25 * tuck },
    legR: { at: [-0.11, 0.075 + 0.2 * tuck, -0.06 - 0.12 * tuck], pitch: 35 * tuck },
  };
}

// A spell thrown at once: a cut of the sword. Drawn back up over his right shoulder by the time the game looks
// (0.62 s), cut down and across to his left by 0.84, held there, and back.
function cut(t) {
  const K = (list) => keys(t, list);
  const wrist = K([[0, [-0.21, 0.93, 0.0]], [0.62, [-0.32, 1.66, -0.14]], [0.84, [0.24, 1.06, 0.44]], [1.25, [0.26, 1.04, 0.42]], [1.8, [-0.21, 0.93, 0.0]]]);
  const pole = K([[0, [-0.3, -1, -0.4]], [0.62, [-1, 0.3, -0.4]], [0.84, [-0.5, -1, 0.1]], [1.25, [-0.5, -1, 0.1]], [1.8, [-0.3, -1, -0.4]]]);
  const turn = K([[0, 0], [0.62, -28], [0.84, 30], [1.25, 26], [1.8, 0]]);
  const lean = K([[0, 0], [0.62, -4], [0.84, 10], [1.25, 8], [1.8, 0]]);
  const away = K([[0, 0], [0.62, 0.3], [0.84, 1], [1.25, 1], [1.8, 0]]);
  return {
    coat: [4 * away, 5 + 16 * away, -12 * away + 8 * K([[0, 0], [0.62, 1], [0.84, 0], [1.8, 0]])],
    root: [0, ROOT_Y - 0.035 * away, 0.02 * away], hips: [2 * away, turn * 0.3, 0], spine: [lean * 0.4, turn * 0.25, 0], spine1: [lean * 0.3, turn * 0.25, 0], spine2: [lean * 0.3, turn * 0.2, 0], neck: [2, -turn * 0.3, 0], head: [5, -turn * 0.35, 0],
    L: { arm: [0.15 + 0.5 * away, -1 + 0.35 * away, -0.03 - 0.35 * away], fore: [0.08 + 0.6 * away, -1 + 0.5 * away, 0.12 - 0.2 * away], curl: 30 },
    R: { at: wrist, pole, curl: 0 },
    legL: { at: [0.12 + 0.05 * away, 0.075, 0.035 + 0.12 * away] }, legR: { at: [-0.11 - 0.05 * away, 0.075, -0.06 - 0.12 * away] },
  };
}

// A spell gathered and let go: he sets his feet apart and lifts the blade over his head in his right hand, his left
// hand held open before his breast (0.25 to 1.05 s); let go (to 1.35), the blade comes down before him and his left
// hand opens out to the side; held, and back.
function gather(t) {
  const g = ease((t - 0.25) / 0.8), r = ease((t - 1.05) / 0.3), back = smooth(t, 1.7, 2.5);
  const mix3 = (a, b, k) => a.map((x, j) => lerp(x, b[j], k));
  const R0 = [-0.24, 0.95, 0.02], RUP = [-0.16, 1.86, 0.1], RDOWN = [-0.14, 1.16, 0.42];
  const L0 = [0.24, 0.95, 0.05], LUP = [0.08, 1.3, 0.34], LOUT = [0.56, 1.28, 0.24];
  const rh = mix3(mix3(mix3(R0, RUP, g), RDOWN, r), R0, back), lh = mix3(mix3(mix3(L0, LUP, g), LOUT, r), L0, back);
  const open = Math.max(g, r) * (1 - back), lean = (-3 * g + 8 * r) * (1 - back);
  return {
    coat: [4 * open, 6 + 14 * open, 0],
    root: [0, ROOT_Y - 0.04 * open, 0], hips: [lean * 0.2, 0, 0], spine: [lean * 0.35, 0, 0], spine1: [lean * 0.3, 0, 0], spine2: [lean * 0.25, 0, 0], neck: [2, 0, 0], head: [5 - 8 * g * (1 - r) * (1 - back) + 6 * r * (1 - back), 0, 0],
    L: { at: lh, pole: [0.5, -0.6, -0.6], hand: open > 0.2 ? [0.2, 0.45, 1] : undefined, twist: 40 * open, curl: lerp(24, 4, open) },
    R: { at: rh, pole: [-1, 0, -0.3], curl: 0 },
    legL: { at: [0.13 + 0.05 * open, 0.075, 0.06] }, legR: { at: [-0.13 - 0.05 * open, 0.075, -0.07] },
  };
}

function ward(t) {
  const b = Math.sin((TAU * t) / 2);
  return {
    coat: [3, 9, 0], root: [0, ROOT_Y - 0.03, 0], spine: [4, -6, 0], spine1: [3, -4, 0], head: [2, 6, 0],
    L: { at: [0.1, 1.48 + 0.01 * b, 0.42], pole: [1, -0.6, -0.2], hand: [0.05, 0.75, 1], twist: 90, curl: 4 },
    R: { at: [-0.2, 1.18, 0.3], pole: [-1, -0.8, -0.3], curl: 0 },
    legL: { at: [0.16, 0.075, 0.12] }, legR: { at: [-0.14, 0.075, -0.14] },
  };
}

function struck(t) {
  const j = Math.sin(Math.PI * clamp(t / 0.5, 0, 1)) * (t < 0.5 ? 1 : 0);
  return {
    coat: [-10 * j, 4 + 8 * j, 0], root: [0, ROOT_Y - 0.02 * j, -0.06 * j], hips: [-4 * j, 0, 0], spine: [-10 * j, 0, 3 * j], spine1: [-8 * j, 0, 0], spine2: [-6 * j, 0, 0], neck: [-4 * j, 0, 0], head: [5 - 16 * j, 6 * j, 0],
    L: leftArm(-25 * j, 14 + 30 * j), R: swordArm(-20 * j, 6 + 20 * j), ...stand(),
  };
}

// Felled: struck back, he goes over backward and lies on his back, arms flung out.
function fall(t) {
  const hit = Math.sin(Math.PI * clamp(t / 0.3, 0, 1)), f = ease((t - 0.15) / 1.05), lie = smooth(t, 1.0, 1.4);
  return {
    coat: [-25 * f, 3 + 28 * f, 0],
    root: [0, lerp(ROOT_Y, 0.13, f), -0.08 * hit - 0.55 * f], hips: [-86 * f - 6 * hit, 0, 5 * f], spine: [-6 * hit + 4 * f, 0, 0], spine1: [-6 * hit, 0, 0], spine2: [0, 0, 0], neck: [-8 * f, 0, 0], head: [5 - 20 * f + 12 * lie, 18 * lie, 0],
    L: { arm: [0.15 + 0.8 * f, -1 + 1.1 * f, -0.03 - 0.4 * f], fore: [0.08 + 0.9 * f, -1 + 1.25 * f, 0.12 - 0.35 * f], curl: 30 },
    R: { arm: [-0.17 - 0.8 * f, -1 + 1.0 * f, -0.05 - 0.3 * f], fore: [-0.07 - 0.9 * f, -1 + 1.1 * f, -0.08 - 0.3 * f], curl: 0 },
    legL: { thigh: [0.04 + 0.1 * f, -1, 0.05 + 0.3 * hit + 0.15 * f * (1 - lie)], shin: [0.04 + 0.12 * f, -1, -0.02 + 0.1 * f * (1 - lie)], footRef: 'Hips', pitch: 30 * f },
    legR: { thigh: [-0.04 - 0.08 * f, -1, -0.05 + 0.2 * f * (1 - lie)], shin: [-0.04 - 0.1 * f, -1, -0.25 * f * (1 - lie)], footRef: 'Hips', pitch: 25 * f },
  };
}

// The dash, as he goes: low and leaning far forward, his head up, his left arm and the sword swept back behind him,
// one leg reaching and the other thrown back, the coat streaming out behind.
function dash(t) {
  const w = Math.sin((TAU * t) / 0.6);
  return {
    coat: [62 + 5 * w, 16 + 4 * w, 3 * w], root: [0, 0.8, -0.04], hips: [26, 0, 0], spine: [6, 0, 0], spine1: [4, 0, 0], spine2: [3, 0, 0], neck: [-12, 0, 0], head: [-14, 0, 0],
    L: { arm: [0.28, -0.5, -0.9], fore: [0.22, -0.35, -1], curl: 10 },
    R: { arm: [-0.32, -0.7, -0.65], fore: [-0.25, -0.35, -1], curl: 0 },
    legL: { at: [0.13, 0.075 + 0.015 * w, 0.42] }, legR: { at: [-0.12, 0.2, -0.56], pitch: 45, toe: -30 },
  };
}

// Afloat: upright, his legs hanging, toes down, one knee a little bent, his arms a little out from his sides and his
// head a little bowed, the skirts of his coat drifting out round him; rising and sinking a little, slowly.
function float(t) {
  const b = Math.sin((TAU * t) / 3), c = Math.sin((TAU * t) / 1.5);
  return {
    coat: [-3 + 3 * b, 16 + 5 * b, 3 * c], root: [0, ROOT_Y + 0.05 * b, 0], hips: [-3, 0, 0], spine: [2 + b, 0, 0], spine1: [1, 0, 0], spine2: [0.5 * b, 0, 0], neck: [3, 0, 0], head: [8 - b, 0, 0],
    L: { arm: [0.42, -1, 0.04 + 0.03 * b], fore: [0.36, -1, 0.22], hand: [0.3, -1, 0.3], curl: 14 },
    R: { arm: [-0.4, -1, 0.03 - 0.03 * b], fore: [-0.28, -1, 0.0], curl: 0 },
    legL: { thigh: [0.06, -1, 0.14 + 0.03 * b], shin: [0.04, -1, -0.14], pitch: 38 }, legR: { thigh: [-0.05, -1, -0.04 - 0.03 * b], shin: [-0.04, -1, -0.24], pitch: 45 },
  };
}
// Flying fast: leaning into it, his arms back, his legs trailing, the coat streaming behind.
function glide(t) {
  const w = Math.sin((TAU * t) / 1.2);
  return {
    coat: [58 + 6 * w, 14 + 3 * w, 4 * w], root: [0, ROOT_Y, 0], hips: [24, 0, 0], spine: [6, 0, 0], spine1: [4, 0, 0], spine2: [2, 0, 0], neck: [-12, 0, 0], head: [-10, 0, 0],
    L: { arm: [0.36, -0.62, -0.7], fore: [0.3, -0.45, -0.85], curl: 12 },
    R: { arm: [-0.36, -0.66, -0.66], fore: [-0.28, -0.45, -0.85], curl: 0 },
    legL: { thigh: [0.05, -1, -0.2 + 0.04 * w], shin: [0.04, -1, -0.45], pitch: 55, footRef: 'Hips' }, legR: { thigh: [-0.05, -1, -0.28 - 0.04 * w], shin: [-0.04, -1, -0.5], pitch: 55, footRef: 'Hips' },
  };
}

// The stance of the Ten Shadows' last summoning: feet set wide, leaning into it, the right fist thrust out before him at
// the height of his chest, the left hand closed round the right wrist as if to hold it there; his head down over it.
// The arm shakes with how hard it is held.
function sign(t) {
  const s = Math.sin(t * 47) * Math.sin(t * 31 + 1) * 0.004, b = Math.sin((TAU * t) / 2);
  return {
    coat: [6, 10 + 2 * b, 0], root: [0, ROOT_Y - 0.06, 0.02], hips: [6, 8, 0], spine: [5, -6, 0], spine1: [4, -6, 0], spine2: [3, -4, 0], neck: [6, 6, 0], head: [10, 4, 0],
    R: { at: [-0.05 + s, 1.38 + s, 0.58], pole: [-1, -0.4, -0.2], curl: 0 },
    L: { at: [-0.02, 1.33 + s, 0.43], pole: [1, -0.7, -0.3], hand: [-0.6, -0.2, 0.8], twist: -60, curl: 70 },
    legL: { at: [0.17, 0.075, 0.16] }, legR: { at: [-0.17, 0.075, -0.15] },
  };
}

// Time called: his arms crossed before his face, shut in on himself (to 0.3 s; held to 0.84), and on the word all of him
// thrown open, arms wide and up, his chest to the sky and his head back (to 1.0); held.
function world(t) {
  const shut = smooth(t, 0.02, 0.28), open = t < 0.84 ? 0 : 1 - (1 - clamp((t - 0.84) / 0.14, 0, 1)) ** 3, s = Math.sin(t * 53) * 0.004 * shut * (1 - open), b = Math.sin(t * 3) * 0.6 * open;
  const m = (a, c, o) => a.map((x, j) => lerp(lerp(x, c[j], shut), o[j], open));
  return {
    coat: [8 + 26 * open, 8 + 30 * open, 0], root: [0, ROOT_Y - 0.07 * shut * (1 - open) - 0.03 * open, 0.03 * shut - 0.05 * open], hips: [8 * shut - 16 * open, 0, 0], spine: [9 * shut - 17 * open, 0, 0], spine1: [8 * shut - 17 * open + b, 0, 0], spine2: [6 * shut - 13 * open, 0, 0], neck: [6 * shut - 10 * open, 0, 0], head: [14 * shut - 24 * open, 0, 0],
    R: { at: m([-0.21, 0.93, 0], [0.14 + s, 1.5, 0.34], [-0.62, 1.82, -0.02]), pole: m([-0.3, -1, -0.5], [-1, -0.5, 0.2], [-0.3, -0.6, -1]), curl: 0 },
    L: { at: m([0.21, 0.93, 0], [-0.13, 1.44 + s, 0.4], [0.62, 1.84, -0.02]), pole: m([0.3, -1, -0.5], [1, -0.5, 0.2], [0.3, -0.6, -1]), curl: lerp(30, 8, open) },
    legL: { at: [0.17 + 0.07 * open, 0.075, 0.1] }, legR: { at: [-0.17 - 0.07 * open, 0.075, -0.1] },
  };
}
// The sign of the domain: his right hand brought up before his face, first and second fingers crossed (wizard.js crosses
// them, and puts the sword out of it); his left hooked in his collar, drawing it down; his chin a little raised.
function signVoid(t) {
  const u = smooth(t, 0.05, 0.5), b = Math.sin((TAU * t) / 3) * 0.004;
  const m = (a, c) => a.map((x, j) => lerp(x, c[j], u));
  return {
    coat: [4 + 10 * u, 6 + 14 * u, 4 * Math.sin(t * 2.4) * u], root: [0, ROOT_Y + 0.008 * u, 0], hips: [-2 * u, 6 * u, 0], spine: [-2 * u, -3 * u, 0], spine1: [-2 * u, -3 * u, 0], spine2: [-1, -2 * u, 0], neck: [2, 0, 0], head: [3 - 4 * u, 3 * u, -4 * u],
    R: { at: m([-0.21, 0.93, 0], [-0.15, 1.46 + b, 0.26]), pole: m([-0.3, -1, -0.5], [-0.9, -0.9, -0.1]), hand: u > 0.3 ? [0.12, 1, 0.1] : undefined, twist: 62 * u, curl: 0 },
    L: { at: m([0.21, 0.93, 0], [0.1, 1.335 + b, 0.2]), pole: m([0.3, -1, -0.5], [1, -0.7, -0.1]), hand: u > 0.3 ? [-0.75, 0.35, -0.25] : undefined, twist: -30 * u, curl: lerp(24, 62, u) },
    legL: { at: [0.13, 0.075, 0.07] }, legR: { at: [-0.13, 0.075, -0.06] },
  };
}

function moves() {
  const g = (o) => going({ base: 0.945, sf: 0.6, lift: 0.09, bob: 0.014, ...o });
  return [
    move('standing idle', 3.2, idle),
    move('standing walk forward', 1.1, g({ T: 1.1, S: 1.1, way: [0, 0, 1] })),
    move('standing walk back', 1.1, g({ T: 1.1, S: 0.95, way: [0, 0, -1], lean: -3, swing: 12 })),
    move('standing walk left', 1.0, g({ T: 1.0, S: 0.55, way: [1, 0, 0], side: 0.14, swing: 4, twist: 0 })),
    move('standing walk right', 1.0, g({ T: 1.0, S: 0.55, way: [-1, 0, 0], side: 0.14, swing: 4, twist: 0 })),
    move('standing run forward', 0.72, g({ T: 0.72, S: 2.3, way: [0, 0, 1], sf: 0.36, lift: 0.2, bob: 0.035, base: 0.925, lean: 14, swing: 38, bend: 75, run: true, twist: 9 })),
    move('standing run back', 0.72, g({ T: 0.72, S: 1.6, way: [0, 0, -1], sf: 0.4, lift: 0.16, bob: 0.03, base: 0.93, lean: -4, swing: 26, bend: 60, run: true })),
    move('standing run left', 0.7, g({ T: 0.7, S: 1.1, way: [1, 0, 0], sf: 0.42, lift: 0.14, bob: 0.025, base: 0.935, side: 0.15, swing: 8, bend: 50, run: true, twist: 0 })),
    move('standing run right', 0.7, g({ T: 0.7, S: 1.1, way: [-1, 0, 0], sf: 0.42, lift: 0.14, bob: 0.025, base: 0.935, side: 0.15, swing: 8, bend: 50, run: true, twist: 0 })),
    move('standing sprint forward', 0.62, g({ T: 0.62, S: 3.0, way: [0, 0, 1], sf: 0.3, lift: 0.26, bob: 0.04, base: 0.915, lean: 22, swing: 52, bend: 85, run: true, twist: 11 })),
    move('standing jump running', 1.4, jump),
    move('standing 1h magic attack 01', 2.0, cut),
    move('standing 2h magic attack 01', 2.6, gather),
    move('standing block idle', 2.0, ward),
    move('standing react small from front', 1.0, struck),
    move('standing react death backward', 2.4, fall),
    move('warden dash', 0.6, dash),
    move('warden float', 3, float),
    move('warden glide', 1.2, glide),
    move('warden sign', 2, sign),
    move('warden world', 3, world),
    move('warden void', 3, signVoid),
    // (feel/anim: the moves src/feel/warden-acts.js adds: slips, the perfect slip's composure, counters, gestures)
    ...(FEEL ? EXTRA_MOVES.map(([name, seconds, pose]) => move(name, seconds, pose)) : []),
  ];
}
// (feel/anim) Moves made elsewhere, from the same parts: pushed here before the Warden is made.
export const EXTRA_MOVES = [];
// (only in the feel lab, ?gym or ?feel: elsewhere he is made exactly as before, his scarf weighted as it was and none
// of the lab's moves baked; GPT review, P2)
const FEEL = typeof location !== 'undefined' && /[?&](gym|feel)(?=[=&]|$)/.test(location.search ?? '');
export const POSE = { move, keys, ease, smooth, clamp, lerp, ROOT_Y, stand, leftArm, swordArm, D, TAU };

// ---- his clothes ----
// One picture of flat colours, each a few texels square, and every part of him painted with one of them. Its
// alpha marks what glows (wizard.js: the less alpha, the more light of its own).
const PAINT = {
  coat: ['#34404c', 1], lining: ['#1c6266', 1], trim: ['#5a4232', 1], suit: ['#2b2520', 1], glove: ['#4a3626', 1], boot: ['#3a2c22', 1],
  strap: ['#6a5040', 1], metal: ['#a9b3bb', 1], skin: ['#c4957a', 1], hair: ['#d9d4ca', 1], dark: ['#0a0d10', 1], eye: ['#7af5e6', 0.5],
  silver: ['#d0d8de', 1], rune: ['#46ecd8', 0.45],
};
const NAMES = Object.keys(PAINT), CELL = 4, GRID = 4;
function paintMap() {
  const px = CELL * GRID, data = new Uint8Array(px * px * 4);
  NAMES.forEach((n, i) => {
    // (the colour as written, sRGB, as a picture holds it)
    const h = parseInt(PAINT[n][0].slice(1), 16), c = { r: (h >> 16) / 255, g: ((h >> 8) & 255) / 255, b: (h & 255) / 255 };
    const gx = i % GRID, gy = Math.floor(i / GRID);
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const o = ((gy * CELL + y) * px + gx * CELL + x) * 4;
      data[o] = Math.round(c.r * 255); data[o + 1] = Math.round(c.g * 255); data[o + 2] = Math.round(c.b * 255); data[o + 3] = Math.round(PAINT[n][1] * 255);
    }
  });
  const t = new THREE.DataTexture(data, px, px, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
const swatch = (n) => { const i = NAMES.indexOf(n); return [((i % GRID) + 0.5) / GRID, (Math.floor(i / GRID) + 0.5) / GRID]; };

/** Rings of points joined each to the next: outward when the rings go downward and each goes round counterclockwise
 *  from above; `flip` turns it inside out. `round`: each ring is closed. */
function loft(rings, { round = false, flip = false } = {}) {
  const pos = [], idx = [], n = rings[0].length, m = round ? n : n - 1;
  for (const r of rings) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * n + j, b = i * n + ((j + 1) % n), c = (i + 1) * n + j, d = (i + 1) * n + ((j + 1) % n);
    if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
// a level ring about (x, y, z): from angle a0 to a1 (from straight ahead, toward his left), with n steps
function ring(x, y, z, rx, rz, n, a0 = 0, a1 = TAU, lift = null) {
  const out = [], full = a1 - a0 >= TAU - 1e-6, count = full ? n : n + 1;
  for (let k = 0; k < count; k++) {
    const a = a0 + ((a1 - a0) * k) / n;
    out.push(v3(x + Math.sin(a) * rx, y + (lift ? lift(a) : 0), z + Math.cos(a) * rz));
  }
  return out;
}
/** A tube along a path: rings square to it, each with its two radii, the first along cross(ref, the way). Its end
 *  can be shut to a point (`tip`, m past the last point). Turned outward whichever way it runs. */
function tube(points, radii, n = 12, ref = v3(0, 0, 1), tip = 0, tail = 0) {
  const P = points.map(vec), R = radii.map((r) => (Array.isArray(r) ? r : [r, r])), rings = [];
  const dirAt = (i) => P[Math.min(i + 1, P.length - 1)].clone().sub(P[Math.max(i - 1, 0)]).normalize();
  for (let i = 0; i < P.length; i++) {
    const d = dirAt(i), u = v3().crossVectors(ref, d).normalize(), w = v3().crossVectors(d, u), r = [];
    for (let k = 0; k < n; k++) { const a = (TAU * k) / n; r.push(P[i].clone().addScaledVector(u, Math.cos(a) * R[i][0]).addScaledVector(w, Math.sin(a) * R[i][1])); }
    rings.push(r);
  }
  if (tip) { const d = dirAt(P.length - 1), e = P[P.length - 1].clone().addScaledVector(d, tip); rings.push(rings[0].map(() => e.clone())); }
  if (tail) { const d = dirAt(0), e = P[0].clone().addScaledVector(d, -tail); rings.unshift(rings[0].map(() => e.clone())); }
  const g = loft(rings, { round: true });
  return outward(g, P);
}
// (turned so that its faces look away from the nearest of `centres`)
function outward(g, centres) {
  const p = g.attributes.position, i = g.index.array, a = v3().fromBufferAttribute(p, i[0]), b = v3().fromBufferAttribute(p, i[1]), c = v3().fromBufferAttribute(p, i[2]);
  const nrm = v3().crossVectors(b.clone().sub(a), c.clone().sub(a)), mid = a.clone().add(b).add(c).divideScalar(3);
  const near = centres.reduce((m, x) => (x.distanceTo(mid) < m.distanceTo(mid) ? x : m));
  if (nrm.dot(mid.clone().sub(near)) < 0) { const arr = g.index.array; for (let k = 0; k < arr.length; k += 3) { const t = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = t; } }
  return g;
}
function blob(c, r, ws = 16, hs = 12) { const g = new THREE.SphereGeometry(1, ws, hs); g.scale(r[0], r[1], r[2]); g.translate(c[0], c[1], c[2]); return g; }
function box(c, s, turn = 0) { const g = new THREE.BoxGeometry(s[0], s[1], s[2]); if (turn) g.rotateY(turn); g.translate(c[0], c[1], c[2]); return g; }
// a strip joining two rows of points, seen from both sides
function strip(a, b) { return [loft([a, b]), loft([a, b], { flip: true })]; }

function distToBone(p, b) {
  const a = REST[b], e = REST[TAIL[b]], ab = e.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}
/** Who moves a part: each point by the bones named, the nearer the more (by the inverse `p`th power of how far it
 *  is from each), each bone's share multiplied by `bias`, the four most kept. */
function part(list, g, paint, bones, { p = 4, bias = {}, custom = null } = {}) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g.computeVertexNormals();
  const n = g.attributes.position.count, uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), q = v3(), [su, sv] = swatch(paint);
  for (let i = 0; i < n; i++) {
    uv[i * 2] = su; uv[i * 2 + 1] = sv;
    q.fromBufferAttribute(g.attributes.position, i);
    const w = (custom ? custom(q).map(([b, x]) => [INDEX[b], x]) : bones.map((b) => [INDEX[b], (bias[b] ?? 1) / Math.pow(distToBone(q, b) + 0.008, p)])).sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = w.reduce((s, x) => s + x[1], 0);
    w.forEach(([b, x], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = x / sum; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  list.push(g);
}

function clothes() {
  const L = [];
  const TORSO_BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftArm', 'RightArm'];
  const both = (a, b, paint, bones, o) => { part(L, loft([a, b]), paint, bones, o); part(L, loft([a, b], { flip: true }), paint, bones, o); };
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // --- under the coat: a close tunic of dark umber, up to his throat ---
  const SUIT = [[1.6, 0.056, 0.06, 0.012], [1.55, 0.06, 0.064, 0.01], [1.5, 0.07, 0.07, 0.006], [1.46, 0.15, 0.1, 0], [1.4, 0.19, 0.115, 0.005], [1.32, 0.185, 0.12, 0.012], [1.22, 0.17, 0.115, 0.01], [1.12, 0.158, 0.11, 0.004], [1.04, 0.163, 0.115, 0], [0.96, 0.178, 0.128, 0]];
  const suitAt = (y) => { for (let i = 1; i < SUIT.length; i++) if (y >= SUIT[i][0]) { const [y0, ...a] = SUIT[i - 1], [y1, ...b] = SUIT[i], u = (y - y1) / (y0 - y1); return b.map((x, j) => lerp(x, a[j], u)); } return SUIT[SUIT.length - 1].slice(1); };
  part(L, loft(SUIT.map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 32)), { round: true }), 'suit', TORSO_BONES, { bias: { LeftArm: 0.3, RightArm: 0.3, Neck: 1.5 } });
  // (where a point of his front is, at so far across and so high, a little proud of the tunic)
  const front = (x, y, by = 0.006) => { const [rx, rz, z] = suitAt(y), u = clamp(x / (rx + 0.005), -0.98, 0.98); return v3(x, y, z + Math.sqrt(1 - u * u) * (rz + by)); };
  // (a bandolier of leather from his right shoulder down to his left hip, three steel buckles along it, and at his
  // breast a round steel clasp with a rune burning in it)
  {
    const A = [-0.14, 1.43], B = [0.15, 1.0], d = [B[0] - A[0], B[1] - A[1]], l = Math.hypot(d[0], d[1]), n = [-d[1] / l, d[0] / l], hw = 0.02;
    const at = (u, s) => front(A[0] + d[0] * u + n[0] * hw * s, A[1] + d[1] * u + n[1] * hw * s, 0.008);
    const us = Array.from({ length: 13 }, (_, i) => i / 12);
    both(us.map((u) => at(u, 1)), us.map((u) => at(u, -1)), 'trim', ['Spine2', 'Spine1', 'Spine', 'Hips']);
    for (const u of [0.55, 0.72, 0.89]) { const p = at(u, 0); part(L, box([p.x, p.y, p.z + 0.004], [0.026, 0.03, 0.008], 0), 'metal', ['Spine1', 'Spine', 'Hips']); }
    const c = at(0.26, 0);
    part(L, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 20).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + 0.006), 'metal', ['Spine2']);
    part(L, new THREE.CylinderGeometry(0.018, 0.018, 0.004, 16).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + 0.012), 'rune', ['Spine2']);
  }
  // (a broad belt, with a steel buckle)
  const band = (y, h, grow, at, a0 = 0, a1 = TAU, n = 32) => { const [rx, rz, z] = at(y); return loft([ring(0, y + h / 2, z, rx + grow * 0.5, rz + grow * 0.5, n, a0, a1), ring(0, y + h / 2 - 0.003, z, rx + grow, rz + grow, n, a0, a1), ring(0, y - h / 2 + 0.003, z, rx + grow, rz + grow, n, a0, a1), ring(0, y - h / 2, z, rx + grow * 0.5, rz + grow * 0.5, n, a0, a1)], { round: a1 - a0 >= TAU }); };
  part(L, band(1.0, 0.045, 0.01, suitAt), 'trim', ['Hips', 'Spine']);
  { const p = front(0, 1.0, 0.016); part(L, box([p.x, p.y, p.z], [0.05, 0.04, 0.01]), 'metal', ['Hips', 'Spine']); }

  // --- the coat over it: slate, open down the front, lined in teal, a thin line of silver at its edges ---
  const COAT = [[1.47, 0.16, 0.112, 0, 34], [1.4, 0.205, 0.128, 0.005, 26], [1.32, 0.199, 0.133, 0.012, 22], [1.22, 0.183, 0.127, 0.01, 19], [1.12, 0.171, 0.122, 0.004, 17], [1.04, 0.176, 0.127, 0, 17], [0.97, 0.19, 0.14, 0, 18]];
  const coatRows = (inset) => COAT.map(([y, rx, rz, z, open]) => ring(0, y, z, rx - inset, rz - inset, 40, open * D, TAU - open * D));
  const coatOut = coatRows(0), coatIn = coatRows(0.008);
  part(L, loft(coatOut), 'coat', TORSO_BONES, { bias: { LeftArm: 0.4, RightArm: 0.4 } });
  part(L, loft(coatIn, { flip: true }), 'lining', TORSO_BONES, { bias: { LeftArm: 0.4, RightArm: 0.4 } });
  for (const pick of [(r) => r[0], (r) => r[r.length - 1]]) both(coatOut.map(pick), coatIn.map(pick), 'silver', TORSO_BONES);

  // --- its skirts: to his knees, open before him, the hem plain ---
  // (who moves the skirts: his hips at the top; lower down, two bones of its own that throw it out to either side,
  // and his thighs a little, so that it goes with his stride)
  const skirtWeights = (q) => {
    const d = 1 - smooth(q.y, 0.5, 0.97), left = smooth(q.x, -0.12, 0.12), fwd = smooth(q.z, -0.05, 0.12);
    const leg = d * (0.15 + 0.25 * fwd), coat = d - leg;
    return [['Hips', 1 - d + 1e-4], ['CoatL', coat * left + 1e-4], ['CoatR', coat * (1 - left) + 1e-4], [left > 0.5 ? 'LeftUpLeg' : 'RightUpLeg', leg + 1e-4]];
  };
  const SKIRT = [[0.99, 0.19, 0.14, 18], [0.88, 0.204, 0.152, 20], [0.76, 0.226, 0.168, 22], [0.64, 0.252, 0.186, 23], [0.54, 0.272, 0.2, 24], [0.47, 0.284, 0.208, 24]];
  // (and folds in it, deeper toward the hem)
  const fold = (rows) => rows.map((r, i) => { const amp = 0.025 * Math.pow(i / (rows.length - 1), 1.3); return r.map((p) => { const a = Math.atan2(p.x, p.z), k = 1 + amp * Math.sin(a * 9 + 0.7); return v3(p.x * k, p.y, p.z * k); }); });
  const skirtRows = (inset) => fold(SKIRT.map(([y, rx, rz, open]) => ring(0, y, 0, rx - inset, rz - inset, 90, open * D, TAU - open * D)));
  const skOut = skirtRows(0), skIn = skirtRows(0.009);
  part(L, loft(skOut), 'coat', [], { custom: skirtWeights });
  part(L, loft(skIn, { flip: true }), 'lining', [], { custom: skirtWeights });
  for (const pick of [(r) => r[0], (r) => r[r.length - 1]]) both(skOut.map(pick), skIn.map(pick), 'silver', [], { custom: skirtWeights });
  both(skOut[skOut.length - 1], skIn[skIn.length - 1], 'silver', [], { custom: skirtWeights });

  // --- the scarf: wound about his throat and up over his mouth and nose, its two ends hanging down his back ---
  const SCARF = [[1.656, 0.07, 0.09, 0.022], [1.645, 0.084, 0.104, 0.026], [1.61, 0.089, 0.107, 0.028], [1.57, 0.093, 0.109, 0.024], [1.53, 0.101, 0.109, 0.016], [1.49, 0.113, 0.113, 0.008], [1.45, 0.136, 0.126, 0]];
  part(L, loft(SCARF.map(([y, rx, rz, z]) => ring(0, y, z, rx, rz, 28)), { round: true }), 'lining', ['Spine2', 'Neck', 'Head'], { bias: { Head: 1.2 } });
  // (a fold of it, wound once more round the lower part)
  part(L, loft([ring(0, 1.535, 0.016, 0.104, 0.113, 28), ring(0, 1.515, 0.014, 0.112, 0.12, 28), ring(0, 1.495, 0.01, 0.116, 0.12, 28)], { round: true }), 'lining', ['Spine2', 'Neck'], { bias: { Neck: 1.5 } });
  for (const [x0, k] of [[0.04, 0], [-0.015, 1]]) {
    const pts = [[x0, 1.5, -0.105], [x0 + 0.02, 1.38, -0.152], [x0 + 0.04 + 0.02 * k, 1.22, -0.172], [x0 + 0.06 + 0.03 * k, 1.06 + 0.04 * k, -0.178]];
    // (feel/anim: hung from his collar, and the lower they are the more their own bones move them)
    const tails = (q) => { const a = smooth(q.y, 1.36, 1.49), b = 1 - smooth(q.y, 1.08, 1.3); return [['Neck', a * 0.5 + 1e-4], ['Spine2', a * 0.5 + 1e-4], ['Scarf1', (1 - a) * (1 - b) + 1e-4], ['Scarf2', (1 - a) * b + 1e-4]]; };
    if (FEEL) part(L, tube(pts, [[0.03, 0.007], [0.032, 0.007], [0.033, 0.007], [0.03, 0.006]], 8, v3(0, 0, 1), 0.012), 'lining', [], { custom: tails });
    else part(L, tube(pts, [[0.03, 0.007], [0.032, 0.007], [0.033, 0.007], [0.03, 0.006]], 8, v3(0, 0, 1), 0.012), 'lining', ['Neck', 'Spine2', 'Spine1', 'Spine']);
  }

  // --- his face, half hidden: weathered, and his eyes alight ---
  part(L, blob([0, 1.662, 0.012], [0.078, 0.102, 0.094]), 'skin', ['Head']);
  part(L, blob([0, 1.705, -0.008], [0.085, 0.08, 0.098]), 'hair', ['Head']);
  for (const k of [1, -1]) {
    part(L, blob([0.031 * k, 1.673, 0.098], [0.017, 0.0058, 0.005], 10, 6), 'eye', ['Head']);
    part(L, blob([0.033 * k, 1.689, 0.099], [0.022, 0.004, 0.005], 8, 4), 'hair', ['Head']);
  }
  // (his hair: ash-pale, a few loose locks over his brow)
  const lock = (x, y, z, len, r, lean = 0, tip = 0) => { const g = new THREE.ConeGeometry(r, len, 6); g.rotateX(Math.PI); g.translate(0, -len / 2, 0); g.rotateZ(lean); g.rotateX(tip); g.translate(x, y, z); part(L, g, 'hair', ['Head']); };
  for (let i = 0; i < 4; i++) { const x = -0.048 + 0.03 * i; lock(x, 1.745, 0.078 - 2 * x * x, 0.045 + 0.01 * hash(i), 0.02, x * 2 + 0.25, -0.55); }

  // --- the hood: deep and rounded, edged in leather ---
  const HOOD = [[1.855, 0.02, 0.022, -0.012, 0], [1.845, 0.06, 0.066, -0.01, 0], [1.82, 0.094, 0.104, -0.006, 0], [1.785, 0.116, 0.128, -0.002, 20], [1.75, 0.126, 0.14, 0.002, 44], [1.71, 0.13, 0.146, 0, 58], [1.66, 0.13, 0.148, -0.004, 64], [1.61, 0.128, 0.146, -0.008, 70], [1.56, 0.134, 0.138, -0.012, 78], [1.51, 0.145, 0.128, -0.012, 92]];
  const hoodRows = (inset) => HOOD.map(([y, rx, rz, z, open]) => {
    const r = ring(0, y, z, Math.max(rx - inset, 0.003), Math.max(rz - inset, 0.003), 32, open * D, TAU - open * D);
    if (open > 0) for (const [k, by] of [[0, 0.01], [1, 0.003], [r.length - 2, 0.003], [r.length - 1, 0.01]]) r[k].z += by;
    return r;
  });
  const hoodOut = hoodRows(0), hoodIn = hoodRows(0.01), HOOD_BONES = ['Head', 'Neck'], hb = { bias: { Head: 2 } };
  part(L, loft(hoodOut), 'coat', HOOD_BONES, hb);
  part(L, loft(hoodIn, { flip: true }), 'dark', HOOD_BONES, hb);
  for (const pick of [(r) => r[0], (r) => r[r.length - 1]]) both(hoodOut.map(pick), hoodIn.map(pick), 'trim', HOOD_BONES, hb);
  both(hoodOut[hoodOut.length - 1], hoodIn[hoodIn.length - 1], 'coat', HOOD_BONES, hb);

  // --- his left shoulder under a plate of steel, two lames deep, a rune set in it ---
  part(L, blob([0.215, 1.47, -0.004], [0.105, 0.052, 0.1]), 'metal', ['LeftShoulder', 'LeftArm', 'Spine2'], { bias: { LeftArm: 1.4 } });
  part(L, blob([0.262, 1.428, -0.002], [0.078, 0.038, 0.088]), 'metal', ['LeftArm', 'LeftShoulder'], { bias: { LeftArm: 2 } });
  part(L, blob([0.318, 1.468, 0], [0.004, 0.014, 0.014], 8, 6), 'rune', ['LeftArm', 'LeftShoulder'], { bias: { LeftArm: 2 } });

  for (const [S, k] of SIDES) {
    const X = (x) => x * k, ARM_BONES = [`${S}Shoulder`, `${S}Arm`, `${S}ForeArm`, `${S}Hand`, 'Spine2'];
    const sleeve = (xs, rs, paint, bones = ARM_BONES, o = { bias: { [`${S}Hand`]: 0.4, Spine2: 0.4 } }) => part(L, tube(xs.map((x, i) => [X(x), i ? 1.445 : 1.44, -0.004]), rs.map((r) => [r, r * 1.03]), 16), paint, bones, o);
    // --- a fitted sleeve; a leather bracer on the forearm, with two lines of rune-light round it ---
    sleeve([0.14, 0.2, 0.26, 0.34, 0.455, 0.51], [0.064, 0.07, 0.064, 0.057, 0.052, 0.05], 'coat');
    sleeve([0.49, 0.5, 0.6, 0.66, 0.672], [0.05, 0.058, 0.056, 0.054, 0.046], 'trim');
    for (const x of [0.53, 0.61]) sleeve([x - 0.004, x - 0.002, x + 0.002, x + 0.004], [0.059, 0.0625, 0.062, 0.0585], 'rune');
    // --- a glove ---
    const HAND_BONES = [`${S}Hand`, `${S}HandIndex1`, `${S}HandMiddle1`, `${S}HandRing1`, `${S}HandPinky1`, `${S}HandThumb1`];
    part(L, tube([0.67, 0.71, 0.735].map((x) => [X(x), 1.444, 0]), [[0.038, 0.044], [0.036, 0.042], [0.036, 0.043]], 12), 'glove', [`${S}ForeArm`, `${S}Hand`]);
    part(L, blob([X(0.762), 1.441, 0.0], [0.05, 0.021, 0.047]), 'glove', HAND_BONES, { p: 6, bias: { [`${S}HandIndex1`]: 0.25, [`${S}HandMiddle1`]: 0.25, [`${S}HandRing1`]: 0.25, [`${S}HandPinky1`]: 0.25, [`${S}HandThumb1`]: 0.4 } });
    for (const [f, r] of [['Index', 0.0092], ['Middle', 0.0097], ['Ring', 0.009], ['Pinky', 0.008]]) {
      const js = [1, 2, 3, 4].map((i) => REST[`${S}Hand${f}${i}`]);
      part(L, tube(js, [r * 1.08, r, r * 0.95, r * 0.88], 8, v3(0, 0, 1), r * 0.9), 'glove', [`${S}Hand`, `${S}Hand${f}1`, `${S}Hand${f}2`, `${S}Hand${f}3`], { p: 6, bias: { [`${S}Hand`]: 0.3 } });
    }
    {
      const js = [1, 2, 3, 4].map((i) => REST[`${S}HandThumb${i}`]);
      part(L, tube(js, [0.0125, 0.0115, 0.0105, 0.0098], 8, v3(0, 1, 0), 0.009), 'glove', [`${S}Hand`, `${S}HandThumb1`, `${S}HandThumb2`, `${S}HandThumb3`], { p: 6, bias: { [`${S}Hand`]: 0.3 } });
    }

    // --- a leg in umber, a steel cap over the knee, and a leather boot with its shin wrapped ---
    const LEG_BONES = ['Hips', `${S}UpLeg`, `${S}Leg`];
    part(L, tube([[X(0.086), 0.975, 0], [X(0.09), 0.9, 0], [X(0.09), 0.75, 0.004], [X(0.09), 0.6, 0.008], [X(0.09), 0.5, 0.01], [X(0.09), 0.42, 0.006]], [[0.1, 0.095], [0.088, 0.088], [0.075, 0.078], [0.06, 0.064], [0.055, 0.06], [0.054, 0.058]], 16), 'suit', LEG_BONES, { bias: { Hips: 0.6 } });
    part(L, blob([X(0.09), 0.5, 0.05], [0.05, 0.058, 0.03]), 'metal', [`${S}Leg`, `${S}UpLeg`], { p: 6, bias: { [`${S}Leg`]: 1.5 } });
    const BOOT_Y = [0.43, 0.41, 0.33, 0.22, 0.12, 0.08], BOOT_R = [[0.061, 0.065], [0.058, 0.063], [0.06, 0.064], [0.05, 0.054], [0.049, 0.056], [0.05, 0.06]];
    part(L, tube(BOOT_Y.map((y, i) => [X(0.09), y, 0.006 + (i > 3 ? 0.006 : 0)]), BOOT_R, 16), 'boot', [`${S}Leg`, `${S}Foot`], { bias: { [`${S}Foot`]: 0.5 } });
    part(L, tube([[X(0.09), 0.072, -0.072], [X(0.09), 0.066, -0.04], [X(0.09), 0.055, 0.02], [X(0.09), 0.045, 0.09], [X(0.09), 0.035, 0.15], [X(0.09), 0.028, 0.19], [X(0.09), 0.024, 0.205]], [[0.042, 0.04], [0.047, 0.048], [0.05, 0.048], [0.049, 0.038], [0.045, 0.028], [0.035, 0.02], [0.015, 0.01]], 14, v3(0, 1, 0), 0.006, 0.02), 'boot', [`${S}Foot`, `${S}ToeBase`], { p: 6 });
    for (const [y, r] of [[0.39, [0.059, 0.064]], [0.335, [0.06, 0.064]], [0.28, [0.056, 0.06]], [0.225, [0.051, 0.055]]]) {
      part(L, tube([[X(0.09), y + 0.012, 0.007], [X(0.09), y + 0.008, 0.007], [X(0.09), y - 0.008, 0.007], [X(0.09), y - 0.012, 0.007]], [[r[0] + 0.001, r[1] + 0.001], [r[0] + 0.004, r[1] + 0.004], [r[0] + 0.004, r[1] + 0.004], [r[0] + 0.001, r[1] + 0.001]], 16), 'strap', [`${S}Leg`, `${S}Foot`]);
    }
  }
  return L;
}

// ---- the ward-blade ----
// A broad straight blade of grey steel, its point cut at a slant from the back, with a fuller down its middle in which
// a line of light burns with whatever he is casting and runs up it; a squared crossguard, a leather grip, a round
// pommel.
export const BLADE_GRIP = { at: v3(0, 0, 0), r: 0.017 };
const TILT = 38;
export function createWardBlade({ air }) {
  const parts = [];
  const add = (g, blade, edge = null) => {
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed();
    g.computeVertexNormals();
    const n = g.attributes.position.count;
    g.setAttribute('aBlade', new THREE.BufferAttribute(new Float32Array(n).fill(blade), 1));
    g.setAttribute('aEdge', new THREE.BufferAttribute(edge ? Float32Array.from({ length: n }, (_, i) => edge(g.attributes.position.getX(i), g.attributes.position.getZ(i))) : new Float32Array(n), 1));
    parts.push(g);
  };
  // (the blade: rings of four, edge, flat, back, flat, from the guard to the point)
  const W = 0.024, T = 0.0055, ys = [0.15, 0.3, 0.6, 0.86, 0.92, 0.97, 1.0, 1.02], rows = ys.map((y) => {
    const k = 1 - 0.08 * (y - 0.15), tip = y > 0.86 ? Math.max(0, (1.02 - y) / 0.16) : 1;
    const wr = W * k * Math.max(Math.pow(tip, 0.55), 1e-4), wl = W * k * Math.max(Math.pow(tip, 1.8), 1e-4), t = T * Math.max(tip, 0.05), mid = (wr - wl) / 2;
    return [v3(wr, y, 0), v3(mid, y, t), v3(-wl, y, 0), v3(mid, y, -t)];
  });
  add(outward(loft(rows.slice().reverse(), { round: true }), ys.map((y) => v3(0, y, 0))), 1, (x) => 1 - Math.min(1, Math.abs(x) / (W * 0.45)));
  // (the grip, wrapped; its pommel; and the guard, squared)
  add(new THREE.CylinderGeometry(0.016, 0.015, 0.25, 10).translate(0, -0.005, 0), 0);
  add(new THREE.SphereGeometry(0.022, 12, 8).translate(0, -0.14, 0), 0);
  add(new THREE.BoxGeometry(0.13, 0.018, 0.03).translate(0, 0.14, 0), 0);
  const geo = mergeGeometries(parts);
  const own = { uGlow: { value: new THREE.Color('#2fd6c8') }, uPower: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air.uniforms, ...own },
    vertexShader: /* glsl */ `attribute float aBlade; attribute float aEdge; varying vec3 vN; varying vec3 vW; varying float vBlade; varying float vEdge; varying float vY;
      void main() { vBlade = aBlade; vEdge = aEdge; vY = position.y; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: AIR + /* glsl */ `
      uniform vec3 uGlow; uniform float uPower; varying vec3 vN; varying vec3 vW; varying float vBlade; varying float vEdge; varying float vY;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        if (!gl_FrontFacing) n = -n;
        // (steel for the blade; dark leather and iron for the rest)
        vec3 base = mix(vec3(0.07, 0.05, 0.035), vec3(0.36, 0.39, 0.42), vBlade);
        vec3 c = base * (uSunCol * max(dot(n, uSun), 0.0) + uSkyCol * 0.6);
        c += uSunCol * pow(max(dot(n, normalize(uSun + v)), 0.0), 40.0) * (0.1 + 0.7 * vBlade);
        c += uSkyCol * pow(1.0 - abs(dot(n, v)), 4.0) * 0.2 * vBlade;
        // (the line of light down the fuller, running up it)
        float run = 0.55 + 0.45 * sin(vY * 24.0 - uNow * 4.0);
        float glow = vBlade * (pow(vEdge, 3.0) * 0.9 + 0.01) * run * (0.35 + 1.2 * clamp(uPower - 0.9, 0.0, 2.0));
        c += mix(vec3(0.2, 0.95, 0.85), uGlow, 0.5) * glow * 1.8;
        gl_FragColor = vec4(air(c, vW), uMine);
      }`,
  });
  const blade = new THREE.Mesh(geo, mat);
  blade.castShadow = true; blade.frustumCulled = false;
  // (a sword is not held square across the fist as a staff is: the wrist lets it lean on toward the fingers)
  blade.rotation.z = -TILT * D;
  const group = new THREE.Group();
  group.add(blade);
  const want = new THREE.Color();
  let power = 1;
  return {
    group,
    cast(colour, strength, dt) { own.uGlow.value.lerp(want.copy(colour), Math.min(1, dt * 9)); power += (strength - power) * Math.min(1, dt * 10); own.uPower.value = power; },
    /** Where a spell leaves it: near its point. */
    heart(out) { return out.set(0, 0.9, 0).applyMatrix4(blade.matrixWorld); },
    update() { group.updateMatrixWorld(true); },
  };
}

/** The Warden, made: what wizard.js takes in place of a loaded figure (its scene and its moves), with his blade,
 *  where his hand closes on it, and how he carries it (pointed ahead and down, not stood up as a staff is). */
export function createWarden() {
  const bones = ORDER.map((name) => { const b = new THREE.Bone(); b.name = name; return b; });
  ORDER.forEach((name, i) => { const p = PARENT[name]; if (p) { bones[INDEX[p]].add(bones[i]); bones[i].position.copy(REST[name]).sub(REST[p]); } else bones[i].position.copy(REST[name]); });
  const armature = new THREE.Group(); armature.name = 'Armature';
  armature.add(bones[0]);
  const mat = new THREE.MeshLambertMaterial({ map: paintMap() });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(clothes()), mat);
  mesh.name = 'Warden';
  armature.add(mesh);
  armature.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  const scene = new THREE.Group(); scene.name = 'Warden';
  scene.add(armature);
  return { figure: { scene, animations: moves() }, held: createWardBlade, grip: BLADE_GRIP, carry: { up: -0.15, lean: 1 }, sheen: 1 };
}
