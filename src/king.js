// Orvane, the Ashen King: a sorcerer-king out of the ashes of a burnt kingdom, this game's own. Two arms, ash-grey skin
// crossed by ember fissures, a crown of black horn grown from his skull, a long ragged mantle. Called into the meadow by
// whoever plays (the spell `king` in the book, or ?king), and no one's.
//
// He is not a pattern. His mind (king-mind.js) sees what there is to see, with a reaction time, and decides; this
// file is his body and his craft: it carries out what he decides, as well as his body lets it.
//
//   His body      Life (LIFE), as a man's, hardened: no gates, no floors, no passive immunity. What survives him is
//                 skill: he sees things coming and is not there, blocks with his forearms, raises a Null Veil against
//                 a spell (it cannot be held while he cuts), or an Ember Ward against a domain; and his Mending, which
//                 costs ember and a moment of quiet, and weakens as he is hurt (a severed hand stays lost until his
//                 mending is strong again; two Sparks close together make it so).
//   His energy    Ember (CE_MAX) for every working, regained slowly; strain, from his Court, the Rift, a forced
//                 reset and grave wounds, slows him, his signs and his healing, and does not go away.
//   His wounds    Cuts where he was cut (body.cut). Forearms severed (by great cuts, by a Hollow Purple): fewer blows;
//                 without both hands no sign (no Court) and no Rift. Legs struck hard: a limp. Unlimited Void: his
//                 mind overrun, no Court until he resets it.
//   His craft     Rend: an unseen edge at any range, sent by a gesture (or none), leading whoever it is sent at; cover
//                 stops it, and is cut. Sunder: only on contact (he lunges to touch), an edge as deep as what it
//                 touches. Fault: Sunder driven through the ground, cracking out from his palm. The Pyre: a lance of
//                 fire drawn from his chest and thrown, only at what both edges have already opened, one foe at a
//                 time, unless in his Court. The Rift: both hands drawn apart along a line, three words, and a
//                 warning; then a cut through everything on it. The Ashen Court: a ring of black stones and a throne
//                 risen behind him, no wall; Sunder on whatever lives, Rend on all else, until it ends; hurt him
//                 enough and it fails, and his craft is burnt out a while. The Spark: never at will; it comes to his
//                 blows, more when he is focused, and in a run once it has.
//
// The World stops him as it stops everything; what strikes him then lands when time moves. Winding time back undoes
// what struck him in what is undone. R puts everything back and he is gone.
//
//   createKings(deps)  -> the King and, if a second seal is broken while he stands, another (each its own mind)
import * as THREE from 'three';
import { onlyShown } from './cull.js';
import { createBody, SCALE, TALL } from './king-body.js';
import { createMind, MELEE, TOUCH, COST } from './king-mind.js';
import { createAnimator, TIMING } from './king-anim.js';
import { why } from './why.js';
import { feelBus } from './feel/bus.js';
import { combatHud } from './combat-hud.js'; // (ui/combat)
import { createCuts, createFault, createRift, createArrow, createBlast, CUT } from './king-fx.js';
import { createCourt } from './king-court.js';
import * as KFX from './king-fx.js';
import { GUARD } from './guard.js';
import { createStatus, reachOf, segReachOf } from './entities.js';
import { SITES, PADS } from './structures.js';
import { SUN } from './air.js';
import { createPresence } from './king-world.js';
import { createTrails } from './king-trails.js';
import { createCondition } from './condition.js';
import { loadClips } from './king-clips.js';
import { loadModel } from './king-model.js';
import { VERDICT, FPS, sec } from './king-verdict.js';
import { createVerdictFx } from './king-verdict-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const wrap = (a) => a - Math.round(a / TAU) * TAU;
const q0 = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
// (his authored body, king-model.js, in place of the one made in code, until the art is final: ?model=authored, or a
// build made with VITE_KING_MODEL=authored, where ?model=procedural gives the old one back; and always in Boss Mode,
// ?boss=<id>, with his aura: docs/BOSS-MODE.md)
const MODEL = (q0.get('model') ?? (q0.has('boss') ? 'authored' : null) ?? import.meta.env?.VITE_KING_MODEL) === 'authored' ? './king/orvane_model.glb' : null;

/** His life: a man's body, hardened (the General has 2600; a full Nova Within at its heart is 3200). */
export const LIFE = 3000;
/** Ember: how much, and how fast it comes back (per s, fresh). */
export const CE_MAX = 100, CE_REGEN = 1.15;
/** How far his Court's sure-hit reaches (m); tunable (?king-r=200). Narrowed when he chooses. */
export const COURT_R = clamp(Number(q0.get('king-r')) || 48, 12, 220);
const COURT_NARROW = 0.55, COURT_MOST = 16, COURT_BREAKS = 0.09, BURNOUT = 9, UPKEEP = 1.6;
/** What gets through: reinforced and aware; caught (mid-sign, overloaded); a guard against blows; the Null Veil against a spell, and against a blast. */
const AWARE = 0.85, GUARDED = 0.35, AMP_TECH = 0.3, AMP_BLAST = 0.55, AMP_LAST = 1.3;
/** How long the invitation is held before it is let go (s). */
const INVITE = 1.6;
const KEEP = 'small-magic.king';
/** What a General's blow does to him, for what one does to anything else (a General's blows are made for Generals). */
const GENERAL_BLOW = 7;
/** Speeds (m/s): walking; running; a burst (the step that "vanishes"). */
const WALK = 3.2, RUN = 9.5, DASH = 22;
/** (feat/presence) How fast he walks, by his mood (m/s): never a run. A heavy man's walk: long, unhurried steps when he is
 * bored of you, longer and quicker ones when he means it. Distance he will not walk he takes in one burst (`surge`). */
const PACE = { contempt: 1.45, amused: 1.7, interested: 2.0, serious: 2.2 };
/** The burst: gathered (s), crossed (s), arrived and settled (s); how far it will not be walked (m beyond his range). */
const SURGE = { gather: 0.22, cross: 0.32, settle: 0.46, beyond: 5, rest: 1.8 };
const D2R = Math.PI / 180;
/** Rend's speed (m/s): it is very fast, not instant. */
const CUT_SPEED = 150;
/** How long, at least, from the first sign of a Rend to its landing (s): long enough to be read and answered. */
const REND_LEAD = 0.45;
/** How long the pin reaches before it closes (s), its red ring shown the whole time: out of reach by then, and it misses. */
const PIN_GRIP = 0.45;
/** How hard each thing of his lands, at full output: on whoever plays (their life is 100), on a General, on another King. */
const HIT = {
  jab: [7, 100, 50], cross: [9, 110, 60], hook: [9, 105, 55], piston: [4, 60, 30], upper: [11, 125, 70], kick: [12, 140, 80], axe: [16, 200, 110], hammer: [14, 170, 95], pin: [5, 0, 0], slam: [14, 0, 0],
  blink: [12, 160, 95], blade: [7, 70, 40], sigil: [16, 220, 130], wave: [13, 160, 100], talon: [11, 150, 90], dive: [24, 420, 260], shard: [6, 60, 40], guardBreak: [15, 190, 110],
  flick: [10, 60, 60], volley: [8, 45, 45], great: [20, 240, 220], sunder: [34, 320, 390], fault: [18, 180, 160], pyre: [60, 900, 1300], thermo: [45, 1300, 900], sure: [10, 180, 90], rift: [70, 2600, 1400],
};
/** The Spark: its chance on a blow (fresh, at full focus) and in a run; what it does (the blow, raised to a power). */
const BF_BASE = 0.022, BF_FOCUS = 0.06, BF_ZONE = 0.3, BF_POWER = 2.6;
/** Posture: how far he can be thrown off balance before he breaks (each parry, each heavy hit, each counter adds to it);
 * how fast it settles again (per s, after a moment without more), slower the more he is hurt (by quarters of his life);
 * how long he stays broken, and how much more gets through to him then. */
const POSTURE = 100, POSTURE_REGEN = 5, POSTURE_WAIT = 3, POSTURE_BY_LIFE = [0.1, 0.33, 0.66, 1], BROKEN = 3.2, BROKEN_TAKES = 1.6;
/** Where his life turns him from one way of fighting to the next: the Duelist, the Predator, the Calamity. How much of
 * a blow's weight throws him, in each. */
const PHASE_AT = [0.66, 0.33], PHASE_POSTURE = [1, 0.9, 0.8];
/** His blows that cannot be met with a staff (a grab; one that breaks a guard; one brought down from above): dodge them. */
const PERIL = new Set(['axe', 'pin', 'guardBreak']);
/** His heavy blows: turned aside cleanly, they throw him back and open him. */
const HEAVY = new Set(['kick', 'axe', 'hammer', 'upper', 'sunder', 'blink', 'guardBreak']);

const kept = (() => { try { return JSON.parse(localStorage.getItem(KEEP) ?? '{}'); } catch { return {}; } })();
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch { /* nowhere to keep it */ } };

/** What he says, when it comes to him (king-mind.js `lines`). (ui/combat: ui/copy/COPY-AUDIT.md. He is assured and
 * economical: the reactions it cut are left out here, and what is left is said on one budget for the encounter, `say`.) */
const LINES = {
  phase2: 'Enough measuring.', phase3: 'Then burn.',
  wager: 'Strike first.', wagerLost: 'Good. My turn.', notBad: 'Better.', wheel: 'It learns. So do I.', dodge: 'Move.', getUp: 'Up.', bored: 'Dull.',
  time: 'You stilled the world. Clever.', proud: 'You fought well.',
};
/** (ui/combat) His great words: the Rift's three beats (its tell: always said, one at a time), his Court and the Pyre
 * named on their first casting only. His edges and veil are not captioned: they are read. */
const WORDS = { riftA: 'By this hand', riftB: 'along this line', riftC: 'all things part', kingDomain: 'The Ashen Court', pyre: 'Pyre' };

// ---- what is shown over the view: his band, his words, his card (ui/combat: src/combat-hud.js) ----
function createHud(slot) { return combatHud()?.boss(slot) ?? null; }

// ---- who is who, to his mind: a number for each that it can know them by ----
const ids = new WeakMap();
let nextId = 1;
const idOf = (e) => { if (!e) return null; let i = ids.get(e); if (!i) { i = nextId++; ids.set(e, i); } return i; };

export function createKing({ air, world, ruin, fx, fire, scene, camera, walker, entities, player, spells: other = {}, mahoraga = null, domain = null, cry = null, sfx = null, grade = null, compile = null, slot = 0, bodyData = null, interruptPlayer = null, guard = null, presence = null }) {
  const U = air.uniforms, rnd = fx.rnd;
  const ground = (x, z) => Math.max(world.ground(x, z), world.water - 1.3);
  const hud = createHud(slot);
  const thrift = () => Boolean(grade?.name?.startsWith('low'));
  const cuts = createCuts(scene, thrift() ? 400 : 640), faultFx = createFault(air, scene, world), rift = createRift(scene), arrow = createArrow(air, scene), blastFx = createBlast(air, scene);
  const courtMesh = createCourt({ air, scene });
  const verdictFx = createVerdictFx({ scene, camera, ground, air });
  const sound = (what, o = {}) => sfx?.cue(what, o);
  const mind = createMind(), anim = createAnimator();
  const heldP = { P: null, t: 0 }; // (feel/anim: his pose, held on threes)
  let cutPose = false; // (feel/motion2: the next pose is cut to, not sprung to: a break's reaction on its own frame)
  // (what his newer craft is seen by: floating blades, fractures laid on the ground, the cues on him before a blow, ember
  // shards, the sparks of a parry, the ghost he leaves where he blinked from; each pooled, made once)
  const mk = (f, ...a) => { try { return f ? f(...a) : null; } catch (e) { console.warn('king fx:', e?.message ?? e); return null; } };
  /** What he shows before a blow (a glint: parry it; a red ring: get out of it), as it is shown: for the eye, and kept a
   * moment for whoever watches for it (the checks' player reads it as a person would). */
  const cueLog = [];
  const cue = (p, kind, scale = 1, eta = null) => { halo?.flash(p, kind, scale); if (kind === 'peril' && !slot) hud?.peril(p, eta); /* (ui/combat) */ cueLog.push({ kind, t: myClock, eta, scale }); if (cueLog.length > 40) cueLog.shift(); if (kind === 'parry' || kind === 'peril') { why.tell({ by: 'Orvane', kind, eta, move: moveNow() }); feelBus.emit('tell', { kind, eta, at: p.clone?.() ?? p, move: moveNow() }); } };
  // (what he is doing, by name, for the log: the blow inside a string, or the act)
  const moveNow = () => (act ? (act.kind === 'combo' ? act.sub?.kind ?? act.chain?.[act.i] ?? 'combo' : act.kind) : 'idle');
  let sparkNow = false;
  const verdictPractice = slot === 0 && q0.has('verdict');
  let verdictNext = 0, verdictLast = null, drillAt = null, drillAsk = 0, drillRetake = 0;
  const verdictTimeline = [
    ...VERDICT.events.map(([frame, name]) => ({ frame, name })),
    ...VERDICT.hits.map((hit) => ({ frame: hit.warn, warn: hit })),
    ...VERDICT.hits.map((hit) => ({ frame: hit.frame - FPS * 0.12, commit: hit })),
  ].sort((a, b) => a.frame - b.frame || Number(!a.warn) - Number(!b.warn));
  const bladeFx = mk(KFX.createBlades, scene, 6), sigilFx = mk(KFX.createSigils, scene, world), halo = mk(KFX.createHalo, scene), shardFx = mk(KFX.createShards, scene, 32), sparks = mk(KFX.createSpark, scene), ghosts = mk(KFX.createAfterimage, scene);
  const trails = mk(createTrails, scene, 4);
  const TRAILED = [['RHandEnd', 0.04], ['LHandEnd', 0.04], ['RToeEnd', 0.05], ['LToeEnd', 0.05]];

  // ---- his body: worked out away from the page, as the General's is (or the first King's, shared) ----
  let body = null, prepared = false, warmFor = 0, data0 = null;
  const ready = new Promise((resolve) => {
    const made = (data) => {
      data0 = data;
      try { body = createBody({ air, ground: (x, z) => ground(x, z), thrift, ...(data ? { data } : {}) }); } catch (e) { console.warn('The King could not be made:', e); resolve(null); return; }
      scene.add(onlyShown(body.root));
      const shown = () => { if (phase === 'idle') { body.root.position.set(0, -500, 0); body.root.visible = false; } warmFor = 3; prepared = true; resolve(body); };
      if (compile) { body.root.position.set(0, -500, 0); body.root.visible = true; Promise.resolve(compile(body.root)).catch(() => {}).then(shown); } else shown();
    };
    if (bodyData) { bodyData.then((d) => made(d)); return; }
    if (MODEL) { loadModel(MODEL).then(made).catch((e) => { console.warn('his authored body could not be loaded:', e?.message ?? e); made(null); }); return; }
    const fine = grade?.name?.startsWith('low') ? 0.0145 : grade?.name?.startsWith('medium') ? 0.0122 : 0.0105;
    try {
      const w = new Worker(new URL('./king-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { made(e.data); w.terminate(); };
      w.onerror = (e) => { console.warn('The King worked out on the page instead:', e.message); w.terminate(); setTimeout(() => made(null), 0); };
      setTimeout(() => w.postMessage({ fine }), 2600);
    } catch { setTimeout(() => made(null), 2600); }
  });

  // ---- he, as an entity ----
  const me = {
    name: 'Orvane', faction: 'wild', boss: true, king: true, alive: false, solid: true, radius: 0.55, height: TALL * 0.97,
    pos: V(), status: createStatus(),
    takes: (h) => takes(h),
    voidHit: (o) => voidHit(o), voidOver: (o) => voidOver(o), head: (out) => (body ? body.at('Head', out) : out.copy(me.pos).setY(me.pos.y + TALL * 0.9)), breaksOut: false, spared: false,
    /** What of his is on its way at whom (for another King's eyes): { kind, at: entity, eta, pos, dir, from }. */
    threats: [],
    threatN: 0,
    get airborne() { return lift > 0.4; },
  };
  const myId = idOf(me);

  // ---- how things stand ----
  // phase: idle; invite (the seal held); enter (he comes); fight; gone (he has left, what he cut coming due); look (posed)
  let phase = 'idle', held = 0, life = LIFE, lifeShown = LIFE, ce = CE_MAX, strain = 0, mend = 1, burnt = 0, brain = 0, resetUsed = false;
  let seq = null, act = null, clock = 0, myClock = 0, cool = 0, yaw = 0, rootY = 0, lift = 0, vy = 0, speed = 0, runK = 0, legs = 1, burnFor = 0;
  let amp = 0, ampCool = 0, ward = false, guardFor = 0, overload = 0, daze = 0, focusE = null, downs = 0, wasFelled = false, timeSeen = false;
  let zone = 0, bfChain = 0, bfAt = -99, hurtCast = 0, sinceHurt = 99;
  // his balance, his phase, his own time made to drag, the cold in him, what pulls at him
  let feelK = 1;
  const shotPool = [], shotMid = new THREE.Vector3();
  let posture = 0, postureAt = -99, brokenFor = 0, phaseN = 1, lagFor = 0, lagK = 1, chill = 0, iceFor = 0, pulled = 0, hover = false, lastMeet = null, lastMeetAt = -99, parriedN = 0;
  const ext = V();
  /** Where he was, as the world's time went (for winding it back): a few a second, a minute of them. */
  const history = [];
  // what is seen of his hurt, owed to his life (condition.js): every gash a debt; no look of hurt kept apart from life
  const cond = createCondition({ max: LIFE, full: 1400 });
  let missingWas = 0;
  const hands = { LFore: 1, RFore: 1 };
  const lost = { LFore: false, RFore: false };
  const vel = V(), want = V(), tmp = V(), tmp2 = V(), tmp3 = V(), handW = V(), handW2 = V(), spawn = V();
  const slide = { on: false, from: V(), to: V(), t: 0, dur: 0.3, arc: 0 };
  const pending = [], owed = [], cutsOwed = [];
  // what is done to the eye and the world
  let stopFor = 0, slow = 0, shake = 0, fovK = 0, white = 0, dark = 0, lockK = false;
  const tint = [0.5, 0.06, 0.05, 0.2], inks = [];
  let ink = 0, inkT = 0;
  const view = { k: 0, eye: V(), target: V() };
  const light = { x: 0, y: -999, z: 0, r: 20, c: [2.6, 0.9, 0.25], power: 0 };
  // what he looks like now
  let hitFx = 0, wound = 0, heal = 0, burn = 0, press = 0, gone = 0, enter = 1, jaw = 0, chant = 0, hitPose = null;
  // what he does to the day (king-world.js): how lit he is (0 soot .. 1 burning), a flare of it, his footfalls
  // (`cardFor`: how much longer his name stays up once the fight has begun under it)
  let cardFor = 0;
  let ignite = 1, flareT = 0, strideD = 0, footSide = 1, vxSpin = 0, quenchFor = 0, quenchCool = 0, coldFelt = 0, coldAt = -99;
  const atmos = { eclipse: 0, slide: 0, burn: 0, flare: 0, ash: 0, embers: 0, heat: 0, hush: 0, grain: 0, at: V(), tall: TALL, direct: false };
  /** The heat blown out of him (his coming, a phase): where, how far it has gone (m), how strong (0..1). */
  const shock = { c: V(), R: 0, P: 0, Rmax: 0, t: -1 };
  /** Heat blown out of him over the meadow from `c` to `R` m: the eye's shock, the grass thrown flat, fire run out over the ground. */
  function heatBlast(c, R, ring = true) { shock.c.copy(c); shock.Rmax = R; shock.t = 0; if (ring) presence?.ring(c, R, 1.3); body?.cloth?.blast(c.clone().setY(rootY + 0.3), 8); }
  const lastFoot = V(), clothWind = { x: 0, z: 0, k: 0 };
  // (feat/presence) how he really went, for his body: velocity and acceleration from where he was put, his turning
  let surgeAt = -99, yawV = 0, turnedN = -1, tickN = 0, surpriseK = 0;
  const went = { x: 0, z: 0, vx: 0, vz: 0, ax: 0, az: 0, yaw: 0, yawV: 0, on: false };
  let stepsNow = [];
  // (feat/presence: his authored clips, Blender-made on his own skeleton; a move named for a clip plays it, blended in
  // and out over his procedural body)
  let clips = null;
  if (typeof document !== 'undefined') loadClips('./king/orvane_clips.glb').then((c) => { clips = c; }).catch((e) => console.info('no clips for him:', e?.message ?? e));
  const fk = { q: {}, hips: [0, 0, 0], w: 0 };
  let fkName = null, fkT = 0, fkWas = false;
  const watch = { boomWas: 'idle', holeWas: 'idle', atomicWas: 'idle', atomicHit: false, cutSeen: 0, purpleWas: 'idle', purpleHit: false, purpleP: V(), purpleV: V(), shockWas: 0, novaId: 0, lanceId: 0, domainId: 0, shrineId: 0, burstId: 0, sheetId: 0, holeId: 0, twistId: 0 };
  // what he says
  let sayLeft = 0, sayAt = -99;
  // (ui/combat) one budget for the encounter (COPY-AUDIT): his coming and his going are always said; in the fight, four
  // lines at most: each phase once, "Up." once, and two reactions at most, never within 18 s of another. What is not
  // said when it comes is not said later.
  const SPEECH = { left: 4, reacts: 0, reactAt: -99, said: new Set() };
  const REACT = new Set(['notBad', 'wheel', 'time', 'dodge', 'wager', 'wagerLost']);
  const say = (text, lasts = 2.6, spend = false) => { if (text && spend) { if (SPEECH.left <= 0) return false; SPEECH.left--; } hud?.say(text); sayLeft = text ? lasts : 0; sayAt = myClock; return true; };
  void cry;
  const shout = (key) => {
    const w = WORDS[key]; if (slot || !w) return;
    if (key === 'kingDomain' || key === 'pyre') { if (SPEECH.said.has(key)) return; SPEECH.said.add(key); }
    hud?.say(w, { ink: 0.22 }); sayLeft = key === 'riftC' ? 1.5 : key.startsWith('rift') ? 0.9 : 1.8; sayAt = myClock;
  };
  const speak = (key) => {
    const l = LINES[key]; if (!l || myClock - sayAt < 3.2 || SPEECH.said.has(key)) return;
    if (REACT.has(key) && (SPEECH.reacts >= 2 || myClock - SPEECH.reactAt < 18)) return;
    if (!say(l, key === 'dodge' ? 1.4 : 2.6, true)) return;
    SPEECH.said.add(key); if (REACT.has(key)) { SPEECH.reacts++; SPEECH.reactAt = myClock; }
    // (said with his face: a short laugh at what amuses him, the mouth open on a word that is a threat)
    if (['notBad', 'flash', 'missed', 'wagerLost', 'counter'].includes(key)) { jaw = 0.55; if (key !== 'counter') sound('laugh', { p: me.pos.clone() }); }
    else if (key === 'sever' || key === 'interrupt') jaw = 0.35;
  };

  const fwd = (out = tmp) => out.set(Math.sin(yaw), 0, Math.cos(yaw));
  const right = (out = tmp2) => out.set(-Math.cos(yaw), 0, Math.sin(yaw));
  const hand = (which, out) => (body ? body.at(which, out) : out.set(me.pos.x, rootY + 1.4 * SCALE, me.pos.z));
  const stop = (frames) => { stopFor = Math.max(stopFor, frames / 60); };
  const jolt = (k) => { shake = Math.min(1.3, Math.max(shake, k)); };
  const frozen = () => Boolean(other.time?.stopped);
  const centreOf = (e, out = V()) => out.set(e.pos.x, e.pos.y + (e.height ?? 1.8) * 0.55, e.pos.z);
  const handsUp = () => Object.values(hands).filter((v) => v >= 0.95).length;
  const tech = () => burnt <= 0 && !(amp > 0 && !domainOn) && !ward && overload <= 0;

  // ===================================================================================== who is there, and what he sees
  const kindOf = (e) => e === player ? 'player' : e.adaptation ? 'general' : e.king ? 'king' : 'other';
  const foeVel = new WeakMap();
  /** The hamlet: its middle, and each building. */
  const hamlet = () => {
    if (!ruin) return { centre: V(4, 0, 27).setY(ground(4, 27)), sites: [], r: 0 };
    const sites = Object.entries(SITES).map(([name, [x, z]]) => ({ name, p: V(x, ground(x, z), z), pad: PADS.find((p) => p.name === name) }));
    const c = sites.reduce((s, x) => s.add(x.p), V()).divideScalar(Math.max(1, sites.length));
    c.y = ground(c.x, c.z);
    const r = Math.max(14, ...sites.map((s) => Math.hypot(s.p.x - c.x, s.p.z - c.z) + 6));
    return { centre: c, sites, r };
  };
  let H0 = null;
  const theHamlet = () => (H0 ??= hamlet());
  function castingOf(e) {
    if (e !== player) return null;
    const { atomic, purple, blast, cleave, hole } = other;
    if (atomic?.phase === 'gather') return { key: 'atomic', k: atomic.charge + 0.5 * atomic.range };
    if (purple && purple.phase === 'form') return { key: 'purple', k: 0.6 };
    if (blast?.phase === 'gather') return { key: 'explosion', k: 0.6 };
    if (cleave && (cleave.phase === 'aim' || cleave.phase === 'draw')) return { key: 'cleave', k: cleave.phase === 'draw' ? 0.8 : 0.4 };
    if (domain && (domain.phase === 'sign' || domain.phase === 'burst')) return { key: 'domain', k: 0.8 };
    const sh = other.shrine;
    if (sh && (sh.phase === 'choose' || sh.phase === 'hush' || sh.phase === 'rise')) return { key: 'shrine', k: 0.7 };
    if (hole?.phase === 'open') return { key: 'singularity', k: 0.5 };
    const c = other.cast;
    if (c?.holding && c.charge > 0.2) return { key: c.key, k: c.charge };
    return null;
  }
  function foes() {
    const out = [];
    for (const e of entities.list) {
      if (e === me || !e.alive || !entities.hostile(me, e) || e.faction === 'debris') continue;
      const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z);
      if (d > 140) continue;
      // (how it moves: his own estimate, from where it was)
      let fv = foeVel.get(e);
      if (!fv) { fv = { p: e.pos.clone(), v: V() }; foeVel.set(e, fv); }
      const id = idOf(e);
      const A = e.adaptation;
      if (ruin && d < 60 && myClock - (fv.nearAt ?? -9) > 0.5) { fv.nearAt = myClock; const n = ruin.someNear?.(e.pos, 7); fv.near = n ? { x: n.x, y: n.y, z: n.z } : null; }
      const nearS = d < 60 ? fv.near : null;
      const H = theHamlet();
      out.push({
        id, ref: e, kind: kindOf(e), pos: e.pos, vel: fv.v, dist: d, height: e.height ?? 1.8, alive: e.alive, felled: Boolean(e.felled), guarding: Boolean(e.guarding),
        airborne: e === player ? !walker.grounded && e.pos.y - ground(e.pos.x, e.pos.z) > 1.2 : Boolean(e.airborne),
        casting: castingOf(e), dashAgo: e === player ? guard?.dashedAgo ?? 99 : 99,
        adapt: A ? { analysing: A.analysing?.kind ?? null, k: A.analysing?.k ?? 0, turns: A.turns ?? 0 } : null,
        crowd: 0, nearStructure: nearS ?? null,
        inHamlet: Boolean(ruin && H.sites.length && Math.hypot(e.pos.x - H.centre.x, e.pos.z - H.centre.z) < H.r * 0.8),
      });
    }
    for (const f of out) f.crowd = out.filter((o) => o !== f && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 12).length;
    return out;
  }
  function trackFoes(dt) {
    if (dt <= 0) return;
    for (const e of entities.list) {
      const fv = foeVel.get(e);
      if (!fv) continue;
      const vx = (e.pos.x - fv.p.x) / dt, vz = (e.pos.z - fv.p.z) / dt;
      if (Math.hypot(vx, vz) < 60) { fv.v.x += (vx - fv.v.x) * Math.min(1, dt * 10); fv.v.z += (vz - fv.v.z) * Math.min(1, dt * 10); }
      fv.p.copy(e.pos);
    }
  }
  /** What is coming at him that he could see: each a hazard for his mind (king-mind.js `answer`). */
  const prevPh = {}, ids2 = {}, boltIds = new WeakMap();
  let boltN = 0;
  /** A number for each time a thing begins (so that each is noticed afresh). */
  const edge = (key, ph, start) => { if (prevPh[key] !== ph && ph === start) ids2[key] = (ids2[key] ?? 0) + 1; prevPh[key] = ph; return `${key}${ids2[key] ?? 0}`; };
  function hazards() {
    const out = [], { atomic, purple, blast, cleave, hole, twister } = other, P = me.pos;
    const novaId = edge('nova', atomic?.phase, 'gather'), lanceId = edge('lance', purple?.phase, 'fly'), burstId = edge('burst', blast?.phase, 'gather'), sheetId = edge('sheet', cleave?.phase, 'draw'), holeId = edge('hole', hole?.phase, 'open'), twId = edge('tw', twister?.down ? 'down' : 'up', 'down'), domId = edge('dom', domain?.phase, 'sign'), shId = edge('sh', other.shrine?.phase, 'choose');
    const d2 = (p) => Math.hypot(p.x - P.x, p.z - P.z);
    if (atomic?.phase === 'gather') {
      const k = atomic.charge, Rn = 46 + 49 * atomic.range;
      out.push({ id: novaId, kind: 'nova', pos: atomic.centre, radius: Rn, eta: k < 1 ? (1 - k) * 2.5 + 0.15 : 0.15, from: idOf(player), power: 0.9 });
    }
    if (atomic?.phase === 'boom') {
      const dd = d2(atomic.centre), rate = Math.max(30, (atomic.shockR - watch.shockWas) * 60);
      if (atomic.shockR < dd) out.push({ id: `shock${novaId}`, kind: 'shock', pos: atomic.centre, radius: 95, eta: (dd - atomic.shockR) / rate, from: idOf(player), technique: true, power: 1 });
      watch.shockWas = atomic.shockR;
    } else watch.shockWas = 0;
    if (purple && purple.phase === 'fly' && watch.purpleV.lengthSq() > 4) {
      const v = watch.purpleV, sp = v.length(), dir = tmp3.copy(v).divideScalar(sp), rel = tmp.copy(me.pos).setY(rootY + TALL * 0.5).sub(purple.centre);
      const along = rel.dot(dir), miss = rel.addScaledVector(dir, -along).length();
      if (along > -1 && miss < purple.radius + 2.2) out.push({ id: lanceId, kind: 'lance', pos: purple.centre.clone(), dir: dir.clone(), eta: along / sp, technique: true, power: 0.4, from: idOf(player), clear: purple.radius + me.radius - miss });
    }
    if (blast?.phase === 'gather' && d2(blast.centre) < 22) { out.push({ id: burstId, kind: 'burst', pos: blast.centre, radius: 18, eta: 0.9, power: 0.2 }); }
    if (cleave && cleave.phase === 'draw') {
      const f = V(Math.sin(walker.yaw), 0, Math.cos(walker.yaw));
      out.push({ id: sheetId, kind: 'line', pos: walker.feet.clone(), dir: f, eta: 0.45, technique: true, power: 0.16, from: idOf(player) });
    }
    if (hole && (hole.phase === 'open') && d2(hole.centre) < hole.reach + 6) out.push({ id: holeId, kind: 'pull', pos: hole.centre, radius: hole.reach + 5, eta: 0.6, power: 0.15 });
    if (twister?.down && d2(twister.base) < 14) out.push({ id: twId, kind: 'storm', pos: twister.base, radius: 12, eta: 0.8, power: 0.1 });
    // the player's fire bolts, coming at him: each a thing he could bat aside
    for (const b of other.bolts ?? []) {
      if (!b?.v) continue;
      const rel = tmp.set(me.pos.x - b.p.x, rootY + TALL * 0.55 - b.p.y, me.pos.z - b.p.z), sp = b.v.length();
      if (sp < 2) continue;
      const along = rel.dot(b.v) / sp, miss = rel.addScaledVector(b.v, -along / sp).length();
      if (along > 0 && along < 14 && miss < 1.6) { let id = boltIds.get(b); if (!id) { id = `bolt${++boltN}`; boltIds.set(b, id); } out.push({ id, kind: 'bolt', ref: b, pos: b.p.clone(), dir: b.v.clone().normalize(), eta: along / sp, power: b.big ? 0.3 : 0.12, from: idOf(player), technique: true }); }
    }
    // ground burning under him
    if (fire && fire.near(P.x, P.z, 1.4) > 0 && !(act?.kind === 'pyre')) out.push({ id: `fire${Math.floor(myClock / 3)}`, kind: 'burst', pos: P.clone().add(V(rnd(0.5), 0, rnd(0.5))), radius: 4, eta: 0.5, power: 0.05 });
    // a domain being made over him
    if (domain && (domain.phase === 'sign' || domain.phase === 'burst') && domain.centre) {
      out.push({ id: domId, kind: 'domain', pos: domain.centre, radius: domain.radius, eta: domain.phase === 'sign' ? 0.9 : 0.35, power: 1, from: idOf(player) });
    }
    const sh = other.shrine;
    if (sh && (sh.phase === 'choose' || sh.phase === 'hush' || sh.phase === 'rise') && sh.centre && d2(sh.centre) < (sh.size ?? sh.radius ?? 30) + 4) {
      out.push({ id: shId, kind: 'domain', pos: sh.centre, radius: sh.size ?? sh.radius ?? 30, eta: sh.phase === 'choose' ? 1.2 : 0.5, power: 0.6, from: idOf(player), closed: true, noClash: true });
    }
    // a General's blow, wound up at him; another King's cuts, sent at him
    for (const e of entities.list) {
      if (e === me || !e.alive || !entities.hostile(me, e)) continue;
      const s = e.strikeIn;
      if (s && (s.on === me || Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < 7.5)) out.push({ id: `g${idOf(e)}:${s.kind}:${Math.round((myClock + s.eta) * 4)}`, kind: 'strike', pos: e.pos, dir: tmp.set(P.x - e.pos.x, 0, P.z - e.pos.z).normalize().clone(), eta: s.eta, power: s.power, from: idOf(e) });
      for (const t of e.threats ?? []) if (t.at === me) out.push({ ...t, from: idOf(e) });
    }
    return out;
  }
  function selfView() {
    const H = handsUp();
    return {
      pos: me.pos, life: life / LIFE, ce, strain, hands: H, legs, burnt, mend, overload: overload > 0, airborne: lift > 0.4, phase: phaseN, posture: posture / POSTURE, blades: bladesLive.filter((b) => b.st !== 'gone').length, ashfallUsed,
      free: !act || act.loco, cancelable: Boolean(act?.cancel?.()),
      domainUp: domainOn, domainR, domainFor: domainSince, ampUp: amp > 0, wardUp: ward, resetUsed,
      canAmp: ce >= COST.veil && ampCool <= 0 && amp <= 0, canWard: H >= 2 && ce >= COST.ward + 2,
      canDomain: H >= 2 && burnt <= 0 && brain <= 0 && !domainOn && overload <= 0, canRift: H >= 2 && burnt <= 0 && !domainOn,
      runSpeed: RUN * moveK(), dashSpeed: DASH * moveK(),
    };
  }
  const moveK = () => (1 - 0.28 * strain) * (0.55 + 0.45 * legs) * me.status.pace;

  // ===================================================================================== striking
  /** One of his hits on one; `pk` [player, General, King] amounts at full output. Says what it did. */
  function strike(o, kind, pk, { push = 0, lift: up = 0, dir = null, counter = false, out = mind.output, bf = 1, breaks = true, parry = 'parry', heavy = false, src = 'body' } = {}) {
    if (!o?.alive || !o.takes) return 0;
    const d = dir ?? tmp3.set(o.pos.x - me.pos.x, 0, o.pos.z - me.pos.z).normalize().clone();
    const k = out * bf;
    if (o === player) return strikePlayer(kind, pk[0] * k, { push, lift: up, dir: d, breaks, parry, heavy, src });
    if (o.king) { o.takes({ kind, phenomenon: kind, amount: pk[2] * k, at: me.pos.clone(), dir: d, push, lift: up, from: me }); return pk[2] * k; }
    const guarded = o.guarding;
    let amount = pk[1] * k * (guarded ? 0.6 : 1);
    stats.dealt[kind] = (stats.dealt[kind] ?? 0) + amount; stats.n[kind] = (stats.n[kind] ?? 0) + 1;
    const A = o.adaptation;
    // (Sunder bites as deep as what it touches needs, as far as he can)
    if (kind === 'sunder' && A) { const r = A.resist('sunder'); amount = r > 0.02 ? Math.min(1300, amount / Math.max(r, 0.3)) : amount; }
    const an = A?.analysing;
    o.takes({ kind, phenomenon: kind, amount, at: me.pos.clone(), dir: d, push, lift: up, from: me });
    // (what it did he can see on it: as much as it has learned of it)
    if (A) mind.dealt({ id: idOf(o), kind, k: A.resist(kind) });
    // the wheel, knocked back: a heavy blow of another kind while it is taking one apart (this game's rule)
    if (counter && an && an.kind !== kind && A.interrupt && !domainOn) { const j = A.interrupt(kind, 0.45 + 0.35 * clamp(amount / 600, 0, 1)); if (j) wheelJolted(o, j); }
    return amount;
  }
  /**
   * A blow of his reaching whoever plays: their dash (guard.js) may have slipped it. `parry` (the kind of blow: 'parry',
   * one his glint tells the timing of; 'peril', one that must be got out of; 'shot', what flies) is kept for how it is
   * told and remembered; `heavy`: a heavy blow, slipped perfectly, leaves him overreached and open; `src`: his body, a
   * blade, a shard.
   */
  function strikePlayer(kind, amount, { push = 0, lift: up = 0, dir = null, breaks = true, parry = 'parry', heavy = false, src = 'body' } = {}) {
    const r = guard?.meet({ kind: parry, from: me }) ?? null;
    lastMeet = r; lastMeetAt = myClock;
    why.met({ by: 'Orvane', move: moveNow(), result: r, ago: guard?.dashedAgo, peril: parry === 'peril' });
    mind.met?.(r, parry);
    if (r === 'perfectDodge') { slipped(centreOf(player, V()), heavy, src); return 0; }
    if (r === 'dodge') { feelBus.emit('slip', { at: centreOf(player, V()), foe: me.pos.clone(), player: player.pos.clone(), move: moveNow() }); return 0; }
    const was = player.life, way = (dir ?? tmp3.set(player.pos.x - me.pos.x, 0, player.pos.z - me.pos.z)).clone().setY(0).normalize();
    const spark = sparkNow; sparkNow = false;
    player.takes({ kind: 'blow', phenomenon: kind, amount, at: me.pos.clone(), dir: way, push, lift: up, from: me, move: moveNow(), peril: parry === 'peril', spark });
    if (breaks && amount >= 6 && player.life < was) interruptPlayer?.();
    return amount;
  }
  /**
   * A blow that finds them gone because they dashed: had it landed where the dash began, and had the dash begun just
   * before it, it was slipped perfectly. (Dashing away is a slip too: it is judged from where they were, not where the
   * dash took them.) `inReach(p)`: whether the blow would have reached a body standing at p. Answers the result, or null.
   */
  function slipFromStart(inReach, heavy = false, src = 'body') {
    const f = guard?.dashFrom;
    // (feel lab: dashed out of it, but not at the last instant: an ordinary slip, said on the feel bus; the blow whiffs)
    if (f && guard.dashedAgo > GUARD.DODGE_PERFECT + 0.02 && guard.dashedAgo <= GUARD.DODGE + 0.06 && inReach(f)) feelBus.emit('slip', { at: centreOf(player, V()), foe: me.pos.clone(), player: player.pos.clone(), move: moveNow(), from: f.clone?.() ?? null });
    if (!f || !(guard.dashedAgo <= GUARD.DODGE_PERFECT + 0.02) || !inReach(f)) return null;
    const r = guard.meet({ kind: 'parry', from: me });
    if (r !== 'perfectDodge') return null;
    lastMeet = r; lastMeetAt = myClock; mind.met?.(r, 'parry');
    why.met({ by: 'Orvane', move: moveNow(), result: r, ago: guard.dashedAgo, from: 'start' });
    slipped(centreOf(player, V()), heavy, src);
    return r;
  }
  /** A blow of his slipped at the last instant: he is caught in his own motion, his balance shaken, and they have a
   * counter; a heavy one slipped leaves him overreached a moment. */
  function slipped(p, heavy = false, src = 'body') {
    const verdict = act?.kind === 'verdict' ? act : null;
    const owned = feelBus.owns('perfectSlip');
    feelBus.emit('perfectSlip', { at: p.clone(), foe: me.pos.clone(), player: player.pos.clone(), heavy, src, move: moveNow(), from: guard?.dashFrom?.clone?.() ?? null, hand: hand('RHand', V()).clone(), king: api, verdictHit: verdict?.hit });
    if (!owned) { cue(p, 'counter', 1); sound('counter', { p: p.clone() }); }
    if (src !== 'body') { addPosture(3, 'slipped'); return; }
    // (it shows in him: the more he held them in contempt, the more; in earnest, a flicker)
    surpriseK = Math.max(surpriseK, mind.mood === 'serious' ? 0.35 : mind.mood === 'interested' ? 0.65 : 1);
    // (the Verdict's clock is its contract: it is not dragged; a slipped blow of it shakes him, the counter is the
    // guard's, as ever, and the string goes on. Its last slipped at the instant: VERDICT BROKEN, he lands badly)
    if (!owned && !verdict) lag(1.0, 0.28);
    if (verdict) {
      verdict.slips.push(verdict.hit);
      if (verdict.hit === 'verdict') {
        verdict.broken = true; verdict.extra = VERDICT.opening.brokenExtra; verdict.dur = sec(VERDICT.frames + verdict.extra);
        why.note('VERDICT BROKEN', 'good');
        addPosture(30 * PHASE_POSTURE[phaseN - 1], 'verdict');
      } else addPosture((heavy ? 16 : 10) * PHASE_POSTURE[phaseN - 1], 'slipped');
      return;
    }
    addPosture((heavy ? 16 : 10) * PHASE_POSTURE[phaseN - 1], 'slipped');
    if (act?.kind === 'combo') act.slipped = (act.slipped ?? 0) + 1;
    if ((heavy || (act?.slipped ?? 0) >= 2) && brokenFor <= 0 && act?.kind !== 'recoil') begin({ move: 'recoil' });
  }
  /** His own time made to drag (a blow of his slipped or turned aside): for `s` of the world's time, at `k` of it. */
  function lag(s, k) { lagFor = Math.max(lagFor, s); lagK = Math.min(lagK, k); }
  function addPosture(n, why) {
    if (brokenFor > 0 || !(n > 0) || phase !== 'fight') return;
    posture = Math.min(POSTURE, posture + n); postureAt = myClock;
    if (posture >= POSTURE) breakPosture(why);
  }
  /** Thrown off balance past bearing: he breaks, down on a knee, open to anything, for a while. */
  function breakPosture(why) {
    brokenFor = BROKEN; posture = POSTURE;
    if (act?.kind === 'verdict') { verdictEvent(act, 'cancel', act.t * FPS); verdictFx.clear(); hover = false; }
    act = null; slide.on = false; cancelCraft('broken');
    begin({ move: 'broken' });
    // (feel/motion2: under the director he is cut, on this very frame, into the reaction of a man whose footing reality
    // has taken away, held through the hit-stop on threes, then dropped to his knee: not sprung there 30 frames late)
    if (feelBus.owns('break') && act?.kind === 'broken') { act.anim = 'brokenFeel'; act.animDelay = -0.002; cutPose = true; }
    feelBus.emit('break', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), why, king: api });
    // (under the feel director his crust is seen cracking open instead: src/feel/vfx.js breakCrust; not this ring over him)
    if (!feelBus.owns('break')) cue(centreOf(me, V()), 'break', 1.4);
    if (!feelBus.owns('break')) { sound('postureBreak', { p: me.pos.clone() }); stop(11); jolt(0.7); white = Math.max(white, 0.16); fovK = Math.max(fovK, 0.6); }
    speak('broken'); mind.hurt({ k: 0, kind: 'broken' });
    void why;
  }
  /** What a blow of theirs throws him off balance by. */
  function postureFrom(kind, amount, countered) {
    let n = Math.min(45, (amount / LIFE) * 400);
    if (overload > 0 || iceFor > 0) n *= 2;
    if (countered) n += 18;
    const opening = act?.kind === 'verdict' && act.t * FPS >= VERDICT.opening.frames[0] && act.t * FPS <= VERDICT.opening.frames[1] + act.extra;
    return n * PHASE_POSTURE[phaseN - 1] * (opening ? VERDICT.opening.posture : 1);
  }
  /** Everything of his on its way, undone (his mind overrun, his balance broken, time wound back): cuts in flight, laid
   * fractures, shards, the blades dropped, the lance in his hand. */
  function cancelCraft(why) {
    cutsOwed.length = 0; me.threats.length = 0;
    sigilFx?.clear?.(); sigilsLive.length = 0; wavesLive.length = 0;
    for (const sh of shardsLive) shardFx?.kill?.(sh.id); shardsLive.length = 0;
    for (const b of bladesLive) if (b.st !== 'gone') { b.st = 'drop'; b.t = 0; }
    arrow.hide(); press = 0; hover = false;
    void why;
  }

  function wheelJolted(o, j) {
    const p = o.head ? o.head(V()) : centreOf(o); p.y += 2.2;
    for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, s = 6 + 8 * Math.random(); fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * s, vy: rnd(5) + 2, vz: Math.sin(a) * s, life: 0.4 + 0.3 * Math.random(), size: [0.07, 0.02], colour: [1, 0.85, 0.6], grav: -10, drag: 1.6 }); }
    sound('jolt', { p }); stop(3); jolt(0.4);
    void j;
  }

  // ---- Rend and Cleave as lines in the world: laid now, cut when they arrive ----
  /** A slash from a to b, cut `after` s from now (its flight), on `o.on`, so hard. */
  function slash(a, b, kind, o = {}) {
    const after = o.after ?? 0.1;
    // (in flight it is not seen; only a waver in the air along its way, faint, for the eye that is quick)
    if (o.from && after > 0.03) cuts.add(o.from, a.clone().lerp(b, 0.5), CUT.shimmer, 0.6, after + 0.05);
    cutsOwed.push({ a: a.clone(), b: b.clone(), kind, at: myClock + after, t0: myClock, o });
  }
  function cutNow(c) {
    const { a, b, kind, o } = c, mid = tmp.copy(a).add(b).multiplyScalar(0.5).clone();
    const isSunder = kind === CUT.sunder;
    cuts.add(a, b, kind, o.wide ?? (isSunder ? 1.4 : o.big ? 1.2 : 0.8), o.life ?? (isSunder ? 0.45 : 0.25));
    if (o.mark) cuts.add(a, b, CUT.mark, isSunder ? 1.2 : 0.8, 9);
    const phen = isSunder ? 'sunder' : 'rend';
    // (whoever it crosses; a General guarding the one it was meant for takes it in their place)
    const shield = o.on === player ? entities.list.find((e) => e.alive && e.guarding && e.faction === 'ally' && segReachOf(e, a, b) < (o.r ?? 0.6) + 0.6) : null;
    let hitAny = false;
    if (o.harm !== false) for (const e of entities.list) {
      if (e === me || !e.alive || !e.takes || !entities.hostile(me, e) || e.faction === 'debris') continue;
      if (e === player && shield) continue;
      if (entities.between?.(mid, e.pos)) continue;
      if (segReachOf(e, a, b) > (o.r ?? 0.55)) {
        // (dashed out of its line just before it crossed: slipped, judged from where the dash began)
        if (e === player && !o.big && o.parry !== 'peril' && slipFromStart((f) => segReachOf({ pos: f, radius: e.radius, height: e.height }, a, b) <= (o.r ?? 0.55), isSunder)) hitAny = true;
        continue;
      }
      const dir = tmp3.copy(b).sub(a).normalize();
      if (dir.dot(tmp2.set(e.pos.x - mid.x, 0, e.pos.z - mid.z)) < 0) dir.negate();
      strike(e, phen, o.pk ?? (isSunder ? HIT.sunder : HIT.flick), { push: o.push ?? (o.big ? 9 : 3), lift: o.lift ?? (o.big ? 4 : 0), dir: dir.clone(), counter: o.counter, parry: o.parry ?? (o.big ? 'peril' : isSunder ? 'parry' : 'shot'), heavy: isSunder });
      mind.landed({ id: idOf(e), kind: phen });
      bleed(segPoint(e, a, b), dir, isSunder || o.big ? 16 : 7);
      hitAny = true;
    }
    if (!hitAny && o.on && o.on !== player && o.on.alive) mind.dodged({ id: idOf(o.on), side: Math.sign((o.on.pos.x - mid.x) * (b.z - a.z) - (o.on.pos.z - mid.z) * (b.x - a.x)) });
    // what is built, and the trees: cut where it crosses them (and the score left on what is marked for the fire)
    if (ruin && o.ruin !== false) ruin.slash(a, b, isSunder ? 0.42 : o.big ? 0.36 : 0.22, isSunder ? 7 : o.big ? 7 : 4.5);
    groundHit(a, b);
    if (o.sound !== false) sound('cut', { p: mid.clone(), big: o.big || isSunder });
    if (o.big || isSunder) jolt(0.25);
  }
  function segPoint(e, a, b) { const c = centreOf(e, V()), ab = tmp2.copy(b).sub(a), t = clamp(c.clone().sub(a).dot(ab) / Math.max(ab.lengthSq(), 1e-6), 0, 1); return a.clone().addScaledVector(ab, t); }
  function bleed(p, dir, n) {
    for (let i = 0; i < n; i++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: dir.x * 5 + rnd(4), vy: 1 + Math.random() * 3, vz: dir.z * 5 + rnd(4), life: 0.3 + 0.35 * Math.random(), size: [0.06, 0.02], colour: Math.random() < 0.7 ? [0.45, 0.01, 0.02] : [0.8, 0.75, 0.7], grav: -12, drag: 1.4 });
  }
  function groundHit(a, b) {
    for (let i = 0; i <= 8; i++) {
      const p = tmp3.copy(a).lerp(b, i / 8), g = world.ground(p.x, p.z);
      if (p.y < g + 0.05) {
        for (let k = 0; k < 6; k++) fx.spawn({ kind: 2, x: p.x + rnd(0.3), y: g + 0.1, z: p.z + rnd(0.3), vx: rnd(2), vy: 1 + 2 * Math.random(), vz: rnd(2), life: 1.2, size: [0.3, 0.9], colour: [0.5, 0.42, 0.33], alpha: 0.35, drag: 1.4 });
        for (let k = 0; k < 5; k++) fx.spawn({ kind: 4, x: p.x, y: g + 0.1, z: p.z, vx: rnd(3), vy: 2 + 2 * Math.random(), vz: rnd(3), life: 1.6, size: [0.05, 0.05], colour: [0.35, 0.5, 0.2], grav: 4, drag: 0.8, spin: rnd(6) });
        cuts.add(a.clone().lerp(b, Math.max(0, i / 8 - 0.15)).setY(g + 0.03), a.clone().lerp(b, Math.min(1, i / 8 + 0.15)).setY(g + 0.03), CUT.crack, 0.8, 7);
        return;
      }
    }
  }
  /** A Rend sent at a foe from his hand: where they will be when it gets there; stopped (and cut) by what is built between. */
  const aimP = { x: 0, y: 0, z: 0 };
  function sendAt(e, f, o = {}) {
    const from = hand(o.hand ?? 'RHand', V());
    const travel = from.distanceTo(e.pos) / CUT_SPEED;
    mind.aim(f, travel, aimP);
    const c = V(aimP.x, aimP.y, aimP.z);
    const sight = tmp.copy(c).sub(from).normalize(), side = V(0, 1, 0).cross(sight).normalize(), ang = (Math.random() - 0.5) * (o.flat ? 0.4 : 2.2);
    const way = side.applyAxisAngle(sight, ang), L = o.len ?? (2.2 + Math.random() * 2);
    let a = c.clone().addScaledVector(way, -L), b = c.clone().addScaledVector(way, L);
    // (what is built in the way takes it: cut there, and it goes no further, unless it is the great one)
    if (ruin && !o.through) {
      const dist = from.distanceTo(c), h = ruin.ray(from, sight.clone(), dist);
      if (h !== null && h < dist - 1) { const at = from.clone().addScaledVector(sight, h); a = at.clone().addScaledVector(way, -L * 0.8); b = at.clone().addScaledVector(way, L * 0.8); o = { ...o, harm: false }; }
    }
    stats.sent++;
    // (a glint at his fingers as it goes: it flies unseen, but it can be met, if it is read)
    if (e === player) cue(from, 'parry', 0.5, travel);
    slash(a, b, CUT.rend, { ...o, on: e, from, after: Math.max(0.02, travel) });
    me.threats.push({ id: `k${myId}:${me.threatN++}`, kind: 'slash', at: e, eta: travel, pos: from.clone(), dir: sight.clone(), until: myClock + travel + 0.05 });
  }

  // ===================================================================================== being struck
  const THROWN = 12;
  const TECH = new Set(['void', 'slash', 'shrine', 'court', 'nova', 'blast', 'gravity', 'fire', 'cold', 'wind', 'rift', 'rend', 'sunder']);
  function takes(h) {
    if (!me.alive || (phase !== 'fight' && phase !== 'leave')) return;
    if (frozen() && h.kind !== 'time') {
      const same = h.amount < THROWN ? pending.find((o) => o.kind === h.kind && o.amount < 400) : null;
      if (same) same.amount += h.amount; else pending.push({ ...h, at: h.at?.clone?.() ?? h.at, dir: h.dir?.clone?.() ?? h.dir, late: true });
      return;
    }
    if (gone > 0 || h.kind === 'time') return;
    const kind = h.phenomenon ?? h.kind;
    let amount = Math.max(0, h.amount);
    if ((h.kind === 'blow' || h.kind === 'shock') && h.from?.adaptation) amount *= GENERAL_BLOW;
    // (aware of it, his body reinforced; caught in a sign, a chant or overloaded, not)
    const caught = overload > 0 || act?.caught || h.late;
    amount *= caught ? 1 : AWARE;
    // his guard against blows from before him
    const physical = h.kind === 'blow' || h.kind === 'shock' || kind === 'impact';
    // (a General's blade is another matter: it comes through his guard, half of it, and breaks it)
    if (guardFor > 0 && physical && h.dir && fwd(V()).dot(h.dir) < 0.3) { const gen = h.from?.adaptation; amount *= gen ? 0.55 : GUARDED; sound('blow', { p: me.pos.clone(), guard: true }); if (gen) { guardFor = 0; vel.addScaledVector(h.dir, 6); } }
    // the Null Veil: a spell that touches him is undone where it touches; a blast, partly
    if (amp > 0 && (TECH.has(kind) || h.technique)) amount *= kind === 'nova' || kind === 'blast' ? AMP_BLAST : AMP_TECH;
    // the Ember Ward against the player's Shrine's storm
    if (ward && (kind === 'shrine' || kind === 'court')) amount *= 0.2;
    // (broken: open to everything; frozen through: a blow shatters the ice, and him with it)
    if (brokenFor > 0) amount *= BROKEN_TAKES;
    if (quenchFor > 0) amount *= 1.25;
    if (iceFor > 0 && (physical || kind === 'blast' || kind === 'impact' || kind === 'nova' || kind === 'gravity')) { amount *= 1.5; shatterIce(); }
    // (the counter they earned, a parry or a perfect dodge ago: a blow of theirs in it lands harder, and throws him)
    const byPlayer = h.from === 'player' || h.from === player || h.from?.faction === 'player';
    let countered = false;
    if (byPlayer && !h.returned && guard?.counter > 0 && amount > 8) { amount *= 1.5; countered = true; guard.spend(); why.note('★ counter landed: ×1.5', 'good'); feelBus.emit('counter', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), amount, kind, king: api }); if (!feelBus.owns('counter')) { cue(centreOf(me, V()), 'counter', 1.2); sound('counter', { p: me.pos.clone() }); } }
    if (kind === 'cold') { coldAt = myClock; chill = Math.min(1.25, chill + amount / 45); // (feel lab: was / 80; two seconds of frost, not five, puts the cold in him)
      if (chill >= 1 && iceFor <= 0 && brokenFor <= 0) freeze(); }
    // Thermal shock: fire on him while the cold is in him. What burns in his fissures is quenched at once: they crack
    // white along their length and go dark, and for a few seconds he is only ash and stone, hurt more, his balance
    // shaken; the steam of it is blown off him. (Frost first, then fire: the meadow teaches it, he does not.)
    if ((kind === 'fire' || kind === 'blast') && amount > 6 && (chill > 0.45 || iceFor > 0) && quenchCool <= 0) {
      quenchFor = 3.2; quenchCool = 9; amount *= 1.6; addPosture(38, 'quench'); chill = 0;
      if (iceFor > 0) shatterIce();
      feelBus.emit('thermalShock', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), king: api });
      sound('ignite', { p: me.pos.clone() }); if (!feelBus.owns('thermalShock')) { sound('postureBreak', { p: me.pos.clone() }); stop(7); jolt(0.6); white = Math.max(white, 0.18); }
      for (let i = 0; i < 46; i++) fx.spawn({ kind: 2, x: me.pos.x + rnd(0.5), y: rootY + 0.3 + Math.random() * TALL, z: me.pos.z + rnd(0.5), vx: rnd(2.2), vy: 1.5 + Math.random() * 2.5, vz: rnd(2.2), life: 1.4 + Math.random(), size: [0.5, 1.8], colour: [0.85, 0.85, 0.88], alpha: 0.45, drag: 1.2 });
      mind.interest?.(0.1); setTimeout0(() => speak('quench'), 1.1);
    }
    if (amount <= 0.01) return;
    if (amount >= 150 && !h.dot && (h.technique || ['void', 'nova', 'blast', 'gravity', 'slash', 'limitless', 'shrine'].includes(kind))) feelBus.emit('impact', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), kind, amount, king: api });
    // (Boss Mode's guard on what reaches him: no blow over a share of his life, no more than so much in a few seconds,
    // and no falling past the next of his phases until it has turned: boss-mode.js `createRail`, docs/BOSS-MODE.md)
    if (api.limit) { amount = api.limit(amount, life, LIFE, kind); if (amount <= 0.01) return; }
    sinceHurt = 0; stats.taken += amount;
    life -= amount; hurtCast += amount;
    addPosture(postureFrom(kind, amount, countered), 'hit');
    if (domainOn) domainHurt += amount;
    const k = amount / LIFE;
    // what it does to him: strain, his mending, his limbs, his legs
    strain = Math.min(1, strain + k * 0.3);
    if (k > 0.15) mend = Math.max(0.2, mend - 0.12);
    // (the Shrine's storm, many small cuts gathered into one: it does not take a limb at once)
    const bladed = (kind === 'slash' || kind === 'rift' || kind === 'sunder' || kind === 'rend' || kind === 'void') && h.phenomenon !== 'shrine' && h.phenomenon !== 'court';
    if ((bladed && amount >= 300 && Math.random() < 0.55) || (kind === 'void' && amount >= 700)) sever(h);
    if ((kind === 'blast' || kind === 'nova' || kind === 'gravity' || kind === 'impact') && amount >= 320) legs = Math.max(0.3, legs - 0.45);
    // seen on him: a cut where he was cut; burns
    if (body?.cut && (bladed || kind === 'impact' || physical)) {
      const c = V(me.pos.x, rootY + TALL * (0.35 + 0.45 * Math.random()), me.pos.z), d = h.dir ? tmp.copy(h.dir).setY(0).normalize() : V(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), s = V(-d.z, rnd(0.8), d.x).normalize();
      c.addScaledVector(d, -me.radius * 0.8);
      const gash = body.cut(c.clone().addScaledVector(s, -0.25 - k), c.clone().addScaledVector(s, 0.25 + k), clamp(k * 6, 0.2, 1));
      if (gash) cond.mark(amount, (f) => body.setCut?.(gash, f));
    }
    if (kind === 'fire' || kind === 'blast' || kind === 'nova') { burn = Math.min(1, burn + amount / 2200); burnFor = 6; }
    hitFx = Math.min(1, Math.max(hitFx, 0.25 + amount / 500));
    if (h.dir) { const f = fwd(V()), r = right(V()); hitPose = { k: clamp(amount / 250, 0.2, 1), dir: [h.dir.dot(r), -h.dir.dot(f)] }; }
    if ((h.push || 0) > 0 && h.dir) ext.addScaledVector(h.dir, (h.push ?? 0) * 0.55);
    // (his mantle takes the blow too: thrown back from where it came)
    if (h.dir && !h.dot && amount > 12) body?.cloth?.blast(centreOf(me, tmp3).addScaledVector(h.dir, -1.2), clamp(amount / 35, 1.5, 9), h.dir);
    // flinched; staggered; knocked down (not in the air; not while the domain holds him up)
    // (the Verdict is not flinched out of: only a blow big enough to knock him down cuts it, in the air or not)
    if (brokenFor <= 0 && iceFor <= 0 && act?.kind === 'verdict') { if (k >= 0.2) begin({ move: 'knock' }); }
    else if (brokenFor <= 0 && iceFor <= 0 && (!act || (act.kind !== 'knock' && !act.steady))) {
      if (k >= 0.2 && lift < 0.3) begin({ move: 'knock' });
      else if (k >= 0.07 && lift < 0.3) begin({ move: 'stagger' });
    }
    // (the instant of a blow, held: only for a blow, not for what goes on hurting each frame, which held every frame
    // would hold the world itself still: the Void, gravity, wind and burning are not blows)
    if (amount >= 15 && !h.dot) stop(k > 0.1 ? 6 : k > 0.03 ? 3 : 1);
    const from = h.from && h.from !== me ? idOf(h.from === 'player' ? player : h.from) : null;
    mind.hurt({ from, k, kind, big: k > 0.06 });
    if (h.late && !timeSeen) { timeSeen = true; mind.interest(0.12); setTimeout0(() => speak('time'), 0.6); }
    if (life <= 0) { life = 0; defeated(); }
  }
  function sever(h) {
    const intact = Object.keys(hands).filter((k) => hands[k] >= 0.95);
    if (!intact.length) return;
    // (the arm on the side it came from, if he still has it)
    const side = h.dir ? (h.dir.x * Math.cos(yaw) - h.dir.z * Math.sin(yaw) > 0 ? 'RFore' : 'LFore') : null;
    const which = side && intact.includes(side) ? side : intact[Math.floor(Math.random() * intact.length)];
    hands[which] = 0.02; lost[which] = true;
    strain = Math.min(1, strain + 0.06); mend = Math.max(0.2, mend - 0.1);
    const p = body ? body.at(which, V()) : centreOf(me);
    bleed(p, V(rnd(1), 0.5, rnd(1)).normalize(), 30); stop(5);
    mind.hurt({ k: 0, kind: 'sever' });
    // (a sign or a chant needs the hands: broken off)
    if (act && (act.kind === 'domain' || act.kind === 'rift') && !act.done) breakCast('hands');
  }
  // Unlimited Void: everything there is, put into him (a few seconds of it overrun his mind)
  function voidHit({ dt, first, full }) {
    if (!me.alive || phase !== 'fight') return;
    // (no ward keeps it out: it is not a cut or a fire but everything at once, and it goes in through the eyes. What he
    // was doing stops; what he had sent dissolves; what he knew of them is drowned; he stands there taking it)
    if (first) { act = null; slide.on = false; hitFx = 1; stop(6); cancelCraft('void'); ward = false; amp = 0; guardFor = 0; mind.scramble?.(); hud?.say(null); begin({ move: 'overrun' }); }
    overload = 1; brain = Math.max(brain, 45);
    if (!act || (act.kind !== 'overrun' && act.kind !== 'broken')) begin({ move: 'overrun' });
    takes({ kind: 'void', amount: first ? (full ? 180 : 240) : 45 * dt, technique: true, dot: !first });
    addPosture(9 * dt, 'void');
  }
  function voidOver({ full, lasted, gone: g }) {
    overload = 0;
    if (act?.kind === 'overrun') act = null;
    if (g || phase !== 'fight') return;
    // (let out of it: reeling, slow to see, slow to think, for a while after)
    daze = Math.max(daze, full ? Math.min(3.4, 1.8 + lasted * 0.15) : 2);
    mind.dazed?.(daze + 2.5);
    begin({ move: 'reel', dur: daze });
    setTimeout0(() => speak('overrun'), daze * 0.6);
  }
  /** Frozen through: encased a moment, every blow on him shattering it. */
  function freeze() {
    iceFor = 1.7; chill = 0.5; act = null; slide.on = false; cancelCraft('ice');
    begin({ move: 'frozen', dur: iceFor });
    sound('block', { p: me.pos.clone() }); stop(4);
    for (let i = 0; i < 40; i++) fx.spawn({ kind: 3, x: me.pos.x + rnd(0.7), y: rootY + Math.random() * TALL, z: me.pos.z + rnd(0.7), vx: rnd(0.6), vy: rnd(0.6), vz: rnd(0.6), life: 1.2, size: [0.12, 0.04], colour: [0.75, 0.92, 1], drag: 2 });
  }
  function shatterIce() {
    if (iceFor <= 0) return;
    iceFor = 0; if (act?.kind === 'frozen') act = null;
    feelBus.emit('shatter', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), king: api });
    if (!feelBus.owns('shatter')) { sound('postureBreak', { p: me.pos.clone() }); jolt(0.4); stop(5); }
    for (let i = 0; i < 50; i++) fx.spawn({ kind: 1, x: me.pos.x + rnd(0.5), y: rootY + Math.random() * TALL, z: me.pos.z + rnd(0.5), vx: rnd(9), vy: rnd(6) + 2, vz: rnd(9), life: 0.5 + Math.random() * 0.4, size: [0.08, 0.03], colour: [0.8, 0.95, 1], grav: -12, drag: 1.2 });
    setTimeout0(() => speak('thaw'), 0.8);
  }

  // ===================================================================================== the spells, as they reach him
  function watchSpells(dt) {
    const { blast, hole, twister, purple, atomic, cleave } = other;
    const walled = (p) => Boolean(entities.between?.(p, me.pos));
    if (blast && blast.phase === 'boom' && watch.boomWas !== 'boom' && !walled(blast.centre)) {
      const d = reachOf(me, blast.centre);
      if (d < 18) { const k = 1 - Math.max(0, d) / 18; takes({ kind: 'blast', amount: 560 * k, dir: tmp3.set(me.pos.x - blast.centre.x, 0, me.pos.z - blast.centre.z).normalize().clone(), push: 24 * k, technique: true }); if (k > 0.3) jump(7 * k); takes({ kind: 'fire', amount: 120 * k }); }
    }
    watch.boomWas = blast?.phase ?? 'idle';
    if (hole && hole.phase === 'open' && !walled(hole.centre)) { const d = reachOf(me, hole.centre), r2 = hole.reach + 4; if (d < r2) { const k = 1 - Math.max(0, d) / r2; takes({ kind: 'gravity', amount: 70 * k * dt, dot: true }); ext.addScaledVector(tmp3.set(hole.centre.x - me.pos.x, 0, hole.centre.z - me.pos.z).normalize(), (10 + 34 * k) * k * dt * 3); pulled = Math.max(pulled, k); if (d < 6) { lift = Math.max(lift, (1 - d / 6) * 3.2); vy = Math.max(vy, 0); } } }
    if (hole && hole.phase === 'burst' && watch.holeWas !== 'burst' && !walled(hole.centre)) { const d = reachOf(me, hole.centre); if (d < 22) takes({ kind: 'gravity', amount: 300 * (1 - Math.max(0, d) / 22) }); }
    watch.holeWas = hole?.phase ?? 'idle';
    if (twister?.down) { const d = Math.hypot(twister.base.x - me.pos.x, twister.base.z - me.pos.z); if (d < 11 && !walled(twister.base)) { const k = 1 - d / 11; takes({ kind: 'wind', amount: 50 * k * dt, dot: true }); if (twister.fire > 0.3) takes({ kind: 'fire', amount: 40 * k * dt, dot: true }); ext.addScaledVector(tmp3.set(-(twister.base.z - me.pos.z), 0, twister.base.x - me.pos.x).normalize(), 30 * k * dt * 3).addScaledVector(tmp2.set(twister.base.x - me.pos.x, 0, twister.base.z - me.pos.z).normalize(), 12 * k * dt * 3); pulled = Math.max(pulled, k); lift = Math.max(lift, k * 4.5); vy = Math.max(vy, 0); } }
    const lanceWas = watch.purpleWas === 'fly';
    if (purple && (purple.phase === 'fly' || (lanceWas && purple.phase === 'fade'))) {
      const c = purple.centre;
      if (lanceWas) watch.purpleV.copy(c).sub(watch.purpleP).divideScalar(Math.max(dt, 1e-3)); else { watch.purpleHit = false; watch.purpleV.set(0, 0, 0); }
      if (!watch.purpleHit) {
        const d = lanceWas ? segReachOf(me, watch.purpleP, c) : reachOf(me, c);
        if (d < purple.radius + 0.4 && !walled(c)) { watch.purpleHit = true; takes({ kind: 'void', amount: 1100, at: c.clone(), dir: watch.purpleV.clone().setY(0).normalize(), push: 8, technique: true }); }
        else if (d < purple.radius + 3 && lanceWas && !watch.purpleNear) { watch.purpleNear = true; mind.missed(true); }
      }
      watch.purpleP.copy(c);
    } else watch.purpleNear = false;
    watch.purpleWas = purple?.phase ?? 'idle';
    if (atomic && atomic.phase === 'boom') {
      if (watch.atomicWas !== 'boom') watch.atomicHit = false;
      const d = Math.hypot(me.pos.x - atomic.centre.x, me.pos.z - atomic.centre.z), Rn = atomic.range > 0.5 ? 95 : 46;
      if (!watch.atomicHit && atomic.shockR > d && d < Rn + 4 && !walled(atomic.centre)) {
        watch.atomicHit = true;
        // (its whole force at the heart of it; less toward its edge)
        const k = 1 - 0.6 * (d / Rn) ** 2;
        takes({ kind: 'nova', amount: 3200 * k, dir: tmp3.set(me.pos.x - atomic.centre.x, 0, me.pos.z - atomic.centre.z).normalize().clone(), push: 40, technique: true }); jump(10);
      } else if (!watch.atomicHit && atomic.shockR > d + 6 && d >= Rn + 4 && !watch.atomicMissed) { watch.atomicMissed = true; mind.missed(true); }
    } else watch.atomicMissed = false;
    watch.atomicWas = atomic?.phase ?? 'idle';
    const cut = cleave?.lastCut;
    if (cut && cut.id !== watch.cutSeen) {
      watch.cutSeen = cut.id;
      const n = cut.n, R2 = me.radius, sa = n.dot(tmp.copy(me.pos).setY(me.pos.y + R2).sub(cut.eye)), sb = n.dot(tmp.copy(me.pos).setY(me.pos.y + me.height - R2).sub(cut.eye));
      const mid = tmp2.copy(me.pos).setY(me.pos.y + me.height * 0.5).sub(cut.eye), along = mid.length(), ang = Math.atan2(mid.dot(cut.e2), mid.dot(cut.e1)), wide = 0.12 + Math.asin(Math.min(1, (R2 + me.height * 0.5 * Math.sqrt(Math.max(0, 1 - n.y * n.y))) / Math.max(along, 1e-3)));
      if ((sa * sb <= 0 || Math.min(Math.abs(sa), Math.abs(sb)) <= R2) && along < cut.reach + R2 && ang > -wide && ang < cut.theta + wide && !walled(cut.eye)) {
        // (the Shrine's own great Cleaves, as it ends, are its sure-hit too: the ward holds against them)
        const ofShrine = other.shrine && (other.shrine.phase === 'live' || other.shrine.phase === 'finale');
        takes({ kind: 'slash', amount: 480 * (ward && ofShrine ? 0.2 : 1), at: cut.eye, dir: n.clone(), technique: true });
      }
    }
    if (fire && fire.near(me.pos.x, me.pos.z, 1.2) > 0 && act?.kind !== 'pyre') takes({ kind: 'fire', amount: 14 * dt, dot: true });
    // (burning: it goes on hurting him a while, and he cannot mend through it)
    if (burnFor > 0 && burn > 0.05) { const n = 10 * burn * dt; life -= n; if (life <= 0) { life = 0; defeated(); } }
    // (the player's wind, a gust that reaches him: it shoves him)
    for (const g of other.gusts ?? []) { void g; }
  }

  // ===================================================================================== his moves
  // Each act: { kind, t, dur, ... }. `loco` acts (stalking, closing, getting away) leave him free to choose again;
  // `caught` ones (signs, chants, the draw) leave him unreinforced; `steady` ones are not broken off by a flinch.
  const past = (name, k) => { if (act && act.t >= k && !act.did.has(name)) { act.did.add(name); return true; } return false; };
  const log = [], stats = { dealt: {}, n: {}, sent: 0, taken: 0 };
  function begin(o) {
    const kind = o.move;
    log.push({ t: +myClock.toFixed(2), move: kind, life: Math.round(life) }); if (log.length > 400) log.shift();
    const e = o.target != null ? entities.list.find((x) => idOf(x) === o.target) ?? focusE : focusE;
    // (no craft while it is burnt out, behind the Null Veil outside his Court, or holding the ward)
    if ((['verdict', 'rend', 'great', 'topple', 'sunder', 'fault', 'pyre', 'rift', 'warn', 'feint'].includes(kind) && !tech()) || (kind === 'domain' && (burnt > 0 || brain > 0 || handsUp() < 2 || domainOn || overload > 0))) { act = { kind: 'stalk', t: 0, dur: 0.5, did: new Set(), loco: true, e }; return; }
    // (held fast, he does nothing but be held: broken, overrun, frozen)
    if (((brokenFor > 0 && kind !== 'broken') || (overload > 0 && kind !== 'overrun') || (iceFor > 0 && kind !== 'frozen')) && !['stagger', 'knock', 'leave'].includes(kind)) return;
    if (['blink', 'blades', 'sigils', 'barrage', 'plunge', 'talon', 'ashfall', 'wave'].includes(kind) && !tech()) { act = { kind: 'step', t: 0, dur: 0.22, did: new Set(), e, o: { side: Math.random() < 0.5 ? -1 : 1 } }; return; }
    if (act?.kind === 'verdict' && kind !== 'verdict') { verdictEvent(act, 'cancel', act.t * FPS); verdictFx.clear(); hover = false; slide.on = false; }
    if (act?.kind === 'fault') faultFx.k = Math.min(faultFx.k, 0.6);
    if (act?.kind === 'combo') player.release?.(me);
    if (act?.kind === 'guard') guardFor = 0;
    if (act?.kind === 'ward' && kind !== 'ward') ward = false;
    act = { kind, t: 0, dur: 1, did: new Set(), e, o, side: 1 };
    const f = 1 + 0.6 * strain;
    switch (kind) {
      case 'stalk': case 'idle': act.loco = true; act.drive = true; act.dur = 0.5 + Math.random() * 0.7; break;
      case 'escape': act.drive = true; act.cancel = () => true; act.dur = 2.4; act.dir = V(o.dir.x, 0, o.dir.z).normalize(); act.dist = o.dist; act.start = me.pos.clone(); break;
      case 'rush': act.dur = 1.6; act.then = o.then; break;
      case 'dash': act.dur = 0.35; break;
      case 'verdict':
        act.dur = sec(VERDICT.frames); act.steady = true; act.clip = clips?.has(VERDICT.clip) ? VERDICT.clip : null;
        act.index = 0; act.extra = 0; act.slips = []; act.aims = {}; act.warned = {}; act.results = {}; act.start = me.pos.clone(); verdictLast = act;
        act.mark = null; act.hit = null; act.rootYaw = yaw; slide.on = false; vel.set(0, 0, 0); want.set(0, 0, 0);
        ce = Math.max(0, ce - COST.verdict * mind.output); verdictNext = myClock + 6;
        verdictTick(act, e, 0); break;
      case 'clip': act.clip = o.clip; act.dur = clips?.duration(o.clip) ?? 0.5; act.steady = true; act.rootWas = [0, 0]; break;
      case 'surge': act.dur = SURGE.gather + SURGE.cross + SURGE.settle; act.anim = 'surge'; act.cancel = () => act.t > SURGE.gather + SURGE.cross + 0.15; surgeAt = myClock; break;
      case 'evade': act.dur = o.style === 'step' ? TIMING.step.dur : o.style === 'flip' ? TIMING.flip.dur : TIMING.leap.dur; act.steady = true; break;
      case 'guard': act.dur = o.dur ?? 0.7; act.anim = 'guard'; guardFor = act.dur; break;
      case 'combo': act.chain = comboFor(e, o); act.i = 0; act.sub = null; act.dur = 99; break;
      case 'rend': act.n = o.count ?? 1; act.quick = mind.mood === 'serious'; act.dur = (act.quick ? 0.12 : 0.22) + 0.14 * act.n + 0.25; act.anim = act.quick ? 'flickQuick' : 'flick'; act.cancel = () => act.t < (act.quick ? 0.06 : 0.14); break;
      case 'great': case 'topple': act.dur = TIMING.great.dur; act.anim = 'great'; cue(centreOf(me, V()), 'peril', 1, TIMING.great.hit[0]); sound('peril', { p: me.pos.clone() }); break;
      case 'sunder': act.dur = TIMING.sunder.dur; act.anim = 'sunder'; sound('inhale', { p: me.pos.clone() }); break;
      case 'fault': act.dur = TIMING.fault.dur; act.anim = 'fault'; cue(centreOf(me, V()), 'peril', 0.9, TIMING.fault.hit[0]); sound('peril', { p: me.pos.clone() }); break;
      case 'feint': act.dur = 0.22; act.anim = 'flick'; break;
      case 'pyre': pyreBegin(o); break;
      case 'domain': act.dur = 99; act.caught = true; act.steady = true; act.anim = 'sign'; act.signFor = 0.85 * f * (o.answer ? 0.75 : 1); hurtCast = 0; break;
      case 'warn': act.dur = 0.8; act.anim = 'taunt'; speak('dodge'); break;
      case 'rift': act.dur = 3.4 * f; act.caught = true; act.steady = true; act.anim = 'sign'; hurtCast = 0; act.aim = V(); cue(centreOf(me, V()), 'peril', 1.3, 3.0 * f); break;
      case 'veil': amp = AMP_LAST; ampCool = 4.5; ce -= COST.veil; act = null; sound('veil', { p: me.pos.clone() }); shout('veil'); return;
      case 'ward': ward = true; act.dur = 99; act.anim = 'ward'; act.loco = false; act.steady = true; sound('veil', { p: me.pos.clone() }); return;
      case 'heal': act.dur = o.dur ?? 1.4; act.anim = 'heal'; act.cancel = () => true; sound('heal', { p: me.pos.clone() }); if (Math.random() < 0.4) speak('heal'); break;
      case 'regrow': if (mend < 0.95 || !Object.values(lost).some(Boolean)) { act = null; return; } act.dur = 2.6; act.anim = 'heal'; act.which = Object.keys(lost).find((k) => lost[k]); sound('heal', { p: me.pos.clone() }); break;
      case 'reset': act.dur = 1.6; act.anim = 'heal'; sound('heal', { p: me.pos.clone() }); break;
      case 'taunt': act.dur = o.dur ?? 1.6; act.anim = 'taunt'; act.cancel = () => true; if (o.line) speak(o.line); else if (Math.random() < 0.6) speak('contempt'); break;
      case 'observe': act.dur = o.dur ?? 0.7; act.anim = 'observe'; act.cancel = () => act.t > 0.35; break;
      case 'stagger': act.dur = TIMING.stagger.dur; act.anim = 'stagger'; act.steady = true; break;
      case 'knock': act.dur = TIMING.knock.dur; act.anim = 'knock'; act.steady = true; vel.multiplyScalar(1.4); break;
      case 'leave': startLeave(); return;
      // ---- his newer craft (below, `craftBegin`)
      case 'step': case 'blink': case 'blades': case 'sigils': case 'barrage': case 'plunge': case 'talon': case 'ashfall': case 'deflect':
      case 'recoil': case 'broken': case 'overrun': case 'reel': case 'frozen': case 'ascend': case 'wave': case 'thaw':
        craftBegin(kind, o); if (!act) return; break;
      default: act.dur = 0.6;
    }
    if (act && (kind === 'rend' || kind === 'great' || kind === 'sunder' || kind === 'fault' || kind === 'rift' || kind === 'topple')) {
      ce = Math.max(0, ce - (kind === 'rend' ? COST.rend * act.n : COST[kind === 'topple' ? 'great' : kind] ?? 2) * mind.output);
    }
  }
  /** His blows: chosen to what he faces, the arms he has, and how he feels about it. */
  function comboFor(e, o) {
    const up = (hands.LFore >= 0.95) + (hands.RFore >= 0.95), low = up;
    const big = e && (e.height ?? 1.8) > 3.5, md = mind.mood, light = o.light || md === 'contempt';
    const chain = [];
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    if (big) {
      // (a General: under its blade and into its legs and body; then up, and the heel down on it)
      chain.push(low ? 'piston' : 'kick', up ? pick(['cross', 'hook']) : 'kick', pick(['kick', 'axe']));
      if (md === 'serious') chain.push('axe');
    } else if (light) {
      chain.push(up ? 'jab' : 'hook'); if (Math.random() < 0.6) chain.push(up > 1 ? 'cross' : 'kick');
    } else {
      const opener = up ? pick(['jab', 'jab', 'cross']) : 'hook';
      chain.push(opener);
      const n = md === 'serious' ? 3 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
      const pool = [...(up ? ['cross', 'upper', 'hammer'] : []), ...(low ? ['hook', 'piston', 'piston'] : []), 'kick'];
      for (let i = 0; i < n; i++) chain.push(pick(pool));
      // the hold on whoever plays: a hand at the throat, the body worked with the other, slammed
      if (e === player && up >= 2 && md !== 'contempt' && Math.random() < 0.3) chain.splice(1, chain.length - 1, 'pin');
    }
    return chain;
  }

  function actTick(dt) {
    const a = act, k = a.kind, e = a.e?.alive ? a.e : focusE;
    if (k === 'held') { a.t = a.at; return; }
    a.t += dt;
    const dE = e ? Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) : 99;
    const reachE = e ? MELEE + (e.radius ?? 0.4) * 0.6 : 0;
    if (k === 'stalk' || k === 'idle') {
      if (e && k === 'stalk') {
        // he walks to a range he likes, never straight at them: unhurried when bored, quick when not
        const md = mind.mood, like = md === 'contempt' ? 9 : md === 'amused' ? 6 : 3.2, diff = dE - like;
        const to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize(), side = tmp2.set(-to.z, 0, to.x).multiplyScalar(a.orbit ??= Math.random() < 0.5 ? -1 : 1);
        // (far, and meaning it: not a run but a burst, the ground taken in one decision)
        if (diff > SURGE.beyond && (md === 'serious' || md === 'interested') && myClock - surgeAt > SURGE.rest && lift < 0.3 && !slide.on) { act = null; begin({ move: 'surge', target: idOf(e) }); return; }
        // (circling them, at his range: slower, side-on, a prowl, not a strafe)
        const sp = (PACE[md] ?? PACE.amused) * (Math.abs(diff) > 1 ? 1 : 0.55);
        want.copy(to).multiplyScalar(Math.abs(diff) > 1 ? Math.sign(diff) : 0).addScaledVector(side, 0.35).normalize().multiplyScalar(sp * moveK());
        // (and up after them, if they are in the air: he uses it as footing)
        if (e === player && e.pos.y - rootY > 3 && lift < 0.3 && dE < 12) jump(Math.min(14, (e.pos.y - rootY) * 1.1));
      } else want.set(0, 0, 0);
    } else if (k === 'escape') {
      want.copy(a.dir).multiplyScalar(PACE.serious * moveK());
      if (a.t > 0.1 && a.t < 0.15 && !a.dashed) { a.dashed = true; glideTo(me.pos.clone().addScaledVector(a.dir, 7), 0.32); }
      if (me.pos.distanceTo(a.start) >= a.dist) act = null;
    } else if (k === 'verdict') verdictTick(a, e, dt);
    else if (k === 'clip') {
      // (an authored clip, with the Root's travel taken as his own, turned by where he faces)
      want.set(0, 0, 0);
      if (clips?.has(a.clip)) {
        const r = clips.root(a.clip, Math.min(a.t, a.dur)), dx = r[0] - a.rootWas[0], dz = r[1] - a.rootWas[1];
        a.rootWas = r;
        const s0 = Math.sin(yaw), c0 = Math.cos(yaw);
        me.pos.x += dx * c0 + dz * s0; me.pos.z += -dx * s0 + dz * c0;
      }
      if (a.t >= a.dur) act = null;
    } else if (k === 'surge') {
      // gathered (still, low, the weight going forward onto the front foot), then the ground crossed at once, then
      // arrived: the front foot driven in and the body brought up over it
      want.set(0, 0, 0);
      if (e && !a.gone && a.t >= SURGE.gather) {
        a.gone = true;
        const md = mind.mood, like = md === 'serious' ? 3.4 : 5.5, to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z);
        const d = to.length(); to.normalize();
        glideTo(me.pos.clone().addScaledVector(to, Math.max(0, d - like)), SURGE.cross);
        vel.set(0, 0, 0);
      }
      if (e && a.t < SURGE.gather + SURGE.cross) faceTo(e, dt, 6);
      if (a.t >= a.dur) act = null;
    } else if (k === 'rush' || k === 'dash') {
      if (!e) { act = null; return; }
      if (k === 'rush') {
        if (!a.go || (!slide.on && dE > reachE)) { a.go = true; const to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize(); glideTo(e.pos.clone().addScaledVector(to, -Math.min(dE - 0.5, MELEE * 0.75)), Math.max(0.12, dE / (DASH * moveK()))); }
        if (!slide.on && dE <= reachE + 0.6) { const then = a.then; act = null; begin({ move: then ?? 'combo', target: idOf(e) }); return; }
        if (a.t > a.dur) act = null;
      } else {
        if (past('go', 0)) { const to = tmp.set(me.pos.x - e.pos.x, 0, me.pos.z - e.pos.z).normalize(), s = a.o?.side ?? 1; const ang = Math.atan2(to.x, to.z) + s * (a.o?.behind ? 2.4 : 1.2); glideTo(V(e.pos.x + Math.sin(ang) * 2.2, 0, e.pos.z + Math.cos(ang) * 2.2), 0.2); }
        if (a.t > a.dur && !slide.on) act = null;
      }
    } else if (k === 'evade') {
      if (past('go', 0)) {
        const o = a.o, d = V(o.dir.x, 0, o.dir.z).normalize(), far = Math.max(o.style === 'step' ? 3.2 : o.style === 'flip' ? 5.5 : 7, (o.clear ?? 0) + 1.6);
        glideTo(me.pos.clone().addScaledVector(d, far), a.dur * 0.9, o.style === 'step' ? 0 : o.style === 'flip' ? 2.4 : 1.6);
        a.flip = o.style === 'flip';
      }
      if (a.t >= a.dur) { const o = a.o; act = null; if (o.counter && o.from && mind.mood !== 'contempt') { const t = entities.list.find((x) => idOf(x) === o.from); if (t && Math.hypot(t.pos.x - me.pos.x, t.pos.z - me.pos.z) < 12) { mind.queue({ move: Math.random() < 0.6 ? 'rush' : 'rend', target: o.from, then: 'combo', count: 2 }); if (Math.random() < 0.5) speak('counter'); } } }
    } else if (k === 'guard') {
      guardFor = Math.max(0, a.dur - a.t);
      if (a.t >= a.dur) act = null;
    } else if (k === 'combo') comboTick(a, e, dE, reachE, dt);
    else if (CRAFT.has(k)) craftTick(a, e, dE, dt);
    else if (k === 'rend') {
      if (!e) { act = null; return; }
      const f = mind.focusId != null ? null : null; void f;
      if (a.lead == null) {
        const tr = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) / CUT_SPEED, f0 = a.quick ? 0.09 : 0.2;
        a.lead = Math.max(0, REND_LEAD - f0 - tr); a.dur += a.lead; a.animDelay = a.lead;
        if (e === player) { cue(hand('RHand', V()), 'parry', 0.9, f0 + a.lead + tr); sound('glint', { p: me.pos.clone() }); }
      }
      const first = (a.quick ? 0.09 : 0.2) + a.lead;
      for (let i = 0; i < a.n; i++) if (past(`c${i}`, first + 0.14 * i)) {
        sound('flick', { p: me.pos.clone() });
        const fo = viewFoe(e);
        const probe = a.o?.probe || a.o?.output;
        sendAt(e, fo, { counter: a.o?.counter && i === 0, pk: a.n > 1 && i > 0 ? HIT.volley : HIT.flick, hand: i % 2 ? 'LHand' : 'RHand', ...(probe ? { pk: HIT.flick.map((x) => x * (a.o.output ?? 0.3)) } : {}) });
        if (i === 0 && a.o?.counter) shout('rend');
      }
      if (a.t >= a.dur) act = null;
    } else if (k === 'great' || k === 'topple') {
      if (past('cut', TIMING.great.hit[0]) && (e || a.o?.hamlet)) {
        shout('rend');
        if (a.o?.hamlet) scoreHamlet();
        else if (k === 'topple' && a.o?.at) {
          // the house brought down on them: cut at its foot, slanted, on the far side from them
          const s = a.o.at, c = V(s.x, ground(s.x, s.z) + 1.2, s.z), w = V(e.pos.z - s.z, 0, -(e.pos.x - s.x)).normalize();
          slash(c.clone().addScaledVector(w, -7).setY(c.y + 2.5), c.clone().addScaledVector(w, 7).setY(c.y - 0.4), CUT.rend, { after: 0.05, big: true, harm: false, from: hand('RHand', V()) });
          slash(c.clone().addScaledVector(w, -6).setY(c.y + 5), c.clone().addScaledVector(w, 6).setY(c.y + 3), CUT.rend, { after: 0.1, big: true, harm: false });
          sendAt(e, viewFoe(e), { pk: HIT.great, big: true, through: true, flat: true, len: 4 });
        } else {
          const c = centreOf(e, V()), side = right(V()), L = 16;
          slash(c.clone().addScaledVector(side, -L).setY(c.y + 0.2), c.clone().addScaledVector(side, L).setY(c.y - 0.2), CUT.rend, { big: true, after: Math.max(0.04, me.pos.distanceTo(e.pos) / CUT_SPEED), counter: a.o?.counter, r: 0.9, pk: HIT.great, wide: 1.6, life: 0.4, on: e, from: hand('RHand', V()) });
        }
        jolt(0.3);
      }
      if (a.t >= a.dur) act = null;
    } else if (k === 'sunder') {
      // the palm cocked; the lunge to them; contact (or not); and the cut
      if (e && past('go', TIMING.sunder.reach - 0.04) && dE > TOUCH) { const to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize(); glideTo(e.pos.clone().addScaledVector(to, -(TOUCH * 0.7 + (e.radius ?? 0.4))), 0.18); }
      if (past('glint', TIMING.sunder.hit[0] - 0.34)) { cue(hand('RHand', V()), 'parry', 1, 0.34); sound('glint', { p: me.pos.clone() }); }
      if (e && past('touch', TIMING.sunder.touch)) a.contact = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) < TOUCH + 0.7 + (e.radius ?? 0.4) && Math.abs(e.pos.y - me.pos.y) < 3 + (e.height ?? 1.8);
      if (e && past('cut', TIMING.sunder.hit[0])) {
        if (a.contact) {
          const c = centreOf(e, V()), w1 = right(V()).add(V(0, 0.6, 0)).normalize(), w2 = right(V()).add(V(0, -0.6, 0)).normalize(), L = 1.4 + (e.radius ?? 0.4);
          shout('sunder');
          cutNow({ a: c.clone().addScaledVector(w1, -L), b: c.clone().addScaledVector(w1, L), kind: CUT.sunder, o: { on: e, counter: a.o?.counter, r: 1.0, pk: HIT.sunder, push: 7, lift: 3, ruin: false } });
          cutNow({ a: c.clone().addScaledVector(w2, -L), b: c.clone().addScaledVector(w2, L), kind: CUT.sunder, o: { on: e, harm: false, ruin: false, sound: false } });
          stop(5); jolt(0.45); fovK = Math.max(fovK, 0.4);
        } else { sound('glide', { p: me.pos.clone() }); a.whiff = true; }
      }
      if (a.t >= a.dur + (a.whiff ? 0.25 : 0)) act = null;
    } else if (k === 'fault') {
      if (past('palm', TIMING.fault.hit[0])) fault(hand('RHand', handW).setY(ground(me.pos.x, me.pos.z)), a.o?.hamlet ? 7 : 11, a.o?.hamlet);
      if (a.t > 0.5) { const u = (a.t - 0.5) / 0.3; faultFx.grow = ease(u); faultFx.k = 1 - smooth(a.t, 1.3, 3); }
      if (a.t >= a.dur) act = null;
    } else if (k === 'feint') {
      // the flick, begun and not finished
      if (a.t >= a.dur) act = null;
    } else if (k === 'warn') {
      if (e) turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 8);
      if (a.t >= a.dur) act = null;
    } else if (k === 'pyre') pyreTick(a, e, dt);
    else if (k === 'domain') domainSignTick(a, dt);
    else if (k === 'rift') riftTick(a, e, dt);
    else if (k === 'ward') {
      ce = Math.max(0, ce - 3 * dt);
      const inUV = domain?.isOpen && domain.centre && Math.hypot(me.pos.x - domain.centre.x, me.pos.z - domain.centre.z) < domain.radius + 1;
      const inSh = other.shrine && (other.shrine.phase === 'live' || other.shrine.phase === 'rise') && Math.hypot(me.pos.x - other.shrine.centre.x, me.pos.z - other.shrine.centre.z) < (other.shrine.radius ?? 0);
      const pending2 = domain && (domain.phase === 'sign' || domain.phase === 'burst');
      if ((!inUV && !inSh && !pending2 && a.t > 0.8) || ce < 2 || handsUp() < 2) { ward = false; act = null; }
      // (the lower arms still fight)
      else if (e && dE < MELEE && a.t - (a.lastBlow ?? 0) > 0.6) { a.lastBlow = a.t; strike(e, 'impact', HIT.hook, { push: 5 }); sound('blow', { p: centreOf(e, V()) }); }
    } else if (k === 'heal') {
      // his Mending: as much as it gives now, for what it costs
      const rate = 170 * mend * (1 - 0.4 * strain), cost = 1 / 16;
      const can = Math.min(rate * dt, LIFE - life, ce / cost);
      if (a.t > 0.25 && can > 0) { life += can; ce -= can * cost; heal = 1; }
      if (a.t >= a.dur || ce < 2 || life >= LIFE - 1) act = null;
    } else if (k === 'regrow') {
      if (a.which && a.t > 0.3) { hands[a.which] = Math.min(1, 0.02 + ease((a.t - 0.3) / 2.1) * 0.98); heal = 1; }
      if (a.t >= a.dur) { if (a.which) { hands[a.which] = 1; lost[a.which] = false; ce -= 10; } act = null; }
    } else if (k === 'reset') {
      // his Mending turned on his own mind, where his craft is kept (risky: it costs him)
      heal = Math.max(heal, smooth(a.t, 0.4, 1) * (1 - smooth(a.t, 1.2, 1.6)));
      if (a.t >= a.dur) { burnt = 0; brain = 0; resetUsed = true; ce -= COST.reset; strain = Math.min(1, strain + 0.15); act = null; }
    } else if (k === 'taunt' || k === 'observe') {
      if (e) turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 3);
      if (a.t >= a.dur) act = null;
    } else if (k === 'stagger' || k === 'knock') {
      if (a.t >= a.dur) act = null;
    } else if (a.t >= a.dur) act = null;
  }
  // ===================================================================================== THE ASHEN VERDICT
  // His signature (src/king-verdict.js has every frame of it). One act, `verdict`: the clip `Verdict` played on its
  // own clock (or, until it is authored, his procedural moves timed to the same frames: verdictPose), the Root's travel
  // warped inside `cross` and `leap`, each blow judged at its frame by the guard like any other of his, each warning at
  // its own frame, each named event sent on its frame (feel bus 'verdict', the fx, the sound). The clock stops in the
  // landing for `extra` frames when the last blow was perfectly slipped (VERDICT BROKEN): the opening is longer.
  const verdictFrame = (a) => Math.min(a.t * FPS, VERDICT.beats.rise[0]) + Math.max(0, a.t * FPS - VERDICT.beats.rise[0] - a.extra);
  /** (for the sound: the seconds from now to the blow this event leads to, by the clip's clock) */
  const verdictEta = (a, frame) => { const h = VERDICT.hits.find((x) => x.frame >= frame); return h ? Math.max(0, sec(h.frame - verdictFrame(a))) : undefined; };
  function verdictEvent(a, name, frame) {
    const d = { name, frame, elapsedFrame: a.t * FPS, at: me.pos.clone().setY(rootY + lift), yaw,
      hand: { L: hand('LHand', V()).clone(), R: hand('RHand', V()).clone() },
      target: (a.e ?? focusE ?? player).pos.clone(), mark: a.mark?.clone() ?? null,
      king: api, hit: a.hit, broken: !!a.broken, result: a.result ?? null };
    feelBus.emit('verdict', d); verdictFx.event(name, d); sound(`verdict:${name}`, { p: d.at, eta: verdictEta(a, frame) }); body?.cue?.(name, d);
  }
  /** How high the clip carries him itself in the leap (m, its hips over rest at the apex): the leap's height is the
   * clip's when it has one, else his own arc. */
  const verdictClipLift = (a) => {
    if (!a.clip) return 0;
    if (a.clipLift == null) { const s = clips.sample(a.clip, sec(81)); a.clipLift = (s?.hips?.[1] ?? 0) * SCALE; }
    return a.clipLift;
  };
  /** Where his body's centre is (the hips, over the ground) at `frame` of the clip: the clip carries the hips off the
   * Root (behind it in the coil, aside in the leap), and a blow swept about his body is swept about them. The Root
   * when there is no clip. `turn` is the facing to read the clip's offset by (his, by default). */
  function verdictHips(a, frame, out = V(), turn = yaw) {
    out.copy(me.pos);
    if (!a.clip) return out;
    const s = clips.sample(a.clip, sec(clamp(frame, 0, VERDICT.frames))), x = (s?.hips?.[0] ?? 0) * SCALE, z = (s?.hips?.[2] ?? 0) * SCALE;
    const sn = Math.sin(turn), cs = Math.cos(turn);
    out.x += x * cs + z * sn; out.z += -x * sn + z * cs;
    return out;
  }
  /** Where the coil's glide takes him, now: toward them, to `keep` m of them and `max` m at most, and no further than
   * open ground goes (not into what is built, not into deep water). */
  function verdictCoilTo(a, e, out) {
    const coil = VERDICT.warp.coil;
    out.copy(a.coilFrom);
    if (!e?.pos) return out;
    const dx = e.pos.x - a.coilFrom.x, dz = e.pos.z - a.coilFrom.z, d = Math.hypot(dx, dz);
    if (d < 1e-3) return out;
    for (let step = clamp(d - coil.keep, 0, coil.max); step > 0.05; step -= 0.3) {
      const x = a.coilFrom.x + (dx / d) * step, z = a.coilFrom.z + (dz / d) * step, g = world.ground(x, z);
      if (g < world.water + 0.1 || (ruin && ruin.touches(V(x, g + 1.2, z), 0.8))) continue;
      return out.set(x, g, z);
    }
    return out;
  }
  function verdictTravel(a, frame, e) {
    const cross = VERDICT.warp.cross, coil = VERDICT.warp.coil, leap = VERDICT.warp.leap;
    const progress = (w) => {
      const [start, end] = w.frames, t = clamp(frame, start, end);
      if (a.clip) {
        const from = clips.root(a.clip, sec(start)), to = clips.root(a.clip, sec(end)), at = clips.root(a.clip, sec(t));
        const dx = to[0] - from[0], dz = to[1] - from[1], len = dx * dx + dz * dz;
        if (len > 0.01) return clamp(((at[0] - from[0]) * dx + (at[1] - from[1]) * dz) / len, 0, 1);
      }
      return ease((t - start) / (end - start));
    };
    if (frame >= cross.frames[0] && !a.crossFrom) {
      a.crossFrom = me.pos.clone();
      const to = (e?.pos ?? me.pos).clone().sub(me.pos).setY(0), distance = to.length();
      a.crossTo = me.pos.clone().addScaledVector(to.normalize(), clamp(distance - cross.stopShort, 0, cross.max));
    }
    if (a.crossFrom && !a.coilFrom) me.pos.lerpVectors(a.crossFrom, a.crossTo, progress(cross));
    // (the coil: held still in the clip, he glides at them (a warped step of the Root), tracking where they are, at up
    // to `speed`, eased in and to a stop at its end (before the crescent is aimed); not after someone who keeps running
    // away from him (`letGo`, m/s away): only whoever stays is closed on. Integrated by the clip's frames, so the same
    // at every frame rate; where it leaves him is where the crescent is swept from)
    if (frame >= coil.frames[0] && !a.coilFrom && a.crossTo) { a.coilFrom = me.pos.clone(); a.coilF = coil.frames[0]; a.coilTo = V(); }
    if (a.coilFrom && !a.leapFrom) {
      const [c0, c1] = coil.frames, f1 = Math.min(frame, c1);
      if (f1 > a.coilF) {
        const dt = (f1 - a.coilF) / FPS, mid = (f1 + a.coilF) / 2; a.coilF = f1;
        verdictCoilTo(a, e, a.coilTo);
        if ((a.eAway ?? 0) < coil.letGo) {
          const tx = a.coilTo.x - me.pos.x, tz = a.coilTo.z - me.pos.z, td = Math.hypot(tx, tz);
          const v = Math.min(coil.speed * Math.min(1, (mid - c0) / 2) * Math.min(1, (c1 - mid) / 2), td * 12), step = Math.min(td, v * dt);
          if (td > 1e-4) { me.pos.x += (tx / td) * step; me.pos.z += (tz / td) * step; }
        }
      }
    }
    if (frame >= leap.frames[0] && !a.leapFrom) a.leapFrom = me.pos.clone();
    if (a.leapFrom) {
      if (!a.mark && frame >= VERDICT.beats.apex[0]) {
        const to = (e?.pos ?? me.pos).clone().sub(a.leapFrom).setY(0), distance = to.length();
        a.mark = a.leapFrom.clone().addScaledVector(to.normalize(), Math.min(distance, leap.max));
        a.mark.y = ground(a.mark.x, a.mark.z);
        // (he comes down `short` m before its middle: his fists fall on it, his body before it, not on whoever is there)
        a.land = a.mark.clone().addScaledVector(to, -Math.min(leap.short, Math.min(distance, leap.max)));
        a.land.y = ground(a.land.x, a.land.z);
      }
      const destination = a.land ?? (e?.pos ?? a.leapFrom), u = progress(leap);
      me.pos.lerpVectors(a.leapFrom, destination, u);
      const [rise, apex] = VERDICT.beats.leap, [dive, land] = VERDICT.beats.dive;
      // (his own arc, unless the clip carries him up itself: then it is the clip's, and his feet are its)
      const H = verdictClipLift(a) > 0.5 ? 0 : 5;
      lift = frame >= land ? 0 : frame < apex ? H * ease((frame - rise) / (apex - rise)) : frame < dive ? H : H * (1 - ease((frame - dive) / (land - dive)));
      hover = frame < land; vy = 0;
    }
    me.pos.y = ground(me.pos.x, me.pos.z); rootY = me.pos.y;
  }
  function verdictStrike(a, hit, e) {
    a.hit = hit.id; a.result = 'whiff';
    if (!e?.alive) return;
    // (each is reached from where he stands, the Root, not his hips: the clip carries the hips 0.4 m ahead of it in the
    // palm and 0.4 m behind it as he unwinds the crescent, but what the player is shown is drawn about the Root (the
    // crescent's sweep and its reach hairline, king-verdict-fx.js), and what reaches them is what they were shown; the
    // Verdict falls on the mark, where his landing lines up)
    const aim = a.aims[hit.id] ?? yaw, origin = hit.radius ? a.mark ?? me.pos : me.pos;
    const inReach = (p) => {
      const dx = p.x - origin.x, dz = p.z - origin.z, distance = Math.hypot(dx, dz);
      if (distance > (hit.radius ?? hit.reach) + (e.radius ?? 0.4)) return false;
      if (hit.radius) return Math.abs(p.y - origin.y) < 2.5;
      if (Math.abs(wrap(Math.atan2(dx, dz) - aim)) > hit.arc * D2R / 2) return false;
      // (the crescent's edge runs at 0.4–1.6 m: whoever is in the air with their feet over its lower edge has jumped
      // it; above its upper edge it passes under them; otherwise it finds them)
      if (hit.jumpable) {
        const feet = p.y - rootY, up = p.y - ground(p.x, p.z);
        if (feet > hit.height[1] || (up > 0.05 && feet > hit.height[0])) return false;
        return feet + (e.height ?? 1.8) >= hit.height[0];
      }
      return Math.abs(p.y - rootY) < 3;
    };
    // (judged as every blow of his is: the guard says whether a dash slipped it, there or from where it began; the
    // last, heavy and red, is slipped only by the dash that takes them out of it at the instant)
    if (inReach(e.pos)) {
      lastMeet = null;
      const lifeBefore = e.life;
      // (the Verdict throws whoever it finds away from the mark's middle, clear of where he comes down and kneels; from
      // its very middle, on the way he leapt)
      let dir = null;
      if (hit.radius && a.mark) {
        dir = V(e.pos.x - a.mark.x, 0, e.pos.z - a.mark.z);
        if (dir.lengthSq() < 0.09) dir.set(a.mark.x - (a.leapFrom ?? me.pos).x, 0, a.mark.z - (a.leapFrom ?? me.pos).z);
        if (dir.lengthSq() < 1e-6) dir.set(Math.sin(yaw), 0, Math.cos(yaw));
        dir.normalize();
      }
      const damage = strike(e, hit.kind, hit.dmg, { heavy: hit.heavy, push: hit.id === 'palm' ? 1.5 : hit.heavy ? 9 : 0, lift: 0, dir });
      a.result = e === player && lastMeet ? lastMeet : e === player && e.life === lifeBefore ? 'spared' : damage > 0 ? 'hit' : 'whiff';
      if (damage > 0) mind.landed({ id: idOf(e), kind: hit.kind });
    } else if (e === player && slipFromStart(inReach, hit.heavy)) a.result = 'perfectDodge';
    else if (hit.jumpable && e.pos.y - ground(e.pos.x, e.pos.z) > 0.05 && Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z) <= hit.reach + (e.radius ?? 0.4)) a.result = 'jumped';
    if (a.result === 'hit') sound('blow', { p: centreOf(e, V()) });
    a.results[hit.id] = a.result;
  }
  function verdictTick(a, e, dt) {
    // (at its end, the clip's last frame exactly: what is due on it is not lost to a rounding of the clock)
    const done = a.t >= a.dur - 1e-6, frame = done ? VERDICT.frames : verdictFrame(a);
    want.set(0, 0, 0); vel.set(0, 0, 0);
    // (how fast they are going away from him, dash and all: the coil's glide does not follow whoever keeps going)
    if (e?.pos && dt > 0) {
      if (a.ePrev) { const dx = e.pos.x - me.pos.x, dz = e.pos.z - me.pos.z, d = Math.hypot(dx, dz) || 1; a.eAway = ((e.pos.x - a.ePrev.x) * dx + (e.pos.z - a.ePrev.z) * dz) / d / dt; }
      (a.ePrev ??= V()).copy(e.pos);
    }
    // (he tracks them up to each blow's commit, 0.12 s before it lands; then the blow goes where it was aimed)
    const nextHit = VERDICT.hits.find((h) => frame <= h.frame);
    if (nextHit && frame < nextHit.frame - FPS * 0.12) faceTo(e, dt, 8);
    else yawV = 0;
    // (what is due: by the clip's clock, which stands still in the landing while a broken Verdict's opening lasts, so
    // that what comes after it, the rise and the end, comes after the pause, not at its start)
    const due = (ev) => done || ev.frame + (ev.frame >= VERDICT.beats.rise[0] ? a.extra : 0) <= a.t * FPS + 1e-6;
    while (a.index < verdictTimeline.length && due(verdictTimeline[a.index]) && act === a) {
      const event = verdictTimeline[a.index++];
      verdictTravel(a, event.frame, e);
      if (event.commit) a.aims[event.commit.id] = yaw;
      else if (event.warn) {
        const h = event.warn;
        a.warned[h.id] = myClock;
        cue(h.radius ? a.mark ?? me.pos : hand('RHand', V()), h.heavy ? 'peril' : 'parry', h.radius ? 1.3 : 1, Math.max(0, sec(h.frame) - sec(frame)));
      } else {
        const hit = VERDICT.hits.find((h) => event.name === `hit:${h.id}`);
        if (hit) verdictStrike(a, hit, e);
        if (act !== a) return;
        verdictEvent(a, event.name, event.frame);
        // (the last blow slipped at the instant: said once it has been said that it landed)
        if (hit && a.broken && !a.saidBroken) { a.saidBroken = true; verdictEvent(a, 'broken', event.frame); }
      }
    }
    if (act !== a) return;
    verdictTravel(a, frame, e);
    // (gliding in the coil, he is told to the effects every frame until the crescent is aimed: its sweep is drawn from
    // where he is and the way he faces then, and the line he draws is drawn where his hand is)
    if (a.coilFrom && !a.coilTold && !a.leapFrom) {
      verdictFx.event('coil', { name: 'coil', frame, at: me.pos.clone().setY(rootY + lift), yaw, hand: { L: hand('LHand', V()).clone(), R: hand('RHand', V()).clone() }, target: (e ?? player).pos.clone() });
      if (a.aims.crescent != null) a.coilTold = true;
    }
    if (done) {
      hover = false; lift = vy = 0; act = null;
      if (!passive) {
        if (verdictPractice && e) glideTo(drillSpot(e), 0.8);
        begin({ move: 'observe', dur: verdictPractice ? Math.max(0.5, verdictNext - myClock) : 0.85 });
      }
    }
  }
  /** ?verdict, the practice: he stands 8 m off, regards them, and gives the Verdict every 6 s, the same each time
   * (no mind in it: nothing but the Verdict, from the same distance, on the same beat). */
  /** The practice's ground: open meadow, nothing built or grown within `R` m of it, firm and nearly level, nearest the
   * meadow's start (the hamlet's walls hid the dive from whoever slipped back into them). */
  function openGround(from, R = 18) {
    const clear = (x, z, R) => {
      const g0 = world.ground(x, z);
      if (Math.hypot(x - world.home[0], z - world.home[1]) > world.edge - R - 8) return false;
      if (world.colliders.some((c) => !c.tree?.down && Math.hypot(c.x - x, c.z - z) < R + c.r + 1)) return false;
      // (every 3 m or nearer, each point a ball of 1.7 m: nothing between them is missed)
      for (let r = 0; r <= R + 1e-6; r += R / 6) for (let i = 0, n = Math.max(1, Math.ceil((Math.PI * 2 * r) / 3)); i < n; i++) {
        const a = (i / n) * Math.PI * 2, qx = x + Math.sin(a) * r, qz = z + Math.cos(a) * r, g = world.ground(qx, qz);
        if (g < world.water + 0.3 || Math.abs(g - g0) > 2.2) return false;
        // (what is built: where the hamlet's ground was made for it (PADS, 2 m about), and whatever of it stands)
        if (PADS.some((p) => Math.max(Math.abs(qx - p.x) - p.hx, 0) ** 2 + Math.max(Math.abs(qz - p.z) - p.hz, 0) ** 2 < 4)) return false;
        if (ruin && (ruin.touches(V(qx, g + 1.2, qz), 1.7) || ruin.touches(V(qx, g + 3.5, qz), 1.7))) return false;
      }
      return true;
    };
    for (const RR of [R, R * 0.7]) for (let d = 0; d <= 160; d += 6) for (let i = 0; i < (d ? 16 : 1); i++) {
      const a = (i / 16) * Math.PI * 2, x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d;
      if (clear(x, z, RR)) return V(x, world.ground(x, z), z);
    }
    return V(from.x, world.ground(from.x, from.z), from.z);
  }
  /** Where he takes his 8 m from them between the practice's Verdicts: of the places 8 m about them that he can glide
   * to without passing through them, and that are in the meadow, the one most on their far side from the practice's
   * middle (so that what they slip back from him into is its open ground), and near where he is. */
  function drillSpot(e) {
    const away = me.pos.clone().sub(e.pos).setY(0);
    if (away.lengthSq() < 0.1) away.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    away.normalize();
    const c = drillAt ?? e.pos, out = V(e.pos.x - c.x, 0, e.pos.z - c.z), drift = out.length();
    if (drift > 1e-3) out.divideScalar(drift);
    let best = null, bs = -Infinity;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), p = V(e.pos.x + dx * 8, 0, e.pos.z + dz * 8);
      if (Math.hypot(p.x - world.home[0], p.z - world.home[1]) > world.edge - 7 || world.ground(p.x, p.z) < world.water + 0.1) continue;
      const sx = p.x - me.pos.x, sz = p.z - me.pos.z, L2 = sx * sx + sz * sz || 1, u = clamp(((e.pos.x - me.pos.x) * sx + (e.pos.z - me.pos.z) * sz) / L2, 0, 1);
      if (Math.hypot(me.pos.x + sx * u - e.pos.x, me.pos.z + sz * u - e.pos.z) < 1.6) continue;
      const s = (drift > 5 ? 2 * (dx * out.x + dz * out.z) : 0) + (dx * away.x + dz * away.z) - (drillAt && Math.hypot(p.x - c.x, p.z - c.z) > 20 ? 3 : 0);
      if (s > bs) { bs = s; best = p; }
    }
    return best ? best.setY(ground(best.x, best.z)) : e.pos.clone().addScaledVector(away, 8);
  }
  function verdictDrill(dt = 0) {
    // (the practice's ground, found once what is built about the meadow stands: whoever plays put on it, he 8 m off,
    // the grass whole; the first Verdict a moment after)
    if (!drillAt && myClock >= drillAsk && !act) {
      drillAt = openGround(world.start ?? walker.feet);
      walker.place?.(drillAt.x, drillAt.z, walker.yaw ?? 0);
      const p = placeFor(walker.feet, walker.yaw ?? 0, [8]);
      me.pos.copy(p); rootY = p.y; yaw = Math.atan2(walker.feet.x - p.x, walker.feet.z - p.z); slide.on = false;
      walker.yaw = Math.atan2(p.x - walker.feet.x, p.z - walker.feet.z);
      fire?.reset?.(); verdictNext = Math.max(verdictNext, myClock + 1.2);
    }
    // (between the practice's Verdicts the ground cools: what was set burning goes out, the next is begun clean)
    if (act?.kind !== 'verdict' && drillAt && dt > 0) fire?.drain?.(drillAt.x, drillAt.z, 30, 6, dt);
    if (act || !player.alive || player.felled) return null;
    const d = Math.hypot(player.pos.x - me.pos.x, player.pos.z - me.pos.z);
    if (myClock < verdictNext) return { move: 'observe', target: idOf(player), dur: Math.max(0.1, verdictNext - myClock) };
    // (they have walked off: he takes his distance again first, and regards them)
    if (slide.on) return { move: 'observe', target: idOf(player), dur: 0.2 };
    // (and not for ever: twice, and the Verdict is given from where he is)
    if (Math.abs(d - 8) > 0.5 && (drillRetake = (drillRetake ?? 0) + 1) <= 2) {
      glideTo(drillSpot(player), 0.6);
      verdictNext = myClock + 1.2;
      return { move: 'observe', target: idOf(player), dur: 1.2 };
    }
    // (each begun as fresh as the first: what the last left him of balance is not carried into the next (the practice
    // only; in a fight it is))
    ce = CE_MAX; posture = 0; postureAt = -99; drillRetake = 0;
    return { move: 'verdict', target: idOf(player) };
  }
  function verdictPose(a) {
    const f = verdictFrame(a), B = VERDICT.beats;
    let kind, t;
    if (f < B.load[0]) { kind = 'flick'; t = Math.min(0.13, f / B.regard[1] * 0.13); }
    else if (f < B.arrive[0]) { kind = 'surge'; t = (f - B.load[0]) / (B.arrive[0] - B.load[0]) * 0.54; }
    else if (f < B.coil[0]) { kind = 'sunder'; t = 0.2 + (f - B.arrive[0]) / (B.coil[0] - B.arrive[0]) * 0.35; }
    else if (f < B.leap[0]) { kind = 'great'; t = f < 58 ? 0.4 * ease((f - B.coil[0]) / 6) : 0.4 + (f - 58) / 5 * 0.16; }
    else if (f < B.dive[0]) { kind = 'plungeRise'; t = 0.25 * clamp((f - B.leap[0]) / 10, 0, 1); }
    else if (f < B.absorb[0]) { kind = 'dive'; t = 0.1 + (f - B.dive[0]) / 8 * 0.2; }
    else if (f < B.rise[0]) { kind = 'land'; t = 0.12; }
    else { kind = 'fault'; t = 0.95 + (f - B.rise[0]) / (VERDICT.frames - B.rise[0]) * 0.5; }
    return { kind, t, side: 1 };
  }
  /** What his mind sees of one foe (for aiming). */
  function viewFoe(e) { const fv = foeVel.get(e); return { id: idOf(e), pos: e.pos, vel: fv?.v ?? V(), height: e.height ?? 1.8 }; }

  // ---- his blows, one after another ----
  function comboTick(a, e, dE, reachE, dt) {
    if (!e) { act = null; return; }
    let s = a.sub;
    if (!s) {
      if (a.i >= a.chain.length) {
        // (feat/presence) the string done, he stands and regards them: no next thing at once (the Crownless study, rule 2).
        // Long when he is bored of them, short when he is in earnest, shorter at the last; never gone
        if (a.rest == null && e === player) {
          const md = mind.mood, r = md === 'contempt' ? [1.8, 2.8] : md === 'amused' ? [1.2, 2.2] : md === 'interested' ? [0.8, 1.6] : [0.5, 1.1];
          a.rest = (r[0] + Math.random() * (r[1] - r[0])) * (phaseN >= 3 ? 0.6 : 1);
          a.anim = 'regard'; a.animT0 = a.t;
        }
        if (a.rest > 0) { a.rest -= dt; turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 3); return; }
        act = null; return;
      }
      // (one held beat in a long string, before its third blow: the pose kept still, then it comes; rule 9)
      // (and not until he faces them: a blow begins square to its target, the turn is its start)
      if (Math.abs(wrap(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z) - yaw)) > 0.6) { turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 8); return; }
      const kind = a.chain[a.i];
      // (out of reach: a step in, quick, then the blow)
      if (dE > reachE + (kind === 'kick' || kind === 'axe' ? 0.6 : 0)) {
        if (!slide.on) { if (dE > 9 || a.closing > 2) { act = null; return; } a.closing = (a.closing ?? 0) + 1; const to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize(); glideTo(e.pos.clone().addScaledVector(to, -MELEE * 0.7 - (e.radius ?? 0.4)), Math.max(0.1, (dE - MELEE * 0.7) / (DASH * moveK()))); }
        return;
      }
      // (the grab: if it is not slipped, it holds them)
      if (kind === 'pin' && e !== player) { a.chain[a.i] = 'piston'; return; }
      // (some held back a moment longer before they come: against one who meets every blow early)
      s = a.sub = { kind, t: 0, did: new Set(), side: kind === 'hook' || kind === 'piston' ? (Math.random() < 0.5 ? 1 : -1) : 1, slow: a.o?.late && Math.random() < 0.55 && !PERIL.has(kind) ? 1.45 : 1 };
      // (one held beat in a long string: its third blow's wind-up drawn out, its warning with it; the Crownless study, rule 9)
      if (a.i === 2 && a.chain.length >= 3 && e === player && !PERIL.has(kind) && s.slow === 1) s.slow = 1.6 + Math.random() * 0.4;
      if (PERIL.has(kind)) { cue(centreOf(me, V()), 'peril', 1, kind === 'pin' ? PIN_GRIP : TIMING[kind].hit[0]); sound('peril', { p: me.pos.clone() }); }
      a.anim = kind; a.animSide = s.side; a.animT0 = a.t;
      if (kind === 'axe') jump(9 + (e.height ?? 1.8) * 1.2);
    }
    const T = TIMING[s.kind];
    // (a delayed blow: its wind-up drawn out, then as fast as ever)
    s.t += s.t < T.hit[0] ? dt / s.slow : dt;
    if (s.kind === 'pin' && !s.did.has('grip') && s.t >= PIN_GRIP) {
      s.did.add('grip');
      const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z);
      if (!(d <= MELEE + (e.radius ?? 0.4) + 0.25 && Math.abs(e.pos.y - me.pos.y) < 2.5 && player.hold?.(me, { peril: true }))) {
        why.note('◇ pin missed: you were out of its reach', 'slip'); sound('glide', { p: me.pos.clone() });
        a.chain.length = a.i + 1; a.i++; a.sub = null; return;
      }
    }
    // (feel lab: a heavy blow says it is coming ~0.3 s before it lands, `eta` on his clock, for the sound's pre-impact hush)
    if (HEAVY.has(s.kind) && e === player) for (let i = 0; i < T.hit.length; i++) { const rem = (T.hit[i] - s.t) * (s.t < T.hit[0] ? s.slow : 1); if (!s.did.has(`hw${i}`) && rem <= 0.3 && rem > 0) { s.did.add(`hw${i}`); feelBus.emit('heavyWindup', { at: centreOf(me, V()), foe: me.pos.clone(), player: player.pos.clone(), move: s.kind, eta: rem / Math.max(feelK, 0.05), king: api }); } }
    for (let i = 0; i < T.hit.length; i++) { const lead = Math.min(0.34, T.hit[i] - (i ? T.hit[i - 1] + 0.02 : 0.02)) * s.slow; if (!PERIL.has(s.kind) && s.t >= T.hit[i] - lead && !s.did.has(`g${i}`)) { s.did.add(`g${i}`); cue(hand(s.kind === 'cross' || s.kind === 'upper' || s.kind === 'hook' ? 'RHand' : 'LHand', V()), 'parry', 0.8, lead); sound('glint', { p: me.pos.clone() }); } }
    // tracked while it is wound up; committed from just before it lands (no turning after them through the blow: a
    // dodge to the side is a dodge); in the recovery, taken up again slowly
    const lastHit = T.hit[T.hit.length - 1];
    if (s.t < T.hit[0] - 0.12 * s.slow) turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 10);
    else if (s.t > lastHit + 0.16) turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, 3);
    T.hit.forEach((ht, i) => {
      if (s.t < ht || s.did.has(i)) return;
      s.did.add(i);
      const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z), reach = MELEE + (e.radius ?? 0.4) + (s.kind === 'kick' || s.kind === 'axe' ? 0.7 : 0.25);
      const hy = rootY + lift + TALL * 0.6;
      if (d > reach || hy < e.pos.y - 1 || hy > e.pos.y + (e.height ?? 1.8) + 2.5) { if (e === player && !PERIL.has(s.kind) && slipFromStart((f) => Math.hypot(f.x - me.pos.x, f.z - me.pos.z) <= reach, HEAVY.has(s.kind))) { if (e === player) branchCombo(a); return; } if (e === player && (guard?.dashedAgo ?? 9) < 0.5) why.note(`· ${s.kind} whiffed: you were out of reach`); sound('glide', { p: me.pos.clone() }); return; }
      const dir = tmp3.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize().clone();
      // the Spark: never chosen; it comes, in the instant the blow lands
      const bf = Math.random() < BF_BASE + BF_FOCUS * mind.focus + (zone > 0 ? BF_ZONE : 0) && s.kind !== 'pin';
      const big = s.kind === 'kick' || s.kind === 'axe' || s.kind === 'hammer' || s.kind === 'upper';
      const phen = a.o?.phen && a.o.phen !== 'impact' && Math.random() < 0.5 ? a.o.phen : 'impact';
      sparkNow = bf && e === player;
      strike(e, phen, HIT[s.kind] ?? HIT.jab, { push: (big ? 11 : 4) * (bf ? 1.8 : 1), lift: s.kind === 'upper' || s.kind === 'kick' ? 4 : 0, dir, counter: a.o?.counter && i === 0, bf: bf ? BF_POWER : 1, parry: PERIL.has(s.kind) ? 'peril' : 'parry', heavy: HEAVY.has(s.kind) });
      if (e === player) branchCombo(a);
      if (!act || act !== a) return;
      if (phen !== 'impact') mind.landed({ id: idOf(e), kind: phen });
      const c = centreOf(e, V());
      // (edges inside the blows)
      if (mind.mood !== 'contempt') cuts.add(c.clone().addScaledVector(right(V()), -0.6).setY(c.y + 0.25), c.clone().addScaledVector(right(V()), 0.6).setY(c.y - 0.25), CUT.rend, 0.6, 0.14);
      if (bf) spark(c); else { sound('blow', { p: c, big }); jolt(big ? 0.3 : 0.15); stop(big ? 3 : 2); }
    });
    if (s.kind === 'pin' && s.t >= TIMING.pin.slam && !s.did.has('slam') && player.held) {
      s.did.add('slam');
      const dir = fwd(V()).clone();
      player.release?.(me);
      strike(e, 'impact', HIT.slam, { push: 9, lift: 6, dir });
      sound('blow', { p: centreOf(e, V()), big: true }); jolt(0.5); stop(4);
    }
    if (s.kind === 'pin' && e === player && player.held && !s.did.has('slam')) {
      // (carried before him, held by the wrists)
      const hp = fwd(V()).multiplyScalar(1.4).add(me.pos);
      walker.feet.x += (hp.x - walker.feet.x) * Math.min(1, dt * 12); walker.feet.z += (hp.z - walker.feet.z) * Math.min(1, dt * 12);
    }
    if (s.t >= T.dur * (a.i < a.chain.length - 1 ? 0.78 : 1)) { a.i++; a.sub = null; if (s.kind === 'pin') player.release?.(me); }
  }
  function spark(p) {
    stop(9); jolt(0.9); white = Math.max(white, 0.22);
    sound('flash', { p: p.clone() });
    // (the Spark: the blow lands white-hot; straight shards of ember out of it, and a burst of sparks)
    for (let i = 0; i < 12; i++) {
      const way = V(rnd(1), rnd(0.6), rnd(1)).normalize();
      cuts.add(p.clone().addScaledVector(way, 0.15), p.clone().addScaledVector(way, 0.9 + Math.random() * 0.9), CUT.sunder, 0.9, 0.16 + 0.08 * Math.random());
    }
    for (let i = 0; i < 36; i++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: rnd(14), vy: rnd(10) + 3, vz: rnd(14), life: 0.35 + Math.random() * 0.3, size: [0.07, 0.02], colour: Math.random() < 0.5 ? [2.2, 1.5, 0.7] : [1.6, 0.5, 0.08], drag: 2.2 });
    // a run of them: and two close together give him back his mending at full strength
    if (myClock - bfAt < 7) bfChain++; else bfChain = 1;
    bfAt = myClock; zone = 8; mind.flash();
    if (bfChain >= 2 && mend < 0.99) { mend = 1; setTimeout0(() => speak('flash'), 0.5); }
  }
  function fault(c, r, toHamlet = false) {
    faultFx.lay(c, r); faultFx.grow = 0;
    shout('fault'); sound('fault', { p: c.clone() });
    if (ruin) {
      ruin.heave?.(c.x, c.z, r * 0.7, { sods: 26, clods: 50, power: 1.1, up: 1.3 });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + Math.random() * 0.3, o = V(Math.cos(a), 0, Math.sin(a)); ruin.slash(c.clone().addScaledVector(o, 1).setY(c.y + 0.4), c.clone().addScaledVector(o, r).setY(ground(c.x + o.x * r, c.z + o.z * r) + 0.6), 0.4, 5); }
    }
    for (let i = 0; i < 12; i++) {
      // (cracks out from the palm, each one broken as it goes; and rings across them)
      const a0 = (i / 12) * TAU + rnd(0.15); let p = c.clone();
      for (let s = 1; s <= 4; s++) { const q = c.clone().add(V(Math.cos(a0 + rnd(0.18)) * r * s / 4, 0, Math.sin(a0 + rnd(0.18)) * r * s / 4)); q.y = ground(q.x, q.z) + 0.04; cuts.add(p, q, CUT.crack, 1.2, 8, 0.02 * s); p = q; }
    }
    if (toHamlet) {
      // and Cleave through the ground to the foot of each building (the hearth's second ingredient)
      const H = theHamlet();
      for (const site of H.sites) {
        const d = Math.hypot(site.p.x - c.x, site.p.z - c.z), n = Math.ceil(d / 3);
        let a = c.clone().setY(ground(c.x, c.z) + 0.06);
        for (let i = 1; i <= n; i++) { const b = c.clone().lerp(site.p, i / n); b.x += rnd(0.8); b.z += rnd(0.8); b.y = ground(b.x, b.z) + 0.06; cuts.add(a, b, CUT.crack, 1.4, 9 - (i / n) * 0.5, (i / n) * d / 38); a = b; }
        setTimeout0(() => {
          const pad = site.pad, hx = (pad?.hx ?? 4) * 0.9, base = site.p.y + 0.6, w = V(1, 0, 0);
          slash(site.p.clone().addScaledVector(w, -hx).setY(base), site.p.clone().addScaledVector(w, hx).setY(base + 0.3), CUT.sunder, { after: 0.02, harm: false, mark: true });
        }, d / 38);
      }
    }
    for (const e of entities.list) {
      if (e === me || !e.alive || !e.takes || !entities.hostile(me, e)) continue;
      const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
      if (d > r || e.pos.y > ground(e.pos.x, e.pos.z) + 1.2) continue;
      strike(e, 'sunder', HIT.fault, { lift: 7, push: 3 });
      mind.landed({ id: idOf(e), kind: 'sunder' });
    }
    for (let i = 0; i < 50; i++) { const a = Math.random() * TAU, s = 3 + Math.random() * 6; fx.spawn({ kind: 2, x: c.x + Math.cos(a) * r * Math.random(), y: c.y + 0.2, z: c.z + Math.sin(a) * r * Math.random(), vx: Math.cos(a) * s * 0.3, vy: 1 + Math.random() * 3, vz: Math.sin(a) * s * 0.3, life: 2, size: [0.5, 1.8], colour: [0.45, 0.38, 0.3], alpha: 0.35, drag: 1 }); }
    jolt(0.55); stop(2);
  }
  function scoreHamlet() {
    const H = theHamlet(), sites = H.sites.length ? H.sites : [{ p: H.centre }];
    sound('flick', { p: me.pos.clone() });
    sites.forEach((site, i) => {
      for (let k = 0; k < 3; k++) {
        const y = site.p.y + 2 + k * 2.2 + Math.random(), w = V(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), L = 6, c = site.p.clone().setY(y);
        setTimeout0(() => slash(c.clone().addScaledVector(w, -L).setY(y + 1), c.clone().addScaledVector(w, L).setY(y - 1), CUT.rend, { after: 0.08, harm: false, mark: true, big: k === 0 }), i * 0.16 + k * 0.08);
      }
    });
    hamletPrepped = myClock;
  }
  let hamletPrepped = -99;

  // ===================================================================================== the Pyre
  const flame = { on: false, c: V(), t: 0, most: 40, sites: [], small: false, thermo: false };
  function pyreBegin(o) {
    const inD = domainOn, quick = inD;
    act.dur = (quick ? TIMING.pyreQuick.dur : TIMING.pyre.dur) * (1 + 0.4 * strain); act.anim = quick ? 'pyreQuick' : 'pyre'; act.caught = true; act.steady = true; act.quick = quick; act.inDomain = inD;
    act.hamlet = Boolean(o.hamlet); hurtCast = 0;
    ce -= inD ? COST.pyreDomain : COST.pyre;
    shout('kindle'); sound('kamino', { p: me.pos.clone() });
  }
  function pyreTick(a, e, dt) {
    const T = a.quick ? TIMING.pyreQuick : TIMING.pyre, sc = a.dur / T.dur, t = a.t / sc;
    const H = a.hamlet ? theHamlet() : null;
    const aimAt = H ? H.centre.clone().setY(H.centre.y + 1.5) : e ? centreOf(e, V()) : null;
    if (aimAt) turnTo(Math.atan2(aimAt.x - me.pos.x, aimAt.z - me.pos.z), dt, 5);
    if (t < T.draw) gatherFlame(dt, t / T.draw);
    if (past('pyre', T.draw * sc)) { shout('pyre'); sound('draw', { p: me.pos.clone() }); cue(centreOf(me, V()), 'peril', 1.2, (T.hit[0] - T.draw) * sc); }
    const drawing = t > T.draw && !a.fired && !a.broke;
    if (drawing) {
      // (the lance in his right hand, laid along the way he will throw it)
      const form = ease((t - T.draw) / 0.5), grip = hand('RHand', handW), way = (aimAt ? tmp3.copy(aimAt).sub(grip) : fwd(tmp3)).normalize(), head = handW2.copy(grip).addScaledVector(way, 1.5);
      arrow.set(grip.clone().addScaledVector(way, -0.9), head.clone(), form, 0);
      light.x = head.x; light.y = head.y; light.z = head.z; light.r = 10; light.c = [3, 1.2, 0.3]; light.power = Math.max(light.power, 1.3 * form);
      press = Math.max(press, form);
      if (e && !a.hamlet) me.threats.push({ id: `k${myId}:${me.threatN++}`, kind: 'arrow', at: e, eta: (T.hit[0] - t) * sc + 0.2, pos: me.pos.clone(), dir: tmp.copy(e.pos).sub(me.pos).setY(0).normalize().clone(), until: myClock + 0.05 });
    }
    // hurt enough while he draws it, and it goes wrong in his hands
    if (!a.fired && !a.broke && hurtCast > LIFE * 0.08) {
      a.broke = true; arrow.hide(); sound('drawEnd');
      openHearth(hand('RHand', V()).setY(ground(me.pos.x, me.pos.z)), { small: true });
      takes0(LIFE * 0.04); press = 0; act = null; begin({ move: 'stagger' }); speak('interrupt');
      return;
    }
    if (drawing && t >= T.hit[0]) {
      a.fired = true;
      const from = hand('RHand', V()), to = aimAt ? aimAt.clone() : fwd(V()).multiplyScalar(30).add(me.pos);
      if (e && !a.hamlet) { const fv = viewFoe(e); mind.aim(fv, from.distanceTo(to) / 70, aimP); to.set(aimP.x, aimP.y, aimP.z); }
      // (a General set to guard, standing in the line of it, takes it for whoever it guards)
      let guard = null;
      for (const g of entities.list) if (g.alive && g.guarding && g.faction === 'ally' && segReachOf(g, from, to) < 3) guard = g;
      if (guard) to.copy(centreOf(guard, V()));
      arrow.hide(); loose(from, to, guard, a.inDomain, a.hamlet ? null : e);
      if (a.inDomain) closeDomain('pyre', true);
    }
    if (a.t >= a.dur) act = null;
  }
  function gatherFlame(dt, k) {
    const c = hand('RHand', handW).lerp(hand('LHand', handW2), 0.5);
    const n = 50 * dt;
    for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
      const a = Math.random() * TAU, r = 1.6 * (1 - k * 0.7), y = Math.random();
      const p = V(c.x + Math.cos(a) * r, c.y - 0.3 + y, c.z + Math.sin(a) * r), v = c.clone().sub(p).multiplyScalar(2.6);
      fx.spawn({ kind: 0, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life: 0.4, size: [0.3, 0.7], colour: [1, 0.5, 0.14], drag: 0.5 });
    }
    light.x = c.x; light.y = c.y; light.z = c.z; light.r = 7; light.c = [3, 1.1, 0.3]; light.power = Math.max(light.power, 1.1 * k);
    press = Math.max(press, k);
  }
  const shot = { on: false, from: V(), to: V(), at: V(), t: 0, dur: 1, guard: null, thermo: false, on2: null };
  function loose(from, to, guard, thermo, target) {
    shot.on = true; shot.from.copy(from); shot.to.copy(to); shot.at.copy(from); shot.t = 0; shot.dur = Math.max(0.15, from.distanceTo(to) / 70); shot.guard = guard; shot.thermo = thermo; shot.on2 = target;
    sound('release', { p: from.clone() }); stop(2); jolt(0.35);
  }
  function shotTick(dt) {
    if (!shot.on) return;
    shot.t += dt;
    const u = clamp(shot.t / shot.dur, 0, 1), was = shot.at.clone();
    shot.at.lerpVectors(shot.from, shot.to, u);
    const way = tmp3.copy(shot.to).sub(shot.from).normalize();
    arrow.set(shot.at.clone().addScaledVector(way, -3.4), shot.at, 1, 1);
    for (let s = 0; s < 3; s++) { const p = was.clone().lerp(shot.at, s / 3); if (p.y - ground(p.x, p.z) < 4 && Math.random() < 0.5) fire?.ignite(p.x, p.z, 1.2, 1); fx.spawn({ kind: 0, x: p.x + rnd(0.3), y: p.y + rnd(0.3), z: p.z + rnd(0.3), vx: rnd(1), vy: 1, vz: rnd(1), life: 0.5, size: [0.8, 1.6], colour: [1, 0.5, 0.12], drag: 2 }); }
    light.x = shot.at.x; light.y = shot.at.y; light.z = shot.at.z; light.r = 14; light.c = [3, 1.2, 0.3]; light.power = 2;
    // (whoever it passes through)
    if (!shot.thermo) for (const e of entities.list) { if (e === me || !e.alive || !e.takes || !entities.hostile(me, e) || shot.hitSet?.has(e)) continue; if (segReachOf(e, was, shot.at) < 1.2) { (shot.hitSet ??= new Set()).add(e); strike(e, 'fire', HIT.pyre, { push: 14, lift: 4, dir: way.clone(), out: 1 }); } }
    if (u >= 1) {
      shot.on = false; arrow.hide(); shot.hitSet = null;
      if (shot.guard) { strike(shot.guard, 'fire', HIT.pyre, { push: 10, lift: 3, dir: way.clone(), out: 1 }); openHearth(shot.at.clone().setY(ground(shot.at.x, shot.at.z)), { small: true }); }
      else if (shot.thermo) thermobaric(shot.to.clone());
      else openHearth(shot.to.clone().setY(Math.max(ground(shot.to.x, shot.to.z), shot.to.y - 1.5)), { small: !(myClock - hamletPrepped < 20) });
    }
  }
  /** What the arrow opens where it lands: the hearth. Where the front reaches each building of the hamlet, it comes down. */
  function openHearth(c, { small = false } = {}) {
    flame.on = true; flame.c.copy(c); flame.t = 0; flame.small = small; flame.most = small ? 11 : 42; flame.thermo = false;
    flame.sites = small ? [] : theHamlet().sites.map((s) => ({ ...s, done: false, d: Math.hypot(s.p.x - c.x, s.p.z - c.z) }));
    stop(small ? 3 : 5); white = Math.max(white, small ? 0.3 : 0.7); jolt(small ? 0.7 : 1.3); fovK = 1; inks.push(1, -1);
    sound('boom', { p: c.clone() });
    if (ruin) ruin.blast(c.clone().setY(c.y + 2), small ? 6 : 15, small ? 2.4 : 4.4);
    fire?.ignite(c.x, c.z, small ? 5 : 14, 1);
    for (const e of entities.list) { if (e === me || !e.alive || !e.takes || !entities.hostile(me, e)) continue; const d = reachOf(e, c); if (d < (small ? 6 : 12)) strike(e, 'fire', HIT.pyre.map((x) => x * 0.5), { push: 12, lift: 5, out: 1 }); }
    // (a few tongues of it thrown out low along the ground; the rest is the front itself, and what it sets alight)
    for (let i = 0; i < (small ? 18 : 44); i++) { const a = Math.random() * TAU, s = 10 + Math.random() * (small ? 12 : 26); fx.spawn({ kind: 0, x: c.x, y: c.y + 0.4 + Math.random(), z: c.z, vx: Math.cos(a) * s, vy: 1 + Math.random() * 3, vz: Math.sin(a) * s, life: 0.4 + 0.5 * Math.random(), size: [0.8, 1.6], colour: [1, 0.55, 0.15], drag: 2.6 }); }
  }
  /** In his Court: the lance sets off the ash of everything the Court has cut: the whole of it goes up. */
  function thermobaric(c) {
    flame.on = true; flame.c.copy(c); flame.t = 0; flame.small = false; flame.most = Math.min(domainR, 60); flame.thermo = true;
    flame.sites = theHamlet().sites.filter((s) => Math.hypot(s.p.x - domainC.x, s.p.z - domainC.z) < domainR).map((s) => ({ ...s, done: false, d: Math.hypot(s.p.x - c.x, s.p.z - c.z) }));
    stop(8); white = Math.max(white, 0.85); jolt(1.3); fovK = 1; inks.push(1, -1, 1);
    sound('boom', { p: c.clone() });
    if (ruin) ruin.blast(c.clone().setY(c.y + 2), 16, 4.6);
    fire?.ignite(c.x, c.z, 16, 1);
    for (const e of entities.list) {
      if (e === me || !e.alive || !e.takes || !entities.hostile(me, e)) continue;
      // (only within the shrine: what was not in it was not dust of it; and living things could have left)
      if (Math.hypot(e.pos.x - domainC.x, e.pos.z - domainC.z) > domainR) continue;
      const d = reachOf(e, c);
      strike(e, 'fire', HIT.thermo, { push: 16, lift: 6, out: d < 8 ? 1 : 0.7 });
    }
  }
  function hearthTick(dt) {
    if (!flame.on) return;
    flame.t += dt;
    const r = flame.most * (1 - Math.exp(-flame.t * (flame.small ? 4 : 2.6)));
    const R = (flame.small ? 4.5 : 11) * smooth(flame.t, 0, 0.8), Hh = (flame.small ? 6 : 22) * smooth(flame.t, 0.2, 3.2);
    blastFx.set(flame.c, r, flame.t, flame.most, R, Hh, flame.t * 0.55);
    for (const s of flame.sites) {
      if (s.done || r < s.d - 2) continue;
      s.done = true;
      const pad = s.pad, hx = pad?.hx ?? 5, hz = pad?.hz ?? 5, from = V(s.p.x - flame.c.x, 0, s.p.z - flame.c.z).normalize();
      ruin?.blast(s.p.clone().setY(s.p.y + 2).addScaledVector(from, -2), 11, 4.2);
      for (const [ox, oz] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) ruin?.blast(V(s.p.x + ox * hx, s.p.y + 3.5, s.p.z + oz * hz), 7.5, 3.2);
      fire?.ignite(s.p.x, s.p.z, 9, 1);
      jolt(0.5);
    }
    if (Math.random() < dt * 30 && r < flame.most) { const a = Math.random() * TAU; fire?.ignite(flame.c.x + Math.cos(a) * r * 0.9, flame.c.z + Math.sin(a) * r * 0.9, 2, 1); }
    light.x = flame.c.x; light.y = flame.c.y + 6; light.z = flame.c.z; light.r = flame.most * 1.4; light.c = [3, 1.1, 0.3]; light.power = Math.max(light.power, 2.2 * (1 - smooth(flame.t, 0.4, 5)));
    if (flame.t > 9) { flame.on = false; blastFx.hide(); }
  }
  /** Hurt that is not a blow from anything: his own fire gone wrong. */
  function takes0(amount) { life = Math.max(1, life - amount); hitFx = 1; }

  // ===================================================================================== the Ashen Court
  let domainOn = false, domainR = COURT_R, domainC = V(), domainYaw = 0, domainSince = 0, domainHurt = 0, courtRise = 0, courtSink = 0;
  let playerAcc = 0, groundAcc = 0, outsideAcc = 0, pushAcc = 0;
  const storm = new Map();
  function domainSignTick(a, dt) {
    // his sign; the words; and the Court rises out of the ground behind him (no wall)
    press = Math.max(press, smooth(a.t, 0, a.signFor));
    if (past('words', 0.05)) { shout('kingDomain'); sound('gather', { p: me.pos.clone() }); chant = 1; }
    if (hurtCast > LIFE * 0.06 && !a.done) { breakCast('hurt'); return; }
    if (!a.done && a.t >= a.signFor) {
      a.done = true;
      openDomain(a.o?.radius === 'narrow' ? COURT_R * COURT_NARROW : COURT_R, a.o?.radius === 'narrow');
      act.caught = false; act.dur = a.t + 0.45;
    }
    if (a.t >= a.dur) act = null;
  }
  function breakCast(why) {
    if (!act) return;
    const k = act.kind;
    if (k === 'domain' || k === 'rift') { ce = Math.max(0, ce - (k === 'domain' ? COST.domain : COST.rift) * 0.5); }
    sound('drawEnd'); chant = 0; press = 0;
    for (let i = 0; i < 30; i++) fx.spawn({ kind: 1, x: me.pos.x, y: rootY + 2, z: me.pos.z, vx: rnd(8), vy: rnd(6), vz: rnd(8), life: 0.4, size: [0.07, 0.02], colour: [0.1, 0.0, 0.02], drag: 2 });
    act = null;
    if (why === 'hurt') { begin({ move: 'stagger' }); if (k === 'rift') say(null); }
  }
  function openDomain(R, narrow) {
    domainOn = true; domainR = R; domainSince = 0; domainHurt = 0; domainNarrow = narrow;
    domainYaw = yaw; domainC.copy(me.pos);
    courtAt.copy(me.pos).addScaledVector(fwd(V()), -6.5); courtAt.y = ground(courtAt.x, courtAt.z) - 0.4;
    ce -= COST.domain; strain = Math.min(1, strain + 0.2);
    sound('court', { p: me.pos.clone() });
    for (let i = 0; i < 80; i++) { const a = Math.random() * TAU, r = 6 + Math.random() * 3; fx.spawn({ kind: 2, x: courtAt.x + Math.cos(a) * r, y: courtAt.y + 0.5, z: courtAt.z + Math.sin(a) * r, vx: Math.cos(a) * 4, vy: 1 + Math.random() * 3, vz: Math.sin(a) * 4, life: 2.6, size: [1, 3], colour: [0.4, 0.33, 0.28], alpha: 0.4, drag: 1 }); }
    ruin?.heave?.(courtAt.x, courtAt.z, 7, { sods: 30, clods: 60, power: 1.2, up: 1.6 });
    jolt(0.9); inks.push(-1, 1); dark = Math.max(dark, 0.3);
    if (!entities.domains.includes(contender)) entities.domains.push(contender);
  }
  let domainNarrow = false;
  const courtAt = V();
  function closeDomain(why, quiet = false) {
    if (!domainOn) return;
    domainOn = false; courtSink = 0.0001;
    for (const [o, n] of storm) flushStorm(o, n);
    storm.clear();
    sfx?.cue('courtEnd'); sound('shatter', { p: courtAt.clone() });
    // (then his craft is burnt out a while)
    burnt = BURNOUT * (1 + 0.4 * strain);
    const i = entities.domains.indexOf(contender); if (i >= 0) entities.domains.splice(i, 1);
    contender.contest = null;
    void quiet;
  }
  /** What the clash (clash.js) and the General are told of his domain: one with no wall. */
  const contender = {
    key: 'court', side: 'ash', storm: 'court', open: true, owner: me,
    get phase() { return domainOn ? 'live' : 'idle'; }, get centre() { return domainC; }, get radius() { return domainR; },
    get size() { return domainR; }, set size(v) { domainR = v; }, get grade() { return domainOn ? 1 : 0; },
    contest: null,
    clashU: { uClash: { value: new THREE.Vector4() }, uOwn: { value: new THREE.Vector4(0, 0, 1, 0) } },
    breakEarly: () => { if (!domainOn) return false; closeDomain('broken'); return true; },
    mark: (a, b, w = 1.6, l = 0.4) => cuts.add(a, b, CUT.sunder, w, l),
    flare() {},
  };
  function flushStorm(o, n) { if (n > 0 && o.alive && o.takes) o.takes({ kind: 'slash', phenomenon: 'court', amount: n, at: domainC.clone(), dir: V(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), push: 0, lift: 0, from: me, near: 1 }); }
  function domainTick(dt) {
    domainSince += dt;
    ce = Math.max(0, ce - UPKEEP * dt);
    const c = contender.contest, sureOff = c && !c.outer;
    sfx?.cue('courtHiss', { k: sureOff ? 0.1 : 1 });
    // while it pushes on another domain (clash.js), he pushes too
    if (c && myClock - pushAcc > 0.55 && ce > 2) { pushAcc = myClock; ce -= 0.6; kingClash?.push?.('shrine'); }
    const C = domainC, Rr = domainR, dense = domainNarrow ? 1.5 : 1;
    if (!sureOff) {
      for (const e of entities.list) {
        if (e === me || !e.alive || !e.takes || !entities.hostile(me, e) || e.faction === 'debris') continue;
        if (Math.hypot(e.pos.x - C.x, e.pos.z - C.z) > Rr) continue;
        // (inside a closed barrier pushed on from outside, it is the shell that is cut: clash.js)
        if (c?.outer && e.pos.distanceTo(c.C) < c.R) continue;
        if (entities.between?.(C, e.pos)) continue;
        if (e === player) { playerAcc += HIT.sure[0] * mind.output * dense * dt; if (playerAcc >= 6) { strike(e, 'sunder', [playerAcc, 0, 0], { out: 1, breaks: false }); playerAcc = 0; } }
        else if (e.adaptation) { const n = (storm.get(e) ?? 0) + HIT.sure[1] * dense * dt; storm.set(e, n); if (n > 40) { flushStorm(e, n); storm.set(e, 0); } }
        else strike(e, 'sunder', [0, 0, HIT.sure[2] * dense * dt], { out: 1 });
        if (Math.random() < dt * 18) { const cc = centreOf(e, V()), w = V(rnd(1), rnd(1), rnd(1)).normalize(), L = 0.5 + (e.radius ?? 0.5) * 1.6; cuts.add(cc.clone().addScaledVector(w, -L).add(V(rnd(0.6), rnd(0.8), rnd(0.6))), cc.clone().addScaledVector(w, L), CUT.sunder, 0.9, 0.18); if (Math.random() < 0.4) bleed(cc, w, 3); }
      }
      // what does not live: what is built, the trees, the ground: Rend, over and over, seen coming apart
      const most = thrift() ? 1 : 2, pressure = ruin?.pressure ?? 0;
      groundAcc += dt * (thrift() ? 7 : 14) * (1 - 0.6 * pressure) * dense;
      for (let n = 0; groundAcc >= 1 && n < most; groundAcc--, n++) {
        const p = ruin && Math.random() < 0.7 ? ruin.someNear?.(C, Rr * 0.95) : null;
        const at2 = p ? V(p.x, p.y, p.z) : (() => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * Rr; const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; return V(x, ground(x, z) + 0.2 + Math.random() * 2.5, z); })();
        const w = V(rnd(1), rnd(0.6), rnd(1)).normalize(), L = 2 + Math.random() * 3.5;
        cutNow({ a: at2.clone().addScaledVector(w, -L), b: at2.clone().addScaledVector(w, L), kind: CUT.rend, o: { harm: false, life: 0.2, sound: Math.random() < 0.3 } });
        if (!p) for (let q = 0; q < 3; q++) fx.spawn({ kind: 2, x: at2.x + rnd(1), y: ground(at2.x, at2.z) + 0.3, z: at2.z + rnd(1), vx: rnd(1), vy: 0.6 + Math.random(), vz: rnd(1), life: 2.2, size: [0.8, 2], colour: [0.42, 0.36, 0.3], alpha: 0.25, drag: 0.8 });
      }
      if (groundAcc > 4) groundAcc = 4;
      // (and lines everywhere about the eye: what is cut that the eye cannot single out; few, and quick)
      outsideAcc += dt * (thrift() ? 40 : 90);
      for (; outsideAcc >= 1; outsideAcc--) {
        const a = Math.random() * TAU, r = 3 + Math.random() * 26, ex = camera.position.x + Math.cos(a) * r, ez = camera.position.z + Math.sin(a) * r;
        if (Math.hypot(ex - C.x, ez - C.z) > Rr) continue;
        const cc = V(ex, ground(ex, ez) + Math.random() * 4, ez), w = V(rnd(1), rnd(0.7), rnd(1)).normalize(), L = 0.6 + Math.random() * 2;
        cuts.add(cc.clone().addScaledVector(w, -L), cc.clone().addScaledVector(w, L), CUT.rend, 0.5, 0.1 + 0.08 * Math.random());
      }
    }
    // it ends: he is hurt past holding it; its time is up; his ember is gone
    const end = domainHurt > LIFE * COURT_BREAKS ? 'hurt' : domainSince > COURT_MOST ? 'time' : ce < 1 ? 'spent' : null;
    if (end) closeDomain(end);
  }

  // ===================================================================================== the Rift
  function riftTick(a, e, dt) {
    // his hands drawn apart along the line of it, three words, and the line laid
    const f = a.dur / 3.4;
    if (past('sign', 0.05)) sound('gather', { p: me.pos.clone() });
    if (past('riftA', 0.55 * f)) { shout('riftA'); chant = 1; }
    if (past('riftB', 1.25 * f)) shout('riftB');
    if (past('riftC', 1.95 * f)) shout('riftC');
    press = Math.max(press, smooth(a.t, 0.1, 2.6 * f));
    if (e && a.t < 2.6 * f) a.aim.copy(centreOf(e, V()));
    if (a.t > 2.6 * f) a.anim = 'palm';
    turnTo(Math.atan2(a.aim.x - me.pos.x, a.aim.z - me.pos.z), dt, 5);
    if (e && a.t < 3.0 * f) me.threats.push({ id: `k${myId}:${me.threatN++}`, kind: 'rift', at: e, eta: 3.0 * f - a.t, pos: me.pos.clone(), dir: tmp.copy(a.aim).sub(me.pos).setY(0).normalize().clone(), until: myClock + 0.05 });
    // hurt enough before it is done, or a hand lost, and the line breaks: the Rift fails
    if (!a.cut && (hurtCast > LIFE * 0.07 || handsUp() < 2)) { breakCast(hurtCast > LIFE * 0.07 ? 'hurt' : 'hands'); return; }
    if (!a.cut && a.t > 3.0 * f) { a.cut = true; chant = 0; riftSlash(a.aim); ce -= COST.rift; strain = Math.min(1, strain + 0.1); act.caught = false; }
    if (a.t >= a.dur) act = null;
  }
  function riftSlash(target) {
    const from = hand('RHand', V()), way = target.clone().sub(from); way.y *= 0.3; way.normalize();
    const up = V(0, 1, 0).applyAxisAngle(way, 0.35), n = up.clone().cross(way).normalize(), REACH = 140;
    const e1 = way.clone().applyAxisAngle(n, -0.35), e2 = n.clone().cross(e1).normalize();
    const p0 = from.clone().addScaledVector(way, -4), p1 = from.clone().addScaledVector(way, REACH);
    cuts.add(p0.clone().addScaledVector(up, 3), p1.clone().addScaledVector(up, 3), CUT.rift, 5, 1.6);
    cuts.add(p0.clone().addScaledVector(up, -1.5), p1.clone().addScaledVector(up, -1.5), CUT.rift, 2, 1.3);
    ruin?.cleave?.({ eye: from.clone().addScaledVector(way, -3), n, e1, e2, theta: 0.7, reach: REACH, slide: n.clone() });
    // whoever stands in its sheet, ahead of him, is cut, whatever they have learned (its target is the world)
    for (const o of entities.list) {
      if (o === me || !o.alive || !o.takes || !entities.hostile(me, o)) continue;
      const rel = tmp.copy(o.pos).setY(o.pos.y + (o.height ?? 1.8) * 0.5).sub(from), along = rel.dot(way), off = Math.abs(rel.dot(n));
      if (along < -1 || along > REACH || off > (o.radius ?? 0.5) + 0.6) continue;
      strike(o, 'rift', HIT.rift, { push: 6, lift: 2, dir: n.clone().multiplyScalar(Math.sign(rel.dot(n)) || 1), out: 1 });
      bleed(centreOf(o, V()), n, 30);
    }
    stop(9); jolt(1.3); white = Math.max(white, 0.4); inks.push(-1, 1, -1, 1); fovK = 1;
    sound('rift', { p: from.clone() });
  }

  // ===================================================================================== the sequences
  function startSeq(kind, o = {}) { seq = { kind, t: 0, did: new Set(), ...o }; act = null; }
  const at = (name, k) => { if (seq.t >= k && !seq.did.has(name)) { seq.did.add(name); return true; } return false; };
  // His coming. Nothing is seen at first: the wind dies, and the light goes, as a black disc slides over the sun. Ash
  // begins to fall. Where he will be the falling ash is drawn in, turning, out of the whole of the air, into a column
  // his height; the ground under it smoulders. In it a shape: soot, kneeling. The last sliver of the sun goes out and
  // he is lit, from the heart outward, a front of white fire through him; the column is blown out of him as embers and
  // the heat runs out over the meadow, flattening the grass, charring a ring of it. He rises, the weight first and the
  // head last; his eyes are the last of him to be lit. He looks at them; walks a few steps toward them, his feet
  // burning into the grass; and it begins. (Ignition at IGN; the eye is given back at 7.6 s.)
  const IGN = 5.2;
  function enterTick(dt, set) {
    const s = seq, t = s.t;
    const toYou = Math.atan2(walker.feet.x - me.pos.x, walker.feet.z - me.pos.z);
    set.lock = t < 7.6; set.bars = t < 8.2; set.dark = 0;
    if (at('hush', 0)) { enter = 0; ignite = 0; hud?.show(false); say(null); sound('hush', { p: spawn.clone() }); presence?.vortex.at(spawn, TALL); s.walkFrom = spawn.clone(); }
    // the day goes
    Object.assign(atmos, {
      direct: true, hush: smooth(t, 0, 1.4) * (1 - smooth(t, IGN, IGN + 0.4)), eclipse: smooth(t, 0.1, 2.0),
      slide: 0.965 * smooth(t, 0.2, 3.0) + 0.035 * smooth(t, IGN - 0.15, IGN + 0.05), burn: 0,
      ash: 0.12 + 0.3 * smooth(t, 0.8, 4.0), embers: 0.55 * smooth(t, IGN, IGN + 0.6), grain: 0.5, heat: 0.95 * smooth(t, IGN, IGN + 0.3) * (1 - 0.4 * smooth(t, IGN + 2, IGN + 4)),
    });
    // the column of ash he is made of: drawn in, faster and faster; blown out of him as he is lit
    const g = Math.pow(clamp((t - 0.6) / 4.4, 0, 1), 1.25), b = clamp((t - IGN) / 1.9, 0, 1);
    vxSpin += dt * (0.5 + 5.5 * g * g) * (1 - 0.7 * b);
    presence?.vortex.set(g, b, smooth(t, 4.0, IGN), 0.04 + 0.3 * smooth(t, IGN - 0.1, IGN + 0.1), t < IGN + 2.2 ? smooth(t, 0.6, 1.4) : 0, vxSpin);
    if (at('smoulder', 2.2)) presence?.ring(spawn, 2.4, 2.8);
    if (at('gather', 1.0)) sound('gather', { p: spawn.clone() });
    if (at('drone', 2.4)) sound('drone');
    // his body: gathered out of it, still soot; then lit
    enter = smooth(t, 2.7, 4.9);
    ignite = clamp((t - IGN) / 1.15, 0, 1);
    if (at('ignite', IGN)) {
      presence?.ring(spawn, 26, 2.2); flareT = 1; white = Math.max(white, 0.3); jolt(0.75); fovK = 1;
      shock.c.copy(spawn); sound('ignite', { p: spawn.clone() });
      body?.cloth?.blast(spawn, 9);
      for (let i = 0; i < 60; i++) { const a = Math.random() * TAU; fx.spawn({ kind: 1, x: spawn.x + Math.cos(a) * 0.5, y: rootY + Math.random() * TALL, z: spawn.z + Math.sin(a) * 0.5, vx: Math.cos(a) * (6 + Math.random() * 12), vy: 1 + Math.random() * 4, vz: Math.sin(a) * (6 + Math.random() * 12), life: 0.5 + Math.random() * 0.7, size: [0.025, 0.012], colour: [2.6, 1.0, 0.3], drag: 1.6 }); }
    }
    if (t >= IGN) { const u = clamp((t - IGN) / 1.1, 0, 1); shock.R = 24 * (1 - Math.pow(1 - u, 2.4)); shock.P = 0.75 * (1 - smooth(t, IGN, IGN + 1.1)); U.uPush.value[5].set(spawn.x, spawn.z, Math.max(1, shock.R), -2.6 * (1 - smooth(t, IGN, IGN + 1.6)) * smooth(t, IGN, IGN + 0.1)); }
    if (at('eyes', IGN + 1.0)) { sound('flick', { p: me.pos.clone() }); press = Math.max(press, 1); }
    // his pose: kneeling in it; then risen
    s.move = t < IGN + 0.3 ? { kind: 'emerge', t, side: 1 } : t < 8.3 ? { kind: 'rise', t: t - IGN - 0.3, side: 1 } : null;
    s.look = t < 7.3 ? null : [0, 0];
    yaw = t < 8.3 ? toYou : yaw + wrap(toYou - yaw) * Math.min(1, dt * 4);
    // a few steps toward them, unhurried, burning into the grass
    speed = 0;
    if (t > 8.3) { const way = tmp3.set(walker.feet.x - me.pos.x, 0, walker.feet.z - me.pos.z), d = way.length(); if (d > 6) { me.pos.addScaledVector(way.normalize(), 1.5 * dt); speed = 1.5; } }
    if (at('card', 7.7)) hud?.card(true);
    // (ui/combat: said once his name has inked in, and written under it on the card)
    if (at('say', 8.5)) { say('You woke me.', 3); jaw = 0.3; }
    if (at('uncard', 10.6)) hud?.card(false);
    if (at('hud', 9.4)) hud?.show(true);
    // the eye: (A) over their shoulder, low, the eclipse over the place; (B) close and low on the column as it tightens;
    // (C) the ignition, wider, looking up at him as he rises; then given back to them, turned to him
    const f = tmp.set(spawn.x - walker.feet.x, 0, spawn.z - walker.feet.z).normalize().clone(), r = V(-f.z, 0, f.x);
    // (the close shots look along the sun's line, from his far side: the eclipse stands over him in them)
    const fs = V(SUN.x, 0, SUN.z).normalize(), rs = V(-fs.z, 0, fs.x);
    if (t < 2.9) {
      const push = smooth(t, 0, 2.9);
      view.eye.copy(walker.feet).addScaledVector(f, -2.6 + 1.3 * push).addScaledVector(r, 0.85).setY(walker.feet.y + 1.35);
      const aim = V(SUN.x, 0, SUN.z).normalize().multiplyScalar(0.55).add(f).normalize();
      view.target.copy(view.eye).addScaledVector(aim, 10).setY(view.eye.y + 10 * Math.tan((13 + 7 * push) * Math.PI / 180));
      view.fovOff = 0;
      set.view = t > 0.25 ? 1 : 0;
    } else if (t < IGN + 0.12) {
      // (a long lens, low, from well back: the column and the black sun over it, the one as large as the other)
      const u = smooth(t, 2.9, IGN), a = -0.22 + 0.16 * u, dd = 11.5 - 1.8 * u;
      const ca = Math.cos(a), sa = Math.sin(a);
      view.eye.set(spawn.x - (fs.x * ca - rs.x * sa) * dd, 0, spawn.z - (fs.z * ca - rs.z * sa) * dd); view.eye.y = Math.max(ground(view.eye.x, view.eye.z), rootY - 1) + 0.55;
      const look = V(spawn.x - view.eye.x, 0, spawn.z - view.eye.z).normalize(), pitch = (17 + 3 * u) * Math.PI / 180;
      view.target.copy(view.eye).addScaledVector(look, 10).setY(view.eye.y + 10 * Math.tan(pitch));
      view.fovOff = -14;
      set.view = 1;
    } else if (t < 7.6) {
      const u = smooth(t, IGN, 7.6), dd = 9.6 - 1.6 * u;
      view.eye.copy(spawn).addScaledVector(fs, -dd).addScaledVector(rs, -0.9 + 0.4 * u);
      view.eye.y = Math.max(ground(view.eye.x, view.eye.z), rootY - 1) + 0.5 + 0.15 * u;
      const look = V(spawn.x - view.eye.x, 0, spawn.z - view.eye.z).normalize(), pitch = (14 + 7 * ease((t - IGN - 0.3) / 2.2)) * Math.PI / 180;
      view.target.copy(view.eye).addScaledVector(look, 10).setY(view.eye.y + 10 * Math.tan(pitch));
      view.fovOff = -12;
      set.view = 1;
    }
    // (and the eye given back with a cut, not dragged back through them)
    if (t >= 7.6 && t < 7.75) set.cut = true;
    if (at('face', 7.3)) { walker.yaw = Math.atan2(me.pos.x - walker.feet.x, me.pos.z - walker.feet.z); if ('pitch' in walker) walker.pitch = 0.06; }
    if (t > 9.8) { seq = null; startFight(); if (!s.did.has('uncard')) cardFor = 0.8; }
  }
  function startFight() {
    phase = 'fight'; enter = 1; rift.hide(); hud?.show(true); mind.clear();
    me.alive = true; entities.add(me);
  }
  function startLeave(quiet = false) {
    if (domainOn) closeDomain('time', true);
    phase = 'leave'; startSeq('leave', { quiet });
  }
  function leaveTick(dt, set) {
    const s = seq, t = s.t;
    set.dark = 0.15 * (1 - smooth(t, 3, 5));
    if (at('laugh', 0)) {
      if (!s.quiet && (s.bored || mind.respect > 0.6)) say(s.bored ? LINES.bored : LINES.proud, 2.8);
      const back = fwd(V()).negate();
      s.to = me.pos.clone().addScaledVector(back, 4.5); s.to.y = ground(s.to.x, s.to.z);
      rift.stand(s.to, me.pos.clone().addScaledVector(back, -10)); sound('tear', { p: s.to.clone() });
    }
    rift.open = ease(t / 1.0) * (1 - ease((t - 5.0) / 0.5));
    if (t > 0.6 && t < 4.4) {
      // he walks to it, his back to them, unhurried (the last window to bring him down)
      const way = tmp3.copy(s.to).sub(me.pos).setY(0), d = way.length();
      turnTo(Math.atan2(way.x, way.z), dt, 3);
      if (d > 0.4) { me.pos.addScaledVector(way.normalize(), Math.min(d, 1.6 * dt)); speed = 1.6; } else speed = 0;
    } else speed = 0;
    if (t > 3.8) enter = 1 - ease((t - 3.8) / 0.8);
    if (t > 4.7 && !s.done) { s.done = true; me.alive = false; entities.remove(me); hud?.show(false); kept.withdrew = (kept.withdrew ?? 0) + 1; keep(); aftermath(); }
    if (t > 5.6) { seq = null; phase = 'gone'; }
  }
  function defeated() {
    if (seq?.kind === 'defeat') return;
    if (domainOn) closeDomain('hurt', true);
    ward = false; amp = 0;
    hud?.show(false); // (ui/combat: his band goes as he falls)
    phase = 'leave'; startSeq('defeat'); stop(12); jolt(1); white = Math.max(white, 0.4); inks.push(1, -1, 1);
    sound('cut', { p: me.pos.clone(), big: true });
  }
  function defeatTick(dt, set) {
    const s = seq, t = s.t;
    set.bars = !slot; set.dark = 0.3 * (1 - smooth(t, 4, 6)); set.tint = [0.4, 0.05, 0.05, 0.25];
    // (ui/combat: his last words are the line across the view once the aftermath has come down, not a subtitle now)
    if (at('say', 0.6)) sound('laugh', { p: me.pos.clone() });
    rift.open = 0;
    // (felled in the air, he comes down first, and hard)
    if (lift > 0.01) { vy = Math.min(vy, 2) - 30 * dt; lift = Math.max(0, lift + vy * dt); s.fell = true; if (lift <= 0) { vy = 0; jolt(0.7); heatBlast(me.pos, 12); puff(me.pos, 40); sound('cut', { p: me.pos.clone(), big: true }); } }
    gone = s.fell && lift > 0 ? 0 : smooth(t, 2.0, 5.2);
    // what he was made of goes back into the air: his ash drawn off him in turning strands, out over the meadow, as the
    // disc slides off the sun and the day comes back
    if (at('ashOff', 1.9)) { presence?.vortex.at(me.pos, TALL); flareT = 0.6; }
    if (t > 1.9) { vxSpin += dt * (2.5 - 1.5 * smooth(t, 2, 6)); presence?.vortex.set(1, 0.15 + 0.85 * smooth(t, 2.2, 6.4), 0.5 * (1 - smooth(t, 2, 5)), 0.18, smooth(t, 1.9, 2.5) * (1 - smooth(t, 5.6, 6.3)), vxSpin); }
    if (t > 2 && t < 5.4) { const n = 50 * dt; for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: Math.random() < 0.7 ? 1 : 2, x: me.pos.x + rnd(0.9), y: rootY + TALL * (0.2 + Math.random() * 0.8), z: me.pos.z + rnd(0.9), vx: rnd(1), vy: 1 + 2 * Math.random(), vz: rnd(1), life: 1.6, size: [0.06, 0.04], colour: Math.random() < 0.6 ? [0.9, 0.3, 0.1] : [0.05, 0.03, 0.03], alpha: 0.6, grav: -0.5, drag: 0.6 }); }
    if (t > 6.1) presence?.vortex.set(0, 0, 0, 0, 0);
    if (at('gone', 5.3)) { me.alive = false; entities.remove(me); hud?.show(false); hud?.fallen?.('Well fought.', 2.4); kept.beaten = (kept.beaten ?? 0) + 1; keep(); aftermath(); }
    if (t > 6.2) { seq = null; phase = 'gone'; }
  }
  /** What he cut comes due after he has gone: lines open across the meadow about where he stood, and what they cross comes apart. */
  function aftermath() {
    const C = me.pos.clone();
    for (let i = 0; i < 18; i++) {
      setTimeout0(() => {
        const p = ruin && Math.random() < 0.6 ? ruin.someNear?.(C, 40) : null;
        const c = p ? V(p.x, p.y, p.z) : (() => { const a = Math.random() * TAU, r = 4 + Math.random() * 30, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; return V(x, ground(x, z) + 0.5 + Math.random() * 3, z); })();
        const w = V(rnd(1), rnd(0.5), rnd(1)).normalize(), L = 3 + Math.random() * 4;
        cutNow({ a: c.clone().addScaledVector(w, -L), b: c.clone().addScaledVector(w, L), kind: Math.random() < 0.2 ? CUT.sunder : CUT.rend, o: { harm: false, life: 0.4 } });
      }, 0.9 + i * 0.08 + Math.random() * 0.1);
    }
  }
  function setTimeout0(fn, after) { owed.push({ at: myClock + after, fn }); }

  // ===================================================================================== his newer craft
  // The Ember Step (blink): gone in a puff of ash, there again at their flank or back, and the blade-hand comes round
  // after a breath (sooner or later: he reads who parries early). The Ashen Blades: obsidian blades that wheel at his
  // back and lunge on their own, each telling its lunge with a glint. Fractures (sigils): cracks laid where they will be,
  // that go up after a breath; and the shock wall run out over the ground from him (jump it). Ember Shards: a fan of
  // splinters, each to be dashed out of the way of. Skyfall (plunge): up, held there, and down on
  // them, the ground broken where he lands; he is slow to rise from it. The Talon: up after one who is in the air. The
  // Ashfall: the last of him, held over the field, fractures sown in rows across it (each row with a gap), and then down.
  // And what is done to him: recoil (a heavy blow slipped), broken (his balance gone), overrun (Unlimited Void), reeling
  // after it, frozen, and the ascent from one of his ways of fighting to the next.
  const CRAFT = new Set(['thaw', 'step', 'blink', 'blades', 'sigils', 'barrage', 'plunge', 'talon', 'ashfall', 'deflect', 'recoil', 'broken', 'overrun', 'reel', 'frozen', 'ascend', 'wave']);
  const bladesLive = [], sigilsLive = [], wavesLive = [], shardsLive = [];
  let ashfallUsed = false, bladesUntil = 0;
  const faceTo = (e, dt, k = 10) => { if (e) turnTo(Math.atan2(e.pos.x - me.pos.x, e.pos.z - me.pos.z), dt, k); };
  const predict = (e, travel) => { const f = viewFoe(e); mind.aim(f, travel, aimP); return V(aimP.x, ground(aimP.x, aimP.z), aimP.z); };
  const puff = (p, n = 26) => {
    for (let i = 0; i < n; i++) fx.spawn({ kind: 2, x: p.x + rnd(0.4), y: ground(p.x, p.z) + Math.random() * TALL, z: p.z + rnd(0.4), vx: rnd(1.6), vy: 0.4 + Math.random(), vz: rnd(1.6), life: 0.8 + Math.random() * 0.5, size: [0.4, 1.3], colour: [0.24, 0.21, 0.2], alpha: 0.4, drag: 1.6 });
    for (let i = 0; i < n * 0.6; i++) fx.spawn({ kind: 1, x: p.x + rnd(0.4), y: ground(p.x, p.z) + Math.random() * TALL, z: p.z + rnd(0.4), vx: rnd(2), vy: 1 + Math.random() * 2, vz: rnd(2), life: 0.5 + Math.random() * 0.5, size: [0.05, 0.02], colour: [1.6, 0.55, 0.12], drag: 1.2 });
  };
  const playerUp = () => player.pos.y - ground(player.pos.x, player.pos.z);
  const overHead = () => centreOf(me, V()).setY(rootY + lift + TALL * 0.6);

  function craftBegin(kind, o) {
    const a = act, e = a.e;
    switch (kind) {
      case 'step': {
        // (a quick step aside, and in or out: never standing still, never quite where they aimed)
        a.dur = 0.24; a.loco = false;
        const s = o.side ?? (Math.random() < 0.5 ? -1 : 1);
        if (e) {
          const to = tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize().clone(), side = V(-to.z, 0, to.x).multiplyScalar(s), d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z);
          const inOut = o.in ? Math.min(2.5, d - 2.6) : o.out ? -2.5 : (d < 4 ? -1.2 : d > 9 ? 1.2 : 0);
          glideTo(me.pos.clone().addScaledVector(side, 2.6 + Math.random()).addScaledVector(to, inOut), 0.17);
        }
        break;
      }
      case 'blink': a.dur = (o.late ? TIMING.blinkLate.dur : TIMING.blink.dur) * (1 + 0.25 * strain); a.anim = o.late ? 'blinkLate' : 'blink'; a.hitT = o.late ? TIMING.blinkLate.hit[0] : TIMING.blink.hit[0]; a.chain = o.chain ?? 0; a.cancel = () => a.t < 0.05; break;
      case 'blades': a.dur = 0.9; a.anim = 'summon'; ce -= 9; break;
      case 'sigils': a.dur = 0.62; a.anim = 'snap'; ce -= 6; cue(centreOf(me, V()), 'peril', 0.9, 0.38 + (phaseN >= 3 ? 0.9 : 1.05)); sound('peril', { p: me.pos.clone() }); break;
      case 'wave': a.dur = 0.8; a.anim = 'slam'; ce -= 6; cue(centreOf(me, V()), 'peril', 1.2, 0.42); sound('peril', { p: me.pos.clone() }); break;
      case 'barrage': a.n = o.n ?? (phaseN >= 3 ? 10 : 8); a.dur = 0.5 + 0.07 * a.n + 0.35; a.anim = 'barrage'; ce -= 7; break;
      case 'plunge': a.dur = 3.2; a.anim = 'plungeRise'; a.steady = true; a.stage = 'up'; jump(25); ce -= 10; sound('glide', { p: me.pos.clone() }); break;
      case 'talon': a.dur = 1.25; a.anim = 'talon'; a.steady = true; break;
      case 'ashfall': a.dur = 5.4; a.anim = 'ascend'; a.steady = true; a.caught = true; a.stage = 'up'; ashfallUsed = true; ce -= 30; jump(17); speak('phase3'); break;
      case 'deflect': a.dur = 0.32; a.anim = 'deflect'; a.bolt = o.ref; break;
      // the cold burnt out of him: his hands open, his fissures flare, steam blown off him; then it is gone
      case 'thaw': a.dur = 0.85; a.anim = 'ward'; a.caught = true; slide.on = false; break;
      case 'recoil': a.dur = 0.95; a.anim = 'recoil'; a.steady = true; slide.on = false; player.release?.(me); break;
      case 'broken': a.dur = BROKEN; a.anim = 'broken'; a.steady = true; slide.on = false; player.release?.(me); break;
      case 'overrun': a.dur = 99; a.anim = 'overrun'; a.steady = true; slide.on = false; player.release?.(me); break;
      case 'reel': a.dur = o.dur ?? 2; a.anim = 'reel'; a.steady = true; break;
      case 'frozen': a.dur = o.dur ?? 1.7; a.anim = 'frozen'; a.steady = true; break;
      // (from one way of fighting to the next: he flares, and the ground is thrown out from him. Not spared anything:
      // whatever lands on him now lands, all of it)
      case 'ascend': a.dur = 2.1; a.anim = 'ascend'; a.steady = true; a.caught = true; slide.on = false; player.release?.(me); break;
      default: break;
    }
  }

  function craftTick(a, e, dE, dt) {
    const k = a.kind;
    if (k === 'thaw') {
      press = Math.max(press, smooth(a.t, 0.1, 0.45));
      if (past('burn', 0.45)) {
        if (iceFor <= 0) chill = 0;
        sound('gather', { p: me.pos.clone() }); flareT = Math.max(flareT, 0.4);
        for (let i = 0; i < 30; i++) fx.spawn({ kind: 2, x: me.pos.x + rnd(0.5), y: rootY + 0.3 + Math.random() * TALL, z: me.pos.z + rnd(0.5), vx: rnd(1.6), vy: 1.5 + Math.random() * 2, vz: rnd(1.6), life: 1.1 + Math.random() * 0.6, size: [0.4, 1.4], colour: [0.85, 0.85, 0.9], alpha: 0.35, drag: 1.3 });
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'step') { if (a.t >= a.dur && !slide.on) act = null; return; }
    if (k === 'blink') {
      if (!e) { act = null; return; }
      if (past('go', 0)) {
        // (where they will be in a breath, and round to their flank or their back)
        const at = predict(e, 0.25), side = Math.random() < 0.5 ? -1 : 1, to = tmp.set(at.x - me.pos.x, 0, at.z - me.pos.z).normalize();
        const ang = Math.atan2(-to.x, -to.z) + side * (a.o?.behind || (phaseN >= 2 && Math.random() < 0.45) ? 2.5 : 1.3);
        const dest = V(at.x + Math.sin(ang) * 2.3, 0, at.z + Math.cos(ang) * 2.3);
        ghosts?.leave?.(body?.mesh ?? body?.root, 0.35, 0.3); puff(me.pos.clone(), 18);
        glideTo(dest, 0.07); sound('blink', { p: me.pos.clone() });
      }
      if (past('arrive', 0.08)) puff(me.pos.clone(), 14);
      if (a.t > 0.08) faceTo(e, dt, a.t < a.hitT - 0.12 ? 14 : 3);
      if (past('glint', a.hitT - 0.34)) { cue(hand('RHand', V()), 'parry', 1, 0.34); sound('glint', { p: me.pos.clone() }); }
      if (past('cut', a.hitT)) {
        const c = centreOf(me, V()).addScaledVector(fwd(V()), 1.4), w = right(V()).add(V(0, 0.35, 0)).normalize();
        cuts.add(c.clone().addScaledVector(w, -2), c.clone().addScaledVector(w, 2), CUT.sunder, 1.1, 0.3); sound('cut', { p: c.clone(), big: true });
        const d = Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z), facing = fwd(V()).dot(tmp.set(e.pos.x - me.pos.x, 0, e.pos.z - me.pos.z).normalize());
        if (d < 3.6 + (e.radius ?? 0.4) && facing > 0.25 && Math.abs(e.pos.y - me.pos.y - lift) < 2.6) {
          strike(e, 'sunder', HIT.blink, { push: 9, lift: 2, dir: fwd(V()).clone(), heavy: true });
          // (slipped: after them again, from somewhere else; twice at most)
          if (e === player && (lastMeet === 'dodge' || lastMeet === 'perfectDodge') && phaseN >= 2 && a.chain < 2 && mind.output > 0.6) mind.queue({ move: 'blink', target: idOf(e), chain: a.chain + 1, late: Math.random() < 0.4 });
        } else { sound('glide', { p: me.pos.clone() }); a.whiff = true; }
        jolt(0.2);
      }
      if (a.t >= a.dur + (a.whiff ? 0.25 : 0)) act = null;
      return;
    }
    if (k === 'blades') {
      if (past('raise', 0.45)) {
        const n = phaseN >= 3 ? 5 : 3; bladesUntil = myClock + (phaseN >= 3 ? 26 : 20);
        for (let i = 0; i < n; i++) {
          let b = bladesLive[i];
          if (!b) { b = { p: V(), v: V(), to: V(), from: V() }; bladesLive[i] = b; }
          Object.assign(b, { st: 'orbit', t: 0, cool: 1 + i * 0.7 + Math.random(), a0: (i / n) * TAU, glinted: false, hit: false, on: null });
          b.p.copy(me.pos).setY(rootY + TALL * 0.8);
        }
        for (let i = n; i < bladesLive.length; i++) bladesLive[i].st = 'gone';
        sound('bladeHum', { p: me.pos.clone() }); jolt(0.15);
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'sigils') {
      faceTo(e, dt, 6);
      if (e && past('lay', 0.38)) {
        // (where they will be once it goes up, and to either side of their way; a breath to read it)
        const delay = phaseN >= 3 ? 0.9 : 1.05, at = predict(e, delay + 0.15), v = foeVel.get(e)?.v ?? V(), sp = Math.hypot(v.x, v.z), side = sp > 1 ? V(-v.z / sp, 0, v.x / sp) : right(V()).clone();
        const spots = [at, at.clone().addScaledVector(side, 3.4), at.clone().addScaledVector(side, -3.4)];
        if (phaseN >= 2) spots.push(e.pos.clone());
        if (phaseN >= 3) spots.push(at.clone().addScaledVector(side, 6.6), at.clone().addScaledVector(side, -6.6));
        for (const q of spots) layFracture(q, 2.5, delay);
        sound('sigil', { p: at.clone(), delay });
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'wave') {
      if (past('slam', 0.42)) { shockWave(me.pos.clone(), phaseN >= 3 ? 24 : 18, phaseN >= 3 ? 1.05 : 1.2); jolt(0.5); }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'barrage') {
      faceTo(e, dt, 9);
      for (let i = 0; i < a.n; i++) if (e && past(`s${i}`, 0.5 + i * 0.07)) {
        const from = hand(i % 2 ? 'LHand' : 'RHand', V()), at = predict(e, from.distanceTo(e.pos) / 34); at.y = e.pos.y + (e.height ?? 1.8) * 0.55;
        const way = at.sub(from).normalize(), spread = (i / Math.max(1, a.n - 1) - 0.5) * 0.5 * (i % 2 ? 1 : -1);
        way.applyAxisAngle(tmp2.set(0, 1, 0), spread);
        const id = shardFx?.fire?.(from, way.multiplyScalar(34), { life: 2.2 });
        if (id !== undefined && id !== null) shardsLive.push({ id, t: 0, back: false, on: e });
        cueLog.push({ kind: 'shot', t: myClock, eta: from.distanceTo(e.pos) / 34 });
        sound('shard', { p: from.clone() });
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'plunge') {
      // up; held there, the place he will come down on chosen and shown; and down
      if (a.stage === 'up' && ((vy <= 0 && lift > 2) || a.t > 1.6)) { a.stage = 'hold'; a.holdAt = a.t; hover = true; cue(overHead(), 'peril', 1.6, 0.82); sound('peril', { p: me.pos.clone() }); }
      if (a.stage === 'hold') {
        faceTo(e, dt, 8);
        if (a.t - a.holdAt > 0.5) { a.stage = 'dive'; a.diveAt = a.t; hover = false; a.to = e ? predict(e, 0.32) : me.pos.clone(); a.fromL = lift; a.anim = 'dive'; glideTo(a.to.clone(), 0.32); sound('glide', { p: me.pos.clone() }); }
      }
      if (a.stage === 'dive') {
        lift = Math.max(0, a.fromL * (1 - (a.t - a.diveAt) / 0.32)); vy = 0;
        if (a.t - a.diveAt >= 0.32) { a.stage = 'land'; lift = 0; a.anim = 'land'; crater(me.pos.clone(), phaseN >= 3 ? 5.6 : 4.8); a.dur = a.t + 0.95; }
      }
      if (a.t >= a.dur) { act = null; hover = false; }
      return;
    }
    if (k === 'talon') {
      if (!e) { act = null; return; }
      if (past('go', 0)) { const at = predict(e, 0.3), h = Math.max(1, e.pos.y - rootY); glideTo(at.clone().addScaledVector(tmp.set(me.pos.x - at.x, 0, me.pos.z - at.z).normalize(), 1.4), 0.3, 0); jump(Math.sqrt(2 * 26 * h) + 1); }
      faceTo(e, dt, 12);
      if (past('glint', 0.1)) { cue(hand('RHand', V()), 'parry', 1, 0.32); sound('glint', { p: me.pos.clone() }); }
      if (past('hit', 0.42)) {
        if (overHead().distanceTo(centreOf(e, V())) < 3.4) strike(e, 'impact', HIT.talon, { push: 4, lift: 7, heavy: true }); else sound('glide', { p: me.pos.clone() });
      }
      // (and if they are still up there, brought down: this one cannot be turned aside)
      if (past('peril', 0.55) && e === player && playerUp() > 1.5) { cue(overHead(), 'peril', 1); sound('peril', { p: me.pos.clone() }); a.slam = true; a.anim = 'dive'; }
      if (a.slam && past('slam', 0.85)) {
        if (overHead().distanceTo(centreOf(e, V())) < 3.6) { const r = strike(e, 'impact', HIT.dive, { push: 6, parry: 'peril', heavy: true }); if (r > 0 && e === player) walker.vel.y = -22; }
        jolt(0.4);
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'ashfall') {
      // up and held there; rows of fractures sown across them, each with a gap; then down on them
      if (a.stage === 'up' && ((vy <= 0 && lift > 2) || a.t > 1.8)) { a.stage = 'sow'; a.sowAt = a.t; hover = true; }
      if (a.stage === 'sow') {
        faceTo(e, dt, 4);
        const row = Math.floor((a.t - a.sowAt) / 0.42);
        if (e && row < 7 && past(`row${row}`, a.sowAt + row * 0.42)) {
          const at = predict(e, 0.6), v = foeVel.get(e)?.v ?? V(), sp = Math.hypot(v.x, v.z), along = sp > 1 ? V(v.x / sp, 0, v.z / sp) : fwd(V()).clone().negate(), across = V(-along.z, 0, along.x);
          const gap = Math.floor(Math.random() * 5) - 2, ahead = row % 2 ? 2.5 : -1;
          for (let j = -2; j <= 2; j++) if (j !== gap) layFracture(at.clone().addScaledVector(across, j * 3.1).addScaledVector(along, ahead), 1.9, 0.95);
          sound('sigil', { p: at.clone(), delay: 0.95 });
        }
        if (a.t - a.sowAt > 3.2) { a.stage = 'hold'; a.holdAt = a.t; cue(overHead(), 'peril', 1.8); sound('peril', { p: me.pos.clone() }); }
      }
      if (a.stage === 'hold' && a.t - a.holdAt > 0.6) { a.stage = 'dive'; a.diveAt = a.t; hover = false; a.to = e ? predict(e, 0.35) : me.pos.clone(); a.fromL = lift; a.anim = 'dive'; glideTo(a.to.clone(), 0.35); }
      if (a.stage === 'dive') { lift = Math.max(0, a.fromL * (1 - (a.t - a.diveAt) / 0.35)); vy = 0; if (a.t - a.diveAt >= 0.35) { a.stage = 'land'; lift = 0; a.anim = 'land'; crater(me.pos.clone(), 7); shockWave(me.pos.clone(), 20, 1.1); a.dur = a.t + 1.2; } }
      if (a.t >= a.dur) { act = null; hover = false; }
      return;
    }
    if (k === 'deflect') {
      const b = a.bolt;
      if (b && past('bat', 0.1)) {
        const bp = b.p, d = Math.hypot(bp.x - me.pos.x, bp.z - me.pos.z);
        if (d < 3.4 && other.turnAside) {
          // (batted aside, back the way it came and up: it bursts somewhere else)
          const back = tmp.set(-b.v.x, 0, -b.v.z).normalize().applyAxisAngle(tmp2.set(0, 1, 0), (Math.random() - 0.5) * 1.2).clone(), sp = b.v.length();
          other.turnAside(b, V(back.x * sp * 0.8, sp * 0.35, back.z * sp * 0.8));
          sparks?.burst(bp.clone(), back, 'deflect', 0.8); sound('deflect', { p: bp.clone() }); stop(3);
          mind.interest(0.01);
        }
      }
      if (a.t >= a.dur) act = null;
      return;
    }
    if (k === 'recoil' || k === 'broken' || k === 'reel' || k === 'frozen') { if (a.t >= a.dur) act = null; return; }
    if (k === 'overrun') { if (overload <= 0) act = null; return; }
    if (k === 'ascend') {
      if (past('flare', 0.5)) { speak(phaseN >= 3 ? 'phase3' : 'phase2'); sound('phase', { p: me.pos.clone(), n: phaseN }); white = Math.max(white, 0.12); fovK = Math.max(fovK, 0.5); flareT = 1; press = Math.max(press, 1); }
      if (past('throw', 1.15)) {
        shockWave(me.pos.clone(), 16, 0.9); jolt(0.8); stop(6); heatBlast(me.pos, phaseN >= 3 ? 30 : 22); flareT = 1;
        for (let i = 0; i < 70; i++) { const an = Math.random() * TAU, sp2 = 6 + Math.random() * 10; fx.spawn({ kind: 1, x: me.pos.x, y: rootY + 1.2, z: me.pos.z, vx: Math.cos(an) * sp2, vy: 2 + Math.random() * 5, vz: Math.sin(an) * sp2, life: 0.6 + Math.random() * 0.5, size: [0.08, 0.03], colour: [1.8, 0.6, 0.12], drag: 1.4 }); }
        // (the Calamity: what stands about him is cut through as he comes into it)
        if (phaseN >= 3 && ruin) for (let i = 0; i < 5; i++) { const an = Math.random() * TAU; ruin.slash(me.pos.clone().add(V(Math.cos(an) * 8, 1.5, Math.sin(an) * 8)), me.pos.clone().add(V(Math.cos(an) * 26, 3, Math.sin(an) * 26)), 0.4, 6); }
      }
      if (a.t >= a.dur) { act = null; mind.setPhase?.(phaseN); }
      return;
    }
    if (a.t >= a.dur) act = null;
  }

  /** A fracture laid on the ground at `p`: it goes up after `delay` s, hurting whoever stands on it. */
  function layFracture(p, r, delay) {
    const q = p.clone(); q.y = ground(q.x, q.z);
    sigilFx?.add?.(q, r, delay, 'mark');
    sigilsLive.push({ p: q, r, at: myClock + delay });
  }
  /** A wall of force run out over the ground from `c` to `R` m in `dur` s: whoever is on the ground where it passes is thrown. */
  function shockWave(c, R, dur) {
    const q = c.clone(); q.y = ground(q.x, q.z);
    sigilFx?.add?.(q, R, dur, 'wave');
    wavesLive.push({ c: q, R, dur, t: 0, hit: new Set() });
    sound('sigilBoom', { p: q.clone() });
  }
  /** Where he comes down from above: the ground broken, and whoever stands near thrown. */
  function crater(c, r) {
    c.y = ground(c.x, c.z);
    sigilFx?.add?.(c.clone(), r, 0.01, 'mark');
    sound('boom', { p: c.clone() }); sound('fault', { p: c.clone() }); jolt(0.9); stop(6); fovK = Math.max(fovK, 0.6);
    if (ruin) ruin.heave?.(c.x, c.z, r * 0.8, { sods: 30, clods: 60, power: 1.4, up: 1.6 });
    for (let i = 0; i < 10; i++) {
      const a0 = (i / 10) * TAU + rnd(0.2); let pp = c.clone();
      for (let s2 = 1; s2 <= 4; s2++) { const q = c.clone().add(V(Math.cos(a0 + rnd(0.2)) * r * 1.6 * s2 / 4, 0, Math.sin(a0 + rnd(0.2)) * r * 1.6 * s2 / 4)); q.y = ground(q.x, q.z) + 0.04; cuts.add(pp, q, CUT.crack, 1.3, 8, 0.02 * s2); pp = q; }
    }
    for (const e of entities.list) {
      if (e === me || !e.alive || !e.takes || !entities.hostile(me, e)) continue;
      const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z);
      if (d > r || e.pos.y > ground(e.pos.x, e.pos.z) + 2.4) continue;
      strike(e, 'impact', HIT.dive, { push: 14 * (1 - d / r) + 4, lift: 8, dir: tmp3.set(e.pos.x - c.x, 0, e.pos.z - c.z).normalize().clone(), parry: 'peril', heavy: true });
    }
    for (let i = 0; i < 60; i++) { const a0 = Math.random() * TAU, s2 = 3 + Math.random() * 7; fx.spawn({ kind: 2, x: c.x + Math.cos(a0) * r * Math.random(), y: c.y + 0.3, z: c.z + Math.sin(a0) * r * Math.random(), vx: Math.cos(a0) * s2 * 0.4, vy: 1 + Math.random() * 4, vz: Math.sin(a0) * s2 * 0.4, life: 2.2, size: [0.6, 2.2], colour: [0.42, 0.36, 0.3], alpha: 0.4, drag: 1 }); }
  }

  /** Each frame: the blades at his back, the fractures waiting, the walls of force running, the shards in flight. */
  function craftFrame(dt, still) {
    const fxDt = still ? 0 : dt;
    bladeFx?.step?.(fxDt); sigilFx?.step?.(fxDt); shardFx?.step?.(fxDt); halo?.step?.(fxDt); sparks?.step?.(fxDt); ghosts?.step?.(fxDt);
    if (still || dt <= 0) return;
    // fractures going up
    for (let i = sigilsLive.length - 1; i >= 0; i--) {
      const g = sigilsLive[i];
      if (myClock < g.at) continue;
      sigilsLive.splice(i, 1);
      sound('sigilBoom', { p: g.p.clone() });
      for (const e of entities.list) {
        if (e === me || !e.alive || !e.takes || !entities.hostile(me, e)) continue;
        if (Math.hypot(e.pos.x - g.p.x, e.pos.z - g.p.z) > g.r + (e.radius ?? 0.4) || e.pos.y > ground(e.pos.x, e.pos.z) + 2.2) continue;
        strike(e, 'sunder', HIT.sigil, { lift: 9, push: 3, parry: 'peril' });
      }
      if (ruin && Math.random() < 0.35) ruin.heave?.(g.p.x, g.p.z, g.r * 0.5, { sods: 8, clods: 12, power: 0.6, up: 1 });
      jolt(0.12);
    }
    // walls of force: whoever is on the ground where one passes (a jump clears it)
    for (let i = wavesLive.length - 1; i >= 0; i--) {
      const w = wavesLive[i]; w.t += dt;
      const r = w.R * Math.min(1, w.t / w.dur);
      for (const e of entities.list) {
        if (e === me || !e.alive || !e.takes || !entities.hostile(me, e) || w.hit.has(e)) continue;
        const d = Math.hypot(e.pos.x - w.c.x, e.pos.z - w.c.z);
        if (Math.abs(d - r) > 0.8 || e.pos.y > ground(e.pos.x, e.pos.z) + 0.9) continue;
        w.hit.add(e);
        strike(e, 'impact', HIT.wave, { push: 13, lift: 4, dir: tmp3.set(e.pos.x - w.c.x, 0, e.pos.z - w.c.z).normalize().clone(), parry: 'peril' });
      }
      if (w.t >= w.dur) wavesLive.splice(i, 1);
    }
    // shards: steered a little at first, then straight; turned aside, or sent back at him
    for (let i = shardsLive.length - 1; i >= 0; i--) {
      const sh = shardsLive[i]; if (!sh) continue; // (one sent back that broke him clears the rest from under this loop)
      const g = shardFx?.get?.(sh.id);
      sh.t += dt;
      if (!g || !g.alive || sh.t > 2.4) { if (g) shardFx?.kill?.(sh.id); shardsLive.splice(i, 1); continue; }
      if (sh.back) {
        const c = centreOf(me, V());
        g.vel.copy(c.clone().sub(g.pos).normalize().multiplyScalar(40));
        if (g.pos.distanceTo(c) < 0.9) { shardFx?.kill?.(sh.id); shardsLive.splice(i, 1); takes({ kind: 'slash', amount: 55, dir: g.vel.clone().setY(0).normalize(), technique: true, from: 'player', returned: true }); addPosture(6, 'returned'); }
        continue;
      }
      const e = sh.on?.alive ? sh.on : null;
      if (e && sh.t < 0.35) { const want2 = centreOf(e, V()).sub(g.pos).normalize().multiplyScalar(g.vel.length()); g.vel.lerp(want2, Math.min(1, dt * 3)); }
      if (g.pos.y < ground(g.pos.x, g.pos.z)) { shardFx?.kill?.(sh.id); shardsLive.splice(i, 1); continue; }
      for (const o of entities.list) {
        if (o === me || !o.alive || !o.takes || !entities.hostile(me, o)) continue;
        if (g.pos.distanceTo(centreOf(o, V())) > 0.55 + (o.radius ?? 0.4) * (o === player ? 0.6 : 1)) continue;
        if (o === player) {
          if (sh.slipped) continue;
          strike(o, 'rend', HIT.shard, { push: 2, parry: 'shot', src: 'shard', dir: g.vel.clone().setY(0).normalize() });
          if (lastMeet === 'dodge' || lastMeet === 'perfectDodge') { sh.slipped = true; break; }
        } else strike(o, 'rend', HIT.shard, { push: 2 });
        shardFx?.kill?.(sh.id); shardsLive.splice(i, 1); break;
      }
    }
    // the blades at his back: wheeling, and each lunging on its own
    const active = bladesLive.some((b) => b.st !== 'gone');
    if (active && (myClock > bladesUntil || phase !== 'fight')) for (const b of bladesLive) if (b.st !== 'gone' && b.st !== 'drop') { b.st = 'drop'; b.t = 0; }
    const held = overload > 0 || brokenFor > 0 || iceFor > 0;
    let lunging = bladesLive.filter((b) => b.st === 'aim' || b.st === 'lunge').length;
    bladesLive.forEach((b, i) => {
      if (b.st === 'gone') { bladeFx?.hide?.(i); return; }
      b.t += dt;
      const sw = Math.sin(b.a0) * 1.3, home = V(Math.sin(yaw + Math.PI + sw) * 1.3, 0, Math.cos(yaw + Math.PI + sw) * 1.3).add(me.pos);
      home.y = rootY + lift + TALL * 0.75 + Math.cos(b.a0 + myClock * 1.7) * 0.35 + (i % 2) * 0.3;
      const tgt = focusE?.alive ? focusE : null;
      if (b.st === 'drop') { b.p.y -= dt * 4; b.v.set(0, -1, 0); bladeFx?.set?.(i, b.p, b.v, { glow: Math.max(0, 1 - b.t), alpha: Math.max(0, 1 - b.t) }); if (b.t > 1) { b.st = 'gone'; bladeFx?.hide?.(i); } return; }
      if (b.st === 'orbit') {
        b.p.lerp(home, Math.min(1, dt * 6)); b.v.set(0, 1, 0);
        b.cool -= dt;
        if (!held && tgt && b.cool <= 0 && lunging < (phaseN >= 3 ? 3 : 2) && Math.hypot(tgt.pos.x - me.pos.x, tgt.pos.z - me.pos.z) < 18) { b.st = 'aim'; b.t = 0; b.glinted = false; b.on = tgt; lunging++; }
      } else if (b.st === 'aim') {
        // (drawn back, its point turned on them; a glint; and it goes)
        const t2 = b.on?.alive ? b.on : null;
        if (!t2 || held) { b.st = 'back'; b.t = 0; return; }
        b.to.copy(predict(t2, 0.2)).setY(t2.pos.y + (t2.height ?? 1.8) * 0.55);
        b.p.lerp(home.clone().addScaledVector(tmp2.copy(b.to).sub(home).normalize(), -0.6), Math.min(1, dt * 8));
        b.v.copy(b.to).sub(b.p).normalize();
        if (!b.glinted && b.t > 0.2) { b.glinted = true; cue(b.p.clone(), 'parry', 0.6, 0.3 + b.p.distanceTo(b.to) / 30); sound('glint', { p: b.p.clone() }); }
        if (b.t > 0.5) { b.st = 'lunge'; b.t = 0; b.from.copy(b.p); b.hit = false; b.v.multiplyScalar(30); sound('bladeIn', { p: b.p.clone() }); }
      } else if (b.st === 'lunge') {
        const was = b.from.copy(b.p);
        b.p.addScaledVector(b.v, dt);
        const t2 = b.on;
        if (!b.hit && t2?.alive && segReachOf(t2, was, b.p) < 0.45) {
          b.hit = true;
          if (t2 === player) {
            strike(t2, 'rend', HIT.blade, { push: 3, parry: 'parry', src: 'blade', dir: b.v.clone().setY(0).normalize() });
          } else strike(t2, 'rend', HIT.blade, { push: 3 });
        }
        if (b.st === 'lunge' && (b.t > 0.55 || b.p.y < ground(b.p.x, b.p.z))) { b.st = 'back'; b.t = 0; }
      } else if (b.st === 'back') {
        b.p.lerp(home, Math.min(1, dt * 5)); b.v.lerp(tmp2.set(0, 1, 0), Math.min(1, dt * 5)).normalize();
        if (b.t > 0.6) { b.st = 'orbit'; b.cool = (phaseN >= 3 ? 1.1 : 1.8) + Math.random() * 1.4; }
      }
      if (b.st !== 'gone' && b.st !== 'drop') bladeFx?.set?.(i, b.p, b.st === 'lunge' ? tmp2.copy(b.v).normalize() : b.v, { glow: b.st === 'aim' || b.st === 'lunge' ? 1.4 : 0.8, alpha: 1 });
    });
  }

  /** After a blow of a combination lands, or is met: what follows from how they met it. */
  function branchCombo(a) {
    const r = lastMeet;
    if (r === 'dodge' || r === 'perfectDodge') {
      // (slipped: the string is over. Slipped perfectly, they have the dash back, and in his later ways he goes after them
      // from somewhere else; slipped barely, he lets them have the moment, and gathers himself)
      a.chain.length = a.i + 1;
      if (r === 'perfectDodge' && phaseN >= 2 && !a.chased) { a.chased = true; mind.queue({ move: 'blink', target: idOf(player), late: Math.random() < 0.4 }); }
      else if (r === 'dodge') a.rest = 0.7;
    } else if (r === null && phaseN >= 2 && a.chain.length < 7 && Math.random() < 0.3) a.chain.push(['hook', 'cross', 'kick', 'upper'][Math.floor(Math.random() * 4)]);
    if (r === null && playerUp() > 1.6 && phaseN >= 2 && !a.chased) { a.chased = true; a.chain.length = a.i + 1; mind.queue({ move: 'talon', target: idOf(player) }); }
  }

  // ---- winding time back: where he was, a few times a second, by the world's own clock; and taken back to it
  function remember() {
    const T = other.time; if (!T || T.stopped) return;
    const wt = T.wt; if (history.length && wt - history[history.length - 1].wt < 0.1) return;
    history.push({ wt, x: me.pos.x, y: me.pos.y, z: me.pos.z, yaw, life, posture, ce, strain, mend, legs, burn, burnFor, hands: { ...hands }, lost: { ...lost } });
    if (history.length > 600) history.shift();
  }
  /** His body brought to what his life says (condition.js): wounds paid down as life returns, by whatever means; the
   * burns and the limp that came with the hurt eased by the share of the hurt that is gone; the look of hurt after it. */
  function syncCondition(dt) {
    cond.settle(life, 'heal');
    const missing = Math.max(0, LIFE - life);
    if (missing < missingWas - 0.5) {
      const r = missingWas > 1 ? missing / missingWas : 0;
      burn *= r; legs = 1 - (1 - legs) * r;
      // (his mending comes back with his body: whole again, it is strong enough to grow back a lost hand)
      mend = 1 - (1 - mend) * r;
    }
    missingWas = missing;
    wound = cond.step(dt, life);
  }
  function rewound() {
    const T = other.time, wt = T?.wt; if (wt === undefined || !history.length) return;
    let i = history.length - 1; while (i > 0 && history[i].wt > wt) i--;
    const h = history[i];
    if (i === history.length - 1 && wt >= h.wt) return;
    history.length = i + 1;
    me.pos.set(h.x, h.y, h.z); rootY = ground(h.x, h.z); yaw = h.yaw; life = h.life; posture = h.posture; ce = h.ce; strain = h.strain;
    // (and his body as it was: what struck him in the time undone never did; a hand lost in it was never lost)
    mend = h.mend; legs = h.legs; burn = h.burn; burnFor = h.burnFor; Object.assign(hands, h.hands); Object.assign(lost, h.lost);
    cond.settle(life, 'undo'); cond.snap(life); missingWas = LIFE - life;
    lift = 0; vy = 0; hover = false; ext.set(0, 0, 0); vel.set(0, 0, 0); slide.on = false;
    if (act && !['broken', 'overrun', 'frozen'].includes(act.kind)) act = null;
    cancelCraft('time');
  }

  // ===================================================================================== how he goes over the ground
  function glideTo(p, dur, arc = 0) {
    const hx = p.x - world.home[0], hz = p.z - world.home[1], hd = Math.hypot(hx, hz);
    if (hd > world.edge - 6) { p.x = world.home[0] + hx / hd * (world.edge - 6); p.z = world.home[1] + hz / hd * (world.edge - 6); }
    p.y = ground(p.x, p.z);
    slide.on = true; slide.from.copy(me.pos); slide.to.copy(p); slide.t = 0; slide.dur = Math.max(0.08, dur); slide.arc = arc;
    if (me.pos.distanceTo(p) > 2) sound('glide', { p: me.pos.clone() });
  }
  /** Turned toward `to` (radians), as a body turns: up to a speed and no faster, gathering speed and losing it, never
   * past it; asked more than once in a frame, the first asking is the one obeyed (what he is doing before where he is going).
   * `k` how much it matters (3: in his own time … 10: tracking a blow), as the old exponential chase had it. */
  function turnTo(to, dt, k = 8) {
    if (turnedN === tickN || dt <= 0) return;
    turnedN = tickN;
    const err = wrap(to - yaw), maxV = (40 + 22 * k) * D2R, wantV = clamp(err * k * 0.9, -maxV, maxV), maxA = (14 + 1.6 * k) * dt;
    yawV += clamp(wantV - yawV, -maxA, maxA);
    let step = yawV * dt;
    if (Math.sign(step) === Math.sign(err) && Math.abs(step) > Math.abs(err)) { step = err; yawV *= 0.5; }
    yaw += step;
  }
  function jump(v) { if (lift > 0.3) { if (!jump.again) { jump.again = true; vy = Math.max(vy, v * 0.8); } return; } vy = v; jump.again = false; }
  /** He is kept off whoever plays as they are kept off him (entities.block): bodies do not pass through each other. If
   * where he has just gone from `was` closes on them to within both their bodies, he is put back to where he touches
   * them. Not while he holds them in a blow of his (a combo's grip), nor when one is well over the other. */
  function keptOff(was) {
    if (!player.alive || act?.kind === 'combo' || lift > 1.0 || Math.abs(player.pos.y - me.pos.y) > 1.6) return false;
    const min = me.radius + (player.radius ?? 0.38) + 0.05, dx = me.pos.x - player.pos.x, dz = me.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d >= min) return false;
    const d0 = Math.hypot(was.x - player.pos.x, was.z - player.pos.z);
    if (d0 <= d + 1e-6) return false; // (moving apart, or already in touch from before: not his going that did it)
    if (d0 >= min) { const k = clamp((d0 - min) / Math.max(d0 - d, 1e-6), 0, 1); me.pos.x = was.x + (me.pos.x - was.x) * k; me.pos.z = was.z + (me.pos.z - was.z) * k; }
    else { me.pos.x = was.x; me.pos.z = was.z; }
    return true;
  }
  function move(dt) {
    let sp = 0;
    if (slide.on) {
      slide.t += dt;
      const u = clamp(slide.t / slide.dur, 0, 1), e2 = 1 - (1 - u) * (1 - u), was = me.pos.clone();
      me.pos.lerpVectors(slide.from, slide.to, e2);
      if (slide.arc) lift = Math.max(lift, Math.sin(Math.PI * u) * slide.arc);
      // (a glide does not go through whoever plays: it stops at them)
      if (keptOff(was)) slide.on = false;
      sp = was.distanceTo(me.pos) / Math.max(dt, 1e-4);
      if (Math.random() < 0.6) fx.spawn({ kind: 2, x: was.x + rnd(0.3), y: rootY + 0.2, z: was.z + rnd(0.3), vx: rnd(0.6), vy: 0.5, vz: rnd(0.6), life: 0.7, size: [0.35, 1], colour: [0.48, 0.42, 0.36], alpha: 0.22, drag: 1.5 });
      U.uPush.value[4].set(me.pos.x, me.pos.z, 2.2, 1.2);
      if (u >= 1) slide.on = false;
    } else {
      // walking and running: toward what is wanted, with weight (quick to stop, slower to start)
      const free = !act || act.loco || act.drive;
      if (!free) want.set(0, 0, 0);
      if (overload > 0 || daze > 0 || brokenFor > 0 || iceFor > 0 || pulled > 0.5) want.set(0, 0, 0);
      const acc = act?.kind === 'escape' ? 26 : want.lengthSq() > vel.lengthSq() ? 5.5 : 9;
      tmp.copy(want).sub(vel).setY(0);
      const l = tmp.length(), stepV = acc * dt;
      if (l > stepV) tmp.multiplyScalar(stepV / l);
      vel.add(tmp); vel.y = 0;
      const was = me.pos.clone();
      me.pos.addScaledVector(vel, dt);
      // (nor does his walking: he stops at them, and what was carrying him at them is spent)
      if (keptOff(was)) { const dx = player.pos.x - me.pos.x, dz = player.pos.z - me.pos.z, d = Math.hypot(dx, dz) || 1, into = (vel.x * dx + vel.z * dz) / d; if (into > 0) { vel.x -= (dx / d) * into; vel.z -= (dz / d) * into; } }
      sp = vel.length();
      if (free && sp > 0.5) turnTo(Math.atan2(vel.x, vel.z), dt, focusE ? 3 : 6);
    }
    // (what shoves or pulls him that is not his own going: blasts, gravity, wind; it dies away)
    if (ext.lengthSq() > 1e-4) { me.pos.addScaledVector(ext, dt); ext.multiplyScalar(Math.exp(-dt * (lift > 0.3 ? 1.2 : 3.2))); if (!slide.on) sp = Math.max(sp, ext.length()); } else ext.set(0, 0, 0);
    pulled = Math.max(0, pulled - dt * 3);
    // in the air: up, and down again
    if (hover) vy = 0;
    else if (vy !== 0 || lift > 0) { lift += vy * dt; vy -= 26 * dt; if (lift <= 0) { lift = 0; if (vy < -6) { jolt(0.15); stop(1); } vy = 0; jump.again = false; } }
    speed += (sp - speed) * Math.min(1, dt * 10);
    runK += ((sp > WALK * 1.6 ? 1 : 0) - runK) * Math.min(1, dt * 5);
    for (const o of entities.list) {
      if (o === me || !o.solid || !o.alive) continue;
      const dx = me.pos.x - o.pos.x, dz = me.pos.z - o.pos.z, d = Math.hypot(dx, dz), min = me.radius + o.radius;
      if (d < min && d > 1e-3) { me.pos.x += (dx / d) * (min - d) * 0.5; me.pos.z += (dz / d) * (min - d) * 0.5; }
    }
    const hx = me.pos.x - world.home[0], hz = me.pos.z - world.home[1], hd = Math.hypot(hx, hz);
    if (hd > world.edge - 5) { me.pos.x = world.home[0] + hx / hd * (world.edge - 5); me.pos.z = world.home[1] + hz / hd * (world.edge - 5); }
    ruin?.block?.(me.pos);
  }

  // ===================================================================================== how he stands
  const animState = { at: V(), yaw: 0, speed: 0, run: 0, move: null, fight: 0, look: [0, 0], lift: 0, flip: 0, hit: null, limp: 0, ground, scale: SCALE, jaw: 0, brow: 0 };
  function pose(dt) {
    if (!body) return;
    const s = animState, a = act;
    s.at.set(me.pos.x, rootY + lift, me.pos.z); s.yaw = yaw; s.speed = speed; s.run = runK; s.lift = lift;
    // (what he really moved, collisions and shoves and all; a jump of metres is a teleport, not a speed)
    if (dt > 0) {
      const dx = me.pos.x - went.x, dz = me.pos.z - went.z;
      if (!went.on || Math.hypot(dx, dz) > 4) { went.vx = went.vz = went.ax = went.az = 0; went.yawV = 0; }
      else {
        const k = Math.min(1, dt * 18), nvx = went.vx + (dx / dt - went.vx) * k, nvz = went.vz + (dz / dt - went.vz) * k, ka = Math.min(1, dt * 7);
        went.ax += ((nvx - went.vx) / dt - went.ax) * ka; went.az += ((nvz - went.vz) / dt - went.az) * ka;
        went.vx = nvx; went.vz = nvz;
        went.yawV += (wrap(yaw - went.yaw) / dt - went.yawV) * k;
      }
      went.x = me.pos.x; went.z = me.pos.z; went.yaw = yaw; went.on = true;
    }
    s.vx = slide.on ? 0 : went.vx; s.vz = slide.on ? 0 : went.vz; s.yawV = went.yawV;
    const fy = Math.sin(yaw), fz2 = Math.cos(yaw);
    s.acc = slide.on ? [0, 0] : [went.ax * fy + went.az * fz2, went.ax * fz2 - went.az * fy];
    s.dash = slide.on ? clamp(slide.t / slide.dur, 0, 1) : null;
    s.fight = phase === 'fight' ? (mind.mood === 'contempt' ? 0 : mind.mood === 'amused' ? 0.45 : 1) : 0;
    s.phase = phaseN;
    s.surprise = surpriseK; surpriseK = Math.max(0, surpriseK - dt * 1.4);
    const animKind = a?.kind === 'combo' ? a.anim : a?.anim ?? (a && ['stagger', 'knock', 'evade'].includes(a.kind) ? (a.kind === 'evade' ? null : a.kind) : null);
    s.move = animKind ? { kind: animKind, t: a.kind === 'combo' ? (a.sub?.t ?? (a.t - (a.animT0 ?? 0))) : Math.max(0, a.t - (a.animDelay ?? 0)), side: a.kind === 'combo' || a.kind === 'held' ? a.animSide ?? 1 : 1 } : null;
    if (a?.kind === 'verdict') s.move = verdictPose(a);
    if (seq?.kind === 'defeat') s.move = { kind: 'kneel', t: seq.t, side: 1 };
    if (seq?.kind === 'enter') s.move = seq.move ?? null;
    s.flip = a?.kind === 'evade' && a.flip ? clamp(a.t / a.dur, 0, 1) : 0;
    s.hit = hitPose; hitPose = null;
    s.limp = 1 - legs;
    // what he looks at: whoever he means, or what is coming
    const lookAt = seq?.look ? null : focusE;
    if (lookAt) { const dx = lookAt.pos.x - me.pos.x, dz = lookAt.pos.z - me.pos.z, ang = wrap(Math.atan2(dx, dz) - yaw), dy = (lookAt.pos.y + (lookAt.height ?? 1.8) * 0.8) - (rootY + TALL * 0.92); s.look = [clamp(-Math.atan2(dy, Math.hypot(dx, dz)) * 57, -35, 30), clamp(ang * 57, -50, 50)]; } else s.look = seq?.look ?? [0, 0];
    // his face: the smirk by default; the mouth open as he laughs, snarls or speaks his words
    s.jaw = Math.max(jaw, chant * (0.35 + 0.35 * Math.abs(Math.sin(myClock * 9)))); s.brow = mind.mood === 'serious' ? 1 : mind.mood === 'contempt' ? -0.6 : 0;
    if (cutPose) { s.cut = true; cutPose = false; heldP.P = null; } else s.cut = false; // (feel/motion2)
    let P = anim.update(dt, s);
    // (an authored clip: the act's own clip, or the move's name if a clip has it; in over 0.12 s, out over 0.15 s,
    // from wherever it was)
    const clipName = a?.kind === 'clip' || a?.kind === 'verdict' ? a.clip : animKind && clips?.has(animKind) ? animKind : null;
    // (out of an act's clip: as its blend out begins, his own stance takes up the feet where the clip set them down,
    // so that the blend turns the body over planted feet instead of sliding them to where his stance had them)
    if (a?.clip && clipName && !a.replanted && fk.w > 0.95 && a.dur - a.t <= 0.15 + dt && body) { a.replanted = true; anim.replant?.([body.at('LFoot', V()), body.at('RFoot', V())]); }
    if (clipName && clips?.has(clipName)) {
      fkName = clipName; fkT = a?.kind === 'verdict' ? sec(verdictFrame(a)) : s.move?.t ?? a?.t ?? 0;
      const dur = clips.duration(clipName);
      clips.sample(clipName, fkT, fk);
      fk.w = Math.min(fk.w + dt / 0.12, 1, a?.clip ? Math.max(0, (a.dur - a.t) / 0.15) : 1);
      void dur;
    } else if (fk.w > 0) fk.w = Math.max(0, fk.w - dt / 0.15);
    if (fk.w > 0) P.fk = fk;
    // (out of a clip: the feet set down where the clip left them, not dragged back to where they were)
    if (fkWas && fk.w <= 0) anim.replant?.([body.at('LFoot', V()), body.at('RFoot', V())]);
    fkWas = fk.w > 0;
    if (P.steps?.length) stepsNow.push(...P.steps);
    // (feel/anim: caught in the Hung Blow's stopped time, or broken on his knee, he is drawn on threes of his own
    // clock: the pose held, then the next, so the eye reads him as HELD, not slowed. Only when the director owns it.)
    if ((feelK < 0.5 || s.move?.kind === 'broken' || s.move?.kind === 'brokenFeel') && feelBus.owns('break')) { heldP.t += dt; if (!heldP.P || heldP.t >= 1 / 20) { heldP.P = P; heldP.t = 0; } else P = heldP.P; } else heldP.P = null;
    body.sever = hands;
    body.pose(P);
    // his mantle, after him: the meadow's wind in it (none while it is hushed for him), and whatever blows it
    const w = U.uWind.value;
    clothWind.x = w.x; clothWind.z = w.y; clothWind.k = 1.5 + 7 * w.z + 4 * pulled;
    body.clothStep(frozen() ? 0 : dt, clothWind);
    // the ember his hands and feet leave in the air as they go
    if (trails) {
      const k = (phase === 'fight' || phase === 'enter' || phase === 'leave') && body.root.visible ? ignite * (1 - gone) * (0.75 + 0.25 * phaseN / 3) : 0;
      let any = false;
      TRAILED.forEach(([b, w], i) => { if (b.startsWith('L') && b.includes('Hand') && hands.LFore < 0.5) return; if (b.startsWith('R') && b.includes('Hand') && hands.RFore < 0.5) return; any = trails.update(frozen() ? 0 : dt, i, body.at(b, tmp2), camera, k, w) || any; });
      trails.show(any);
    }
  }

  // ===================================================================================== the invitation
  function placeFor(feet, way, dists = [18, 14, 22]) {
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) for (const d of dists) {
      const a = way + turn, x = feet.x + Math.sin(a) * d, z = feet.z + Math.cos(a) * d, g = world.ground(x, z);
      if (g < world.water + 0.1 || Math.hypot(x - world.home[0], z - world.home[1]) > world.edge - 6) continue;
      if (ruin && (ruin.touches(V(x, g + 1.5, z), 2.5) || ruin.touches(V(x, g + 3.5, z), 2.5))) continue;
      if (world.colliders.some((c) => !c.tree?.down && Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
      return V(x, g, z);
    }
    const x = feet.x + Math.sin(way) * 18, z = feet.z + Math.cos(way) * 18;
    return V(x, ground(x, z), z);
  }
  /** Where he will come, to be seen coming: open ground, nothing built or grown between it and whoever called him, room
   * about it for the eye to go round it; as near as can be under the sun as they look (the eclipse over him), and at a
   * distance he is seen whole at. */
  function placeToBeSeen(feet) {
    const sunWay = Math.atan2(SUN.x, SUN.z), eye = V(feet.x, feet.y + 1.6, feet.z);
    const clearTo = (p, h) => {
      const to = V(p.x, p.y + h, p.z).sub(eye), L = to.length(); to.divideScalar(L);
      if (ruin && ruin.ray(eye, to, L) !== null) return false;
      // (no tree's trunk or crown across the line)
      for (const c of world.colliders) {
        if (c.tree?.down) continue;
        const t = clamp((c.x - eye.x) * to.x + (c.z - eye.z) * to.z, 0, L * Math.hypot(to.x, to.z)) / Math.max(Math.hypot(to.x, to.z), 1e-4);
        const qx = eye.x + to.x * t - c.x, qz = eye.z + to.z * t - c.z;
        if (Math.hypot(qx, qz) < c.r + (c.tree ? 1.6 : 0.6) && t > 2) return false;
      }
      return true;
    };
    let best = null, bestS = -Infinity;
    for (let i = -18; i <= 18; i++) for (const d of [12, 14, 16, 18, 21]) {
      const a = sunWay + i * 0.17, x = feet.x + Math.sin(a) * d, z = feet.z + Math.cos(a) * d, g = world.ground(x, z);
      if (g < world.water + 0.15 || Math.hypot(x - world.home[0], z - world.home[1]) > world.edge - 10) continue;
      const p = V(x, g, z);
      if (ruin && (ruin.touches(V(x, g + 1.5, z), 4) || ruin.touches(V(x, g + 3.5, z), 4))) continue;
      if (world.colliders.some((c) => !c.tree?.down && Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue;
      if (!clearTo(p, 1.0) || !clearTo(p, 2.6)) continue;
      // (room for the eye about it: the ground beside and before it open, and not much higher than he is)
      const f = V(feet.x - x, 0, feet.z - z).normalize(), r = V(-f.z, 0, f.x);
      let room = 0;
      const fs = V(-SUN.x, 0, -SUN.z).normalize(), rs = V(-fs.z, 0, fs.x);
      for (const [u, v, F, Rr] of [[7, 2.5, f, r], [9.5, -1.6, f, r], [6, -3, f, r], [5, 3, f, r], [7, 0, fs, rs], [6, -1.2, fs, rs], [7.5, 2, fs, rs], [5, -3, fs, rs]]) { const q = V(x + F.x * u + Rr.x * v, 0, z + F.z * u + Rr.z * v); q.y = world.ground(q.x, q.z); if (!(ruin && ruin.touches(V(q.x, q.y + 1, q.z), 1.2)) && !world.colliders.some((c) => !c.tree?.down && Math.hypot(c.x - q.x, c.z - q.z) < c.r + 0.6) && Math.abs(q.y - g) < 2.5) room++; }
      // (and the sun seen from where the close shots are taken, and over his head: no crown of a tree, nothing built, across it)
      const sunSeen = (q) => (world.sunAt ? world.sunAt(q) : 1) > 0.85 && !(ruin && ruin.ray(q, SUN, 80) !== null);
      let sky = 0;
      for (const u of [6, 7.5]) { const q = V(x + fs.x * u, 0, z + fs.z * u); q.y = world.ground(q.x, q.z) + 0.6; if (sunSeen(q)) sky++; }
      if (sunSeen(V(x, g + 3, z))) sky++;
      const s2 = -Math.abs(i * 0.17) * 1.6 - Math.abs(d - 15) * 0.12 + room * 1.0 + sky * 2.5 - Math.abs(g - feet.y) * 0.4;
      if (s2 > bestS) { bestS = s2; best = p; }
    }
    return best ?? placeFor(feet, sunWay, [15, 13, 17, 11, 20]);
  }
  function summon(feet, way, { skip = false, life: l0 = 1, mood = 0 } = {}) {
    if (!body) return false;
    clearAll(false);
    SPEECH.left = 4; SPEECH.reacts = 0; SPEECH.reactAt = -99; SPEECH.said.clear(); // (ui/combat: a new encounter, a new budget)
    // (he comes out of the sun: between whoever called him and the eclipse, so that it stands over him as they look)
    // (the practice is held on open meadow: whoever plays is put there, a moment in, once the hamlet stands (verdictDrill))
    if (verdictPractice && skip) { drillAt = null; drillAsk = myClock + 0.5; }
    spawn.copy(skip ? placeFor(feet, way, verdictPractice ? [8] : undefined) : placeToBeSeen(feet));
    me.pos.copy(spawn); rootY = spawn.y; yaw = Math.atan2(feet.x - spawn.x, feet.z - spawn.z);
    life = LIFE * clamp(l0, 0.01, 1); lifeShown = life; cond.snap(life); missingWas = LIFE - life;
    body.root.visible = true; body.root.scale.setScalar(1);
    if (verdictPractice) { mood = Math.max(mood, 0.55); verdictNext = myClock + 1.5; }
    if (skip) { startFight(); if (mood) mind.interest(mood); return true; }
    phase = 'enter'; startSeq('enter');
    return true;
  }
  function clearAll(hideBody = true) {
    phase = 'idle'; seq = null; act = null; held = 0; life = LIFE; lifeShown = LIFE; ce = CE_MAX; strain = 0; mend = 1; burnt = 0; brain = 0; resetUsed = false;
    verdictFx.clear(); verdictNext = 0;
    posture = 0; postureAt = -99; brokenFor = 0; phaseN = 1; lagFor = 0; lagK = 1; chill = 0; iceFor = 0; pulled = 0; hover = false; ext.set(0, 0, 0); history.length = 0; ashfallUsed = false; parriedN = 0;
    for (const b of bladesLive) b.st = 'gone'; bladeFx?.hideAll?.(); sigilFx?.clear?.(); sigilsLive.length = 0; wavesLive.length = 0; for (const sh of shardsLive) shardFx?.kill?.(sh.id); shardsLive.length = 0;
    overload = daze = 0; amp = 0; ampCool = 0; ward = false; guardFor = 0; zone = 0; bfChain = 0; legs = 1; lift = 0; vy = 0; downs = 0; wasFelled = false; timeSeen = false;
    for (const k in hands) { hands[k] = 1; lost[k] = false; }
    player.release?.(me); me.alive = false; entities.remove(me); pending.length = 0; owed.length = 0; cutsOwed.length = 0; me.threats.length = 0;
    if (domainOn) { domainOn = false; const i = entities.domains.indexOf(contender); if (i >= 0) entities.domains.splice(i, 1); }
    contender.contest = null; storm.clear(); courtRise = 0; courtSink = 0; courtMesh.hide(); sfx?.stop?.();
    flame.on = false; shot.on = false; blastFx.hide(); arrow.hide(); faultFx.hide(); rift.hide(); cuts.clear();
    hitFx = wound = heal = burn = press = gone = 0; enter = 1; jaw = chant = 0; ignite = 1; quenchFor = quenchCool = 0; flareT = 0; strideD = 0; shock.P = 0; shock.R = 0; shock.t = -1; Object.assign(atmos, { eclipse: 0, slide: 0, burn: 0, flare: 0, ash: 0, embers: 0, heat: 0, hush: 0, grain: 0, direct: false });
    stopFor = 0; slow = 0; shake = 0; fovK = 0; white = 0; dark = 0; inks.length = 0; ink = 0; view.k = 0; lockK = false; light.power = 0; slide.on = false; vel.set(0, 0, 0); want.set(0, 0, 0);
    U.uPush.value[4].w = 0; U.uPush.value[5].w = 0;
    hud?.clear(); say(null);
    body?.clearCuts?.(); cond.clear(); missingWas = 0; trails?.hide();
    if (hideBody && body) body.root.visible = false;
    mind.clear(); anim.clear(); focusE = null; H0 = null; log.length = 0;
  }
  let courtWarm = false;
  function warmCourt() {
    if (courtWarm) return;
    courtWarm = true;
    courtMesh.make();
    const m = courtMesh.mesh;
    if (!m || !compile) return;
    m.position.set(0, -500, 0); m.visible = true;
    Promise.resolve(compile(m)).catch(() => {}).then(() => { if (!domainOn && courtRise <= 0) m.visible = false; });
  }

  // ===================================================================================== each frame
  let realClock = 0, kingClash = null, passive = false;
  function fightTick(myDt) {
    trackFoes(myDt);
    me.threats = me.threats.filter((t) => t.until > myClock);
    // resources: his energy comes back (slower worn, not in his domain); strain stays
    if (!domainOn) ce = Math.min(CE_MAX, ce + CE_REGEN * (1 - 0.6 * strain) * myDt);
    amp = Math.max(0, amp - myDt); ampCool = Math.max(0, ampCool - myDt); guardFor = Math.max(0, guardFor - myDt);
    // (his balance settles, after a moment, the slower the more he is hurt; broken, it is held, and then let go)
    if (brokenFor > 0) { brokenFor = Math.max(0, brokenFor - myDt); if (brokenFor <= 0) { posture = POSTURE * 0.35; if (act?.kind === 'broken') act = null; } }
    else if (myClock - postureAt > POSTURE_WAIT) posture = Math.max(0, posture - POSTURE_REGEN * POSTURE_BY_LIFE[Math.min(3, Math.floor((life / LIFE) * 4))] * (guardFor > 0 ? 1.5 : 1) * myDt);
    quenchFor = Math.max(0, quenchFor - myDt); quenchCool = Math.max(0, quenchCool - myDt);
    // (he feels the cold settle in him, and after a moment, if he is free to, he burns it out: a window for fire first)
    if (chill > 0.3 && iceFor <= 0 && quenchFor <= 0 && brokenFor <= 0 && overload <= 0 && !passive) { coldFelt += myDt; if (coldFelt > 0.55 - 0.15 * (phaseN - 1) && (!act || act.loco || (!act.steady && !act.caught && !slide.on && act.kind !== 'thaw' && act.t > 0.25))) { coldFelt = 0; act = null; begin({ move: 'thaw' }); } } else coldFelt = 0;
    // (feel lab: the cold leaves him only after a beat without more of it; it used to drain as fast as frost poured it in, so
    // it never built and thermal shock could not happen. A passive sparring partner (the Gym) does not burn it out himself.)
    if (myClock - coldAt > 0.6) chill = Math.max(0, chill - myDt * 0.22);
    iceFor = Math.max(0, iceFor - myDt); if (iceFor <= 0 && act?.kind === 'frozen') act = null;
    // (worn past a threshold, he is someone else: the next of his ways of fighting, shown)
    if (phaseN < 3 && life / LIFE < PHASE_AT[phaseN - 1] && brokenFor <= 0 && overload <= 0 && iceFor <= 0 && act?.kind !== 'ascend') { phaseN++; act = null; begin({ move: 'ascend' }); }
    burnt = Math.max(0, burnt - myDt); brain = Math.max(0, brain - myDt * 0.25); daze = Math.max(0, daze - myDt); zone = Math.max(0, zone - myDt);
    sinceHurt += myDt; hurtCast = act?.caught ? hurtCast : 0;
    if (!(domain?.isOpen)) overload = 0;
    legs = Math.min(1, legs + myDt * 0.02);
    strain = Math.min(1, strain + myDt * 0.0008);
    watchSpells(myDt);
    // whoever plays, felled: the fight is over for them for now. Three times, and he is bored
    if (player.felled && !wasFelled) { wasFelled = true; downs++; if (downs >= 3) { say(LINES.bored, 2); startLeave(true); return; } setTimeout0(() => speak('getUp'), 1.2); }
    if (!player.felled) wasFelled = false;
    // what he sees, and what he does about it
    const fs = foes(), view2 = { now: myClock, self: selfView(), foes: fs, hazards: hazards() };
    mind.observe(view2, myDt);
    const id = mind.focusId; focusE = id != null ? fs.find((f) => f.id === id)?.ref ?? fs[0]?.ref ?? null : fs.find((f) => !f.felled)?.ref ?? null;
    if (overload <= 0 && daze <= 0 && brokenFor <= 0 && iceFor <= 0 && pulled < 0.5 && !passive) {
      const o = verdictPractice ? verdictDrill(myDt) : mind.decide(view2, myDt);
      if (o) { if (act && !act.loco && act.cancel?.()) act = null; if (!act || act.loco || o.move === 'veil' || o.urgency >= 7) begin(o); }
      if (act?.steady && o?.urgency >= 9 && o.move === 'deflect') void 0;
    }
    for (const key of mind.lines.splice(0)) speak(key);
    if (act && (overload <= 0 || act.kind === 'overrun')) actTick(myDt);
    if (domainOn) domainTick(myDt);
    move(myDt);
    if (!focusE && !act) want.set(0, 0, 0);
  }
  const api = {
    entity: me, whenReady: ready, contender, mind, log, stats,
    get bodyData() { return ready.then(() => data0); },
    set clashEngine(c) { kingClash = c; }, get clashEngine() { return kingClash; },
    /** (for the checks: he stands and decides nothing; and what he is doing) */
    set passive(v) { passive = Boolean(v); if (passive) act = null; }, get passive() { return passive; },
    get ready() { return Boolean(body); },
    get phase() { return phase; }, get seq() { return seq?.kind ?? null; }, get act() { return act?.kind ?? null; },
    get life() { return life / LIFE; }, get busy() { return phase !== 'idle'; },
    get cues() { return cueLog; }, get myClock() { return myClock; },
    /** How fast his own clock runs for the feel director (1: as it is). */
    set feelScale(v) { feelK = Math.max(0, Math.min(1, v)); }, get feelScale() { return feelK; },
    get posture() { return posture / POSTURE; }, get broken() { return brokenFor > 0; }, get phaseN() { return phaseN; }, get chill() { return chill; }, get iced() { return iceFor > 0; }, get overrun() { return overload > 0; }, get lagged() { return lagFor > 0; },
    get court() { return domainOn; }, get burnt() { return burnt; }, get ce() { return ce; }, get strain() { return strain; }, get mend() { return mend; },
    get hands() { return { ...hands }; }, get legs() { return legs; }, get mood() { return mind.mood; }, get veiled() { return amp > 0; }, get ward() { return ward; },
    get kept() { return { ...kept }; },
    get charge() { return phase === 'invite' ? clamp(held / INVITE, 0, 1) : 0; },
    get pace() { return stopFor > 0 ? 0.04 : slow > 0 ? 0.3 : 1; },
    get fov() { return -5 * fovK + (view.fovOff ?? 0) * view.k; }, get shake() { return shake; },
    get dark() { return dark; }, get tint() { return tint; }, get white() { return white; }, get ink() { return ink; },
    get locked() { return lockK; }, view, light, atmos, shock,
    get at() { return me.pos; },
    /** Where a bone of his is in the world (null before his body is made): for the feel vfx, his blow's arc. */
    limb(name, out) { return body && body.root.visible ? body.at(name, out) : null; },
    /** His skinned body (for the rim he wears in stopped time: boss-outline.js), or null before it is made. */
    get bodyMesh() { return body?.mesh ?? null; },
    /** (feel/motion2) What of him is drawn (his body's root), for a shake laid on the picture only. */
    get figure() { return body?.root ?? null; },
    get debug() { return { phase, seq: seq?.kind ?? '-', act: act ? `${act.kind}${act.kind === 'combo' ? ':' + (act.sub?.kind ?? '-') : ''} ${act.t.toFixed(2)}` : '-', life: Math.round(life), ce: Math.round(ce), strain: strain.toFixed(2), mend: mend.toFixed(2), hands: handsUp(), burnt: burnt.toFixed(1), mind: mind.state, focus: focusE?.name ?? '-', shrine: domainOn, amp: amp > 0, ward }; },
    /** The spell held: the seal; let go once it is full, and he comes. */
    hold(down, realDt, feet, way) {
      if (phase === 'idle') { if (!down || cool > 0 || !prepared) return; phase = 'invite'; held = 0; }
      if (phase !== 'invite') return;
      if (down) {
        held += realDt;
        const n = 40 * realDt * clamp(held / INVITE, 0.2, 1);
        for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) { const a = Math.random() * TAU, r = 0.6 + Math.random() * 1.6; fx.spawn({ kind: 3, x: feet.x + Math.cos(a) * r, y: feet.y + 0.1 + Math.random() * 1.5, z: feet.z + Math.sin(a) * r, vx: -Math.sin(a) * 1.5, vy: 0.5, vz: Math.cos(a) * 1.5, life: 0.6, size: [0.08, 0.03], colour: Math.random() < 0.6 ? [1, 0.1, 0.08] : [0.1, 0, 0.02] }); }
        return;
      }
      if (held >= INVITE) summon(feet, way, { skip: slot > 0 }); else { phase = 'idle'; cool = 0.4; }
      held = 0;
    },
    cancel() { if (phase === 'invite') { phase = 'idle'; held = 0; } },
    /** Called up at once (for looking at him and trying him): `skip` the entrance; `life` of one; `mood` (respect, 0 to 1). */
    summon(feet, way, o = {}) { return summon(feet ?? walker.feet, way ?? walker.yaw, o); },
    set life(v) { life = clamp(v, 0, 1) * LIFE; syncCondition(0); },
    set ce(v) { ce = clamp(v, 0, CE_MAX); },
    /** For looking at him: stood still at a place, facing a way (no fight). */
    show(p, faceYaw) { if (!body) return; warmFor = 0; body.root.scale.setScalar(1); me.pos.copy(p); rootY = p.y; yaw = faceYaw; body.root.visible = true; phase = phase === 'idle' ? 'look' : phase; },
    clear() { clearAll(true); cool = 0.6; },
    warmHud(on) { hud?.warm(on); },
    /** (feel lab: the interception verbs, src/feel/intercept.js) What of his is in the air at whoever plays: his Rends in
     * flight (unseen but for a waver; `pos` where it is now, on its way from his hand) and his shards; and turning one. */
    shots: {
      // (each frame of an interception: an `out` list given, its records are kept and written over, nothing made anew;
      // none given (a test), fresh ones; GPT review, P2)
      list(out = null) {
        const pool = out ? shotPool : null; out ??= []; out.length = 0;
        const rec = (n) => (pool ? (pool[n] ??= { kind: '', ref: null, pos: V(), eta: 0 }) : { kind: '', ref: null, pos: V(), eta: 0 });
        for (const c of cutsOwed) {
          if (c.o?.on !== player || !c.o.from || c.o.big || c.o.harm === false || c.t0 == null || c.at <= myClock) continue;
          const u = clamp((myClock - c.t0) / Math.max(c.at - c.t0, 1e-3), 0, 1), r = rec(out.length);
          shotMid.copy(c.a).add(c.b).multiplyScalar(0.5);
          r.kind = 'rend'; r.ref = c; r.pos.copy(c.o.from).lerp(shotMid, u); r.eta = (c.at - myClock) / Math.max(feelK, 0.05); out.push(r);
        }
        for (const sh of shardsLive) {
          if (sh.back || sh.on !== player || sh.slipped) continue;
          const g = shardFx?.get?.(sh.id); if (!g?.alive) continue;
          const r = rec(out.length);
          r.kind = 'shard'; r.ref = sh; r.pos.copy(g.pos); r.eta = g.pos.distanceTo(centreOf(player, shotMid)) / Math.max(g.vel.length(), 1); out.push(r);
        }
        return out;
      },
      /** Turned: `back`, at him (it cuts him, a returned blow, and shakes his balance); otherwise aside, `way`, spent. */
      turn(s, { back = true, way = null, hurt = 40 } = {}) {
        if (s.kind === 'rend') {
          const i = cutsOwed.indexOf(s.ref); if (i < 0) return false;
          cutsOwed.splice(i, 1);
          const p = s.pos.clone(), c = centreOf(me, V());
          if (back) {
            const travel = p.distanceTo(c) / CUT_SPEED, dir = c.clone().sub(p).setY(0).normalize();
            setTimeout0(() => {
              const cc = centreOf(me, V()), side = V(-dir.z, 0, dir.x);
              cuts.add(cc.clone().addScaledVector(side, -1.6).setY(cc.y + 0.5), cc.clone().addScaledVector(side, 1.6).setY(cc.y - 0.4), CUT.rend, 1.1, 0.35);
              sound('cut', { p: cc.clone(), big: true });
              takes({ kind: 'slash', amount: hurt, dir, technique: true, from: 'player', returned: true }); addPosture(12, 'returned');
            }, travel);
          } else {
            const w = (way ?? V(1, 0, 0)).clone().setY(0).normalize(), side = V(-w.z, 0, w.x), q = p.clone().addScaledVector(w, 3);
            cuts.add(q.clone().addScaledVector(side, -1.4), q.clone().addScaledVector(side, 1.4), CUT.rend, 0.7, 0.2);
          }
          return true;
        }
        if (s.kind === 'shard') {
          const sh = s.ref; if (!shardsLive.includes(sh)) return false;
          if (back) sh.back = true;
          else { const g = shardFx?.get?.(sh.id); sh.slipped = true; sh.on = null; if (g && way) g.vel.copy(way).setY(0.15).normalize().multiplyScalar(g.vel.length()); }
          return true;
        }
        return false;
      },
      /** Stopped where it is (a ward that was not sharp): it comes to nothing. */
      drop(s) {
        if (s.kind === 'rend') { const i = cutsOwed.indexOf(s.ref); if (i < 0) return false; cutsOwed.splice(i, 1); return true; }
        if (s.kind === 'shard') { const i = shardsLive.indexOf(s.ref); if (i < 0) return false; shardFx?.kill?.(s.ref.id); shardsLive.splice(i, 1); return true; }
        return false;
      },
    },
    /** (for the checks) */
    test: { strike: (e, kind, pk, o) => strike(e, kind, pk, o), begin: (o) => begin(o), take: (h) => takes(h), sever: () => sever({}), openDomain: (narrow) => openDomain(narrow ? COURT_R * COURT_NARROW : COURT_R, narrow), closeDomain: (w) => closeDomain(w ?? 'time'), get act() { return act; }, setMood: (r) => mind.interest(r),
      /** (what is true of his body, and what is shown of it: condition-check.mjs holds them to each other) */
      get condition() { return { life, missing: LIFE - life, owed: cond.owed, marks: cond.marks.length, wound, woundTarget: cond.target(life), burn, legs, hands: { ...hands }, lost: { ...lost }, cutDepths: cond.marks.map((m) => m.debt / m.debt0) }; },
      rewound: () => rewound(),
      /** (gait.js: each foot's mode and where it was put; for the locomotion checks) */
      get feet() { return anim.feet?.map((f) => ({ mode: f.mode, x: f.x, y: f.y, z: f.z })) ?? null; },
      /** (an authored clip, played now: king-clips.js) */
      playClip: (name) => begin({ move: 'clip', clip: name }),
      /** (the practice's open ground, ?verdict: verdict-check.mjs) */
      get drill() { return drillAt && { x: drillAt.x, z: drillAt.z }; },
      /** (the spec itself, live: for tuning its numbers in the page, verdict-check.mjs --coil) */
      get verdictSpec() { return VERDICT; },
      /** (the Ashen Verdict, the last one begun: verdict-check.mjs) */
      get verdict() { const a = verdictLast; return a && { live: act === a, t: a.t, frame: verdictFrame(a), dur: a.dur, extra: a.extra, held: a.held ?? 0, coilFrom: a.coilFrom ? { x: a.coilFrom.x, z: a.coilFrom.z } : null, land: a.land ? { x: a.land.x, z: a.land.z } : null, clip: a.clip, slips: [...a.slips], results: { ...a.results }, broken: Boolean(a.broken), aims: { ...a.aims }, mark: a.mark ? { x: a.mark.x, y: a.mark.y, z: a.mark.z } : null }; },
      get posture() { return posture; },
      /** (a bone of his, where it is drawn: x, y, z) */
      bone: (name) => { const b = body?.at(name, V()); return b ? { x: b.x, y: b.y, z: b.z } : null; },
      /** (his hips over the ground at a frame of the Verdict's clip, now: from the Root, m, in his frame) */
      verdictHips: (f) => { const a = verdictLast ?? { clip: clips?.has(VERDICT.clip) ? VERDICT.clip : null }, h = verdictHips(a, f, V(), 0); return { x: h.x - me.pos.x, z: h.z - me.pos.z, y: a.clip ? (clips.sample(a.clip, sec(f))?.hips?.[1] ?? 0) * SCALE : 0 }; },
      /** (what a blow of theirs of `amount` would throw him off balance by, now) */
      postureOf: (amount) => postureFrom('fire', amount, false),
      get clips() { return clips?.names ?? null; },
      remember: () => remember(),
      /** (for looking at a move: held at a moment of it) */
      /** (what wears on him, and what it does: how fast he can run, how long a sign takes, how fast his energy comes back and he mends) */
      get worn() { return { strain, mend, legs, ce, run: RUN * moveK(), sign: 0.85 * (1 + 0.6 * strain), regen: CE_REGEN * (1 - 0.6 * strain), mend: 170 * mend * (1 - 0.4 * strain) }; },
      set: (o) => { if (o.posture !== undefined) posture = o.posture * POSTURE; if (o.phase !== undefined) phaseN = o.phase; if (o.burnt !== undefined) burnt = o.burnt; if (o.strain !== undefined) strain = o.strain; if (o.ce !== undefined) ce = o.ce; if (o.chill !== undefined) chill = o.chill; if (o.quenchCool !== undefined) quenchCool = o.quenchCool; if (o.broken !== undefined && brokenFor > 0) { brokenFor = Math.max(brokenFor, o.broken); if (act?.kind === 'broken') act.t = Math.min(act.t, 1.0); } },
      breakNow: () => { if (phase === 'fight') { posture = POSTURE - 0.01; addPosture(1, 'test'); } },
      hold: (anim, t, side = 1) => { passive = true; act = { kind: 'held', anim, at: t, t, dur: Infinity, did: new Set(), steady: true, animSide: side }; }, get focus() { return focusE; } },
    update(dt, realDt) {
      realClock += realDt; tickN++;
      verdictFx.update(dt, realDt);
      cool = Math.max(0, cool - realDt);
      if (warmFor > 0 && body && phase === 'idle') {
        warmFor--;
        body.root.visible = warmFor > 0;
        if (warmFor > 0) { camera.getWorldDirection(tmp).multiplyScalar(6).add(camera.position); body.root.position.copy(tmp); body.root.scale.setScalar(0.004); warmCourt(); } else body.root.scale.setScalar(1);
      }
      stopFor = Math.max(0, stopFor - realDt); slow = Math.max(0, slow - realDt);
      shake = Math.max(0, shake - realDt * 2.6); fovK = Math.max(0, fovK - realDt * 2.2); white = Math.max(0, white - realDt * 2.5);
      if (inks.length) { ink = inks[0]; inkT += realDt; if (inkT >= 1 / 24) { inkT = 0; inks.shift(); } } else ink = 0;
      if (sayLeft > 0) { sayLeft -= frozen() ? 0 : realDt; if (sayLeft <= 0) hud?.say(null); }
      light.power = Math.max(0, light.power - realDt * 2);
      if (phase === 'look') { pose(1 / 60); return; }
      if (phase === 'idle' || phase === 'invite') { lockK = false; dark += (0 - dark) * Math.min(1, realDt * 2); view.k = Math.max(0, view.k - realDt * 4); atmosTick(realDt); return; }
      const held2 = frozen();
      // (his own time: dragged a moment when a blow of his is slipped or turned aside; slowed by the cold in him)
      lagFor = Math.max(0, lagFor - dt); if (lagFor <= 0) lagK = 1;
      const myDt = held2 ? 0 : dt * (lagFor > 0 ? lagK : 1) * (1 - 0.4 * clamp(chill, 0, 1)) * feelK;
      if ((other.time?.back ?? 0) > 0) { pending.length = 0; rewound(); } else if (!held2 && phase === 'fight') remember();
      if (!held2 && pending.length) for (const h of pending.splice(0)) takes(h);
      myClock += myDt;
      cuts.step(dt);
      for (let i = cutsOwed.length - 1; i >= 0; i--) if (cutsOwed[i].at <= myClock) cutNow(cutsOwed.splice(i, 1)[0]);
      for (let i = owed.length - 1; i >= 0; i--) if (owed[i].at <= myClock) owed.splice(i, 1)[0].fn();
      shotTick(myDt); hearthTick(dt);
      if (phase === 'fight' || phase === 'leave') craftFrame(myDt, held2);
      // the shrine: rising, standing, sinking
      if (domainOn) courtRise = Math.min(1, courtRise + myDt / 1.1);
      if (courtSink > 0) { courtSink += myDt / 1.4; courtRise = Math.max(0, 1 - ease(courtSink)); if (courtSink >= 1) { courtSink = 0; courtRise = 0; courtMesh.hide(); } }
      if (courtRise > 0) courtMesh.place(courtAt, domainYaw, ease(courtRise), 0, courtSink > 0 ? courtSink : 0);
      const set = { dark: phase === 'fight' ? (domainOn ? 0.34 : 0.06 + 0.1 * mind.focus) : 0, tint: domainOn ? [0.62, 0.02, 0.03, 0.34] : null, lock: false, view: 0, bars: false };
      if (phase === 'enter' || phase === 'fight' || phase === 'leave' || phase === 'gone') {
        rootY = ground(me.pos.x, me.pos.z);
        if (seq) { seq.t += myDt; ({ enter: enterTick, leave: leaveTick, defeat: defeatTick })[seq.kind]?.(myDt, set); }
        if (phase === 'fight' && myDt > 0) fightTick(myDt);
        // (the Verdict's sound is laid ahead on the clip's clock: when that clock is held or slowed against the world's
        // real time (a hit-stop, stopped or turned-back time, the cold) the sound is told by how much, and holds with it,
        // so that what it laid ahead keeps to the blow (`held`: all it was told, for the checks))
        const va = act?.kind === 'verdict' ? act : null;
        if (va && realDt > 0) {
          const adv = va.tWas == null ? realDt : va.t - va.tWas; va.tWas = va.t;
          if (Math.abs(realDt - adv) > 1e-4) { sound('verdict:clock', { by: realDt - adv, real: realDt }); va.held = (va.held ?? 0) + realDt - adv; }
        }
        if (phase === 'gone') { if (!seq && !owed.length && !cutsOwed.length) { phase = 'idle'; if (body) body.root.visible = false; hud?.clear(); cool = 1; } }
        if (myDt > 0 && body?.root.visible && (phase !== 'gone' || seq)) pose(myDt);
        else if (body && phase === 'enter') pose(0.0001);
      }
      lifeShown += (life - lifeShown) * Math.min(1, realDt * 6);
      hud?.life(clamp(life / LIFE, 0, 1)); // (ui/combat: the true value; the band's ghost does the easing)
      hud?.posture(clamp(posture / POSTURE, 0, 1), brokenFor > 0 ? 'broke' : posture > POSTURE * 0.8 ? 'hot' : '');
      if (body) {
        const o = body.own;
        hitFx = Math.max(0, hitFx - realDt * 4); heal = Math.max(0, heal - realDt * 0.8); syncCondition(myDt); burnFor = Math.max(0, burnFor - myDt); if (burnFor <= 0) burn = Math.max(0, burn - myDt * 0.03);
        press = Math.max(0, press - realDt * 1.2); chant = act?.kind === 'rift' || act?.kind === 'domain' ? chant : Math.max(0, chant - realDt * 2);
        jaw = Math.max(0, jaw - realDt);
        o.uHit.value = hitFx; o.uWound.value = wound; o.uHeal.value = heal; o.uBurn.value = burn; o.uDA.value = Math.max(amp > 0 ? 0.6 : 0, ward ? 0.25 : 0); o.uPress.value = press; o.uGone.value = gone; o.uEnter.value = enter; o.uIgnite.value = quenchFor > 0 ? Math.min(ignite, 0.02 + 0.98 * smooth(3.2 - quenchFor, 2.2, 3.2)) : ignite; o.uRim.value = presence ? presence.eclipse : 0; if (o.uPhase) o.uPhase.value = phaseN > 1 ? 1 : 0; o.uGlow.value = 0.3 + 0.5 * press + 0.25 * (phaseN - 1) + 0.6 * flareT;
        // (where a forearm grows back, a little pale light)
        for (const [k2, v] of Object.entries(hands)) if (v > 0.03 && v < 0.99 && Math.random() < 0.3) { const h = body.at(k2, tmp); fx.spawn({ kind: 1, x: h.x, y: h.y, z: h.z, vx: rnd(1), vy: rnd(1), vz: rnd(1), life: 0.35, size: [0.04, 0.02], colour: [0.9, 1, 0.9], drag: 2 }); }
      }
      atmosTick(realDt);
      wantDarkTo(set, realDt, held2);
      if (!(phase === 'fight') && U.uPush.value[4].w > 0) U.uPush.value[4].w *= Math.exp(-realDt * 4);
    },
  };
  // What he does to the day, as things stand: his eclipse deepening with each of his ways of fighting until, at his last,
  // the sky burns; lifted as he falls or goes. And the light he is in it; and his burning footfalls.
  function atmosTick(realDt) {
    if (cardFor > 0 && (cardFor -= realDt) <= 0) hud?.card(false);
    flareT = Math.max(0, flareT - realDt * 1.2);
    const A = atmos;
    if (phase === 'fight') {
      const P = phaseN;
      Object.assign(A, { direct: false, eclipse: 1, slide: P === 1 ? 0.93 : 1, burn: P >= 3 ? 1 : 0, ash: [0.32, 0.55, 0.85][P - 1] + (domainOn ? 0.2 : 0), embers: [0.25, 0.55, 1][P - 1] + (domainOn ? 0.5 : 0), hush: 0, grain: 0.35 });
      A.heat = clamp(0.25 + 0.14 * P + 0.5 * press + (act && ['pyre', 'ascend', 'ashfall'].includes(act.kind) ? 0.5 : 0) + (domainOn ? 0.3 : 0), 0, 1.3);
    } else if (phase === 'leave' && seq) {
      const t = seq.t, dead = seq.kind === 'defeat';
      const lifted = dead ? smooth(t, 1.4, 5.4) : smooth(t, 2.2, 5.4);
      if (lifted > 0.05 && !seq.droneOff) { seq.droneOff = true; sound('droneOff', { over: 3 }); }
      Object.assign(A, { direct: false, eclipse: 1 - smooth(t, dead ? 4.8 : 5.0, 6.0), slide: 1 - lifted, burn: A.burn * (1 - lifted), ash: 0.4 * (1 - lifted), embers: 0.5 * (1 - lifted), heat: 0.4 * (1 - lifted), hush: 0, grain: 0.35 * (1 - lifted) });
    } else if (phase === 'invite') {
      // (the seal held: the wind already dying, the light just going)
      const k = clamp(held / INVITE, 0, 1);
      Object.assign(A, { direct: false, eclipse: 0.1 * k, slide: 0, burn: 0, ash: 0, embers: 0, heat: 0, hush: 0.7 * k, grain: 0.2 * k });
    } else if (phase !== 'enter') Object.assign(A, { direct: false, eclipse: 0, slide: 0, burn: 0, ash: 0, embers: 0, heat: 0, hush: 0, grain: 0 });
    A.flare = flareT;
    A.at.set(me.pos.x, rootY + lift + TALL * 0.55, me.pos.z); A.tall = TALL * 0.95;
    if (shock.t >= 0 && phase !== 'enter') {
      shock.t += realDt; const u = clamp(shock.t / 1.1, 0, 1);
      shock.R = shock.Rmax * (1 - Math.pow(1 - u, 2.4)); shock.P = 0.65 * (1 - u);
      U.uPush.value[5].set(shock.c.x, shock.c.z, Math.max(1, shock.R), -2.4 * (1 - smooth(shock.t, 0, 1.6)) * smooth(shock.t, 0, 0.08));
      if (u >= 1) shock.t = -1;
    } else if (phase !== 'enter') shock.P = Math.max(0, shock.P - realDt * 2);
    if (phase !== 'enter' && shock.t < 0 && U.uPush.value[5].w !== 0) { U.uPush.value[5].w *= Math.exp(-realDt * 3); if (Math.abs(U.uPush.value[5].w) < 0.01) U.uPush.value[5].w = 0; }
    // in his day he is the light: a low warm light about him from his fissures, more as he burns
    if ((phase === 'fight' || phase === 'enter' || phase === 'leave') && body?.root.visible && ignite > 0.05) {
      const g = (0.3 + 0.08 * phaseN + 0.25 * press + 0.7 * flareT) * ignite * (1 - gone);
      if (light.power < g) { const c = centreOf(me, tmp2); light.x = c.x; light.y = c.y + 0.6; light.z = c.z; light.r = 6 + 4 * flareT; light.c = [2.2, 0.75, 0.2]; light.power = g; }
    }
    // the grass parts about him (and leans away from the heat of him, more as he burns)
    if ((phase === 'fight' || phase === 'enter') && body?.root.visible && !slide.on && lift < 0.5) U.uPush.value[4].set(me.pos.x, me.pos.z, 1.5 + 0.4 * phaseN, 0.7 + 0.25 * phaseN + 0.6 * press);
    // his footfalls, burnt into the grass
    if (presence && (phase === 'fight' || phase === 'enter') && lift < 0.12 && body?.root.visible && ignite > 0.5) {
      // (where his feet were set down: gait.js; the harder, the deeper)
      for (const st2 of stepsNow) {
        if (ground(st2.x, st2.z) > world.water) presence.step(st2.x, st2.z, yaw, st2.foot === 0 ? 1 : -1, clamp(0.3 + 0.18 * phaseN + 0.4 * press + 0.2 * (st2.hard ?? 0), 0, 1), 0.3 * SCALE);
        if ((st2.hard ?? 0) >= 0.9) for (let n = 0; n < 6; n++) fx.spawn({ kind: 2, x: st2.x + rnd(0.25), y: ground(st2.x, st2.z) + 0.05, z: st2.z + rnd(0.25), vx: rnd(1.6), vy: 0.4 + Math.random() * 0.6, vz: rnd(1.6), life: 0.6 + Math.random() * 0.4, size: [0.25, 0.7], colour: [0.45, 0.4, 0.35], alpha: 0.25, drag: 2.2 });
      }
    }
    stepsNow.length = 0;
    lastFoot.copy(me.pos);
  }
  function wantDarkTo(set, realDt, held2) {
    if (set.tint) for (let i = 0; i < 4; i++) tint[i] += (set.tint[i] - tint[i]) * Math.min(1, realDt * 3); else for (const [i, v] of [0.5, 0.06, 0.05, 0.2].entries()) tint[i] += (v - tint[i]) * Math.min(1, realDt * 2);
    dark += (set.dark - dark) * Math.min(1, realDt * (set.dark > dark ? 2.6 : 1.2));
    lockK = set.lock && !held2;
    hud?.bars(set.bars);
    const vw = held2 ? 0 : set.view;
    if (set.cut) view.k = 0;
    view.k += (vw - view.k) * Math.min(1, realDt * (vw > view.k ? 7 : 3));
    if (view.k < 0.002) view.k = 0;
  }
  void myId;
  return api;
}

/**
 * The King, and another if a second seal is broken while he stands (two of him at once:
 * they are each other's enemies, as everything is his). The same face to the rest of the game as one of him had.
 * `makeClash(contender)` makes a domain clash (clash.js) for each of them against Unlimited Void.
 */
export function createKings(deps) {
  // (his presence in the world is one, whoever of them is making it)
  let presence = null;
  try { presence = deps.world?.group ? createPresence({ air: deps.air, world: deps.world, renderer: deps.renderer, grade: deps.grade }) : null; } catch (e) { console.warn('king presence:', e?.message ?? e); }
  deps = { ...deps, presence };
  const first = createKing({ ...deps, slot: 0 });
  let second = null;
  const all = () => (second ? [first, second] : [first]);
  const makeSecond = () => {
    if (second) return second;
    second = createKing({ ...deps, slot: 1, bodyData: first.bodyData });
    if (deps.makeClash) second.clashEngine = deps.makeClash(second.contender);
    return second;
  };
  if (deps.makeClash) first.clashEngine = deps.makeClash(first.contender);
  const strongest = (key) => all().reduce((m, k) => (k[key]?.k > (m?.k ?? 0) ? k[key] : m), null);
  const api = {
    first, get second() { return second; }, all, rival: makeSecond,
    /** The point the eye is kept on (soft lock, X): the chest of the nearest of them fighting, within reach of sight. */
    lockTarget() {
      let best = null, bd = 70;
      for (const k of all()) { if (k.phase !== 'fight' || !k.entity.alive) continue; const p = k.entity.pos, d = Math.hypot(p.x - deps.walker.feet.x, p.z - deps.walker.feet.z); if (d < bd) { bd = d; best = k; } }
      if (!best) return null;
      const p = best.entity.pos; return { x: p.x, y: p.y + best.entity.height * 0.6, z: p.z };
    },
    get entity() { return first.entity; }, get whenReady() { return first.whenReady; }, get ready() { return first.ready; },
    get phase() { return first.phase === 'idle' && second ? second.phase : first.phase; },
    get charge() { return Math.max(first.charge, second?.charge ?? 0); },
    get busy() { return all().some((k) => k.busy); },
    get pace() { return Math.min(...all().map((k) => k.pace)); },
    get fov() { return all().reduce((s, k) => s + k.fov, 0); },
    get shake() { return Math.max(...all().map((k) => k.shake), ...all().map((k) => k.clashEngine?.shake ?? 0)); },
    get dark() { return Math.max(...all().map((k) => k.dark)); },
    get tint() { return all().reduce((m, k) => (k.dark > m.dark ? k : m), first).tint; },
    get white() { return Math.max(...all().map((k) => k.white)); },
    get ink() { for (const k of all()) { if (k.clashEngine?.ink) return k.clashEngine.ink; if (k.ink) return k.ink; } return 0; },
    get view() { return strongest('view') ?? first.view; },
    get light() { return all().reduce((m, k) => (k.light.power > m.power ? k.light : m), first.light); },
    get locked() { return all().some((k) => k.locked); },
    get clashActive() { return all().some((k) => k.clashEngine?.active); },
    /** The seal: the first King, if he is not about; if he is, a second answers it. */
    hold(down, realDt, feet, way) { const k = first.phase === 'idle' || first.phase === 'invite' ? first : makeSecond(); k.hold(down, realDt, feet, way); },
    cancel() { for (const k of all()) k.cancel(); },
    clear() { for (const k of all()) { k.clear(); k.clashEngine?.clear?.(); } presence?.clear(); },
    presence,
    /** The heat blown out of one of them, as the eye sees it (main.js: post.shock). */
    get shock() { return all().reduce((m, k) => (k.shock.P > m.P ? k.shock : m), first.shock); },
    warmHud(on) { first.warmHud(on); },
    summon(feet, way, o) { return first.summon(feet, way, o); },
    update(dt, realDt) {
      if (q0.has('verdict') && first.ready && first.phase === 'idle') first.summon(deps.walker.feet, deps.walker.yaw, { skip: true, mood: 0.55 });
      for (const k of all()) { k.update(dt, realDt); k.clashEngine?.update(dt, realDt); for (const w of k.clashEngine?.cues?.splice(0) ?? []) deps.cry?.say?.(w); }
      if (presence) {
        const ks = all(), lead = ks.reduce((m, k) => (k.atmos.eclipse > m.atmos.eclipse || (k.atmos.heat > m.atmos.heat && k.atmos.eclipse >= m.atmos.eclipse) ? k : m), ks[0]), W = presence.want;
        for (const key of ['eclipse', 'slide', 'burn', 'flare', 'ash', 'embers', 'heat', 'hush', 'grain']) W[key] = Math.max(...ks.map((k) => k.atmos[key]));
        W.direct = lead.atmos.direct; W.at.copy(lead.atmos.at); W.tall = lead.atmos.tall;
        presence.update(dt, realDt);
      }
    },
    // (for the checks and the lab: the first King's own)
    get life() { return first.life; }, set life(v) { first.life = v; }, get debug() { return first.debug; }, get test() { return first.test; }, get kept() { return first.kept; },
    get act() { return first.act; }, get seq() { return first.seq; }, get court() { return first.court; }, get burnt() { return first.burnt; }, get mood() { return first.mood; },
    show(p, y) { first.show(p, y); },
  };
  return api;
}
