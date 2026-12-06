// Boss Mode: a boss fought on purpose, from the menu's Bosses page (docs/BOSS-MODE.md).
//
// The page is loaded as its own kind of visit, `?boss=<id>`, as the duel is `?duel`: the sandbox's own load is left
// exactly as it was. In that load (main.js `bossLoad`) the feel director is on, Orvane wears his authored body and aura
// (king.js), the staff carries the boss's fixed nine spells and nothing of them is kept, and the book is sealed.
//
// What is here:
//   BOSSES, BOSS_ORDER    who can be fought, and with what
//   loadoutOf(id)         the nine spells (indices into SPELLS), in the order of their keys
//   gradeOf(r)            a fight's score (0..1000) and grade, by the formula in docs/BOSS-MODE.md
//   gradeFor(score)       the grade a score is (for the leaderboard's rows)
//   bests / keepBest      the personal bests, kept in this browser
//   sane(r)               whether a result may go to the leaderboard
//   createBossFight(deps) the fight itself: the meadow put back, the boss called, what happens tallied, the end found
import { SPELLS, ALL_SPELLS, BOSS_SPELLS } from './spells.js';
import { feelBus } from './feel/bus.js';

// ===================================================================================================== BOSS_TUNING
// Every number Boss Mode's balance turns on, here and nowhere else, to be retuned after a playtest. docs/BOSS-MODE.md
// says why each is what it is; tools/boss-balance.mjs plays a fight to measure them. The sandbox uses none of these.
export const BOSS_TUNING = {
  // What each boss's carried spells may do (checked as the cast button goes down, spells.js `gate`). Not named: free.
  //   cool: s it rests after it is cast · charges: times in a fight · opening: only while an opening lasts
  limits: {
    orvane: { cleave: { cool: 8 }, tornado: { cool: 25 }, singularity: { cool: 30 }, time: { cool: 35 }, explosion: { cool: 45 }, domain: { charges: 1, opening: true } },
    mahoraga: { cleave: { cool: 8 }, singularity: { cool: 30 }, time: { cool: 35 }, explosion: { cool: 45 }, purple: { cool: 45 }, shrine: { charges: 1, opening: true } },
  },
  // How long an earned opening lasts (s): Orvane's posture break, thermal shock, Verdict Broken, his Court; the
  // General's jammed wheel, or him cut apart.
  opening: 8,
  // The guard on what reaches a boss (createRail; king.js / mahoraga.js `takes` via `api.limit`):
  //   takes: what reaches him is scaled by this first · hit: the most of his life one hit may take · burst: the most of
  //   it in any `s` seconds · floors: shares of his life where he is held `hold` s while his phase turns
  rail: { takes: { orvane: 1, mahoraga: 1.6 }, hit: 0.12, burst: { s: 3, share: 0.15 }, floors: [2 / 3, 1 / 3], hold: 3.5 },
  // Mahoraga's wheel heals him this much of what it does in the sandbox, at each turn (mahoraga.js `api.healK`).
  turnHeal: 0.25,
  // The grade (gradeOf). Each answer's points; the three parts' most; the time pars per boss (s: worth all of its time
  // points, and none); answers needed above C and for an S; the grades' floors; the least believable clear (s).
  weight: {
    orvane: { perfect: 30, counters: 45, breaks: 70, verdictBroken: 80, thermal: 40, deflects: 30, slips: 0, cuts: 0, jams: 0 },
    mahoraga: { perfect: 30, counters: 45, breaks: 70, verdictBroken: 0, thermal: 0, deflects: 30, slips: 12, cuts: 60, jams: 70 },
    // (Hyperion: a blow of his that never touched you, his thrown sun cut out of the air, his supernova come through untouched)
    hyperion: { evaded: 25, sunCuts: 80, novaUnhurt: 90 },
  },
  // (won: what the victory itself is worth. unhurtAt: the damage, per boss, at which nothing of `unhurt` is left; he is
  // much harder to come through clean, and 230 against him is an ordinary clear, not a disaster)
  parts: { won: 150, answers: 400, answersK: 300, unhurt: 250, unhurtAt: { orvane: 300, mahoraga: 600, hyperion: 100 }, time: 200 },
  par: { orvane: { fast: 150, slow: 480 }, mahoraga: { fast: 120, slow: 420 } },
  // (Hyperion's by level: what you take from him is 2.5×, 1.5× and 1× of it, and he has no rail; his least clears too)
  hyperionPar: { easy: { fast: 60, slow: 200 }, normal: { fast: 120, slow: 330 }, hard: { fast: 180, slow: 480 } },
  hyperionLeast: { easy: 15, normal: 25, hard: 40 },
  answersFor: { B: 3, S: 6 },
  gradeAt: [['S', 850], ['A', 720], ['B', 560], ['C', 400], ['D', 0]],
  // (a win is a C at least, unless it barely counts: fewer than `answers` answers and slower than the boss's slow par)
  winFloor: { grade: 'C', answers: 3 },
  least: 60,
};
const TUNE = BOSS_TUNING;
export const OPENING = TUNE.opening;
export const BOSSES = {
  orvane: {
    id: 'orvane', name: 'Orvane', epithet: 'the Ashen King', art: 'ui/15.webp',
    line: 'He is bored of you until you surprise him. Frost him, then burn him; turn his Rends; break his Verdict.',
    // (slots 1 to 9: docs/BOSS-MODE.md says why each)
    loadout: ['fire', 'frost', 'wind', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'domain'],
    limits: TUNE.limits.orvane,
    opens: 'a posture break, a thermal shock, Verdict Broken, or his Court opened',
    rule: 'Unlimited Void: one charge, opened by a break',
    par: TUNE.par.orvane, least: TUNE.least,
    stat: 'boss-orvane',
  },
  mahoraga: {
    id: 'mahoraga', name: 'Mahoraga', epithet: 'the Divine General', art: 'ui/12.webp',
    line: 'He learns whatever you repeat. Change your magic when the wheel turns, and cut him apart.',
    loadout: ['fire', 'frost', 'wind', 'explosion', 'singularity', 'time', 'cleave', 'purple', 'shrine'],
    limits: TUNE.limits.mahoraga,
    opens: 'his wheel jammed, or him cut apart',
    rule: 'Shrine: one charge, opened by a jammed wheel',
    par: TUNE.par.mahoraga, least: TUNE.least,
    stat: 'boss-mahoraga',
  },
};
// (the rail's numbers as createRail reads them)
export const RAIL = { HIT: TUNE.rail.hit, BURST: TUNE.rail.burst, FLOORS: TUNE.rail.floors, HOLD: TUNE.rail.hold, TURN_HEAL: TUNE.turnHeal, TAKES: TUNE.rail.takes };
export const BOSS_ORDER = ['orvane', 'mahoraga'];
// Hyperion, the Sun That Walks: fought in his own load (hyperion.js, `?boss=hyperion&level=`), not by createBossFight,
// so he is kept out of BOSSES (main.js reads a boss named there as one of its fights). His result, grade and boards
// are made as theirs are, one board for each level.
export const HYPERION_LEVELS = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
export const HYPERION_BOSS = {
  id: 'hyperion', name: 'Hyperion', epithet: 'the Sun That Walks', art: 'ui/boss-sun-medal.webp',
  line: 'A mountain walks the meadow with the sun for a head. Dash up over his slams and bring the sky down on him.',
  loadout: BOSS_SPELLS,
  rule: 'Easy, Normal or Hard &middot; the book is sealed &middot; dash in the air as often as you like',
  par: TUNE.hyperionPar, least: TUNE.hyperionLeast,
  stat: (level) => `boss-hyperion-${level}`,
};
/** A boss by its id, Hyperion among them. */
export const bossOf = (id) => (id === 'hyperion' ? HYPERION_BOSS : BOSSES[id] ?? null);
const levelName = (lv) => HYPERION_LEVELS.find(([k]) => k === lv)?.[1] ?? lv;
/** Each leaderboard by its id (a boss, or Hyperion at a level): its name, and its stat on Patch. */
export const BOARDS = Object.fromEntries([
  ...BOSS_ORDER.map((id) => [id, { id, boss: id, name: BOSSES[id].name, stat: BOSSES[id].stat }]),
  ...HYPERION_LEVELS.map(([lv]) => [`hyperion-${lv}`, { id: `hyperion-${lv}`, boss: 'hyperion', level: lv, name: `Hyperion · ${levelName(lv)}`, stat: HYPERION_BOSS.stat(lv) }]),
]);
export const BOARD_ORDER = Object.keys(BOARDS);
/** The board a result goes to. */
export const boardOf = (r) => (r?.boss === 'hyperion' ? `hyperion-${r.level}` : r?.boss);
/** A fight's pars and least believable clear (Hyperion's are his level's). */
const parOf = (r) => { const B = bossOf(r.boss); return r.boss === 'hyperion' ? B.par[r.level] ?? B.par.normal : B.par; };
const leastOf = (r) => { const B = bossOf(r.boss); return r.boss === 'hyperion' ? B.least[r.level] ?? B.least.normal : B.least; };

/** The fixed spells for a boss, as indices into SPELLS, in the order of keys 1 to 9. */
export function loadoutOf(id) { return (BOSSES[id]?.loadout ?? []).map((k) => SPELLS.findIndex((s) => s.key === k)).filter((i) => i >= 0); }
/** A spell's painted medallion. */
export const artOf = (key) => { const i = ALL_SPELLS.findIndex((s) => s.key === key); return i < 0 ? '' : `ui/${ALL_SPELLS[i].art ?? i + 1}.webp`; };
export const nameOf = (key) => ALL_SPELLS.find((s) => s.key === key)?.name ?? key;

// ---- the grade ----
// score = answers + unhurt + time (only as much of it as there were answers to earn it), rounded; and a clear with few
// answers is held down a grade or more (BOSS_TUNING; docs/BOSS-MODE.md)
export const GRADE_AT = TUNE.gradeAt, WEIGHT = TUNE.weight, ANSWERS_FOR = TUNE.answersFor;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export function gradeFor(score) { for (const [g, at] of GRADE_AT) if (score >= at) return g; return 'D'; }
/** The answers a fight had: what the player did that a boss is beaten by, not what it was hit with. */
export function answersOf(r) {
  if (r.boss === 'hyperion') return (r.evaded ?? 0) + (r.sunCuts ?? 0) + (r.novaUnhurt ?? 0);
  return r.boss === 'mahoraga'
    ? (r.jams ?? 0) + (r.cuts ?? 0) + Math.floor((r.slips ?? 0) / 3) + (r.deflects ?? 0)
    : (r.perfect ?? 0) + (r.counters ?? 0) + (r.breaks ?? 0) + (r.verdictBroken ?? 0) + (r.thermal ?? 0) + (r.deflects ?? 0);
}
/** A fight's score and grade (none for a loss), and its three parts. */
export function gradeOf(r) {
  const par = parOf(r), w = WEIGHT[r.boss] ?? WEIGHT.orvane;
  const points = Object.keys(w).reduce((a, k) => a + w[k] * (r[k] ?? 0), 0), n = answersOf(r);
  const P = TUNE.parts, F = TUNE.winFloor;
  const won = P.won;
  const answers = P.answers * (1 - Math.exp(-points / P.answersK));
  const unhurt = P.unhurt * clamp01(1 - (r.damage ?? 0) / (P.unhurtAt[r.boss] ?? 300));
  const quick = P.time * clamp01((par.slow - r.time) / (par.slow - par.fast)) * Math.min(1, n / ANSWERS_FOR.S);
  const score = Math.round(won + answers + unhurt + quick);
  let grade = r.won ? gradeFor(score) : null;
  const capped = grade && ((n < ANSWERS_FOR.B && 'SAB'.includes(grade)) ? 'C' : (n < ANSWERS_FOR.S && grade === 'S') ? 'A' : null);
  if (capped) grade = capped;
  const floored = grade === 'D' && !(n < F.answers && r.time > par.slow);
  if (floored) grade = F.grade;
  const parts = { won, answers: Math.round(answers), unhurt: Math.round(unhurt), time: Math.round(quick) };
  return { points, answers: n, capped: Boolean(capped), floored, parts, score: r.won ? score : null, grade, tip: r.won ? tipFor(r, parts) : tipFor(r, null) };
}
/** One line on the result: what lifted the grade most, and the one thing that would raise it next time. */
export function tipFor(r, parts) {
  const P = TUNE.parts, most = r.most?.name ?? null;
  let next;
  if (r.boss === 'hyperion') next = (r.evaded ?? 0) < 5 ? 'Dash clear of his blows as they fall: each that never touches you counts' : (r.sunCuts ?? 0) === 0 ? 'Cut his thrown sun out of the air with the Cleave' : (r.novaUnhurt ?? 0) === 0 ? 'Come through his supernova untouched: dash away from the hole, then up over the burst' : most ? `Keep clear of the ${most}` : 'Keep clear of his blows';
  else if (r.boss === 'mahoraga') next = (r.jams ?? 0) === 0 ? 'Jam his wheel: change element before it turns' : (r.cuts ?? 0) < 2 ? 'Cut him apart with the Cleave: it opens him for the Shrine' : most ? `Slip the ${most}: dash just as it comes` : 'Slip his blows: dash just as they come';
  else next = (r.perfect ?? 0) < 3 ? 'Slip on his glint for a perfect dodge, then counter with fire' : (r.thermal ?? 0) === 0 ? 'Frost, then fire: thermal shock breaks his posture' : (r.breaks ?? 0) < 2 ? 'Break his posture, then spend the opening' : most ? `Slip the ${most}` : 'Slip his blows on the glint';
  if (!parts) return next;
  const share = [['answers', parts.answers / P.answers], ['unhurt', parts.unhurt / P.unhurt], ['time', parts.time / P.time]].sort((a, b) => b[1] - a[1]);
  const lifted = { answers: 'Your answers lifted it', unhurt: 'Staying unhurt lifted it', time: 'Your pace lifted it' }[share[0][0]];
  // (what to do next: the weakest part's own advice, the damage's being the blow that landed most)
  const weak = share[share.length - 1][0];
  const fix = weak === 'unhurt' && most ? (r.boss === 'hyperion' ? `Keep clear of the ${most}` : `Slip the ${most}`) : weak === 'time' ? (r.boss === 'hyperion' ? 'Bring Zenith and the Explosion down while he stands spent after a move' : r.boss === 'mahoraga' ? 'Spend each opening: the Shrine when his wheel jams' : 'Spend each opening: great spells hit hardest after a break') : next;
  return `${lifted} · Next time: ${fix}`;
}
/** Whether a result may be posted: a win, fought for long enough, with numbers that can be. */
export function sane(r) {
  const B = bossOf(r?.boss);
  return Boolean(B && r.won && (r.boss !== 'hyperion' || HYPERION_LEVELS.some(([k]) => k === r.level)) && Number.isFinite(r.time) && r.time >= leastOf(r) && r.time <= 3600 && Number.isInteger(r.score) && r.score >= 0 && r.score <= 1000 && r.damage >= 0 && r.hits >= 0);
}
/** What reaches a boss, guarded (RAIL): a function of (amount, life, LIFE) by the fight's clock `now()`. */
export function createRail(now, takes = 1) {
  const log = []; let holdUntil = -1, heldAt = 0;
  const rail = (amount, life, LIFE) => {
    const t = now();
    amount = Math.min(amount * rail.takes, RAIL.HIT * LIFE);
    while (log.length && log[0].t < t - RAIL.BURST.s) log.shift();
    const used = log.reduce((a, e) => a + e.a, 0);
    amount = Math.min(amount, Math.max(0, RAIL.BURST.share * LIFE - used));
    for (const f of RAIL.FLOORS) { const F = f * LIFE; if (life > F + 0.5 && life - amount < F) { amount = life - F; holdUntil = t + RAIL.HOLD; heldAt = F; rail.held++; } }
    if (t < holdUntil && life - amount < heldAt) amount = Math.max(0, life - heldAt);
    if (amount > 0) log.push({ t, a: amount });
    return amount;
  };
  rail.held = 0; rail.takes = takes;
  rail.clear = () => { log.length = 0; holdUntil = -1; rail.held = 0; };
  return rail;
}

// ---- personal bests, in this browser ----
const KEEP = 'small-magic.boss-best';
export const bests = (() => { try { const v = JSON.parse(localStorage.getItem(KEEP) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } })();
/** Keeps `r` if it is the best yet for its boss; says whether it was. */
export function keepBest(r) {
  if (!r.won || r.score == null) return false;
  const key = boardOf(r), was = bests[key];
  if (was && was.score >= r.score) return false;
  bests[key] = { v: 1, score: r.score, grade: r.grade, time: Math.round(r.time * 10) / 10, at: Date.now() };
  try { localStorage.setItem(KEEP, JSON.stringify(bests)); } catch { /* nowhere to keep it */ }
  return true;
}

// ---- the names of what struck them, as a player would say them ----
const MOVES = {
  great: 'Great Rend', sunder: 'Sundering Palm', palm: 'Sundering Palm', rend: 'Rend', crescent: 'Crescent Rend', verdict: 'The Verdict', fault: 'The Verdict', axe: 'Axe Kick', kick: 'Kick', hammer: 'Hammer Blow', upper: 'Uppercut', pin: 'Pin', guardBreak: 'Guard Break', blink: 'Blink Strike', blades: 'Blades', shards: 'Shards', shard: 'Shards', pyre: 'Pyre', ashfall: 'Ashfall', rift: 'Rift', jab: 'Jab', combo: 'String', court: 'The Ashen Court', skyfall: 'Skyfall', plunge: 'Plunge', talon: 'Talon', barrage: 'Barrage', sigils: 'Sigils', wave: 'Wave', piston: 'Piston',
  slash: 'Blade', swing: 'Sword Swing', chop: 'Overhead Chop', sweep: 'Sweep', stomp: 'Stomp', burst: 'Burst', grab: 'Grab', hold: 'Grab', leap: 'Leaping Blow', throw: 'Thrown Slab', slab: 'Thrown Slab', rock: 'Thrown Slab', impact: 'Thrown Slab', shock: 'Shockwave', worldcut: 'World-Cutting Slash', worldCut: 'World-Cutting Slash', punch: 'Fist', swat: 'Swat', blow: 'A blow',
};
// (Hyperion's, by what his fight calls them: titan-fight.js `strike`)
Object.assign(MOVES, { sunFist: 'Sun Fist', run: 'Charging Fist', clap: 'Sun Clap', crack: 'Ground Crack', nova: 'Supernova', sunThrow: 'Thrown Sun' });
export const moveName = (m) => MOVES[m] ?? (m ? String(m).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()) : 'A blow');

/**
 * One boss fight at a time. `deps`: kings, mahoraga, walker, world, player (the entity), spells, time, cleave, atomic,
 * domain, shrine, twister, why, reset (the meadow put back), onEnd(result) (the fight is over, and its after has
 * played: show the result).
 */
export function createBossFight(deps) {
  const { kings, mahoraga, walker, world, player, why, reset } = deps;
  let id = null, phase = 'idle', t = 0, clock = 0, afterFor = 0, result = null, ritualOf = null;
  let tally = null;
  const offs = [];
  // the limits: when each resting spell is ready again, the charges left, and until when an opening lasts
  // (on the limits' own clock, `lim`: the fight's, but standing still while the player's own time stop holds the world, so
  // that The World is never a way to wait out a spell's rest or to stretch an opening)
  const cools = {}, charges = {}; let openUntil = -1, opened = 0, lim = 0;
  const limitOf = (key) => BOSSES[id]?.limits?.[key] ?? null;
  const open = () => { openUntil = lim + OPENING; opened++; };
  const rail = createRail(() => clock, 1);
  function spent(key) { const L = limitOf(key); if (!L) return; if (L.cool) cools[key] = lim + L.cool; if (L.charges) charges[key] = Math.max(0, (charges[key] ?? L.charges) - 1); }
  // (a spell already under way: pressing it again ends, continues or lets it go, and that is never refused. The World's
  // second press, Unlimited Void let fall, the Shrine's choice, the Cleave's drag, what is held or led)
  function active(key) {
    const { time, cleave, shrine, domain, twister, hole, blast, purple } = deps;
    switch (key) {
      case 'time': return Boolean(time?.stopped) || (time?.phase ?? 'idle') !== 'idle';
      case 'cleave': return (cleave?.phase ?? 'idle') !== 'idle';
      case 'shrine': return (shrine?.phase ?? 'idle') !== 'idle';
      case 'domain': return (domain?.phase ?? 'idle') !== 'idle';
      case 'tornado': return (twister?.phase ?? 'idle') !== 'idle';
      case 'singularity': return (hole?.phase ?? 'idle') !== 'idle';
      case 'explosion': return blast?.phase === 'gather';
      case 'purple': return purple?.phase === 'form';
      default: return false;
    }
  }
  const fresh = () => ({ hits: 0, damage: 0, byMove: {}, perfect: 0, slips: 0, counters: 0, breaks: 0, verdictBroken: 0, thermal: 0, deflects: 0, cuts: 0, jams: 0, adaptations: 0, casts: {} });
  // what happened, as it happens: from the why log (what struck them, and what they slipped) and the feel bus
  offs.push(why.listen((e) => {
    if (!tally || phase !== 'fight') return;
    if (e.type === 'hit') { tally.hits++; tally.damage += e.amount; const m = e.move || e.by; tally.byMove[m] = (tally.byMove[m] ?? 0) + 1; }
    else if (e.type === 'met' && e.result === 'perfectDodge') tally.perfect++;
    else if (e.type === 'met' || e.type === 'slip') tally.slips++;
  }));
  const on = (name, fn) => { offs.push(feelBus.on(name, (d) => { if (tally && phase === 'fight') fn(d); })); };
  on('counter', () => tally.counters++);
  on('break', () => { tally.breaks++; open(); });
  on('thermalShock', () => { tally.thermal++; open(); });
  on('deflect', () => tally.deflects++);
  on('verdict', (d) => { if (d?.name === 'broken') { tally.verdictBroken++; open(); } });
  // (the spells, by what each does as it is cast: a rising edge of its own state)
  const was = {};
  const edge = (key, now) => { const r = now && !was[key]; was[key] = now; return r; };
  function castWatch() {
    const { spells, time, cleave, atomic, domain, shrine, twister } = deps;
    if (!spells) return;
    const sel = SPELLS[spells.selected]?.key, add = (k, n = 1, spend = true) => { if (k) { tally.casts[k] = (tally.casts[k] ?? 0) + n; if (spend) spent(k); } };
    const threw = spells.threw - (was.threw ?? spells.threw); was.threw = spells.threw;
    if (threw > 0) add(sel, threw);
    if (edge('pour', Boolean(spells.cast?.pour))) add(sel);
    if (edge('twister', twister && twister.phase !== 'idle' && twister.phase !== 'lift')) add('tornado');
    // (The World: counted as time stops; its rest begins as time moves again, however long it was held)
    if (edge('time', Boolean(time?.stopped) && (sel === 'time' || was.time))) add('time', 1, false);
    if (was.timeWas && !time?.stopped) spent('time');
    was.timeWas = Boolean(time?.stopped) && Boolean(was.time);
    if (edge('cleave', cleave?.phase === 'strike')) add('cleave');
    if (edge('atomic', atomic?.phase === 'boom')) add('atomic');
    if (edge('domain', Boolean(domain?.isOpen))) add('domain');
    if (edge('shrine', shrine?.phase === 'live')) add('shrine');
  }
  const king = () => kings?.first ?? null, wild = () => mahoraga?.wild ?? null;
  /** The meadow put back and whoever plays set at the start, facing the way in. */
  function arena() {
    reset();
    kings?.clear?.(); mahoraga?.clear?.();
    // (and on the ground: flying, as in the sandbox, is not done in a boss fight; `place` sets them down)
    if (walker.flying) walker.fly(false);
    const s = world.start; walker.place(s.x, s.z, s.yaw);
    if ('pitch' in walker) walker.pitch = 0.05;
    walker.vel?.set?.(0, 0, 0);
  }
  function end(won) {
    const B = BOSSES[id], T = tally;
    const top = Object.entries(T.byMove).sort((a, b) => b[1] - a[1])[0] ?? null;
    if (id === 'mahoraga') { const W = wild(); T.adaptations = Math.max(T.adaptations, W?.adapt?.turns ?? 0); T.jams = W?.jolts ?? T.jams; }
    const r = { v: 2, boss: id, name: B.name, won, time: clock, held: rail.held, opened, hits: T.hits, damage: Math.round(T.damage), most: top ? { move: top[0], name: moveName(top[0]), n: top[1] } : null, perfect: T.perfect, slips: T.slips, counters: T.counters, breaks: T.breaks, verdictBroken: T.verdictBroken, thermal: T.thermal, deflects: T.deflects, cuts: T.cuts, jams: T.jams, adaptations: T.adaptations, casts: { ...T.casts }, loadout: B.loadout.slice() };
    Object.assign(r, gradeOf(r));
    result = r; phase = 'after'; t = 0;
    // (the King's fall and its line, or his Felled; the General's fall: each plays out before the result is shown)
    afterFor = won ? (id === 'orvane' ? 6.5 : 5.6) : 3.2;
    why.note(`boss mode: ${won ? 'won' : 'lost'} against ${B.name} in ${clock.toFixed(1)} s`, won ? 'good' : 'warn');
  }
  const api = {
    get id() { return id; }, get phase() { return phase; }, get clock() { return clock; }, get result() { return result; }, get tally() { return tally; },
    /** A fight is going (being called, or fought): Resume and Retry mean something. */
    get live() { return phase === 'wait' || phase === 'arrive' || phase === 'fight' || phase === 'after'; },
    /** Begins a fight against `which` from the start, the meadow fresh. */
    enter(which) {
      if (!BOSSES[which]) return false;
      if (id === 'mahoraga' && ritualOf !== null && mahoraga) mahoraga.ritual = ritualOf;
      id = which; arena(); tally = fresh(); clock = 0; t = 0; result = null;
      for (const k of Object.keys(was)) delete was[k];
      for (const k of Object.keys(cools)) delete cools[k];
      for (const k of Object.keys(charges)) delete charges[k];
      openUntil = -1; opened = 0; lim = 0; rail.clear(); rail.takes = RAIL.TAKES[which] ?? 1;
      // (the guard on what reaches him, while this fight is fought: king.js and mahoraga.js `takes`)
      const guard = (a, life, LIFE) => (phase === 'fight' ? rail(a, life, LIFE) : a);
      if (king()) king().limit = which === 'orvane' ? guard : null;
      if (wild()) { wild().limit = which === 'mahoraga' ? guard : null; wild().healK = which === 'mahoraga' ? RAIL.TURN_HEAL : 1; }
      why.clear();
      if (which === 'mahoraga' && mahoraga) ritualOf = mahoraga.ritual;
      phase = 'wait';
      return true;
    },
    /** Leaves the fight: everything of it gone. */
    leave() {
      if (id === 'mahoraga' && ritualOf !== null && mahoraga) { mahoraga.ritual = ritualOf; ritualOf = null; }
      if (phase !== 'idle') arena();
      phase = 'idle'; tally = null;
      if (king()) king().limit = null;
      if (wild()) { wild().limit = null; wild().healK = 1; }
    },
    /** What stands in the way of casting `key` now: { ok, why: '' | 'cool' | 'spent' | 'opening', left, of, charges }. */
    status(key) {
      const L = limitOf(key);
      if (!L) return { ok: true, why: '' };
      const left = L.charges ? (charges[key] ?? L.charges) : null;
      if (phase !== 'fight') return { ok: true, why: '', charges: left };
      if (L.charges && left <= 0) return { ok: false, why: 'spent', charges: 0 };
      if (L.cool && (cools[key] ?? -1) > lim) return { ok: false, why: 'cool', left: cools[key] - lim, of: L.cool, charges: left };
      if (L.opening && openUntil < lim) return { ok: false, why: 'opening', charges: left };
      return { ok: true, why: '', charges: left, open: L.opening ? openUntil - lim : 0 };
    },
    /** Asked as the cast button goes down, and quietly while it is held (spells.js `gate`): may it be started? Never
     * refused: going on with, or ending, one already under way. Refused aloud, they are told why. */
    allows(key, quiet = false) { if (active(key)) return true; const st = api.status(key); if (!st.ok && !quiet) deps.refused?.(key, st); return st.ok; },
    /** Until when the opening earned lasts (s from now, on the limits' clock; 0 or less: none). */
    get opening() { return openUntil - lim; },
    get rail() { return rail; },
    /** (for the checks: an opening, as a break or a jam gives one) */
    test: { open: () => open() },
    update(dt, realDt) {
      if (phase === 'idle' || phase === 'done') return;
      t += realDt;
      if (phase === 'wait') {
        // (called as soon as he can be: the authored body may still be on its way)
        if (id === 'orvane') { if (kings?.ready && kings.phase === 'idle') { const f = walker.feet; kings.summon(f, walker.yaw); phase = 'arrive'; t = 0; } }
        else { const W = wild(); if (W?.ready && W.phase === 'idle') { W.hold(true, dt, realDt, walker.feet, walker.yaw, null); if (W.phase === 'ritual') { phase = 'arrive'; t = 0; } } }
        return;
      }
      if (phase === 'arrive') {
        if (id === 'orvane') { if (king()?.phase === 'fight') { phase = 'fight'; t = 0; } else if (king()?.phase === 'idle' && t > 1) phase = 'wait'; }
        else {
          const W = wild();
          // (the words, held to the end: the exorcism ritual, said by whoever plays; then he comes up out of the shadow)
          if (W.phase === 'ritual') W.hold(true, dt, realDt, walker.feet, walker.yaw, null);
          else if (W.phase === 'fight') { phase = 'fight'; t = 0; }
          else if (W.phase === 'idle' || W.phase === 'fizzle') phase = 'wait';
        }
        return;
      }
      if (phase === 'fight') {
        clock += realDt;
        if (!deps.time?.stopped) lim += realDt;
        castWatch();
        if (id === 'orvane') {
          const K = king();
          if (K?.court) openUntil = Math.max(openUntil, lim + 0.5);
          if (K?.seq === 'defeat') return end(true);
          if (player.felled) return end(false);
          if (K && (K.phase === 'leave' || K.phase === 'gone' || K.phase === 'idle')) return end(false);
        } else {
          const W = wild();
          if (W.cut?.on && !was.sundered) { tally.cuts++; open(); }
          if ((W.jolts ?? 0) > (was.jolts ?? 0)) open();
          was.jolts = W.jolts ?? 0;
          was.sundered = Boolean(W.cut?.on);
          tally.adaptations = Math.max(tally.adaptations, W.adapt?.turns ?? 0);
          if (W.phase === 'fall') return end(true);
          if (player.felled || W.phase === 'depart' || W.phase === 'idle') return end(false);
        }
        return;
      }
      if (phase === 'after' && t >= afterFor) { phase = 'done'; deps.onEnd?.(result); }
    },
    /** (for the checks) the fight's end, at once: as if he fell, or they did */
    finish(won) { if (phase === 'fight') end(Boolean(won)); },
    dispose() { for (const off of offs) off?.(); },
  };
  return api;
}
