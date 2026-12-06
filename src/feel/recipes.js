// What each moment of a fight feels like: recipes, by moment and by variant (AUDIOVISUAL-LANGUAGE.md).
//
// A moment is something the player does or meets (a dodge, a perfect slip, a counter, a break). Each has variants:
// different answers to "how should this feel?". Where people have to judge, several are kept, chosen in the Gym
// (- and =) or the panel (\). A recipe is data, sampled on one timeline from the instant it fires.
//
// Envelope (`env`): { v, in, hold, out, until, snap, cutOut }. The value goes to `v` over `in` s (0: on one frame),
// holds `hold` s, and returns over `out` s. `until`: an event that ends the hold at once (e.g. 'counter': time snaps
// back on the counter's contact frame); then `snap` (0 to 1) of it goes on that frame and the rest eases out over
// `cutOut` s (both optional: without them the return is a plain `out`).
//   time:   [{ scope: 'world' | 'foe' | 'player' | 'pair', ...env }]   v = how fast that clock runs (1 = as it is).
//           world: all but the player. foe: his clock, absolute (not on top of the world's). player: her figure
//           only (never her walker or input). pair: foe and player held at v, the world kept at `world` (0.6).
//   post:   [{ ch: 'desat' | 'white' | 'dark' | 'aberr' | 'fov' | 'gloom', ...env }]   fov in degrees (+ wider)
//   ink:    frames of value inversion (±1), each 1/24 s; the clarity guard may refuse them
//   camera: { kick: { dir: 'fromFoe' | 'toFoe' | 'up' | 'down' | 'back', rot (rad), pos (m), f (Hz), z (damping) },
//             frame: { k, cap (rad), h, blow, side, rise, hold, fall }   a beat of the view leaning toward him (k of
//                    the way, at most cap; aimed at his chest h m up, `blow` of the way toward where the blow was;
//                    `side` m stepped sideways if she covers him on screen);
//                    let go of at once on any look input
//             lean: { roll, lead, pitch (rad), f }  the dash's lean into its way (critically damped, not a kick)
//             hold: { len, fall, follow, blow, him, h, dolly, most }  (feel/motion2) the still eye: cut in on its
//                    first frame `dolly` of the way to the point (at most `most` m), it then stays put (following her
//                    `follow` of the way) and looks at one point (between her and his blow, `blow` of the way;
//                    then `him` of the way to his chest, h m up) for `len` s or until the counter; any look input
//                    lets go of it at once
//             fovF: Hz   (feel/motion2) a quicker field-of-view spring while the moment is young, so a push reads }
//   shake:  { amp (m), dur (s), every (s) }   (feel/motion2) his model shaken sideways on screen while the hit-stop
//                                              holds (Sakurai: the victim shakes, his hurtboxes do not move)
//   sound:  [{ at (s), cue, o }]                     cues of sound.js (sound.cue), or of the feel sound kit
//   haptic: { weak, strong, ms, trigger }         trigger: the triggers' own motors (tier 2+, where a pad has them)
//   hooks:  ['name', …]                              done by whoever registered that name (vfx, animation)
//   tier:   0 ordinary · 1 good · 2 exceptional · 3 earned victory · 4 catastrophe (each tier owns its tools)
//   fatigue: the same recipe again within `fatigue.within` s is scaled by `fatigue.k`
//
// Starting values from research/feel (footage, craft, tech): to be tuned by people in the Gym, not final.

/** The moments, the events that fire them, and their variants (the first is the default). */
export const MOMENTS = {
  dodge: { label: 'Dodge', events: ['dash', 'slip'], variants: ['clean', 'echo'] },
  perfect: { label: 'Perfect slip', events: ['perfectSlip'], variants: ['hung', 'ring', 'witch'] },
  counter: { label: 'Counter', events: ['counter'], variants: ['snap', 'surge'] },
  reaction: { label: 'Elemental reaction', events: ['thermalShock', 'shatter'], variants: ['quench', 'burst'] },
  intercept: { label: 'Interception', events: ['deflect'], variants: ['turn', 'sever'] },
  break: { label: 'Posture break', events: ['break'], variants: ['ink', 'dark'] },
  impact: { label: 'Great impact', events: ['impact'], variants: ['consequence', 'blast'] },
  weight: { label: 'His weight', events: ['heavyWindup', 'hurt'], variants: ['hush'] },
  // (the crescent of the Ashen Verdict jumped clean: said by feel/anim.js, which sees her in the air as it passes)
  vault: { label: 'Vault', events: ['vault'], variants: ['lift'] },
  // (the Ashen Verdict's own answers, R.verdict below: fired in place of the moments above when the payload says the
  // blow was one of the Verdict's (king.js: perfectSlip.verdictHit); 'plain' plays the moments as anywhere else)
  verdict: { label: 'The Ashen Verdict', events: [], variants: ['measured', 'plain'] },
};

const R = {};

// ---- dodge (tier 0): physical and quick. No time, no colour, no kick.
R.dash = {
  clean: { tier: 0, camera: { lean: { roll: 0.01, lead: 0.012, pitch: 0.004, f: 2.2 } }, sound: [{ at: 0, cue: 'feelWhoosh' }], hooks: ['dashEcho'] },
  echo: { tier: 0, camera: { lean: { roll: 0.016, lead: 0.02, pitch: 0.006, f: 1.8 } }, sound: [{ at: 0, cue: 'feelWhoosh' }], hooks: ['dashEcho', 'dashEchoLong'] },
};
R.slip = {
  clean: { tier: 1, sound: [{ at: 0, cue: 'feelSlip' }], haptic: { weak: 0.2, strong: 0, ms: 40 }, hooks: ['slipStreak'] },
  echo: { tier: 1, sound: [{ at: 0, cue: 'feelSlip' }], haptic: { weak: 0.2, strong: 0, ms: 40 }, hooks: ['slipStreak'] },
};

// ---- perfect slip (tier 2): time and colour answer.
R.perfectSlip = {
  // B. The Hung Blow: a one-frame drop into a sliver of stopped time; his blow frozen in the air as a line in his own
  // colour, your afterimage frozen in gold where the dash began; it breaks when your counter lands (or by 0.45 s).
  hung: {
    tier: 2, fatigue: { within: 4, k: 0.6 },
    // (one frame in; held up to 0.45 s, "by 450 ms at the latest"; on the counter's contact frame 70% of it goes at
    // once and the rest eases out over 0.45 s; no counter, and it lets go by itself over 0.1 s. Filmed: a fire bolt
    // cast on the slip lands 0.4 to 0.5 s after it, so a shorter hold ends before the counter can snap it)
    time: [{ scope: 'world', v: 0.15, in: 0, hold: 0.45, out: 0.1, until: 'counter', snap: 0.7, cutOut: 0.45 }, { scope: 'foe', v: 0.12, in: 0, hold: 0.48, out: 0.2, until: 'counter', snap: 0.6, cutOut: 0.45 }],
    // (feel/vfx2: the grey goes all at once on the counter's contact frame, snap 1; the counter's own recipe then
    // over-saturates, gloom < 0)
    // (feel/motion2: a 5.5% push (3.4 of 62 degrees) on a spring quick enough to land inside the hold; the eye held still
    // where it was, looking past her gold figure and his frozen line at him (nine tenths of the way from the point
    // between her and the line to his chest: what is aimed at stays on him, so the counter still lands); no kick: the
    // stillest moment of the fight)
    post: [{ ch: 'desat', v: 0.85, in: 0, hold: 0.45, out: 0.45, until: 'counter', snap: 1, cutOut: 0.45 }, { ch: 'fov', v: -3.4, in: 0, hold: 0.4, out: 0.35, until: 'counter', cutOut: 0.3 }],
    camera: { hold: { len: 0.45, fall: 0.2, follow: 0.2, blow: 0.5, him: 0.92, h: 1.4, dolly: 0.4, most: 2.6 }, fovF: 9 },
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'hung', hold: 0.45 } }, { at: 0, cue: 'feelDuck', o: { to: 0.35, hold: 0.35, release: 0.4 } }],
    haptic: { weak: 0.45, strong: 0, ms: 60, trigger: 0.25 },
    hooks: ['hungBlow', 'goldGhost'],
  },
  // A. Wuthering-Waves-like: subtle. A ring pop with a bright core, a ~120 ms dip of the world, no colour change.
  ring: {
    tier: 2, fatigue: { within: 4, k: 0.6 },
    time: [{ scope: 'world', v: 0.4, in: 0, hold: 0.12, out: 0.08 }],
    post: [{ ch: 'white', v: 0.12, in: 0, hold: 0.03, out: 0.13 }],
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'ring' } }, { at: 0, cue: 'feelDuck', o: { to: 0.6, hold: 0.08, release: 0.12 } }],
    haptic: { weak: 0.35, strong: 0, ms: 45 },
    hooks: ['goldGhost', 'slipRing'],
  },
  // C. Witch-Time-like: a long sliver (about a second) in which you move at full speed; a one-frame switch in.
  witch: {
    tier: 2, fatigue: { within: 6, k: 0.5 },
    time: [{ scope: 'world', v: 0.15, in: 0, hold: 1.0, out: 0.25, until: 'counter', snap: 0.6, cutOut: 0.45 }, { scope: 'foe', v: 0.1, in: 0, hold: 1.1, out: 0.3, until: 'counter', snap: 0.5, cutOut: 0.45 }],
    post: [{ ch: 'desat', v: 0.7, in: 0, hold: 1.0, out: 0.5, until: 'counter', snap: 1, cutOut: 0.45 }, { ch: 'gloom', v: 0.25, in: 0, hold: 1.0, out: 0.5, until: 'counter', snap: 1, cutOut: 0.45 }, { ch: 'fov', v: -3, in: 0, hold: 0.9, out: 0.5, until: 'counter', cutOut: 0.3 }],
    camera: { hold: { len: 1.0, fall: 0.3, follow: 0.3, blow: 0.5, him: 0.92, h: 1.4, dolly: 0.25, most: 2 }, fovF: 6 }, // (feel/motion2)
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'witch', hold: 1.0 } }, { at: 0, cue: 'feelDuck', o: { to: 0.3, hold: 1.0, release: 0.5 } }],
    haptic: { weak: 0.5, strong: 0.1, ms: 80 },
    hooks: ['hungBlow', 'goldGhost'],
  },
};

// ---- counter (tier 2): the snap back of time is the impact.
R.counter = {
  // (a pair hit-stop: he and you held 7 frames on the contact while the world, coming back from the hung blow, goes on;
  // feel/motion2: he is shaken sideways through it, his hurtboxes still)
  snap: {
    tier: 2,
    time: [{ scope: 'pair', v: 0.03, world: 0.85, in: 0, hold: 0.115, out: 0.18 }],
    shake: { amp: 0.07, dur: 0.13, every: 1 / 30 },
    // (feel/vfx2: colour comes back past what it was on the contact frame: about 1.25x saturation for 6 frames, eased
    // out over a third of a second)
    post: [{ ch: 'aberr', v: 1, in: 0, hold: 0.04, out: 0.16 }, { ch: 'white', v: 0.1, in: 0, hold: 0.02, out: 0.1 }, { ch: 'gloom', v: -0.3, in: 0, hold: 0.1, out: 0.35 }],
    camera: { kick: { dir: 'toFoe', rot: 0.014, pos: 0.07, f: 7, z: 0.45 } },
    sound: [{ at: 0, cue: 'feelCounter' }],
    haptic: { weak: 0.3, strong: 0.6, ms: 90, trigger: 0.5 },
    hooks: ['shatterGhost', 'counterCrack', 'foeShake'],
  },
  // (a world hit-stop: everything held, longer, the view pushed in)
  surge: {
    tier: 2,
    time: [{ scope: 'world', v: 0.04, in: 0, hold: 0.11, out: 0.25 }],
    shake: { amp: 0.08, dur: 0.12, every: 1 / 30 },
    post: [{ ch: 'aberr', v: 1.4, in: 0, hold: 0.06, out: 0.2 }, { ch: 'fov', v: -4, in: 0.02, hold: 0.08, out: 0.25 }, { ch: 'gloom', v: -0.3, in: 0, hold: 0.1, out: 0.4 }],
    camera: { kick: { dir: 'toFoe', rot: 0.02, pos: 0.1, f: 6, z: 0.4 } },
    sound: [{ at: 0, cue: 'feelCounter', o: { big: 1 } }, { at: 0, cue: 'feelDuck', o: { to: 0.5, hold: 0.1, release: 0.3 } }],
    haptic: { weak: 0.4, strong: 0.8, ms: 120 },
    hooks: ['shatterGhost', 'counterCrack', 'foeShake'],
  },
};

// ---- elemental reactions (tier 2): drain, crack white, return oversaturated.
R.thermalShock = {
  quench: {
    tier: 2,
    time: [{ scope: 'world', v: 0.06, in: 0, hold: 0.09, out: 0.2 }],
    // (feel/vfx2: no bare grey; the cold is seen on him as a frost shell that splits (the quenchCrack hook). After the
    // crack, colour back past what it was)
    post: [{ ch: 'white', v: 0.1, in: 0.06, hold: 0.02, out: 0.2 }, { ch: 'gloom', v: -0.28, in: 0.08, hold: 0.1, out: 0.45 }],
    camera: { kick: { dir: 'toFoe', rot: 0.012, pos: 0.05, f: 7, z: 0.5 } },
    sound: [{ at: 0, cue: 'feelQuench' }],
    haptic: { weak: 0.3, strong: 0.5, ms: 140 },
    hooks: ['quenchCrack'],
  },
  burst: {
    tier: 2,
    time: [{ scope: 'world', v: 0.04, in: 0, hold: 0.12, out: 0.3 }],
    post: [{ ch: 'white', v: 0.22, in: 0, hold: 0.04, out: 0.3 }, { ch: 'fov', v: 4, in: 0.03, hold: 0.06, out: 0.35 }],
    camera: { kick: { dir: 'back', rot: 0.016, pos: 0.08, f: 5, z: 0.4 } },
    sound: [{ at: 0, cue: 'feelQuench', o: { big: 1 } }],
    haptic: { weak: 0.4, strong: 0.7, ms: 160 },
    hooks: ['quenchCrack'],
  },
};
R.shatter = { quench: { tier: 2, time: [{ scope: 'world', v: 0.05, in: 0, hold: 0.08, out: 0.2 }], sound: [{ at: 0, cue: 'feelShatter' }], haptic: { weak: 0.5, strong: 0.4, ms: 120 }, hooks: ['timeGlass'] } };
R.shatter.burst = R.shatter.quench;

// ---- interception (tier 1–2)
R.deflect = {
  turn: { tier: 2, time: [{ scope: 'world', v: 0.08, in: 0, hold: 0.06, out: 0.12 }], camera: { kick: { dir: 'toFoe', rot: 0.01, pos: 0.04, f: 8, z: 0.5 } }, sound: [{ at: 0, cue: 'feelTurn' }], haptic: { weak: 0.3, strong: 0.3, ms: 70 }, hooks: ['turnFlash'] },
  sever: { tier: 2, time: [{ scope: 'world', v: 0.04, in: 0, hold: 0.1, out: 0.2 }], post: [{ ch: 'white', v: 0.1, in: 0, hold: 0.02, out: 0.12 }], sound: [{ at: 0, cue: 'feelSever' }], haptic: { weak: 0.2, strong: 0.5, ms: 90 }, hooks: ['severLine'] },
};

// ---- posture break (tier 3): an earned victory.
R.break = {
  // the anime value-flip: line-only, black, white, colour back oversaturated; the longest hit-stop in the game
  ink: {
    tier: 3,
    // (the longest hit-stop: the pair held 13 frames, the world barely moving; then the view released)
    time: [{ scope: 'pair', v: 0.02, world: 0.15, in: 0, hold: 0.22, out: 0.35 }],
    // (feel/vfx2: line-only for 3 frames of ink, then one black, one white (2 and 3: the page's flat black and white;
    // three inversions, the most a second allows), then colour back over-saturated as the white ends (~0.21 s))
    post: [{ ch: 'fov', v: -6, in: 0.04, hold: 0.2, out: 0.45 }, { ch: 'gloom', v: -0.32, in: 0.2, hold: 0.25, out: 0.8 }],
    ink: [1, 1, 1, 2, 3],
    shake: { amp: 0.05, dur: 0.2, every: 1 / 20 }, // (feel/motion2: shaken on his held threes)
    camera: { kick: { dir: 'toFoe', rot: 0.02, pos: 0.12, f: 5, z: 0.4 }, frame: { k: 0.35, cap: 0.1, h: 1.4, side: 0.4, rise: 0.06, hold: 0.45, fall: 0.5 }, fovF: 5 },
    sound: [{ at: 0, cue: 'feelDuck', o: { to: 0.15, hold: 0.22, release: 0.5 } }, { at: 0, cue: 'feelRing' }, { at: 0.22, cue: 'feelBreak' }],
    haptic: { weak: 0.6, strong: 1, ms: 220 },
    hooks: ['breakCrust', 'foeShake'],
  },
  // darkness as the impact: the world goes black a beat, a crack of light, he is revealed kneeling
  dark: {
    tier: 3,
    time: [{ scope: 'world', v: 0.02, in: 0, hold: 0.26, out: 0.3 }],
    post: [{ ch: 'dark', v: 0.92, in: 0, hold: 0.2, out: 0.35 }, { ch: 'fov', v: -5, in: 0.04, hold: 0.25, out: 0.4 }, { ch: 'gloom', v: -0.3, in: 0.3, hold: 0.2, out: 0.7 }],
    shake: { amp: 0.05, dur: 0.22, every: 1 / 20 },
    camera: { kick: { dir: 'toFoe', rot: 0.018, pos: 0.1, f: 5, z: 0.45 }, frame: { k: 0.35, cap: 0.1, h: 1.4, side: 0.4, rise: 0.06, hold: 0.45, fall: 0.5 }, fovF: 5 },
    sound: [{ at: 0, cue: 'feelDuck', o: { to: 0.05, hold: 0.26, release: 0.5 } }, { at: 0, cue: 'feelRing' }, { at: 0.24, cue: 'feelBreak' }],
    haptic: { weak: 0.5, strong: 1, ms: 240 },
    hooks: ['breakCrust', 'foeShake'],
  },
};

// ---- great impact (tier 4): show the consequence, not the act.
R.impact = {
  consequence: {
    tier: 4,
    time: [{ scope: 'world', v: 0.03, in: 0, hold: 0.18, out: 0.6 }],
    post: [{ ch: 'dark', v: 0.85, in: 0, hold: 0.16, out: 0.25 }, { ch: 'gloom', v: -0.35, in: 0.2, hold: 0.6, out: 1.2 }, { ch: 'fov', v: 6, in: 0.18, hold: 0.3, out: 1.0 }],
    ink: [1, -1],
    camera: { kick: { dir: 'back', rot: 0.022, pos: 0.15, f: 4, z: 0.35 } },
    sound: [{ at: 0, cue: 'feelDuck', o: { to: 0.05, hold: 0.18, release: 1.4 } }, { at: 0, cue: 'feelGlint' }, { at: 0.17, cue: 'feelBoom' }],
    haptic: { weak: 0.8, strong: 1, ms: 400 },
    hooks: ['impactScar'],
  },
  blast: {
    tier: 4,
    time: [{ scope: 'world', v: 0.05, in: 0, hold: 0.1, out: 0.4 }],
    post: [{ ch: 'white', v: 0.35, in: 0, hold: 0.05, out: 0.5 }, { ch: 'fov', v: 5, in: 0.05, hold: 0.15, out: 0.8 }],
    camera: { kick: { dir: 'back', rot: 0.025, pos: 0.18, f: 4, z: 0.3 } },
    sound: [{ at: 0, cue: 'feelBoom' }],
    haptic: { weak: 0.8, strong: 1, ms: 350 },
    hooks: ['impactScar'],
  },
};

// ---- his weight, and you hurt
// (the hush is laid from the blow's own time: the event's `eta`, s to impact; the world 6 dB down for its last 75 ms)
R.heavyWindup = { hush: { tier: 1, sound: [{ at: 0, cue: 'feelHush', o: { depth: 0.5, before: 0.075 } }] } };
R.hurt = { hush: { tier: 1, time: [{ scope: 'pair', v: 0.15, world: 0.85, in: 0, hold: 0.05, out: 0.08 }], camera: { kick: { dir: 'fromFoe', rot: 0.012, pos: 0.06, f: 8, z: 0.5 } }, haptic: { weak: 0.6, strong: 0.6, ms: 120 }, hooks: ['hurtDirection'] } };

// ---- the crescent jumped (tier 1): a hitch at the top of the jump as the edge goes under her; nothing else
R.vault = {
  lift: {
    tier: 1,
    // (her figure and his held three frames at the instant it passes under her; the world goes on)
    time: [{ scope: 'pair', v: 0.15, world: 0.9, in: 0, hold: 0.05, out: 0.08 }],
    sound: [{ at: 0, cue: 'feelSlip' }], haptic: { weak: 0.25, strong: 0, ms: 50 }, hooks: ['slipStreak'],
  },
};

// ---- THE ASHEN VERDICT (src/king-verdict.js): one string, three blows, one payoff. Its rhythm is the point: quiet,
// quieter, then loud. The palm's perfect slip and the crescent's are WuWa-quiet (a pop, a ring, a ~0.1 s dip of the
// world, no colour) because the next blow is already coming and the player must be free and seeing it; the counter
// after the palm is crisp and short for the same reason. Only the dive, slipped perfectly (VERDICT BROKEN), gets the
// ceremony: the world held and drained while she is free, and the colour, the light and the hit-stop given back on
// the contact of her follow-up in the opening (the punish). Drain → contact → over-saturation (the grammar of
// research/feel: colour is the reward channel), once per Verdict.
// Fired by the director in place of perfectSlip / counter when the payload says the blow was the Verdict's.
R.verdict = {
  // HIT 1, the palm, slipped perfectly: "he is overreached". His clock drags more than the world's a moment (he is
  // seen caught in his own reach), a ring about her that stays, 15% light for three frames. No grey, no held eye.
  palm: {
    tier: 2,
    time: [{ scope: 'world', v: 0.4, in: 0, hold: 0.1, out: 0.08 }, { scope: 'foe', v: 0.22, in: 0, hold: 0.14, out: 0.16 }],
    post: [{ ch: 'white', v: 0.12, in: 0, hold: 0.03, out: 0.12 }, { ch: 'fov', v: -1.6, in: 0, hold: 0.1, out: 0.3 }],
    camera: { fovF: 8 },
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'ring' } }, { at: 0, cue: 'feelDuck', o: { to: 0.65, hold: 0.08, release: 0.12 } }],
    haptic: { weak: 0.35, strong: 0, ms: 45, trigger: 0.2 },
    hooks: ['goldGhost', 'slipRing'],
  },
  // struck inside the string: her figure held three frames and the view pushed from him, as anywhere (R.hurt.hush),
  // but nothing of HIS clock held: the crescent must still come inside her grace from the palm (director.js)
  struck: {
    tier: 1,
    time: [{ scope: 'player', v: 0.15, in: 0, hold: 0.05, out: 0.08 }],
    camera: { kick: { dir: 'fromFoe', rot: 0.012, pos: 0.06, f: 8, z: 0.5 } }, haptic: { weak: 0.6, strong: 0.6, ms: 120 }, hooks: ['hurtDirection'],
  },
  // HIT 2, the crescent, slipped perfectly: quieter still (the dive is next): the ring, and a breath of the world.
  crescent: {
    tier: 2,
    time: [{ scope: 'world', v: 0.55, in: 0, hold: 0.06, out: 0.08 }],
    post: [{ ch: 'white', v: 0.08, in: 0, hold: 0.02, out: 0.1 }],
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'ring' } }],
    haptic: { weak: 0.3, strong: 0, ms: 40 },
    hooks: ['slipRing'],
  },
  // the counter after the palm (inside the crescent's warning: the clarity guard keeps it short anyway): a pair
  // hit-stop of 5 frames, a kick toward him, his shake; no colour beyond a split and a lift.
  counter: {
    tier: 2,
    time: [{ scope: 'pair', v: 0.04, world: 0.85, in: 0, hold: 0.085, out: 0.12 }],
    shake: { amp: 0.06, dur: 0.1, every: 1 / 30 },
    post: [{ ch: 'aberr', v: 0.8, in: 0, hold: 0.03, out: 0.12 }, { ch: 'gloom', v: -0.18, in: 0, hold: 0.06, out: 0.25 }],
    camera: { kick: { dir: 'toFoe', rot: 0.012, pos: 0.06, f: 7, z: 0.45 } },
    sound: [{ at: 0, cue: 'feelCounter' }],
    haptic: { weak: 0.3, strong: 0.55, ms: 80, trigger: 0.45 },
    hooks: ['shatterGhost', 'counterCrack', 'foeShake'],
  },
  // HIT 3, the dive, slipped perfectly: VERDICT BROKEN. The one ceremony. On its frame the world is held (she is not:
  // she moves at full speed), drained of colour but for her gold afterimage in the ring he struck, the eye held still
  // looking past her at him landing badly; held up to 0.6 s, or until her follow-up lands (then it all comes back at
  // once: the punish below). Its sound is the hung tick and a ring; no ink here: the loud frame is the contact's.
  broken: {
    tier: 3, fatigue: { within: 8, k: 0.7 },
    time: [{ scope: 'world', v: 0.12, in: 0, hold: 0.6, out: 0.2, until: 'counter', snap: 0.8, cutOut: 0.35 }, { scope: 'foe', v: 0.08, in: 0, hold: 0.65, out: 0.25, until: 'counter', snap: 0.7, cutOut: 0.35 }],
    post: [{ ch: 'desat', v: 0.7, in: 0, hold: 0.6, out: 0.4, until: 'counter', snap: 1, cutOut: 0.3 }, { ch: 'fov', v: -3, in: 0, hold: 0.55, out: 0.4, until: 'counter', cutOut: 0.25 }, { ch: 'white', v: 0.14, in: 0, hold: 0.03, out: 0.15 }],
    camera: { hold: { len: 0.6, fall: 0.25, follow: 0.3, blow: 0, him: 0.8, h: 1.1, dolly: 0.35, most: 2.2 }, fovF: 7 },
    sound: [{ at: 0, cue: 'feelTick', o: { style: 'hung', hold: 0.6 } }, { at: 0, cue: 'feelDuck', o: { to: 0.3, hold: 0.5, release: 0.45 } }, { at: 0.02, cue: 'feelRing' }],
    haptic: { weak: 0.5, strong: 0.25, ms: 110, trigger: 0.4 },
    hooks: ['goldGhost', 'slipRing'],
  },
  // the follow-up landing in the opening after VERDICT BROKEN: the reward for the whole string. The pair held 10
  // frames, the world barely moving; one white frame and two of line-only ink (3 inversions: the budget's most); the
  // colour back over-saturated and eased out over a second; the view pushed in and kicked at him; his crust cracks.
  punish: {
    tier: 3, fatigue: { within: 8, k: 0.75 }, // (the reward for the whole string: not cut to 30% by the last one, 6 s ago)
    time: [{ scope: 'pair', v: 0.02, world: 0.2, in: 0, hold: 0.17, out: 0.35 }],
    post: [{ ch: 'white', v: 0.2, in: 0, hold: 0.02, out: 0.1 }, { ch: 'aberr', v: 1.2, in: 0, hold: 0.05, out: 0.2 }, { ch: 'gloom', v: -0.38, in: 0.04, hold: 0.25, out: 0.9 }, { ch: 'fov', v: -5, in: 0.02, hold: 0.15, out: 0.5 }],
    ink: [1, 1],
    shake: { amp: 0.08, dur: 0.17, every: 1 / 20 },
    camera: { kick: { dir: 'toFoe', rot: 0.022, pos: 0.12, f: 5, z: 0.4 }, frame: { k: 0.3, cap: 0.08, h: 1.2, side: 0.3, rise: 0.05, hold: 0.35, fall: 0.5 }, fovF: 6 },
    sound: [{ at: 0, cue: 'feelCounter', o: { big: 1 } }, { at: 0, cue: 'feelDuck', o: { to: 0.2, hold: 0.17, release: 0.5 } }, { at: 0.17, cue: 'feelBreak' }],
    haptic: { weak: 0.6, strong: 1, ms: 200, trigger: 0.8 },
    hooks: ['shatterGhost', 'counterCrack', 'breakCrust', 'foeShake'],
  },
};

export const RECIPES = R;
/** Which moment an event belongs to. */
export const MOMENT_OF = Object.fromEntries(Object.entries(MOMENTS).flatMap(([m, o]) => o.events.map((e) => [e, m])));
