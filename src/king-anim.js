// How Orvane, the Ashen King, moves: his stance and every move of his, as keyed poses for his body (king-body.js),
// and the animator that carries him from one to the next. king.js says what he is doing (`state`); this says where
// each part of him is to be, and gets it there with weight: every part follows its target on a spring, the torso
// slower than the arms, the arms faster on a blow, so that a strike has its gather, its snap and its settle, and one
// move runs into the next instead of cutting to it.
//
// The stance is what tells who he is, standing still: upright, chest open, chin a little up, weight back, his hands
// clasped at the small of his back (contempt: he will not even raise them); or a bladed fighting stance, the lead hand
// out, the rear by his jaw (when they have his interest). He does not bounce, wave, or flail.
//
// Each move is a list of keys, [s, pose] (a pose here: the parts it moves, in the body's own measures: arm targets in
// units as he faces, x to his left, y up from his feet, z before him; angles in degrees), between which the target is
// eased; before the first key the target leaves the stance for it, after the last it goes back. `TIMING` is when each
// lands (the executor strikes then).
//
//   createAnimator() -> { update(dt, state) -> pose for body.pose(), clear(), feet }
//   TIMING, durationOf(kind, o)
import { createGait } from './gait.js';
import { SCALE, REST, LIMB } from './king-body.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const lerpA = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

/** When each move does what it does (s from its start), and how long it lasts. */
export const TIMING = {
  jab: { hit: [0.3], dur: 0.56 }, cross: { hit: [0.36], dur: 0.66 }, hook: { hit: [0.38], dur: 0.7 },
  piston: { hit: [0.32, 0.43, 0.54], dur: 0.8 }, upper: { hit: [0.46], dur: 0.82 }, kick: { hit: [0.5], dur: 0.9 },
  axe: { hit: [0.78], dur: 1.15 }, hammer: { hit: [0.6], dur: 0.98 }, pin: { hit: [0.72, 0.9, 1.08], slam: 1.4, dur: 1.85 },
  guardBreak: { hit: [0.8], dur: 1.25 },
  blink: { hit: [0.42], dur: 0.82 }, blinkLate: { hit: [0.82], dur: 1.2 },
  flick: { hit: [0.2], dur: 0.42 }, flickQuick: { hit: [0.09], dur: 0.3 }, great: { hit: [0.56], dur: 1.05 },
  sunder: { reach: 0.24, touch: 0.42, hit: [0.55], dur: 0.92 }, fault: { hit: [0.52], dur: 1.45 },
  pyre: { kamino: 0, draw: 1.05, hit: [2.55], dur: 3.25 }, pyreQuick: { kamino: 0, draw: 0.6, hit: [1.45], dur: 2 },
  surge: { dur: 1.0 }, step: { dur: 0.26 }, leap: { dur: 0.52 }, flip: { dur: 0.58 }, stagger: { dur: 0.75 }, knock: { dur: 1.3 },
};

// ------------------------------------------------------------------------------------------------ poses
// (the stance he keeps, two of them, and what walking and running do to it)
const STAND = {
  // (feat/presence: the weight back on the rear leg, the hips over it, the chest open and up; critique 1)
  hips: [-0.022, -0.016, -0.025], hipTurn: [0, 9, 0], spine: [-3, -4, 2], chest: [-3, -3, 0], upper: [-1, 0, 0], neck: [-2, 0, 0], head: [0, 4, -1],
  // both hands behind his back, one holding the other's wrist: he has all the time in the world
  armL: [0.05, 1.08, -0.24], bendL: [1, -0.2, -0.4], armR: [-0.05, 1.1, -0.22], bendR: [-1, -0.2, -0.4],
  handL: [0, 0, -10], handR: [0, 0, 10], crouch: 0, wide: 0,
};
const FIGHT = {
  hips: [0, -0.045, -0.01], hipTurn: [0, 22, 0], spine: [4, -10, 0], chest: [3, -6, 0], upper: [0, -4, 0], neck: [-4, 8, 0], head: [-2, 10, 0],
  // the lead (left) hand out before his face, the rear (right) by his jaw
  // (feat/presence: a low, loose guard, not two forearms held out like a tray: the lead hand open at the height of his
  // ribs, the rear down by his hip; he does not need to cover himself)
  armL: [0.17, 1.3, 0.36], bendL: [0.7, -0.4, -0.6], armR: [-0.24, 1.16, 0.1], bendR: [-0.6, -0.2, -0.8],
  handL: [0, 0, 0], handR: [0, 0, 0], crouch: 0.35, wide: 1,
};
const CHANNELS = Object.keys(STAND);
/** The blows re-timed (their keys drawn out by so much, so that each is wound up long enough to be read). */
const STRETCH = { jab: 2.7, cross: 2.4, hook: 2.2, piston: 1.6, upper: 2.3, kick: 1.9, axe: 1.62, hammer: 2, pin: 1.7 };

/** A pose, left for right (for the same move from the other side). */
function mirror(p) {
  const o = {};
  const flipV = (v) => [-v[0], v[1], v[2]], flipA = (a) => [a[0], -a[1], -a[2]];
  for (const [k, v] of Object.entries(p)) {
    if (!Array.isArray(v)) { o[k] = v; continue; }
    const swap = k.endsWith('L') ? k.slice(0, -1) + 'R' : k.endsWith('R') ? k.slice(0, -1) + 'L' : k;
    o[swap] = k.startsWith('arm') || k.startsWith('bend') || k === 'hips' ? flipV(v) : flipA(v);
  }
  return o;
}

// ------------------------------------------------------------------------------------------------ moves
// Each: keys [s, pose], and `out`, how long he takes to settle back after the last key.
const MOVES = {
  // a straight from the lead hand: hips barely turn, the hand goes and comes back
  jab: { keys: [[0.05, { armL: [0.12, 1.55, 0.36], spine: [6, -12, 0] }], [0.11, { armL: [0.02, 1.58, 0.98], bendL: [0.3, -0.9, 0], spine: [9, 4, 0], hipTurn: [0, 14, 0] }], [0.15, { armL: [0.1, 1.5, 0.5] }]], out: 0.14, snap: 1 },
  // the rear straight: the whole of him turned through it
  cross: { keys: [[0.07, { armR: [-0.14, 1.6, 0.14], hipTurn: [0, 30, 0], spine: [4, -14, 0] }], [0.15, { armR: [0.02, 1.56, 1.02], bendR: [-0.3, -0.9, 0], hipTurn: [0, -18, 0], spine: [10, 16, 0], chest: [4, 8, 0], hips: [0, -0.06, 0.05] }], [0.21, { armR: [-0.1, 1.5, 0.4] }]], out: 0.16, snap: 1 },
  // the rear hook, short, round the guard
  hook: { keys: [[0.08, { armR: [-0.46, 1.5, 0.2], hipTurn: [0, 26, 0] }], [0.17, { armR: [0.12, 1.52, 0.7], bendR: [-0.2, -1, 0.2], hipTurn: [0, -22, 0], spine: [6, 12, 0] }], [0.23, { armR: [-0.12, 1.5, 0.3] }]], out: 0.16, snap: 1 },
  // short blows driven into the body, one hand and then the other, low
  piston: { keys: [[0.06, { armL: [0.16, 1.3, 0.2], armR: [-0.16, 1.3, 0.2], spine: [10, 0, 0], hips: [0, -0.07, 0] }], [0.12, { armL: [0.05, 1.3, 0.84] }], [0.17, { armL: [0.18, 1.32, 0.3], armR: [-0.05, 1.3, 0.84] }], [0.21, { armR: [-0.18, 1.32, 0.3], armL: [0.05, 1.3, 0.86] }], [0.3, { armL: [0.18, 1.32, 0.3], armR: [-0.05, 1.3, 0.84] }], [0.38, { armR: [-0.2, 1.32, 0.3] }]], out: 0.16, snap: 1 },
  upper: { keys: [[0.1, { armR: [-0.16, 1.2, 0.3], hips: [0, -0.1, 0], spine: [14, -12, 0] }], [0.2, { armR: [-0.02, 1.85, 0.62], bendR: [-0.3, 0, -1], hips: [0, 0.03, 0.04], spine: [-8, 10, 0], head: [-8, 0, 0] }], [0.32, { armR: [-0.1, 1.6, 0.3] }]], out: 0.18, snap: 1 },
  // a round kick, the right leg (the hips and the chest turned against it)
  kick: { keys: [[0.12, { kick: 0.4, hipTurn: [0, 30, 0], spine: [-8, -10, 0], armL: [0.3, 1.45, 0.3], armR: [-0.35, 1.4, -0.1] }], [0.26, { kick: 1, hipTurn: [0, -50, -10], spine: [-14, 30, 0], chest: [0, 10, 0] }], [0.42, { kick: 0.3, hipTurn: [0, -10, 0] }]], out: 0.2, snap: 1 },
  // an axe kick, from the air: the heel up over his head and down
  axe: { keys: [[0.22, { kick: 1.25, kickHigh: 1, spine: [-18, 0, 0], armL: [0.32, 1.7, 0.1], armR: [-0.32, 1.7, 0.1] }], [0.48, { kick: 0.9, kickHigh: -0.4, spine: [20, 0, 0], armL: [0.3, 1.2, -0.1], armR: [-0.3, 1.2, -0.1] }], [0.62, { kick: 0.1, kickHigh: 0 }]], out: 0.24, snap: 1 },
  // both fists together, down
  hammer: { keys: [[0.18, { armL: [0.04, 2.02, 0.22], armR: [-0.04, 2.02, 0.22], spine: [-16, 0, 0], chest: [-6, 0, 0], head: [-6, 0, 0], hips: [0, 0.01, -0.03] }], [0.3, { armL: [0.03, 1.2, 0.8], armR: [-0.03, 1.2, 0.8], spine: [24, 0, 0], hips: [0, -0.1, 0.04] }], [0.33, { armL: [0.03, 1.19, 0.8], armR: [-0.03, 1.19, 0.8], spine: [25, 0, 0], hips: [0, -0.11, 0.04] }], [0.4, { armL: [0.05, 1.32, 0.7], armR: [-0.05, 1.32, 0.7], spine: [16, 0, 0], hips: [0, -0.07, 0.02] }], [0.5, { armL: [0.04, 1.27, 0.68], armR: [-0.04, 1.27, 0.68], spine: [12, 0, 0] }]], out: 0.3, snap: 1 },
  // the left hand at their throat, the right worked into the body, then both of them slammed down
  pin: { keys: [[0.2, { armL: [0.08, 1.56, 0.86], spine: [8, 0, 0] }], [0.42, { armL: [0.08, 1.52, 0.76], armR: [-0.05, 1.3, 0.78] }], [0.6, { armR: [-0.2, 1.32, 0.25] }], [0.78, { armR: [-0.05, 1.3, 0.8] }], [0.92, { armL: [0.1, 1.86, 0.6], armR: [-0.2, 1.8, 0.5], spine: [-10, 0, 0], hips: [0, 0.02, 0] }], [1.1, { armL: [0.08, 0.95, 1.0], armR: [-0.15, 0.95, 0.95], spine: [30, 0, 0], hips: [0, -0.16, 0.06] }], [1.3, { armL: [0.2, 1.2, 0.6], armR: [-0.2, 1.2, 0.6] }]], out: 0.25, snap: 1 },
  // Rend: two fingers raised and sent across, the smallest of gestures (he can leave even that out)
  flick: { keys: [[0.13, { armR: [-0.28, 1.68, 0.4], handR: [0, 0, -30], head: [0, -4, 0] }], [0.2, { armR: [0.12, 1.5, 0.7], handR: [0, 0, 20], hipTurn: [0, -8, 0] }], [0.3, { armR: [0, 1.48, 0.52] }]], out: 0.14, snap: 1 },
  flickQuick: { keys: [[0.05, { armR: [-0.2, 1.62, 0.5] }], [0.09, { armR: [0.1, 1.52, 0.72] }]], out: 0.14, snap: 1 },
  // the great Rend: the arm taken back across him and swept out, flat
  great: { keys: [[0.4, { armR: [0.34, 1.62, 0.12], hipTurn: [0, 34, 0], spine: [6, 18, 0], head: [0, -10, 0] }], [0.56, { armR: [-0.85, 1.52, 0.45], hipTurn: [0, -36, 0], spine: [2, -24, 0], hips: [0, -0.05, 0] }], [0.74, { armR: [-0.6, 1.4, 0.3] }]], out: 0.25, snap: 1 },
  // Sunder: the palm cocked, the lunge, the palm on them; then it splits
  sunder: { keys: [[0.2, { armR: [-0.22, 1.48, 0.06], handR: [-20, 0, 0], hipTurn: [0, 26, 0], spine: [6, -8, 0], hips: [0, -0.06, -0.04] }], [0.42, { armR: [-0.02, 1.46, 1.04], handR: [-60, 0, 0], hipTurn: [0, -16, 0], spine: [14, 14, 0], hips: [0, -0.1, 0.1] }], [0.56, { armR: [-0.02, 1.46, 1.0], handR: [-70, 0, 10] }], [0.68, { armR: [-0.12, 1.45, 0.6] }]], out: 0.24, snap: 1 },
  // Fault: down on one knee, the right palm flat on the ground
  fault: { keys: [[0.4, { hips: [0, -0.4, 0.06], spine: [32, 0, 0], armR: [-0.16, 0.9, 0.66], handR: [-80, 0, 0], armL: [0.32, 1.15, 0.2], head: [-14, 0, 0], kneel: 1 }], [0.95, { hips: [0, -0.4, 0.06], spine: [28, 0, 0], armR: [-0.16, 0.9, 0.66], kneel: 1 }]], out: 0.45, snap: 0 },
  // his sign: the right fist set into the open left palm before his chest, his head bowed over it
  sign: { keys: [[0.32, { armL: [0.04, 1.46, 0.34], handL: [-10, 0, 70], armR: [-0.03, 1.5, 0.36], handR: [10, 0, -10], head: [10, 0, 0], neck: [4, 0, 0], spine: [2, 0, 0] }]], hold: true, out: 0.3, snap: 0 },
  // the Rift: both hands drawn apart along the line of it, palms down, as if drawing it taut
  palm: { keys: [[0.18, { armL: [0.6, 1.58, 0.62], handL: [-80, 0, 0], armR: [-0.6, 1.58, 0.62], handR: [-80, 0, 0], spine: [6, 0, 0], head: [-4, 0, 0] }]], hold: true, out: 0.35, snap: 1 },
  // the Pyre: "Kindle" (fire gathered between his palms at the breastbone); "Pyre": the lance drawn out of it in the
  // right hand, taken back over the shoulder, the left arm out along the line, and thrown
  pyre: { keys: [[0.4, { armL: [0.06, 1.42, 0.3], armR: [-0.06, 1.42, 0.3], handL: [0, 0, 40], handR: [0, 0, -40], head: [8, 0, 0] }], [1.05, { armL: [0.06, 1.42, 0.3], armR: [-0.06, 1.42, 0.3] }], [1.6, { armL: [0.12, 1.64, 0.92], armR: [-0.3, 1.86, -0.26], hipTurn: [0, 34, 0], spine: [-6, -12, 0], head: [0, -20, 0] }], [2.45, { armL: [0.12, 1.64, 0.9], armR: [-0.32, 1.9, -0.3] }], [2.55, { armR: [-0.04, 1.66, 1.0], armL: [0.3, 1.3, 0.2], hipTurn: [0, -26, 0], spine: [14, 14, 0] }], [2.7, { armR: [0.1, 1.22, 0.7] }]], out: 0.4, snap: 0 },
  pyreQuick: { keys: [[0.3, { armL: [0.06, 1.42, 0.3], armR: [-0.06, 1.42, 0.3] }], [0.6, { armL: [0.06, 1.42, 0.3], armR: [-0.06, 1.42, 0.3] }], [1.0, { armL: [0.12, 1.64, 0.92], armR: [-0.3, 1.86, -0.26], hipTurn: [0, 34, 0], head: [0, -20, 0] }], [1.4, { armR: [-0.32, 1.9, -0.3] }], [1.45, { armR: [-0.04, 1.66, 1.0], armL: [0.3, 1.3, 0.2], hipTurn: [0, -26, 0] }], [1.6, { armR: [0.1, 1.22, 0.7] }]], out: 0.35, snap: 0 },
  // a blow that goes through a ward: both fists raised high and held there, then brought down together
  guardBreak: { keys: [[0.45, { armL: [0.07, 2.08, 0.12], armR: [-0.07, 2.08, 0.12], spine: [-14, 0, 0], head: [-8, 0, 0], hips: [0, 0.02, -0.03] }], [0.7, { armL: [0.07, 2.12, 0.08], armR: [-0.07, 2.12, 0.08] }], [0.8, { armL: [0.04, 1.12, 0.95], armR: [-0.04, 1.12, 0.95], spine: [30, 0, 0], hips: [0, -0.14, 0.08] }], [1.0, { armL: [0.06, 1.15, 0.85], armR: [-0.06, 1.15, 0.85] }]], out: 0.3, snap: 1 },
  // the Ember Step's cut: the blade-hand taken back across him, and swept out flat as he arrives
  blink: { keys: [[0.12, { armR: [0.32, 1.62, 0.16], handR: [0, 0, 30], hipTurn: [0, 30, 0], spine: [6, 16, 0], head: [0, -8, 0], hips: [0, -0.06, 0] }], [0.42, { armR: [-0.88, 1.5, 0.5], handR: [0, 0, -20], hipTurn: [0, -38, 0], spine: [4, -26, 0], hips: [0, -0.08, 0.06] }], [0.6, { armR: [-0.6, 1.42, 0.35] }]], out: 0.22, snap: 1 },
  blinkLate: { keys: [[0.14, { armR: [0.32, 1.62, 0.16], handR: [0, 0, 30], hipTurn: [0, 30, 0], spine: [6, 16, 0], head: [0, -8, 0], hips: [0, -0.08, 0] }], [0.7, { armR: [0.36, 1.66, 0.08], hipTurn: [0, 36, 0], spine: [8, 20, 0], hips: [0, -0.1, -0.02] }], [0.82, { armR: [-0.88, 1.5, 0.5], handR: [0, 0, -20], hipTurn: [0, -38, 0], spine: [4, -26, 0], hips: [0, -0.08, 0.06] }], [1.0, { armR: [-0.6, 1.42, 0.35] }]], out: 0.22, snap: 1 },
  // the blades called: both palms turned up and raised, as if lifting them out of the air
  summon: { keys: [[0.25, { armL: [0.36, 1.3, 0.36], armR: [-0.36, 1.3, 0.36], handL: [-60, 0, 30], handR: [-60, 0, -30], head: [4, 0, 0] }], [0.5, { armL: [0.42, 1.92, 0.22], armR: [-0.42, 1.92, 0.22], head: [-10, 0, 0], spine: [-6, 0, 0] }], [0.7, { armL: [0.4, 1.86, 0.2], armR: [-0.4, 1.86, 0.2] }]], out: 0.35, snap: 0 },
  // fractures laid: the right hand raised, and snapped down and out at the ground where they will be
  snap: { keys: [[0.22, { armR: [-0.2, 1.74, 0.42], handR: [20, 0, -20], head: [-4, 0, 0], hipTurn: [0, 14, 0] }], [0.38, { armR: [-0.08, 1.24, 0.74], handR: [-50, 0, 0], spine: [12, -6, 0], hipTurn: [0, -10, 0] }], [0.5, { armR: [-0.12, 1.3, 0.66] }]], out: 0.25, snap: 1 },
  // the shock wall: both fists raised and brought down on the ground before him
  slam: { keys: [[0.25, { armL: [0.1, 2.0, 0.22], armR: [-0.1, 2.0, 0.22], spine: [-10, 0, 0] }], [0.42, { armL: [0.16, 0.95, 0.62], armR: [-0.16, 0.95, 0.62], spine: [34, 0, 0], hips: [0, -0.36, 0.06], kneel: 0.7 }], [0.62, { armL: [0.18, 1.0, 0.58], armR: [-0.18, 1.0, 0.58], kneel: 0.6 }]], out: 0.35, snap: 1 },
  // the shards: both hands thrust out at them, one after the other, again and again
  barrage: { keys: [[0.3, { armL: [0.22, 1.5, 0.2], armR: [-0.22, 1.5, 0.2], hipTurn: [0, 12, 0], spine: [4, 0, 0] }], [0.5, { armL: [0.12, 1.56, 0.86], armR: [-0.22, 1.5, 0.3] }], [0.57, { armR: [-0.12, 1.56, 0.86], armL: [0.22, 1.5, 0.3] }], [0.64, { armL: [0.12, 1.56, 0.86], armR: [-0.22, 1.5, 0.3] }], [0.71, { armR: [-0.12, 1.56, 0.86], armL: [0.22, 1.5, 0.3] }], [0.78, { armL: [0.12, 1.56, 0.86], armR: [-0.22, 1.5, 0.3] }], [0.85, { armR: [-0.12, 1.56, 0.86], armL: [0.22, 1.5, 0.3] }], [1.0, { armL: [0.14, 1.52, 0.7], armR: [-0.14, 1.52, 0.7] }]], out: 0.3, snap: 1 },
  // Skyfall: going up, the knees drawn up and the arms thrown back
  plungeRise: { keys: [[0.25, { armL: [0.38, 1.3, -0.28], armR: [-0.38, 1.3, -0.28], spine: [-12, 0, 0], head: [-14, 0, 0], kick: 0.4 }]], hold: true, out: 0.2, snap: 0 },
  // coming down: both fists overhead, and down
  dive: { keys: [[0.1, { armL: [0.08, 2.02, 0.32], armR: [-0.08, 2.02, 0.32], spine: [20, 0, 0], head: [16, 0, 0] }], [0.3, { armL: [0.05, 1.25, 0.82], armR: [-0.05, 1.25, 0.82], spine: [30, 0, 0] }]], hold: true, out: 0.2, snap: 1 },
  // landed: down on a knee, a fist on the ground, slow to rise
  land: { keys: [[0.12, { hips: [0, -0.44, 0.06], spine: [34, 0, 0], head: [-10, 0, 0], armR: [-0.16, 0.9, 0.66], armL: [0.32, 1.12, 0.2], kneel: 1 }]], hold: true, out: 0.45, snap: 1 },
  // the Talon: up after them, a rising blow
  talon: { keys: [[0.2, { armR: [-0.2, 1.2, 0.3], hips: [0, -0.1, 0], spine: [14, -10, 0], kick: 0.6 }], [0.42, { armR: [-0.04, 2.02, 0.62], spine: [-12, 10, 0], head: [-14, 0, 0], kick: 0.2 }], [0.6, { armR: [-0.1, 1.8, 0.4] }]], out: 0.25, snap: 1 },
  // from one way of fighting to the next: his arms thrown wide and up, his head back
  ascend: { keys: [[0.5, { armL: [0.6, 1.5, 0.2], armR: [-0.6, 1.5, 0.2], spine: [8, 0, 0], head: [14, 0, 0], hips: [0, -0.1, 0] }], [1.15, { armL: [0.78, 1.95, 0.12], armR: [-0.78, 1.95, 0.12], spine: [-14, 0, 0], head: [-22, 0, 0], neck: [-8, 0, 0], hips: [0, 0.02, 0] }]], hold: true, out: 0.4, snap: 1 },
  // a fire bolt batted aside with the back of the left hand
  deflect: { keys: [[0.06, { armL: [0.36, 1.55, 0.5], hipTurn: [0, -14, 0] }], [0.12, { armL: [-0.28, 1.62, 0.62], handL: [0, 0, -50], hipTurn: [0, 18, 0], spine: [0, 10, 0] }], [0.24, { armL: [-0.1, 1.55, 0.45] }]], out: 0.18, snap: 1 },
  // a heavy blow of his turned aside: the arm thrown back, the body after it, open
  recoil: { keys: [[0.1, { armR: [-0.55, 1.75, -0.32], armL: [0.45, 1.5, -0.1], spine: [-22, 8, 0], head: [-18, 0, 0], hips: [0, -0.05, -0.08] }], [0.6, { armR: [-0.45, 1.5, -0.15], spine: [-10, 4, 0], head: [-6, 0, 0] }]], out: 0.3, snap: 1 },
  // broken: down on a knee, a hand on the ground holding him up, his head down
  broken: { keys: [[0.25, { hips: [0, -0.46, 0.04], spine: [36, 0, 6], head: [26, 0, 0], neck: [8, 0, 0], kneel: 1, armL: [0.2, 0.92, 0.56], armR: [-0.36, 1.05, 0.12] }]], hold: true, out: 0.6, snap: 1 },
  // (feel/motion2) broken, under the feel director: cut to on the break's own frame (st.cut), the reaction of a man whose
  // footing has been taken out of the world: wrenched back and round, head thrown, arms flung open, a knee giving;
  // held (his clock all but stopped, drawn on threes), then dropped onto the knee of `broken`
  brokenFeel: { keys: [[0.001, { hips: [0, -0.2, -0.12], hipTurn: [0, 22, 0], spine: [-30, 18, -12], chest: [-10, 8, 0], neck: [-12, 0, 0], head: [-30, -16, 14], armL: [0.82, 1.62, -0.3], armR: [-0.7, 0.95, -0.45], handL: [0, 0, 60], handR: [0, 0, -50], kneel: 0.45 }], [0.09, { hips: [0, -0.2, -0.12], hipTurn: [0, 22, 0], spine: [-30, 18, -12], chest: [-10, 8, 0], neck: [-12, 0, 0], head: [-30, -16, 14], armL: [0.82, 1.62, -0.3], armR: [-0.7, 0.95, -0.45], handL: [0, 0, 60], handR: [0, 0, -50], kneel: 0.45 }], [0.2, { hips: [0, -0.46, 0.04], hipTurn: [0, 0, 0], spine: [36, 0, 6], chest: [0, 0, 0], head: [26, 0, 0], neck: [8, 0, 0], kneel: 1, armL: [0.2, 0.92, 0.56], armR: [-0.36, 1.05, 0.12], handL: [0, 0, 0], handR: [0, 0, 0] }]], hold: true, out: 0.6, snap: 1 },
  // overrun (Unlimited Void): his head thrown back, his arms gone slack and a little raised, everything stopped in him
  overrun: { keys: [[0.2, { head: [-30, 0, 4], neck: [-12, 0, 0], spine: [-9, 0, 0], armL: [0.44, 1.12, 0.26], armR: [-0.42, 1.16, 0.2], handL: [0, 0, 30], handR: [0, 0, -30], hips: [0, -0.03, 0] }]], hold: true, out: 0.6, snap: 0 },
  // reeling after it: swaying, his head lolling, his arms low
  reel: { keys: [[0.3, { spine: [6, 0, 9], head: [14, 4, -16], neck: [6, 0, -6], armL: [0.36, 1.0, 0.18], armR: [-0.34, 1.02, 0.22], hips: [0, -0.06, 0] }], [1.0, { spine: [4, 0, -7], head: [10, -4, 12] }], [1.8, { spine: [6, 0, 6], head: [14, 4, -10] }]], hold: true, out: 0.5, snap: 0 },
  // a block: forearms crossed before his face
  guard: { keys: [[0.08, { armL: [-0.05, 1.66, 0.36], armR: [0.05, 1.62, 0.38], spine: [8, 0, 0], hips: [0, -0.08, -0.04], head: [10, 0, 0] }]], hold: true, out: 0.18, snap: 1 },
  // the Null Veil and the Ember Ward: both hands up and open before him, fingers spread
  ward: { keys: [[0.2, { armL: [0.22, 1.62, 0.42], handL: [0, 0, 80], armR: [-0.22, 1.62, 0.42], handR: [0, 0, -80], head: [4, 0, 0] }]], hold: true, out: 0.3, snap: 0 },
  // his Mending: still, his head down a little, his hands open at his sides, the hurt closing
  heal: { keys: [[0.3, { spine: [4, 0, 0], head: [12, 0, 0], neck: [6, 0, 0], armL: [0.34, 1.02, 0.12], armR: [-0.34, 1.02, 0.12], handL: [0, 0, 30], handR: [0, 0, -30] }]], hold: true, out: 0.35, snap: 0 },
  // come on: the right hand turned up, two fingers curled at them; chin up
  taunt: { keys: [[0.35, { armR: [-0.3, 1.32, 0.48], handR: [-60, 0, -80], head: [-8, 6, 4], neck: [-6, 0, 0] }], [0.9, { armR: [-0.29, 1.34, 0.5], handR: [-40, 0, -60] }], [1.2, { armR: [-0.3, 1.32, 0.48], handR: [-60, 0, -80] }]], hold: true, out: 0.4, snap: 0 },
  // looking at something new: still, his head a little on one side
  observe: { keys: [[0.25, { head: [4, 6, 10], neck: [2, 0, 4], spine: [-3, 0, 0] }]], hold: true, out: 0.3, snap: 0 },
  // a laugh: chin back; the shoulders, a little
  laugh: { keys: [[0.2, { head: [-18, 0, 0], neck: [-8, 0, 0], spine: [-6, 0, 0], laugh: 1 }]], hold: true, out: 0.4, snap: 0 },
  stagger: { keys: [[0.12, { spine: [-18, 10, 6], head: [-16, 0, 8], hips: [0, -0.05, -0.08] }], [0.45, { spine: [-6, 4, 0], hips: [0, -0.04, -0.03] }]], out: 0.3, snap: 1 },
  knock: { keys: [[0.2, { spine: [-30, 0, 0], head: [-20, 0, 0], hips: [0, -0.2, -0.15] }], [0.9, { hips: [0, -0.45, 0], spine: [30, 0, 0], kneel: 1, armR: [-0.15, 0.92, 0.6] }]], out: 0.45, snap: 1 },
  // made out of the ash: down on one knee in the middle of it, a fist on the ground, the head bowed to the knee
  emerge: { keys: [[0.05, { hips: [0, -0.47, 0.05], spine: [38, 4, 4], head: [30, -6, 0], neck: [10, 0, 0], kneel: 1, armR: [-0.17, 0.86, 0.64], handR: [-70, 0, 0], armL: [0.34, 1.08, 0.24], handL: [0, 0, 20] }]], hold: true, out: 0.3, snap: 0 },
  // lit, he rises: the weight comes up through the legs first, the head last and slowly, the arms left hanging open from
  // the shoulders, palms forward (nothing in them; he has no need); then the chin comes up and he looks at whoever is there
  rise: { keys: [
    [0.0, { hips: [0, -0.47, 0.05], spine: [38, 4, 4], head: [30, -6, 0], neck: [10, 0, 0], kneel: 1, armR: [-0.17, 0.86, 0.64], armL: [0.34, 1.08, 0.24] }],
    [0.55, { hips: [0, -0.3, 0.02], spine: [30, 2, 2], head: [34, -4, 0], kneel: 0.6, armR: [-0.3, 1.0, 0.36], armL: [0.32, 1.02, 0.22] }],
    [1.35, { hips: [0, -0.02, 0], spine: [10, 0, 0], head: [30, 0, 0], neck: [8, 0, 0], kneel: 0, armL: [0.38, 1.0, 0.1], armR: [-0.38, 1.0, 0.1], handL: [0, 0, 25], handR: [0, 0, -25] }],
    [2.1, { spine: [-3, 0, 0], chest: [-5, 0, 0], head: [-9, 0, 0], neck: [-4, 0, 0], armL: [0.42, 1.02, 0.08], armR: [-0.42, 1.02, 0.08], handL: [-20, 0, 35], handR: [-20, 0, -35] }],
    [2.6, { spine: [-3, 0, 0], chest: [-5, 0, 0], head: [-7, 0, 0], neck: [-3, 0, 0] }],
  ], hold: true, out: 0.6, snap: 0 },
  // (feat/presence) the burst. Gathered: lower, the weight forward, the chin down and the eyes up at them, held; then
  // the ground crossed low and long, the arms swept back behind him; arrived: brought up short over a deep front knee,
  // the body thrown back against it, and up
  surge: { keys: [
    [0.16, { hips: [0, -0.16, -0.04], spine: [20, 0, 0], chest: [4, 0, 0], head: [-15, 0, 0], neck: [-4, 0, 0] }],
    [0.22, { hips: [0, -0.15, -0.02], spine: [20, 0, 0], head: [-14, 0, 0] }],
    [0.36, { hips: [0, -0.12, 0.06], spine: [38, 0, 0], chest: [6, 0, 0], head: [-32, 0, 0], armL: [0.3, 1.28, -0.28], armR: [-0.3, 1.28, -0.28], bendL: [0.3, 0.3, -1], bendR: [-0.3, 0.3, -1] }],
    [0.56, { hips: [0, -0.12, 0.06], spine: [36, 0, 0], head: [-30, 0, 0], armL: [0.3, 1.3, -0.3], armR: [-0.3, 1.3, -0.3] }],
    [0.66, { hips: [0, -0.26, -0.04], spine: [-6, 0, 0], chest: [-3, 0, 0], head: [-2, 0, 0], armL: [0.32, 1.4, 0.3], armR: [-0.3, 1.45, 0.2] }],
    [0.8, { hips: [0, -0.12, 0], spine: [3, 0, 0] }],
  ], out: 0.3, snap: 1 },
  kneel: { keys: [[0.9, { hips: [0, -0.42, 0.04], spine: [26, 0, 0], head: [20, 0, 0], kneel: 1, armR: [-0.15, 0.92, 0.62], armL: [0.32, 1.1, 0.2] }]], hold: true, out: 0.5, snap: 0 },
};
// (feat/presence) heavy blows: the wind-up reached sooner and HELD, still, before the blow goes (a heavy release reads
// from a held key pose: the Crownless study, rule 5); when each lands is unchanged
for (const [name, i, at, holdTo] of [['hammer', 0, 0.13, 0.235], ['axe', 0, 0.18, 0.4], ['upper', 0, 0.08, 0.15], ['kick', 0, 0.1, 0.2], ['great', 0, 0.3, 0.44]]) {
  const mv = MOVES[name], k = mv.keys[i];
  mv.keys.splice(i, 1, [at, k[1]], [holdTo, { ...k[1] }]);
}
// after a string: he stands and regards them, the weight let down into the legs and then drawn up again (rule 8)
MOVES.regard = { keys: [[0.2, { hips: [0, -0.075, -0.02], spine: [9, 0, 0], head: [-6, 0, 0] }], [0.75, { hips: [0, -0.02, 0], spine: [1, 0, 0], head: [-1, 0, 0] }]], out: 0.5, snap: 0 };
// a blow from a heavy body has a step in it: the lead foot goes in during the wind-up and is down as the blow lands
// (the audit: his blows were arms alone, the feet never moving). [move, step at the key before the blow, how far]
for (const [name, k] of [['jab', 0.45], ['cross', 0.8], ['hook', 0.6], ['upper', 0.7], ['hammer', 1], ['guardBreak', 1], ['sunder', 0.9]]) {
  const mv = MOVES[name], hits = TIMING[name]?.hit ?? [];
  // (the key just before the first blow lands, in the move's own unstretched time)
  const f = STRETCH[name] ?? 1, hitAt = (hits[0] ?? 0.3) / f;
  let pre = mv.keys.filter(([t]) => t < hitAt - 0.01).pop() ?? mv.keys[0];
  pre[1].stepIn = k;
  const after = mv.keys.find(([t]) => t >= hitAt - 0.01); if (after) after[1].stepIn = k;
}
for (const [name, f] of Object.entries(STRETCH)) if (MOVES[name]) MOVES[name].keys = MOVES[name].keys.map(([t, p]) => [t * f, p]);
/** How long one of his moves lasts (s). */
export function durationOf(kind) { return TIMING[kind]?.dur ?? (MOVES[kind]?.hold ? Infinity : 0.5); }

/** How each stretch between keys is drawn: into the key a blow lands on, accelerating (the hold before it is read as a
 * hold, and the hand is at speed when it arrives); out of it, at speed and slowing (the follow-through); else eased. */
// (gathering speed into the key, but at most 1.6 times its mean speed there: a blow that arrives fast, not a teleport)
const easeIn = (u) => Math.pow(clamp(u, 0, 1), 1.6);
const easeOut = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 1.6);
for (const [name, mv] of Object.entries(MOVES)) {
  const hits = TIMING[name]?.hit ?? [];
  mv.curve = mv.keys.map(([t]) => (hits.some((h) => Math.abs(h - t) < 0.05) ? 'in' : null));
}
/** The target for a part, at time t of a move, over the base pose. */
function sampleChannel(move, ch, t, base) {
  const keys = move.keys;
  let prevT = 0, prev = null, prevI = -1;
  for (let i = 0; i < keys.length; i++) {
    const [kt, kp] = keys[i];
    if (kp[ch] === undefined) continue;
    const v = kp[ch];
    if (t <= kt) {
      const from = prev ?? base, u = (t - prevT) / Math.max(kt - prevT, 1e-3);
      const c = move.curve?.[i] === 'in' ? easeIn(u) : prevI >= 0 && move.curve?.[prevI] === 'in' ? easeOut(u) : ease(u);
      return Array.isArray(v) ? lerpA(from, v, c) : (from ?? 0) + (v - (from ?? 0)) * c;
    }
    prevT = kt; prev = v; prevI = i;
  }
  if (prev === null) return base;
  // held; or gone back to the stance over `out` once the last key is past (unless held for as long as it lasts)
  const lastT = keys[keys.length - 1][0];
  if (move.hold) return prev;
  const u = (t - Math.max(prevT, lastT)) / Math.max(move.out ?? 0.2, 1e-3);
  return Array.isArray(prev) ? lerpA(prev, base, ease(u)) : prev + ((base ?? 0) - prev) * ease(u);
}

// ------------------------------------------------------------------------------------------------ the animator
// (feat/presence) Each part IS its keyed curve, sampled on the move's own clock: nothing chases its target on a spring
// any more (a spring follows even a good curve late, and overshoots it: the wobble of something light on a stick).
// When one move gives way to another, or is cut short, the difference between where each part was and where the new
// move has it is let go of on a critically damped curve (inertialization): nothing jumps, nothing overshoots.
// Weight comes from below: the feet planted in the world and stepping one at a time (gait.js), the pelvis let down onto
// them, the body leaning into how it is speeding or slowing, the weight shifting from foot to foot when he stands; and
// the head looks in holds and decisive turns, not a smooth swivel.
const GAIT = {
  // (a heavy man's walk: long steps, few of them; slow when he is bored, quicker when he means it)
  // (steps no longer than his legs allow without folding: at most 0.95 m; faster than that is more steps, not longer ones)
  cadence: (v) => clamp(v / Math.min(0.82, 0.5 + 0.2 * v), 1.25, 3.0),
  duty: (v) => clamp(0.64 - 0.035 * v, 0.53, 0.64),
  lift: (v) => 0.05 + 0.02 * Math.min(v, 3),
};
const ARMS = new Set(['armL', 'armR', 'bendL', 'bendR', 'handL', 'handR']);
const XT = ['kick', 'kickHigh', 'kneel', 'laugh', 'stepIn'];
const W = (k) => (ARMS.has(k) ? 26 : k === 'head' || k === 'neck' ? 20 : XT.includes(k) ? 18 : 15);

export function createAnimator() {
  const ALL = [...CHANNELS, ...XT];
  const shown = {}, vel = {}, off = {}, offV = {}, lastTgt = {};
  const zero = () => [0, 0, 0];
  const reset = () => {
    for (const k of ALL) {
      const v = k in STAND ? STAND[k] : 0, a = Array.isArray(v) ? v.slice() : [v];
      shown[k] = a; vel[k] = a.map(() => 0); off[k] = a.map(() => 0); offV[k] = a.map(() => 0); lastTgt[k] = a.slice();
    }
  };
  reset();
  const gait = createGait({ S: SCALE, hipY: REST.LUpLeg.y - REST.LFoot.y, hipX: REST.LUpLeg.x, ankle: REST.LFoot.y, leg: LIMB.thigh + LIMB.shin, ...GAIT });
  let breath = 0, breathP = 0, fight = 0, lastKey = '-', lastT = 0, lastDt = 1 / 60;
  // the look: held, then turned to all at once
  const lookGoal = [0, 0], lookCur = [0, 0], lookV = [0, 0];
  let lookHeld = 0;
  // standing: the weight shifted, now and then, from one foot to the other
  let shiftAt = 3 + Math.random() * 3, shiftGoal = 0, shift = 0, shiftV = 0;
  // struck: a short additive, not a target the body chases
  let hitAge = 9, hitK = 0;
  const hitDir = [0, 0];
  let swayWas = 0;
  const legs = [{ at: { x: 0, y: 0, z: 0 }, bend: zero(), pitch: 0, yaw: 0 }, { at: { x: 0, y: 0, z: 0 }, bend: zero(), pitch: 0, yaw: 0 }];
  const crit = (x, v, w, h) => { const j = v + w * x, e = Math.exp(-w * h); return [(x + j * h) * e, (v - w * j * h) * e]; };

  /**
   * state: { at (Vector3 feet), yaw, yawV (rad/s), rootY, speed (m/s), vx, vz (m/s, what he really moved), acc: [fwd, side]
   *          (m/s²), run (0..1), move: { kind, t, side } | null, fight (0 stance … 1 fighting), look: [pitch, yaw] (deg),
   *          lift (m, in the air), flip (0..1), dash (0..1 through a burst, or null), hit: { k, dir: [x, z] } | null,
   *          limp (0..1), cut, ground(x, z), scale (m per unit), mood }
   * Returns the pose for body.pose(), with `steps` (feet set down this frame) and `reach`.
   */
  function update(dt, st) {
    dt = Math.min(dt, 1 / 20);
    if (st.move?.kind === 'frozen') dt = 0;
    breath += dt;
    fight += ((st.fight ?? 0) - fight) * Math.min(1, dt * 2.2);
    const S = SCALE, fk = ease(fight);
    // ---- the stance, between his hands behind his back and the fighting stance
    const base = {};
    for (const k of CHANNELS) base[k] = Array.isArray(STAND[k]) ? lerpA(STAND[k], FIGHT[k], fk) : STAND[k] + (FIGHT[k] - STAND[k]) * fk;
    // (what the fight has done to him: in his last way of fighting, lower and over his knees, the head carried forward,
    // the breath heaving; it is in the body before it is in anything he does)
    const late = clamp((st.phase ?? 1) - 2, 0, 1) * fk;
    if (late > 0) { base.hips = [base.hips[0], base.hips[1] - 0.04 * late, base.hips[2] + 0.01 * late]; base.spine = [base.spine[0] + 8 * late, base.spine[1], base.spine[2]]; base.neck = [base.neck[0] - 5 * late, base.neck[1], base.neck[2]]; }
    const sp = st.speed ?? 0, walk = clamp(sp / 1.6, 0, 1);
    // walking: a little forward into it; the chest turned against the leg that swings (from the feet, not a clock)
    const swing = clamp(swayWas / 0.035, -1, 1);
    if (walk > 0.01 && !st.move) {
      // (he walks upright, even in earnest: the fighting crouch and the raised guard are for standing his ground; going,
      // the hands come down, loose and ready, the chest up)
      const wk = ease(walk) * fk;
      base.hips = [base.hips[0], base.hips[1] + (STAND.hips[1] - FIGHT.hips[1]) * wk, base.hips[2]];
      base.spine = lerpA(base.spine, [2, -4, 0], wk * 0.7); base.chest = lerpA(base.chest, [0, -2, 0], wk * 0.7);
      base.hipTurn = lerpA(base.hipTurn, [0, 8, 0], wk * 0.7);
      base.armL = lerpA(base.armL, [0.3, 1.12, 0.16], wk); base.armR = lerpA(base.armR, [-0.3, 1.12, 0.14], wk);
      base.bendL = lerpA(base.bendL, [0.4, -0.2, -1], wk); base.bendR = lerpA(base.bendR, [-0.4, -0.2, -1], wk);
    }
    if (walk > 0.01) {
      base.spine = [base.spine[0] + 7 * walk, base.spine[1], base.spine[2]];
      base.head = [base.head[0] - 4 * walk, base.head[1], base.head[2]];
      base.chest = [base.chest[0], base.chest[1] - 8 * swing * walk, base.chest[2]];
      base.hipTurn = [base.hipTurn[0], base.hipTurn[1] + 4 * swing * walk, base.hipTurn[2]];
      // (in the fighting stance the arms go a little with it; his hands behind his back stay there)
      if (fk > 0.3) { base.armL = [base.armL[0], base.armL[1], base.armL[2] - 0.15 * swing * walk * fk]; base.armR = [base.armR[0], base.armR[1], base.armR[2] + 0.13 * swing * walk * fk]; }
    }
    // leaning into it: forward as he speeds up, back as he brakes, into a turn (degrees for m/s², bounded)
    const acc = st.acc ?? [0, 0];
    base.spine = [base.spine[0] + clamp(acc[0] * 1.6, -7, 10), base.spine[1], base.spine[2] + clamp(-acc[1] * 1.2, -6, 6)];
    // breathing: slow and deep when he is at his ease, quicker in the fight
    breathP += dt * (1.05 + 0.6 * fk + 1.1 * late);
    const br = Math.sin(breathP) * (1 - 0.6 * walk) * (1 + 1.6 * late);
    base.chest = [base.chest[0] - (2.4 - 0.8 * fk) * br, base.chest[1], base.chest[2]];
    if (late > 0) base.upper = [base.upper[0], base.upper[1], base.upper[2]]; // (the shoulders with it: below)
    base.upper = [base.upper[0] - 1.4 * br, base.upper[1], base.upper[2]];
    base.armL = [base.armL[0], base.armL[1] + 0.006 * br, base.armL[2]]; base.armR = [base.armR[0], base.armR[1] + 0.006 * br, base.armR[2]];
    // standing at his ease: the weight goes over to one foot, stays, and comes back
    shiftAt -= dt;
    if (sp > 0.25 || st.move) { shiftGoal = 0; shiftAt = Math.max(shiftAt, 2.5); }
    else if (shiftAt <= 0) { shiftGoal = shiftGoal !== 0 ? 0 : (Math.random() < 0.5 ? -1 : 1) * 0.7 * (1 - 0.8 * fk); shiftAt = 5 + Math.random() * 5; }
    [shift, shiftV] = ((x, v) => { const r = crit(x - shiftGoal, v, 2.6, dt); return [r[0] + shiftGoal, r[1]]; })(shift, shiftV);
    base.hips = [base.hips[0] + 0.028 * shift, base.hips[1] - 0.008 * Math.abs(shift), base.hips[2]];
    base.hipTurn = [base.hipTurn[0], base.hipTurn[1] + 3 * shift, base.hipTurn[2] - 3 * shift];
    base.spine = [base.spine[0], base.spine[1], base.spine[2] + 2.2 * shift];
    base.head = [base.head[0], base.head[1], base.head[2] + 1.4 * shift];
    // the look: held on a place until what he watches has gone far enough from it, then turned to it at once
    if (st.look) {
      lookHeld += dt;
      const err = Math.max(Math.abs(st.look[0] - lookGoal[0]), Math.abs(st.look[1] - lookGoal[1]));
      if (err > (st.move ? 2.5 : 6) || (lookHeld > 1.3 && err > 1.2)) { lookGoal[0] = st.look[0]; lookGoal[1] = st.look[1]; lookHeld = 0; }
    } else { lookGoal[0] = 0; lookGoal[1] = 0; }
    for (let i = 0; i < 2; i++) { const r = crit(lookCur[i] - lookGoal[i], lookV[i], 17, dt); lookCur[i] = r[0] + lookGoal[i]; lookV[i] = r[1]; }
    base.neck = [base.neck[0] + lookCur[0] * 0.35, base.neck[1] + lookCur[1] * 0.4, base.neck[2]];
    base.head = [base.head[0] + lookCur[0] * 0.5, base.head[1] + lookCur[1] * 0.5, base.head[2]];
    // caught out (a blow of his slipped at the last instant): the breath taken in sharp, the head drawn back, the weight
    // off the front foot; and the look goes to where they went at once
    const sk = clamp(st.surprise ?? 0, 0, 1), skE = sk * sk * (3 - 2 * sk);
    if (skE > 0.01) {
      base.chest = [base.chest[0] - 5 * skE, base.chest[1], base.chest[2]]; base.upper = [base.upper[0] - 3 * skE, base.upper[1], base.upper[2]];
      base.head = [base.head[0] - 7 * skE, base.head[1], base.head[2]]; base.neck = [base.neck[0] - 3 * skE, base.neck[1], base.neck[2]];
      base.hips = [base.hips[0], base.hips[1], base.hips[2] - 0.03 * skE];
      if (sk > 0.9 && st.look) { lookGoal[0] = st.look[0]; lookGoal[1] = st.look[1]; lookHeld = 0; }
    }
    // a limp: the hurt side carried
    if (st.limp > 0) base.spine = [base.spine[0] + 6 * st.limp, base.spine[1], base.spine[2] + 7 * st.limp * Math.abs(swing)];

    // ---- the move, over that: its keyed curves, exactly
    const m = st.move, mv = m ? MOVES[m.kind] : null;
    const tgt = {};
    if (mv) {
      const src = m.side < 0 ? { ...mv, keys: mv.keys.map(([t, p]) => [t, mirror(p)]) } : mv;
      for (const k of CHANNELS) tgt[k] = sampleChannel(src, k, m.t, base[k]);
      for (const k of XT) tgt[k] = [sampleChannel(src, k, m.t, 0) ?? 0];
    } else { for (const k of CHANNELS) tgt[k] = base[k]; for (const k of XT) tgt[k] = [0]; }
    // ---- one move giving way to another (or begun again, or cut short): inertialized, from where he was
    const key = m ? `${m.kind}:${m.side ?? 1}` : '-';
    const restarted = m && m.t + 1e-4 < lastT && key === lastKey;
    if (key !== lastKey || restarted) {
      for (const k of ALL) {
        const t = tgt[k], s = shown[k];
        for (let i = 0; i < t.length; i++) {
          off[k][i] = s[i] - t[i];
          const tv = lastDt > 0 ? (t[i] - lastTgt[k][i]) / lastDt : 0;
          // (the incoming motion's own speed is not counted twice; a big difference is not thrown on as a fling)
          offV[k][i] = clamp(vel[k][i] - tv, -Math.abs(off[k][i]) * 30 - 1, Math.abs(off[k][i]) * 30 + 1);
        }
      }
    }
    lastKey = key; lastT = m?.t ?? 0;
    if (st.cut && mv) for (const k of ALL) { off[k].fill(0); offV[k].fill(0); }
    for (const k of ALL) {
      const t = tgt[k], s = shown[k], w = W(k);
      for (let i = 0; i < t.length; i++) {
        if (dt > 0) { const r = crit(off[k][i], offV[k][i], w, dt); off[k][i] = r[0]; offV[k][i] = r[1]; }
        const v = t[i] + off[k][i];
        vel[k][i] = dt > 0 ? (v - s[i]) / dt : 0; s[i] = v;
        lastTgt[k][i] = t[i];
      }
    }
    if (dt > 0) lastDt = dt;
    const now = {}; for (const k of CHANNELS) now[k] = shown[k].slice();
    const extra = { kick: shown.kick[0], kickHigh: shown.kickHigh[0], kneel: shown.kneel[0], laugh: shown.laugh[0], stepIn: shown.stepIn[0] };
    // ---- struck: thrown off from the blow quickly, and back slower (over what he is doing, not instead of it)
    if (st.hit) { hitK = clamp(st.hit.k, 0, 1) * (mv?.snap ? 0.55 : 1); hitAge = 0; hitDir[0] = st.hit.dir[0]; hitDir[1] = st.hit.dir[1]; }
    hitAge += dt;
    const hu = hitAge / 0.42, he = hu >= 1 ? 0 : hu < 0.08 ? (hu / 0.08) ** 2 : 1 - ease((hu - 0.08) / 0.92), hk = hitK * he;
    if (hk > 0) {
      now.spine = [now.spine[0] - 13 * hk * hitDir[1], now.spine[1], now.spine[2] + 9 * hk * hitDir[0]];
      now.chest = [now.chest[0] - 5 * hk * hitDir[1], now.chest[1] + 6 * hk * hitDir[0], now.chest[2]];
      // (the head a beat behind the chest, and further)
      const hd = hitAge < 0.05 ? 0.4 : 1;
      now.head = [now.head[0] - 15 * hk * hd * hitDir[1], now.head[1] + 9 * hk * hd * hitDir[0], now.head[2]];
      now.hips = [now.hips[0] - 0.04 * hk * hitDir[0], now.hips[1] - 0.025 * hk, now.hips[2] - 0.04 * hk * hitDir[1]];
    }

    // ---- the feet
    const crouch = clamp(-now.hips[1] - 0.03, 0, 0.5), kn = clamp(extra.kneel, 0, 1);
    const airborne = st.lift > 0.15, dashing = st.dash != null && !airborne;
    const kicking = extra.kick > 0.01, kickFoot = m?.side < 0 ? 0 : 1;
    const g = gait.update(dt, {
      x: st.at.x, z: st.at.z, yaw: st.yaw, yawV: st.yawV ?? 0, vx: st.vx ?? 0, vz: st.vz ?? 0, ground: st.ground,
      // (a blow with his weight in it: the lead foot driven in under it, the back foot pushing; stepIn from the move's keys)
      stance: { width: 0.15 + 0.06 * (1 - walk) + 0.06 * crouch, fore: [(0.08 * (1 - fk) + 0.1 * fk) * (1 - walk) + 0.2 * kn + 0.26 * clamp(extra.stepIn, 0, 1.2), (-0.09 * (1 - fk) - 0.12 * fk) * (1 - walk) - 0.27 * kn + 0.08 * clamp(extra.stepIn, 0, 1.2)] },
      free: [kicking && kickFoot === 0, kicking && kickFoot === 1], air: airborne || dashing,
      hurry: Math.max(kn > 0.05 ? 0.8 : 0, hk > 0.2 ? 1 : 0, extra.stepIn > 0.05 ? 1 : mv?.snap ? 0.5 : 0),
    });
    swayWas = g.sway;
    // (the pelvis let down as far as the feet need, and over toward the foot he is standing on)
    now.hips = [now.hips[0] + g.sway / S * (1 - kn), Math.min(now.hips[1], -g.drop / S), now.hips[2]];

    const P = {
      at: st.at, yaw: st.yaw, hips: now.hips, hipTurn: now.hipTurn, spine: now.spine, chest: now.chest, upper: now.upper, neck: now.neck, head: now.head,
      armL: { at: now.armL, bend: now.bendL, hand: now.handL }, armR: { at: now.armR, bend: now.bendR, hand: now.handR },
      jaw: st.jaw ?? 0, brow: st.brow ?? 0, carried: true, steps: g.steps.slice(), reach: g.reach,
    };
    if (extra.laugh > 0.01) { const l = extra.laugh * Math.sin(breath * 21) * 0.5; P.chest[0] += 2 * l; P.upper[0] += 1.5 * l; P.jaw = Math.max(P.jaw, 0.5 * extra.laugh); }
    if (st.flip) P.hipTurn[0] += 360 * st.flip;
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), rx = -Math.cos(st.yaw), rz = Math.sin(st.yaw);
    for (let i = 0; i < 2; i++) {
      const k = i === 0 ? 1 : -1, o = legs[i], gl = g.legs[i];
      if (airborne || dashing) {
        // in the air, tucked under him; in a burst, low over the ground, one foot reaching, one trailing
        const wide = 0.19 * S;
        const ix = st.at.x - rx * k * wide, iz = st.at.z - rz * k * wide;
        if (airborne) { o.at.x = ix + fx * 0.1; o.at.z = iz + fz * 0.1; o.at.y = st.at.y + 0.35 * S - 0.25 * S * (1 - Math.abs(Math.cos((st.flip ?? 0) * Math.PI))); o.pitch = 0; }
        else { const f = i === 0 ? 0.42 : -0.5; o.at.x = ix + fx * f * S; o.at.z = iz + fz * f * S; o.at.y = st.ground(o.at.x, o.at.z) + (i === 0 ? 0.16 : 0.3) * S; o.pitch = i === 0 ? 10 : -35; }
        o.yaw = 0;
      } else {
        o.at.x = gl.x; o.at.y = gl.y; o.at.z = gl.z; o.pitch = gl.pitch; o.yaw = gl.yaw - st.yaw;
        o.yaw -= Math.round(o.yaw / (Math.PI * 2)) * Math.PI * 2;
      }
      // (the knee over the foot, the way the foot points)
      o.bend[0] = k * 0.15 + Math.sin(o.yaw); o.bend[1] = 0; o.bend[2] = Math.cos(o.yaw);
      P[i === 0 ? 'legL' : 'legR'] = o;
    }
    // a kick (the right leg, or the left mirrored), and the heel of an axe kick: from the hip, the foot let go of the ground
    if (kicking) {
      const kk = clamp(extra.kick, 0, 1.3), h = extra.kickHigh, lg = P[kickFoot === 0 ? 'legL' : 'legR'];
      const tx = st.at.x + fx * 0.9 * S * Math.min(1, kk), tz = st.at.z + fz * 0.9 * S * Math.min(1, kk), ty = st.at.y + (0.9 + 0.6 * h) * S * Math.min(1, kk);
      const u = Math.min(1, kk);
      lg.at = { x: lg.at.x + (tx - lg.at.x) * u, y: lg.at.y + (ty - lg.at.y) * u, z: lg.at.z + (tz - lg.at.z) * u };
      lg.pitch = 40 * u;
    }
    return P;
  }
  return {
    update,
    clear: () => { reset(); gait.reset(); fight = 0; hitAge = 9; hitK = 0; lastKey = '-'; shift = shiftV = shiftGoal = 0; for (let i = 0; i < 2; i++) { lookCur[i] = lookGoal[i] = lookV[i] = 0; } },
    /** (for the checks: where his feet are, and what each is doing) */
    get feet() { return gait.feet; },
    /** Set his feet down where they are drawn now ([L, R] world points), coming out of an authored clip. */
    replant(pts) { gait.replant?.(pts); },
  };
}
