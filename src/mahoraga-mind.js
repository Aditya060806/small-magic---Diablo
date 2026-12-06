// The Divine General's mind: what he does next, and, more of the time, that he does nothing yet.
//
// He is not a runner nor a boxer. He stands, and looks; he walks, slowly, straight at whoever he is after; and then, all
// at once, he is on them, and after it he is planted a while and may be struck. Nothing is begun at a thing that will not
// be there when it lands. What he has not been hurt by he does nothing about; what he has, he guards against, then cuts
// aside, then walks through, and whoever cast it is punished for it.
//
// There is nothing here of how he looks or where anything is drawn: it is told what he senses (`senses`, one object kept
// and filled again) and answers with what to begin, so that it can be tried alone (tools/mahoraga-mind-test.mjs).
//
//   update(dt, senses)  each frame; answers an order ({ move, side, second, drawn }, kept and used again), or null
//   began(move), ended(move, hit)   told as each thing he does begins and is over
//   mend(full), punish(kind), plantFor(s), aborts(move, u, dist)
//   saw(kind)   what struck him, as it struck him: `chain` is how many different things in a row there have been (each
//               within `CHAIN` s of the last), `repeat` how many of the same one over again
//
// States: stalk, approach, commit, recover, read, guard, punish, mend.

/** How fast he walks (m/s), always; how near he comes. */
export const WALK = 2.6, NEAR = 3.4;
/** What each thing he does needs: when it lands (s), how far it reaches (m; and how near is too near for it, `near`), how squarely he must face, how far through it (0 to 1) it can still be held back, and how long he is planted after. */
export const MOVES = {
  swing: { at: 0.68, reach: 5.2, near: 2.2, arc: 0.6, commit: 0.36, plant: 0.35 },
  chop: { at: 1.0, reach: 5.3, near: 2.4, arc: 0.45, commit: 0.4, plant: 0.25 },
  punch: { at: 0.53, reach: 4.5, arc: 0.55, commit: 0.34, plant: 0.3, left: true },
  stomp: { at: 0.65, reach: 8, arc: 9, commit: 0.4, plant: 0.35 },
  grab: { at: 0.66, reach: 4.6, arc: 0.4, commit: 0.24, plant: 0.1, left: true },
  throw: { at: 1.6, reach: 70, arc: 9, commit: 0, plant: 0.4, left: true },
  worldcut: { at: 1.5, reach: 55, arc: 9, commit: 0, plant: 0.6 },
};
/** How far a burst carries him at most; how long he must be planted after one (with whatever he struck at the end of it). */
/** (`drawn`: the blade is drawn back as he comes, so much of the cut (s) done with when he is there: to back away from him is not enough. `step`: how far he drives on into it, m.) */
export const BURST = { far: 12, least: 2.6, coil: 0.35, takes: 0.5, plant: 0.8, every: 3, drawn: 0.4, step: 1.4 };
const LEAP_FROM = 18, ENRAGED = 0.65, MEND = 1.2, MEND_EVERY = 5, PUNISH_EVERY = 5;
/** What struck him: one thing after another is a chain only so long as each comes within so long of the last (s); and how long a chain, and how many of the same thing over, are counted at most. */
export const CHAIN = 3.5, CHAIN_MOST = 4, REPEAT_MOST = 3;

export const createSenses = () => ({
  any: false, player: false, general: false, dist: 0, face: 0, up: 0, tx: 0, tz: 0, vx: 0, vz: 0, flying: false,
  casting: false, fleeing: false, hidden: false, threat: null, threatLevel: 0, threatIn: 9, hurt: 0, learned: 0, slash: 0, armOff: false, busy: false, tamed: false, nearOwn: false,
  // (in the Shrine's storm, and how far he has learned it: he leans into it and walks on through, the readier the more he has; and what is built near, to be torn out and thrown)
  inStorm: false, shrine: 0, arsenal: false,
});

export function createMind({ random = Math.random } = {}) {
  const cool = { burst: 1.5, leap: 3, throw: 5, stomp: 0, grab: 6, guard: 0, cut: 6, parry: 0, dodge: 0 };
  const order = { move: '', side: 1, second: false, drawn: 0 };
  let state = 'stalk', think = 0, plant = 0, read = 0, mending = 0, full = false, mendWait = 0, struck = 0, most = 1, waiting = 0, punishing = 0, punishWait = 0, punishKind = '', burstNext = false, dealt = null, last = '', held = 0;
  const recent = ['', ''];
  // (what struck him: how many different things in a row, how many of the same over again, and when the last was, by his own clock)
  let chainN = 0, repeat = 0, lastAt = -99, clock = 0;
  const give = (move, side = 1, second = false) => { order.move = move; order.side = side; order.second = second; order.drawn = 0; return order; };
  /** How far off whoever he is after will be, in so many seconds, if they go on as they are. */
  const distAt = (s, T) => Math.hypot(s.tx + s.vx * T, s.tz + s.vz * T);
  const lands = (move, s, drawn = 0, step = 0) => {
    const m = MOVES[move];
    if (m.left && s.armOff) return false;
    return s.face < m.arc && s.dist < m.reach + 1.5 && distAt(s, m.at - drawn) < m.reach + step && (s.general || distAt(s, m.at - drawn) > (m.near ?? 0));
  };
  /** Which blow, of those that would land, and not the last again if there is another. */
  function blow(s, list) {
    for (const again of [false, true]) {
      let n = 0, pick = '';
      for (const m of list) { if ((m === last && !again) || (m === 'stomp' && cool.stomp > 0) || !lands(m, s)) continue; n++; if (random() * n < 1) pick = m; }
      if (pick) return pick;
    }
    return '';
  }
  const pause = (s) => {
    const rage = s.hurt > ENRAGED, bold = Math.min(1, s.learned / 16 + s.hurt * 0.5);
    // (in a storm he has learned something of, he does not stand and look for long: he walks on through it)
    const storm = s.inStorm ? 1 - 0.25 * Math.min(3, s.shrine) : 1;
    return (rage ? 0.5 + 0.4 * random() : (0.9 + 0.7 * random()) * (1 - 0.3 * bold)) * (s.general ? 0.5 : 1) * (s.tamed ? 1.3 : 1) * storm;
  };
  function decide(s) {
    if (!s.any) { state = 'stalk'; return null; }
    // what is coming at him, once he has been shown it: once for each
    if (s.threat && s.threat !== dealt && s.threatLevel > 0 && s.threatLevel < 4 && s.threatIn < 0.75 && plant <= 0) {
      if (cool.guard <= 0 && (s.threatLevel >= 3 || random() < 0.65 || mending > 0)) { dealt = s.threat; state = 'guard'; return give('guard'); }
      if (mending <= 0 && cool.dodge <= 0) { dealt = s.threat; return give('dodge', random() < 0.5 ? -1 : 1); }
    }
    if (mending > 0 && full) { state = 'mend'; return null; }
    if (plant > 0) { state = 'recover'; return null; }
    const punished = punishing > 0;
    if (mending > 0) { state = 'approach'; return null; }
    if (read > 0 && !punished && !burstNext) { state = 'read'; return null; }
    // out of a burst: one blow, and planted
    if (burstNext) {
      burstNext = false;
      const m = s.up < 2 && !s.fleeing && random() < 0.4 ? blow(s, s.player && cool.grab <= 0 ? ['punch', 'grab'] : ['punch']) : '';
      if (m) return give(m);
      if (s.up < 2.5 && lands('swing', s, BURST.drawn, BURST.step)) { const o = give('swing'); o.drawn = BURST.drawn; return o; }
      plant = BURST.plant; state = 'recover';
      return null;
    }
    // (to where they will be when he gets there, if that is not too far for him)
    const canBurst = cool.burst <= 0 && s.up < 2.5 && s.dist > NEAR + BURST.least && Math.max(s.dist, distAt(s, BURST.coil + BURST.takes)) < NEAR + BURST.far + 1.2 && s.face < 0.6;
    if (punished) {
      state = 'punish';
      if (punishKind === 'slash' && s.slash >= 4 && cool.cut <= 0 && s.dist < MOVES.worldcut.reach) { punishing = 0; cool.cut = 20; return give('worldcut'); }
      const m = s.up < 2 ? blow(s, s.player && cool.grab <= 0 && !s.armOff ? ['grab', 'swing'] : ['swing']) : '';
      if (m) { punishing = 0; return give(m); }
      if (canBurst) { punishing = 0; return give('burst'); }
    }
    // over his head, or far off: up after them, or the meadow thrown at them
    if (s.up > 3.5) {
      if (s.up < 17 && s.dist < LEAP_FROM && cool.leap <= 0 && !s.nearOwn) return give('leap');
      if (cool.throw <= 0 && lands('throw', s)) { cool.throw = 5; return give('throw'); }
      state = 'approach';
      return null;
    }
    // (with what is built near him to hand, and them out of his reach: a piece of it, torn out and thrown)
    if (s.arsenal && s.dist > 9 && s.dist < 40 && cool.throw <= 0 && random() < 0.08 && lands('throw', s)) { cool.throw = 4; return give('throw'); }
    if (s.dist > LEAP_FROM) {
      state = 'approach';
      if (s.dist > 22 && cool.throw <= 0 && waiting > 2.5 && lands('throw', s)) { cool.throw = 7; return give('throw'); }
      if (cool.leap <= 0 && !s.nearOwn && (waiting > 2 || s.fleeing)) return give('leap');
      return null;
    }
    // they draw something in, or back away, or have kept him off too long: he is on them
    if (canBurst && (s.casting || s.fleeing || waiting > (s.tamed ? 3.5 : 2.4))) return give('burst');
    // behind him, or close about his feet
    if (s.dist < 4.5 && s.face > 1.2 && cool.stomp <= 0 && !s.nearOwn) return give('stomp');
    const m = blow(s, s.player && cool.grab <= 0 && s.dist < 4.6 ? ['swing', 'chop', 'punch', 'grab'] : s.dist < 4.6 ? s.dist < 2.4 ? ['punch', 'stomp', 'swing', 'chop'] : ['swing', 'chop', 'punch'] : ['swing', 'chop']);
    if (m) return give(m);
    if ((s.hidden || s.dist > 5) && s.dist < 7.5 && cool.stomp <= 0 && lands('stomp', s) && !s.nearOwn && (s.hidden || random() < 0.12)) return give('stomp');
    state = s.dist > 26 && !s.fleeing && waiting < 1 ? 'stalk' : 'approach';
    return null;
  }
  const api = {
    cool, recent,
    get state() { return state; },
    /** Whether he may walk now: he is still while he reads them, is planted, guards, or is mended. */
    get walks() { return (state === 'approach' || state === 'punish') && plant <= 0 && (mending <= 0 || !full); },
    /** Whether he may begin something (for whoever begins it for him: a duel with another of him). */
    get ready() { return plant <= 0 && read <= 0 && mending <= 0; },
    get mending() { return mending > 0 && full; },
    get enraged() { return held > ENRAGED; },
    get dealt() { return dealt; },
    /** How many different things have struck him one after another, each soon after the last (0: none, or not lately). */
    get chain() { return clock - lastAt < CHAIN ? chainN : 0; },
    /** How many times over the same thing has struck him, one after another. */
    get repeat() { return clock - lastAt < CHAIN ? repeat : 0; },
    update(dt, s) {
      clock += dt;
      for (const k in cool) cool[k] = Math.max(0, cool[k] - dt);
      const wasMend = mending;
      plant = Math.max(0, plant - dt); mending = Math.max(0, mending - dt); mendWait = Math.max(0, mendWait - dt); punishing = Math.max(0, punishing - dt); punishWait = Math.max(0, punishWait - dt);
      // (what he reads, he reads while nothing else holds him)
      if (!s.busy && plant <= 0 && mending <= 0) read = Math.max(0, read - dt);
      if (wasMend > 0 && mending <= 0 && full) { punishing = Math.max(punishing, 1.5); read = 0; full = false; }
      held = s.hurt;
      if (s.any && !s.busy && s.dist > 5) waiting += dt; else if (s.dist <= 5) waiting = 0;
      if (s.busy) return null;
      think -= dt;
      if (think > 0) return null;
      think = 0.1;
      return decide(s);
    },
    began(move) {
      state = move === 'guard' ? 'guard' : 'commit';
      if (move !== 'guard' && move !== 'dodge' && move !== 'stagger' && move !== 'thrown') last = move;
      if (move === 'burst') { cool.burst = BURST.every * (held > ENRAGED ? 0.67 : 1) + BURST.coil + BURST.takes; waiting = 0; }
      if (move === 'leap') { cool.leap = 6; waiting = 0; }
      if (move === 'guard') cool.guard = 2.5;
      if (move === 'dodge') cool.dodge = 3;
      if (move === 'grab') cool.grab = 9;
      if (move === 'stomp') cool.stomp = 3;
    },
    /** Something he did is over: he is planted, and then he reads them. `s`: what he sensed last. */
    ended(move, hit, s, afterBurst = false) {
      if (move === 'burst') { burstNext = true; think = 0; return null; }
      if (move === 'guard' || move === 'dodge' || move === 'stagger' || move === 'thrown') { think = 0; state = 'approach'; return null; }
      // a second blow, only if the first found them and they are still there
      if (hit && !afterBurst && (move === 'swing' || move === 'punch') && struck % 2 === 0 && blow(s, move === 'swing' ? ['chop'] : ['punch'])) { struck++; return give(move === 'swing' ? 'chop' : 'punch', 1, true); }
      plant = afterBurst ? BURST.plant : MOVES[move]?.plant ?? 0.5;
      if (move === 'leap') { plant = 0.25; read = 0; think = 0; state = 'recover'; return null; }
      struck++;
      if (afterBurst || struck >= most) { read = pause(s); struck = 0; most = random() < 0.5 ? 1 : 2; } else read = Math.max(read, 0.5 * (s.general ? 0.5 : 1));
      state = 'recover';
      return null;
    },
    /** Whether what he has begun is held back: not past where he commits to it, and they are gone out of its reach. */
    aborts(move, u, dist) { const m = MOVES[move]; return Boolean(m && u < m.commit && dist > m.reach + 3); },
    plantFor(t) { plant = Math.max(plant, t); },
    /** The wheel has turned: he stands for it, all of it, or (if he stood for one a moment ago) only holds his hand. Says which. */
    mend(whole) {
      const all = whole || mendWait <= 0;
      if (all) { full = true; mending = MEND; mendWait = MEND_EVERY; state = 'mend'; burstNext = false; } else if (!(mending > 0 && full)) { full = false; mending = Math.max(mending, 0.4); }
      return all;
    },
    /** What was thrown at him he has learned: whoever threw it is to answer for it. */
    // (and then not again for a while: thrown at him over and over, it would keep him from ever standing still)
    punish(kind) { if (punishWait > 0) return; punishWait = PUNISH_EVERY; punishing = 2.5; punishKind = kind; read = 0; },
    saw(kind) {
      const soon = clock - lastAt < CHAIN;
      if (recent[0] !== kind) {
        recent[1] = recent[0]; recent[0] = kind; repeat = 0;
        // (the first of a chain is not one yet: it takes a second, different, to make one)
        chainN = soon && recent[1] ? Math.min(CHAIN_MOST, chainN + 1) : 0;
      } else { repeat = soon ? Math.min(REPEAT_MOST, repeat + 1) : 0; chainN = soon ? Math.max(0, chainN - 1) : 0; }
      lastAt = clock;
    },
    /** His own clock goes on (for whoever plays him without `update`: a duel, a test). */
    tick(dt) { clock += dt; },
    clear(tamed = false) {
      Object.assign(cool, { burst: 1.5, leap: 3, throw: 5, stomp: 0, grab: 4, guard: 0, cut: 6, parry: 0, dodge: 0 });
      if (tamed) for (const k in cool) cool[k] = 0;
      state = 'stalk'; plant = read = mending = mendWait = waiting = punishing = punishWait = struck = held = 0; full = burstNext = false; dealt = null; last = ''; most = 1; recent[0] = recent[1] = '';
      chainN = repeat = 0; lastAt = -99;
    },
  };
  return api;
}
