// The Warden's feel moves (feel/anim): the slips, the perfect slip's composure, the counter, the elemental two-step,
// the interception gestures, the break and the great impact, and blows taken from each side.
//
// Each is a string of KEY POSES, each held and then snapped into the next (anime timing: the extremes held on twos,
// the passing positions few and fast), not a smooth function. The first key of every move the player starts (a slip,
// a counter, a thrust) is already the move: no anticipation is ever put in front of what the player asked for. The
// body follows the displacement with style; it never delays it.
//
// Made from warden.js's own parts (POSE) and pushed onto its list of moves (EXTRA_MOVES) before he is made, so that
// wizard.js plays them as it plays the rest: `me.act('slip left')`. What each is for, and how it is played (the blade's
// lie, which parts of him it takes), is in ACTS at the bottom, read by src/feel/anim.js.
//
// As he stands to be posed: facing +Z, his left toward +X; positions in m from the ground under him.
import { EXTRA_MOVES, POSE } from '../warden.js';

const { keys, clamp, lerp, ROOT_Y } = POSE;
const D2R = Math.PI / 180;

// ---- poses as data, mixed key to key ----
function mixPose(a, b, u) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, u);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => lerp(x, b[i] ?? x, u));
  if (typeof a === 'object' && typeof b === 'object' && a && b) {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = mixPose(a[k], b[k], u);
    return o;
  }
  return u < 0.5 ? a : b;
}
// (how a key is reached: `snap` is all at once and settling, the way a held pose is left for the next; `ease` is in
// and out; `lin` even)
const EASE = {
  snap: (u) => 1 - (1 - u) ** 3,
  ease: (u) => u * u * (3 - 2 * u),
  lin: (u) => u,
  // (past it a little and back: a spring settling, in one key)
  settle: (u) => { const s = 1 - (1 - u) ** 3; return s + Math.sin(Math.PI * u) * 0.12 * (1 - u); },
};
/** A move from key poses: [[t, pose, how it is reached], …]; the same pose twice is a hold. */
function seq(list) {
  return (t) => {
    if (t <= list[0][0]) return list[0][1];
    for (let i = 1; i < list.length; i++) {
      const [t1, b, how = 'snap'] = list[i], [t0, a] = list[i - 1];
      if (t <= t1) return a === b ? a : mixPose(a, b, EASE[how](clamp((t - t0) / Math.max(t1 - t0, 1e-6), 0, 1)));
    }
    return list[list.length - 1][1];
  };
}
// (a breath, laid on a held pose so that it lives: the hips a few mm, the chest a degree)
const breathe = (f, amp = 1, T = 2.4) => (t) => {
  const p = f(t), b = Math.sin((2 * Math.PI * t) / T) * amp;
  return { ...p, root: [p.root[0], p.root[1] + 0.004 * b, p.root[2]], spine1: [(p.spine1?.[0] ?? 0) + 0.8 * b, p.spine1?.[1] ?? 0, p.spine1?.[2] ?? 0] };
};
const g = (x, z, lift = 0, pitch = 0, toe = 0) => ({ at: [x, 0.075 + lift, z], pitch, toe });

// ---- the stance every move ends in: as he stands, near enough that what comes after takes over unseen ----
const STAND = {
  root: [0, ROOT_Y, 0], hips: [0, 0, 0], spine: [1, 0, 0], spine1: [1.5, 0, 0], spine2: [0, 0, 0], neck: [3, 0, 0], head: [5, -3, 0], coat: [1, 3, 0],
  L: { at: [0.24, 0.93, 0.05], pole: [0.3, -1, -0.5], curl: 24 }, R: { at: [-0.24, 0.925, 0], pole: [-0.3, -1, -0.5], curl: 0 },
  legL: g(0.12, 0.035), legR: g(-0.11, -0.06),
};
// (the blade held guarded: low before his belly, its point up and across toward the foe's line)
const GUARD_R = { at: [-0.06, 1.1, 0.3], pole: [-1, -0.7, -0.2], curl: 0 };

// ======================== 1. the slips: displacement on frame 0, the body already in it ========================
// Each: LAUNCH (frame 0, held on twos), FLIGHT (a held glide, the coat and scarf streaming, the head on the foe),
// BRAKE (the feet bite, a lower key, the coat swings through), and a settle into the stance.
// The dash takes 0.5 s, fast at first and slowing (main.js gustOn), so the brake is keyed at 0.36-0.46 s.

// Away (back from him): low, the torso pitched over the front knee so the eyes stay level on him, the back leg
// reaching, the front toe dragging, the blade guarded before the chest, the free hand flung back for balance.
const AWAY_LAUNCH = {
  root: [0, 0.7, 0.04], hips: [24, -8, 0], spine: [10, -4, 0], spine1: [6, -2, 0], spine2: [3, 0, 0], neck: [-10, 4, 0], head: [-22, 6, 0], coat: [-38, 26, 0],
  L: { at: [0.5, 1.02, -0.28], pole: [1, 0, -0.4], hand: [0.6, -0.3, -0.7], curl: 4 }, R: GUARD_R,
  legL: g(0.15, 0.58, 0.02, -22), legR: g(-0.15, -0.3, 0.03, 34, -30),
};
const AWAY_FLIGHT = { ...AWAY_LAUNCH, root: [0, 0.69, 0.05], coat: [-46, 30, 0], L: { ...AWAY_LAUNCH.L, at: [0.54, 1.0, -0.3] }, legR: g(-0.15, -0.33, 0.03, 38, -32) };
const AWAY_BRAKE = {
  ...AWAY_FLIGHT, root: [0, 0.66, 0.0], hips: [26, -6, 0], spine: [10, -4, 0], neck: [-8, 4, 0], head: [-18, 4, 0], coat: [6, 18, 0],
  L: { at: [0.42, 0.9, -0.12], pole: [1, -0.4, -0.4], hand: [0.5, -0.6, -0.4], curl: 10 },
  legL: g(0.16, 0.44, 0, -10), legR: g(-0.15, -0.3, 0, 30, -26),
};
// Left (to his left): the leading hand skims the ground, the leading leg bent deep, the trailing leg flung out
// straight, the hips low over the leading foot; the coat and scarf stream away to his right; blade guarded.
const LEFT_LAUNCH = {
  root: [0.1, 0.66, 0], hips: [16, 6, 8], spine: [10, 0, -6], spine1: [6, 0, -6], spine2: [3, 0, -2], neck: [-4, -4, 0], head: [-10, -6, 6], coat: [8, 26, -36],
  L: { at: [0.42, 0.36, 0.18], pole: [1, 0, -0.2], hand: [0.3, -1, 0.3], curl: 2 }, R: GUARD_R,
  legL: g(0.32, 0.08, 0, -6), legR: g(-0.44, -0.06, 0.04, 30, -20),
};
const LEFT_FLIGHT = { ...LEFT_LAUNCH, root: [0.11, 0.65, 0], coat: [10, 30, -44], legR: g(-0.4, -0.08, 0.06, 34, -24) };
const LEFT_BRAKE = { ...LEFT_FLIGHT, root: [0.08, 0.63, 0], hips: [16, 4, 6], coat: [6, 18, 12], L: { at: [0.4, 0.32, 0.24], pole: [1, 0, -0.2], hand: [0.2, -1, 0.4], curl: 2 }, legR: g(-0.34, -0.06, 0, 10, -8) };
// Right (to his right): mirrored in the legs, but the arms not: the blade trails low behind him, point back and up
// (the low run), and the free hand comes up before his face, palm out, warding.
const RIGHT_LAUNCH = {
  root: [-0.1, 0.66, 0], hips: [16, -6, -8], spine: [10, 0, 6], spine1: [6, 0, 6], spine2: [3, 0, 2], neck: [-4, 4, 0], head: [-10, 6, -6], coat: [8, 26, 36],
  L: { at: [0.02, 1.38, 0.36], pole: [1, -0.6, -0.4], hand: [0.1, 1, 0.3], twist: 90, curl: 4 }, R: { at: [-0.42, 0.62, -0.26], pole: [-1, 0.2, 0.2], curl: 0 },
  legL: g(0.44, -0.06, 0.04, 30, -20), legR: g(-0.32, 0.08, 0, -6),
};
const RIGHT_FLIGHT = { ...RIGHT_LAUNCH, root: [-0.11, 0.65, 0], coat: [10, 30, 44], legL: g(0.4, -0.08, 0.06, 34, -24) };
const RIGHT_BRAKE = { ...RIGHT_FLIGHT, root: [-0.08, 0.63, 0], hips: [16, -4, -6], coat: [6, 18, -12], legL: g(0.34, -0.06, 0, 10, -8) };
// Forward (in, past him): the draw: pitched far forward and low, the blade held back along his right side point
// trailing, the free hand reaching ahead open, one leg reaching and the other thrown back.
const FWD_LAUNCH = {
  root: [0, 0.7, -0.04], hips: [32, 10, 0], spine: [8, 4, 0], spine1: [4, 2, 0], spine2: [3, 0, 0], neck: [-12, -6, 0], head: [-16, -8, 0], coat: [64, 18, 0],
  L: { at: [0.16, 1.22, 0.5], pole: [1, -0.6, -0.4], hand: [0.1, 0.1, 1], twist: 80, curl: 6 }, R: { at: [-0.34, 0.86, -0.36], pole: [-1, 0.3, 0.3], curl: 0 },
  legL: g(0.13, 0.44, 0.01), legR: g(-0.12, -0.56, 0.13, 45, -30),
};
const FWD_FLIGHT = { ...FWD_LAUNCH, root: [0, 0.69, -0.05], coat: [70, 22, 0], L: { ...FWD_LAUNCH.L, at: [0.17, 1.24, 0.54] } };
const FWD_BRAKE = { ...FWD_FLIGHT, root: [0, 0.68, 0.04], hips: [18, 8, 0], coat: [20, 16, 0], legL: g(0.15, 0.34), legR: g(-0.13, -0.42, 0.04, 20, -14) };

// (the settle: past the stance a little lower, then up into it)
const settleFrom = (brake) => ({ ...mixPose(brake, STAND, 0.72), root: [0, 0.9, 0.0] });
// (feel/motion2: the sprawl held ~6 frames, not ~16 (critique 6: held long, the lunge read as a stumble). Launch on
// frame 0, the flight key by frame 4, out of the sprawl from 0.1 s; the brake bites lighter (a third of the way back
// up already) and the rest is a settle on the glide; the dash still carries him for its 0.5 s)
const brakeUp = (B) => ({ ...mixPose(B, STAND, 0.35), root: [B.root[0] * 0.6, 0.78, B.root[2] * 0.5] });
const slip = (L, F, B) => seq([[0, L], [0.04, L], [0.07, F, 'ease'], [0.1, F], [0.17, brakeUp(B)], [0.22, brakeUp(B)], [0.36, settleFrom(B), 'ease'], [0.56, STAND, 'settle']]);
EXTRA_MOVES.push(['warden slip away', 0.56, slip(AWAY_LAUNCH, AWAY_FLIGHT, AWAY_BRAKE)]);
EXTRA_MOVES.push(['warden slip left', 0.56, slip(LEFT_LAUNCH, LEFT_FLIGHT, LEFT_BRAKE)]);
EXTRA_MOVES.push(['warden slip right', 0.56, slip(RIGHT_LAUNCH, RIGHT_FLIGHT, RIGHT_BRAKE)]);
EXTRA_MOVES.push(['warden slip forward', 0.56, slip(FWD_LAUNCH, FWD_FLIGHT, FWD_BRAKE)]);

// ======================== 2. the perfect slip: composure ========================
// His blow passes: the shoulders pivot side-on past it in one key, the coat flares open; then he barely moves. Tall,
// narrow, chin up, the blade hung point-down behind his right hip, the left foot pointed. Restraint (Frieren): the
// world has stopped and he is not in a hurry. Then he SNAPS low into the counter-ready stance.
const PIVOT = {
  root: [0, 0.9, 0], hips: [4, -34, 0], spine: [2, -14, 0], spine1: [0, -8, 0], spine2: [0, -4, 0], neck: [-2, 22, 0], head: [-6, 30, 0], coat: [18, 40, 10],
  L: { at: [0.2, 0.98, 0.18], pole: [1, -0.6, -0.2], hand: [0.2, -1, 0.3], curl: 30 }, R: { at: [-0.3, 0.84, -0.2], pole: [-1, 0, 0.3], curl: 0 },
  legL: g(0.12, 0.2, 0.01, 10), legR: g(-0.1, -0.12),
};
const COMPOSED = {
  root: [0, 0.985, -0.01], hips: [-2, -40, 0], spine: [-2, -14, 0], spine1: [-2, -8, 0], spine2: [-1, -4, 0], neck: [-4, 26, 0], head: [-10, 34, 0], coat: [6, 14, 4],
  // (two fingers of the free hand at the scarf, settling it; the blade arm held out low from his side, point down
  // and back: the narrowest, calmest shape he makes, with one long line out of it)
  L: { at: [0.05, 1.43, 0.16], pole: [1, -0.8, -0.2], hand: [-0.3, 0.8, 0.4], twist: 60, curl: 40 }, R: { at: [-0.52, 0.98, -0.1], pole: [-0.4, -1, 0.3], curl: 0 },
  legL: g(0.06, 0.22, 0.03, 32, -10), legR: g(-0.08, -0.06),
};
// The counter-ready stance: wide and low, bladed (left side to him), the blade chambered back at the right hip, the
// free hand forward and open toward him, fingers out: aimed.
const READY = {
  root: [0, 0.79, 0], hips: [12, -26, 0], spine: [6, -8, 0], spine1: [3, -6, 0], spine2: [2, -2, 0], neck: [-4, 16, 0], head: [-10, 20, 0], coat: [8, 26, 0],
  L: { at: [0.2, 1.34, 0.58], pole: [1, -0.6, -0.4], hand: [0.05, 0.15, 1], twist: 70, curl: 4 }, R: { at: [-0.34, 0.98, -0.2], pole: [-1, -0.2, 0.3], curl: 0 },
  legL: g(0.27, 0.32), legR: g(-0.25, -0.3),
};
EXTRA_MOVES.push(['warden composure', 0.62, seq([[0, PIVOT], [0.06, PIVOT], [0.14, COMPOSED, 'ease'], [0.46, mixPose(COMPOSED, { root: [0, 0.99, -0.01], head: [-12, 34, 0], coat: [2, 10, 2] }, 1), 'lin'], [0.52, READY], [0.62, READY]])]);
EXTRA_MOVES.push(['warden ready', 2.4, breathe(() => READY, 1, 1.2)]);

// ======================== 3. the counter: a small, exact gesture, out of the ready stance ========================
// (feel/motion2) Frame 0 IS the release, with no wind-up at all (critique 7: the old overhead blade read as ~10 frames
// of anticipation on the player's input, and as a swordsman's swing). A wizard's answer: the free hand, already
// forward in the ready stance, is driven out the last few centimetres along the line to him, two fingers pointed,
// the shoulders squared to it; the blade stays exactly where it was, chambered at the hip (Frieren: the staff does not
// act). Held through the contact and its hit-stop; then the fingers open, a small recoil up, and the stance.
const POINT = {
  root: [0, 0.8, 0.06], hips: [12, -16, 0], spine: [6, -6, 0], spine1: [3, -4, 0], spine2: [2, -2, 0], neck: [-4, 10, 0], head: [-8, 12, 0], coat: [10, 30, 0],
  L: { at: [0.13, 1.42, 0.76], pole: [1, -0.5, -0.4], hand: [0, 0.08, 1], twist: 70, curl: 34 }, R: { at: [-0.34, 0.98, -0.2], pole: [-1, -0.2, 0.3], curl: 0 },
  legL: g(0.27, 0.34), legR: g(-0.25, -0.3),
};
const POINT_OPEN = { ...POINT, root: [0, 0.81, 0.05], neck: [-6, 10, 0], head: [-11, 12, 0], coat: [6, 26, 0], L: { at: [0.14, 1.47, 0.72], pole: [1, -0.5, -0.4], hand: [0, 0.35, 0.94], twist: 70, curl: 4 } };
EXTRA_MOVES.push(['warden counter', 0.62, seq([[0, POINT], [0.14, POINT], [0.18, POINT_OPEN], [0.34, POINT_OPEN], [0.48, mixPose(POINT_OPEN, STAND, 0.6), 'ease'], [0.62, STAND, 'settle']])]);

// ======================== 4. the elemental two-step: set (frost poured), then finish (fire thrust) ========================
// Setting up: wide and braced, the left hand closed on the right forearm to hold the pour steady, the head down over
// it, leaning in; it trembles a little with what it holds. wizard.js points the blade at what is poured on.
const SET = {
  root: [0, 0.88, 0.02], hips: [10, -14, 0], spine: [6, -4, 0], spine1: [4, -2, 0], spine2: [2, 0, 0], neck: [6, 8, 0], head: [8, 8, 0], coat: [6, 20, 0],
  L: { at: [-0.16, 1.16, 0.34], pole: [1, -0.7, -0.3], hand: [-0.6, -0.2, 0.7], twist: -40, curl: 62 }, R: { at: [-0.28, 1.2, 0.42], pole: [-1, -0.6, -0.2], curl: 0 },
  legL: g(0.24, 0.22), legR: g(-0.2, -0.22),
};
EXTRA_MOVES.push(['warden set', 2.4, (t) => { const p = breathe(() => SET, 0.6, 1.6)(t), s = Math.sin(t * 41) * Math.sin(t * 29 + 1) * 0.004; return { ...p, L: { ...p.L, at: [p.L.at[0] + s, p.L.at[1] + s, p.L.at[2]] } }; }]);
// Finishing: the lunge thrust. Frame 0 is already driven through: front knee over the toe, the blade thrust straight
// at him at the height of his chest, the free hand pulled back to the hip in a fist. Held long (the contact), then
// recovered.
const THRUST = {
  root: [0, 0.78, 0.16], hips: [16, -18, 0], spine: [8, -10, 0], spine1: [4, -6, 0], spine2: [2, -4, 0], neck: [-6, 14, 0], head: [-10, 16, 0], coat: [46, 26, 0],
  L: { at: [0.26, 1.0, -0.14], pole: [1, -0.3, -0.6], curl: 80 }, R: { at: [-0.04, 1.3, 0.72], pole: [-1, -0.6, -0.1], hand: [0.9, -0.15, 0.4], curl: 0 },
  legL: g(0.18, 0.58), legR: g(-0.2, -0.36, 0.04, 26, -18),
};
const THRUST_HOLD = { ...THRUST, root: [0, 0.77, 0.18], coat: [34, 22, 0] };
EXTRA_MOVES.push(['warden thrust', 0.8, seq([[0, THRUST], [0.12, THRUST], [0.3, THRUST_HOLD, 'lin'], [0.52, mixPose(THRUST_HOLD, STAND, 0.55), 'ease'], [0.8, STAND, 'settle']])]);

// ======================== 5. interception: the turn, and the sharp ward ========================
// The turn: a backhand sweep, the blade laid flat across before him from his left to his right, the free palm pushed
// out after it: what was coming is sent another way. On twos, held at the end of the sweep.
const SWEEP_A = {
  root: [0, 0.88, 0.04], hips: [6, 22, 0], spine: [4, 12, 0], spine1: [2, 6, 0], spine2: [0, 2, 0], neck: [-2, -16, 0], head: [-4, -20, 0], coat: [10, 26, 14],
  L: { at: [0.3, 1.2, 0.2], pole: [1, -0.6, -0.4], curl: 20 }, R: { at: [0.24, 1.3, 0.42], pole: [-1, -0.3, -0.4], curl: 0 },
  legL: g(0.2, 0.2), legR: g(-0.18, -0.2),
};
const SWEEP_B = {
  ...SWEEP_A, hips: [6, -24, 0], spine: [4, -14, 0], spine1: [2, -8, 0], neck: [-2, 18, 0], head: [-4, 22, 0], coat: [12, 30, -18],
  L: { at: [0.12, 1.36, 0.54], pole: [1, -0.6, -0.4], hand: [0.05, 0.6, 1], twist: 90, curl: 2 }, R: { at: [-0.5, 1.28, 0.24], pole: [-0.4, -1, -0.3], curl: 0 },
};
EXTRA_MOVES.push(['warden turn', 0.66, seq([[0, SWEEP_A], [0.04, SWEEP_A], [0.08, SWEEP_B], [0.28, SWEEP_B], [0.46, mixPose(SWEEP_B, STAND, 0.6), 'ease'], [0.66, STAND, 'settle']])]);
// The ward: the blade snapped up vertical before his face, the free hand's palm flat behind its back; bladed, low.
const WARD_SNAP = {
  root: [0, 0.88, 0.02], hips: [6, -18, 0], spine: [4, -8, 0], spine1: [3, -4, 0], spine2: [2, 0, 0], neck: [-2, 12, 0], head: [-4, 14, 0], coat: [8, 24, 0],
  L: { at: [0.02, 1.46, 0.38], pole: [1, -0.6, -0.4], hand: [-0.2, 1, 0.3], twist: 90, curl: 2 }, R: { at: [-0.1, 1.3, 0.42], pole: [-1, -0.7, -0.2], curl: 0 },
  legL: g(0.18, 0.2), legR: g(-0.18, -0.22),
};
EXTRA_MOVES.push(['warden ward', 2.4, breathe(() => WARD_SNAP, 0.8, 1.4)]);

// ======================== 6. break, and catastrophe ========================
// He breaks: you take the finisher's stance (feel/motion2: was a calm rise, the blade lowered, which read as nothing
// happening). On frame 0 one step in, tall and side-on to him, the blade levelled straight at him at the height of his
// bowed head, the free hand raised before the chest, two fingers up: the next thing you do ends it. Held, on twos,
// barely breathing; the coat settles.
const FINISH = {
  root: [0, 0.9, 0.1], hips: [4, -30, 0], spine: [0, -10, 0], spine1: [-2, -6, 0], spine2: [-2, -2, 0], neck: [-6, 20, 0], head: [-6, 24, 0], coat: [-10, 24, 0],
  L: { at: [0.06, 1.4, 0.26], pole: [1, -0.7, -0.3], hand: [0, 1, 0.15], twist: 80, curl: 40 }, R: { at: [-0.18, 1.18, 0.5], pole: [-1, -0.6, -0.2], curl: 0 },
  legL: g(0.2, 0.3), legR: g(-0.16, -0.22, 0, 8),
};
const FINISHED = { ...FINISH, root: [0, 0.92, 0.1], neck: [-8, 20, 0], head: [-9, 24, 0], coat: [2, 10, 0] };
EXTRA_MOVES.push(['warden rise', 2.4, seq([[0, FINISH], [0.2, FINISH], [0.5, FINISHED, 'ease'], [2.4, mixPose(FINISHED, { root: [0, 0.925, 0.1] }, 1), 'lin']])]);
// The great spell let go: weight. A deep lunge, both arms thrown down and forward after it, the coat blown back.
const RELEASE = {
  root: [0, 0.74, 0.14], hips: [18, 0, 0], spine: [10, 0, 0], spine1: [6, 0, 0], spine2: [4, 0, 0], neck: [-8, 0, 0], head: [-14, 0, 0], coat: [52, 32, 0],
  L: { at: [0.24, 1.18, 0.62], pole: [1, -0.6, -0.4], hand: [0.1, 0.2, 1], twist: 80, curl: 4 }, R: { at: [-0.2, 1.1, 0.64], pole: [-1, -0.6, -0.2], curl: 0 },
  legL: g(0.2, 0.5), legR: g(-0.2, -0.42, 0.04, 26, -18),
};
const RELEASE_HOLD = { ...RELEASE, root: [0, 0.72, 0.15], coat: [40, 28, 0] };
EXTRA_MOVES.push(['warden release', 1.0, seq([[0, RELEASE], [0.16, RELEASE], [0.5, RELEASE_HOLD, 'lin'], [0.7, mixPose(RELEASE_HOLD, STAND, 0.5), 'ease'], [1.0, STAND, 'settle']])]);
// The aftermath: held, near still. He straightens slowly out of the lunge and watches what he has done, the blade
// point resting down before him, both hands on its grip.
const AFTER = {
  root: [0, 0.93, 0.04], hips: [2, -6, 0], spine: [2, -2, 0], spine1: [1, 0, 0], spine2: [0, 0, 0], neck: [2, 4, 0], head: [4, 4, 0], coat: [4, 8, 0],
  L: { at: [-0.02, 1.0, 0.3], pole: [1, -0.7, -0.4], hand: [-0.5, -0.6, 0.4], twist: -20, curl: 60 }, R: { at: [-0.06, 1.02, 0.3], pole: [-1, -0.7, -0.4], hand: [0.4, -0.6, 0.5], curl: 0 },
  legL: g(0.15, 0.12), legR: g(-0.15, -0.14),
};
EXTRA_MOVES.push(['warden aftermath', 2.4, seq([[0, RELEASE_HOLD], [0.2, RELEASE_HOLD], [1.0, AFTER, 'ease'], [2.4, mixPose(AFTER, { root: [0, 0.94, 0.04] }, 1), 'lin']])]);

// ======================== 7. blows taken, from each side ========================
// The extreme on frame 0 (the blow has landed), held two frames, then recovered over 0.4 s with a settle. Each is
// thrown the way the blow went.
const HIT = {
  front: { root: [0, 0.9, -0.08], hips: [-8, 0, 0], spine: [-12, 0, 2], spine1: [-10, 0, 0], spine2: [-8, 0, 0], neck: [-6, 0, 0], head: [-18, 6, 0], coat: [-24, 18, 0], L: { at: [0.4, 1.16, 0.22], pole: [1, -0.4, -0.2], curl: 10 }, R: { at: [-0.38, 1.1, 0.16], pole: [-1, -0.4, -0.2], curl: 0 }, legL: g(0.14, 0.12, 0.04, 20), legR: g(-0.12, -0.12) },
  back: { root: [0, 0.9, 0.08], hips: [14, 0, 0], spine: [12, 0, 0], spine1: [8, 0, 0], spine2: [6, 0, 0], neck: [10, 0, 0], head: [14, 0, 0], coat: [30, 18, 0], L: { at: [0.34, 0.92, -0.18], pole: [1, 0, 0.2], curl: 10 }, R: { at: [-0.34, 0.9, -0.2], pole: [-1, 0, 0.2], curl: 0 }, legL: g(0.12, 0.08), legR: g(-0.12, -0.2, 0.06, 26) },
  // (named for the side the blow came from: struck from his left, he is thrown to his right, and so on)
  right: { root: [-0.07, 0.92, 0], hips: [2, -8, -8], spine: [2, -4, -12], spine1: [0, 0, -10], spine2: [0, 0, -6], neck: [0, 10, 8], head: [-6, 16, 10], coat: [4, 20, -30], L: { at: [0.42, 1.24, 0.06], pole: [1, -0.2, -0.3], curl: 10 }, R: { at: [-0.34, 0.86, 0.04], pole: [-0.3, -1, -0.5], curl: 0 }, legL: g(0.2, 0.04, 0.05, 20), legR: g(-0.16, -0.06) },
  left: { root: [0.07, 0.92, 0], hips: [2, 8, 8], spine: [2, 4, 12], spine1: [0, 0, 10], spine2: [0, 0, 6], neck: [0, -10, -8], head: [-6, -16, -10], coat: [4, 20, 30], L: { at: [0.32, 0.86, 0.06], pole: [0.3, -1, -0.5], curl: 24 }, R: { at: [-0.44, 1.2, 0.04], pole: [-1, -0.2, -0.3], curl: 0 }, legL: g(0.16, 0.04), legR: g(-0.2, -0.06, 0.05, 20) },
};
for (const [way, P] of Object.entries(HIT)) {
  const full = { ...STAND, ...P };
  EXTRA_MOVES.push([`warden hit ${way}`, 0.6, seq([[0, full], [0.07, full], [0.22, mixPose(full, STAND, 0.6), 'ease'], [0.6, STAND, 'settle']])]);
}

// ======================== 8. the Ashen Verdict, from her side (src/king-verdict.js) ========================
// THE POISE: a perfect slip, by the way the dash went. What separates it from an ordinary slip is seen in the
// silhouette at play distance, from behind: the ordinary slip is low and wide (a sprawl, limbs flung: a scramble);
// the perfect one is TALL and NARROW, upright on one bearing leg, the other crossed and pointed, the whole body tilted
// a few degrees against the way it glides (carving to a stop, not falling), the blade arm laid out low behind in one
// long line, the free hand's two fingers at the scarf, the head turned square to him. Composed, unhurried, and short:
// by 0.3 s it has become the counter-ready stance (the crescent is coming; nothing here may keep her).
// `s`: +1 she went to her left (+X), -1 to her right; away/forward are their own.
function poiseSide(s) {
  const P = {
    root: [0.09 * s, 0.96, 0], hips: [2, -30 * s + (s < 0 ? -10 : 0), -7 * s], spine: [0, -10 * s, 4 * s], spine1: [-1, -6 * s, 3 * s], spine2: [-1, -2, 1 * s], neck: [-2, 18 * s + (s < 0 ? 8 : 0), -3 * s], head: [-6, 22 * s + (s < 0 ? 10 : 0), -4 * s], coat: [10, 30, -30 * s],
    L: s > 0 ? { at: [0.06, 1.42, 0.17], pole: [1, -0.8, -0.2], hand: [-0.3, 0.8, 0.4], twist: 60, curl: 40 } : { at: [0.56, 1.0, -0.12], pole: [0.4, -1, 0.3], hand: [0.6, -0.6, -0.4], curl: 20 },
    R: s > 0 ? { at: [-0.58, 0.96, -0.14], pole: [-0.4, -1, 0.3], curl: 0 } : { at: [-0.24, 1.0, 0.06], pole: [-1, -0.4, 0.2], curl: 0 },
    legL: s > 0 ? g(0.2, 0.04) : g(0.0, 0.1, 0.05, 30, -14), legR: s > 0 ? g(0.0, -0.1, 0.05, 30, -14) : g(-0.2, -0.04),
  };
  const C = { ...P, root: [0.07 * s, 0.985, -0.01], hips: [-2, P.hips[1] - 6 * s, -5 * s], coat: [6, 14, -12 * s], legL: s > 0 ? g(0.18, 0.04) : g(0.02, 0.12, 0.03, 34, -12), legR: s > 0 ? g(0.02, -0.1, 0.03, 34, -12) : g(-0.18, -0.04) };
  return [P, C];
}
const POISE_AWAY = (() => {
  // (back from him: upright, chin up, leaning back a few degrees off the glide, the blade arm laid out behind and low,
  // the free hand at the scarf; the front foot pointed at him, the weight on the back one)
  const P = { ...PIVOT, root: [0, 0.95, -0.03], hips: [-6, -32, 0], spine: [-4, -12, 0], spine1: [-3, -6, 0], coat: [-18, 30, 6], legL: g(0.1, 0.3, 0.04, 30, -14), legR: g(-0.1, -0.1) };
  return [P, { ...COMPOSED, root: [0, 0.98, -0.02], hips: [-5, -40, 0], spine: [-4, -14, 0], legL: g(0.08, 0.26, 0.03, 34, -12) }];
})();
const POISE_FWD = (() => {
  // (in past him: side-on as he goes by, chest square to the line of the blow, the blade arm low behind)
  const P = { ...PIVOT, root: [0, 0.94, 0.02], hips: [6, -48, 0], spine: [3, -16, 0], neck: [-2, 30, 0], head: [-6, 38, 0], coat: [30, 36, 10], legL: g(0.14, 0.26, 0.02, 14), legR: g(-0.1, -0.16, 0.04, 30, -16) };
  return [P, { ...COMPOSED, hips: [-2, -50, 0], neck: [-4, 32, 0], head: [-10, 40, 0], legR: g(-0.08, -0.14, 0.03, 32, -12) }];
})();
const POISES = { left: poiseSide(1), right: poiseSide(-1), away: POISE_AWAY, forward: POISE_FWD };
for (const [way, [P, C]] of Object.entries(POISES)) {
  const drift = { ...C, root: [C.root[0] * 0.8, C.root[1] + 0.005, C.root[2]], coat: [C.coat[0] * 0.5, C.coat[1] * 0.6, C.coat[2] * 0.5] };
  EXTRA_MOVES.push([`warden poise ${way}`, 0.42, seq([[0, P], [0.05, P], [0.12, C, 'ease'], [0.28, drift, 'lin'], [0.33, READY], [0.42, READY]])]);
}

// THE SENTENCE: VERDICT BROKEN (the dive slipped perfectly). Out of the poise into the finisher's stance: tall, side-on,
// the blade levelled at him where he lands, two fingers raised: the next thing she does ends the string. Held, barely
// breathing, while the world is (legs free: she may walk in).
const SENTENCE = { ...FINISH, root: [0, 0.92, 0.06], hips: [4, -34, 0], neck: [-6, 22, 0], head: [-8, 26, 0], coat: [-4, 22, 0] };
EXTRA_MOVES.push(['warden sentence', 2.4, seq([[0, PIVOT], [0.05, PIVOT], [0.14, COMPOSED, 'ease'], [0.24, SENTENCE], [0.5, mixPose(SENTENCE, { root: [0, 0.925, 0.06], coat: [0, 12, 0] }, 1), 'ease'], [2.4, mixPose(SENTENCE, { root: [0, 0.93, 0.06], coat: [2, 8, 0] }, 1), 'lin']])]);

// THE JUDGEMENT: her follow-up in the opening after VERDICT BROKEN, the reward for the whole string. Frame 0 is the
// blow already driven: a long low lunge in, the blade thrust straight at him from the hip, the free hand's two fingers
// laid along its fuller (what she casts runs down the blade), the coat thrown back; held through the contact's long
// hit-stop; then not a hurry back but a composed straightening, the blade lowered point-down before her: done.
const JUDGE = {
  root: [0, 0.72, 0.2], hips: [20, -22, 0], spine: [10, -10, 0], spine1: [5, -6, 0], spine2: [2, -4, 0], neck: [-8, 16, 0], head: [-12, 18, 0], coat: [56, 28, 0],
  L: { at: [0.02, 1.26, 0.66], pole: [1, -0.6, -0.3], hand: [-0.2, 0.05, 1], twist: 80, curl: 30 }, R: { at: [-0.06, 1.24, 0.6], pole: [-1, -0.6, -0.1], hand: [0.9, -0.12, 0.4], curl: 0 },
  legL: g(0.2, 0.66), legR: g(-0.2, -0.42, 0.05, 30, -20),
};
const JUDGE_HOLD = { ...JUDGE, root: [0, 0.71, 0.21], coat: [42, 24, 0] };
const DONE = { ...AFTER, root: [0, 0.92, 0.12], hips: [2, -16, 0], neck: [0, 10, 0], head: [2, 12, 0] };
EXTRA_MOVES.push(['warden judgement', 1.1, seq([[0, JUDGE], [0.2, JUDGE], [0.36, JUDGE_HOLD, 'lin'], [0.66, DONE, 'ease'], [1.1, mixPose(DONE, STAND, 0.6), 'ease']])]);

// THE VAULT: a jump over the crescent. No crouch before it (the jump has already left the ground when this begins): the
// knees driven up at once and tucked high under her, the blade laid flat across below them over where the edge will
// pass, the free arm up for balance, the coat streaming down; held through the top; then the legs let down to land.
const VAULT_UP = {
  root: [0, 0.94, 0], hips: [14, -10, 0], spine: [8, -4, 0], spine1: [4, 0, 0], spine2: [2, 0, 0], neck: [-6, 6, 0], head: [-10, 8, 0], coat: [-30, 16, 0],
  L: { at: [0.46, 1.46, 0.1], pole: [1, -0.2, -0.4], hand: [0.4, 0.6, 0.2], curl: 10 }, R: { at: [-0.3, 0.96, 0.3], pole: [-1, -0.6, 0], curl: 0 },
  legL: g(0.14, 0.12, 0.3, 30), legR: g(-0.12, -0.12, 0.18, 34, -10),
};
const VAULT_TUCK = { ...VAULT_UP, root: [0, 0.92, 0], hips: [24, -10, 0], spine: [12, -4, 0], coat: [-40, 20, 0], R: { at: [-0.18, 0.96, 0.36], pole: [-1, -0.6, 0], curl: 0 }, legL: g(0.14, 0.2, 0.52, 40, -10), legR: g(-0.12, 0.02, 0.44, 44, -14) };
const VAULT_DOWN = { ...STAND, root: [0, 0.92, 0], coat: [-10, 12, 0], L: { at: [0.4, 1.2, 0.0], pole: [1, -0.3, -0.4], curl: 14 }, legL: g(0.14, 0.08, 0.06, 6), legR: g(-0.12, -0.08, 0.06, 6) };
EXTRA_MOVES.push(['warden vault', 0.9, seq([[0, VAULT_UP], [0.08, VAULT_TUCK], [0.42, VAULT_TUCK], [0.6, VAULT_DOWN, 'ease'], [0.9, VAULT_DOWN]])]);

// ---- how each is played (src/feel/anim.js and wizard.js's act) ----
// clip: the move's name; legs: 'free' lets him walk out of a held pose (the upper body keeps it), 'all' takes all
// of him; loop: held as long as asked; out: how long it fades out at its end (s); blade: where the blade's point is to
// be laid (left, up, forward as he faces), over the act's time, and how much (k); next: what follows at once.
const B = (x, y, z, k = 1) => ({ v: [x, y, z], k });
export const ACTS = {
  'slip away': { clip: 'warden slip away', legs: 'all', out: 0.2, blade: () => B(0.45, 0.6, 0.65) },
  'slip left': { clip: 'warden slip left', legs: 'all', out: 0.2, blade: () => B(0.45, 0.6, 0.65) },
  'slip right': { clip: 'warden slip right', legs: 'all', out: 0.2, blade: () => B(-0.3, 0.45, -0.85) },
  'slip forward': { clip: 'warden slip forward', legs: 'all', out: 0.2, blade: () => B(-0.15, 0.2, -1) },
  composure: { clip: 'warden composure', legs: 'all', out: 0.06, blade: (t) => (t < 0.48 ? B(-0.45, -0.75, -0.5) : B(0.1, 0.25, 1)), next: 'ready' },
  ready: { clip: 'warden ready', legs: 'free', loop: true, out: 0.18, blade: () => B(0.1, 0.25, 1) },
  counter: { clip: 'warden counter', legs: 'all', out: 0.18, blade: (t) => B(0.1, 0.25, 1, 1 - clamp((t - 0.36) / 0.26, 0, 1)) }, // (feel/motion2: the blade stays as it lay in the ready stance)
  set: { clip: 'warden set', legs: 'free', loop: true, out: 0.15 },
  thrust: { clip: 'warden thrust', legs: 'all', out: 0.2, blade: (t) => B(0, 0.05, 1, 1 - clamp((t - 0.4) / 0.3, 0, 1)) },
  turn: { clip: 'warden turn', legs: 'all', out: 0.18, blade: (t) => (t < 0.06 ? B(1, 0.1, 0.2) : B(-1, 0.15, 0.3, 1 - clamp((t - 0.3) / 0.3, 0, 1))) },
  ward: { clip: 'warden ward', legs: 'free', loop: true, out: 0.12, blade: () => B(0, 1, 0.08) },
  rise: { clip: 'warden rise', legs: 'free', out: 0.4, blade: () => B(0, 0.12, 1) }, // (feel/motion2: levelled at him)
  release: { clip: 'warden release', legs: 'all', out: 0.25, blade: () => B(0, -0.15, 1) },
  aftermath: { clip: 'warden aftermath', legs: 'free', out: 0.5, blade: (t) => (t < 0.6 ? B(0, -0.15, 1) : B(0, -1, 0.15)) },
  // (the Ashen Verdict, from her side)
  'poise left': { clip: 'warden poise left', legs: 'all', out: 0.06, blade: (t) => (t < 0.3 ? B(-0.45, -0.75, -0.5) : B(0.1, 0.25, 1)), next: 'ready' },
  'poise right': { clip: 'warden poise right', legs: 'all', out: 0.06, blade: (t) => (t < 0.3 ? B(-0.1, -1, 0.15) : B(0.1, 0.25, 1)), next: 'ready' },
  'poise away': { clip: 'warden poise away', legs: 'all', out: 0.06, blade: (t) => (t < 0.3 ? B(-0.45, -0.75, -0.5) : B(0.1, 0.25, 1)), next: 'ready' },
  'poise forward': { clip: 'warden poise forward', legs: 'all', out: 0.06, blade: (t) => (t < 0.3 ? B(-0.4, -0.75, -0.55) : B(0.1, 0.25, 1)), next: 'ready' },
  sentence: { clip: 'warden sentence', legs: 'free', out: 0.3, blade: (t) => (t < 0.2 ? B(-0.45, -0.75, -0.5) : B(0, 0.1, 1)) },
  judgement: { clip: 'warden judgement', legs: 'all', out: 0.25, blade: (t) => (t < 0.5 ? B(0, 0.04, 1) : B(0, -1, 0.12, 1 - clamp((t - 0.9) / 0.2, 0, 1))) },
  vault: { clip: 'warden vault', legs: 'all', out: 0.12, blade: (t) => (t < 0.5 ? B(1, -0.08, 0.15) : B(0.45, 0.4, 0.75, 1 - clamp((t - 0.5) / 0.3, 0, 1))) },
  'hit front': { clip: 'warden hit front', legs: 'all', out: 0.15 },
  'hit back': { clip: 'warden hit back', legs: 'all', out: 0.15 },
  'hit left': { clip: 'warden hit left', legs: 'all', out: 0.15 },
  'hit right': { clip: 'warden hit right', legs: 'all', out: 0.15 },
};
void D2R; void keys;
