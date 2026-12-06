// Adaptation to any and all phenomena.
//
// What a thing that adapts has learned, and how. Every hit it survives is a phenomenon it is shown: fire, cold, a
// gust, a blast, a pull toward a point, time stopped, a cut, erasure, annihilation. It is shown each one again and
// again (`expose`); once it has seen enough of one, it takes it apart (`analysing`, for longer the more that one hurt
// it), and then it has it: the wheel turns one notch (a step, `onTurn`), that phenomenon does less to it from then on
// (`resist`), and most of whatever harm that phenomenon had done it since its last step is undone (`heals`), for adaptation is a healing
// as well as a learning. Four steps to each, and then that phenomenon does nothing to it at all.
//
// Shown a thing again while it takes it apart, it has it the sooner (though never in under `LEAST`); and for a while after
// it was last shown it, it goes on with it by itself, some of the way to the next step: but it takes being shown it again
// to come to it.
//
// How it fights, too, is changed by what it has learned (`level`): whoever uses this asks it, and acts on it.
//
// One phenomenon is taken apart at a time; the rest wait their turn. It is not tied to any one creature.

/** The phenomena there are, and how each is named where it is shown. */
export const PHENOMENA = {
  fire: { name: 'Fire' }, cold: { name: 'Frost' }, impact: { name: 'Blows' }, wind: { name: 'Wind' }, blast: { name: 'Blast' }, gravity: { name: 'Gravity' },
  time: { name: 'Stopped time' }, limitless: { name: 'Unlimited Void', steps: 5 }, slash: { name: 'The Cleave' }, void: { name: 'Erasure' }, nova: { name: 'Annihilation' },
  // the Ashen King's (king.js): his two edges, each its own phenomenon, and the Rift, which is learned as slowly as
  // what has no end to it; his Court's storm, as slowly as the Shrine's
  rend: { name: 'Rend' }, sunder: { name: 'Sunder' }, rift: { name: 'The Rift', steps: 5 }, court: { name: 'The Ashen Court', need: [800, 1800, 2600, 3400] },
  // (the Shrine's storm of cuts, which is the Cleave without end: far more of it must be shown before each step. One
  // Shrine is seldom enough for more than one turn; it takes him surviving several to come to the fourth)
  shrine: { name: 'Malevolent Shrine', need: [800, 1800, 2600, 3400] },
};
/** How much of a phenomenon still reaches it, at each step it has taken toward it. */
export const RESIST = [1, 0.5, 0.24, 0.07, 0];
export const STEPS = 4;
/** How many steps there are to a phenomenon; and how much of it still reaches whoever has taken so many. (What has no end to it takes one more than anything else: five turns of the wheel.) */
export const stepsTo = (k) => PHENOMENA[k]?.steps ?? STEPS;
const RESIST_FIVE = [1, 0.74, 0.5, 0.28, 0.1, 0], NEED_FIVE = [130, 180, 240, 290, 340];
const resistOf = (k, level) => (stepsTo(k) > STEPS ? RESIST_FIVE : RESIST)[Math.min(stepsTo(k), level)];
/** The least it takes to take a thing apart (s); how long after being shown it, it goes on by itself (s), how fast (a second), and how much of the way. */
const LEAST = 0.9, FRESH = 15, ALONE = 3, ALONE_MOST = 0.6;
/** Knocked out of what it takes apart, how long before it can be knocked out of it again (s). */
const JOLTED = 1.2;

export function createAdaptation({ need = [140, 260, 420, 600], heals = 0.75, onTurn = null, onAnalyse = null } = {}) {
  const of = {};
  const needOf = (o) => PHENOMENA[o.kind]?.need?.[o.level] ?? (stepsTo(o.kind) > STEPS ? NEED_FIVE : need)[o.level];
  const queue = [];
  let now = null, t = 0, age = 0, gap = 0, turns = 0, jolted = 0;
  const get = (k) => (of[k] ??= { kind: k, exposure: 0, level: 0, wound: 0, fresh: 0 });
  const api = {
    /** How many steps it has taken, in all (the wheel's notches). */
    get turns() { return turns; },
    /** What it is taking apart now, and how far (0 to 1); null if nothing. */
    get analysing() { return now ? { kind: now.kind, k: Math.min(1, t / now.dur) } : null; },
    /** Every phenomenon it has been shown, with how far it has come toward each, for whoever shows it. */
    get known() { return Object.values(of).filter((o) => o.exposure > 0 || o.level > 0).map((o) => ({ kind: o.kind, level: o.level, steps: stepsTo(o.kind), toward: o.level >= stepsTo(o.kind) ? 1 : Math.min(1, o.exposure / needOf(o)), analysing: now?.kind === o.kind })); },
    level(k) { return of[k]?.level ?? 0; },
    resist(k) { return resistOf(k, of[k]?.level ?? 0); },
    /** How much of a phenomenon reaches whoever has taken so many steps toward it (none, at least; all of them, at most). */
    resistAt(k, level) { return resistOf(k, Math.max(0, level)); },
    /** It was shown so much of a phenomenon (`raw`: as it came; `dealt`: what of it got through). */
    expose(k, raw, dealt = 0) {
      const o = get(k);
      if (o.level >= stepsTo(k)) return;
      if (raw > 0) o.fresh = FRESH;
      if (now?.kind === k) t += raw / 300;
      o.exposure += raw; o.wound += dealt;
      if (o.exposure >= needOf(o) && now?.kind !== k && !queue.includes(k)) queue.push(k);
    },
    /** How much of what a phenomenon takes to come to its next step (for whoever asks it). */
    need(k) { const o = of[k] ?? { kind: k, level: 0 }; return o.level >= stepsTo(k) ? Infinity : needOf(o); },
    /** Whether it was knocked out of what it takes apart a moment ago (and cannot be again yet). */
    get jolted() { return jolted > 0; },
    /**
     * A heavy blow of another phenomenon lands while it takes one apart: it is knocked back so far (`amount`, 0 to 1 of
     * the whole of it), or, if that is more than it had, loses it, and it waits at the front of what waits. Not for the
     * same phenomenon (that is only more of it), nor again until a little after the last. Says what it was knocked out
     * of ({ kind, was: how far it had come, k: how far it is now, lost }), or null.
     */
    interrupt(by, amount) {
      if (!now || now.kind === by || jolted > 0 || !(amount > 0)) return null;
      const kind = now.kind, was = Math.min(1, t / now.dur);
      t = Math.max(0, t - amount * now.dur); age = Math.min(age, t);
      jolted = JOLTED;
      if (t <= 0.02 * now.dur) { queue.unshift(kind); now = null; t = age = 0; gap = 0.6; return { kind, was, k: 0, lost: true }; }
      return { kind, was, k: Math.min(1, t / now.dur), lost: false };
    },
    /** `first`: a phenomenon to be taken apart before any other waiting, if it waits (what holds it now). */
    update(dt, first = null) {
      gap = Math.max(0, gap - dt); jolted = Math.max(0, jolted - dt);
      for (const k in of) {
        const o = of[k];
        if (o.fresh <= 0 || o.level >= stepsTo(k)) continue;
        o.fresh -= dt;
        const most = needOf(o) * ALONE_MOST;
        if (o.exposure < most) o.exposure = Math.min(most, o.exposure + ALONE * dt);
      }
      if (!now && queue.length && gap <= 0) {
        const i = first ? queue.indexOf(first) : -1, o = get(i > 0 ? queue.splice(i, 1)[0] : queue.shift());
        // (the more it hurt, the longer it takes to understand: a little under a second for a scratch, up to six for what all but killed it)
        if (o.level < stepsTo(o.kind)) { now = { kind: o.kind, dur: Math.min(6, LEAST + o.wound / 380) }; t = age = 0; onAnalyse?.(o.kind, now.dur); }
      }
      if (now) {
        t += dt; age += dt;
        if (t >= now.dur && age >= LEAST) {
          const o = get(now.kind), heal = o.wound * heals;
          o.exposure = Math.max(0, o.exposure - needOf(o)); o.level++; o.wound = 0; turns++;
          now = null; gap = 0.45;
          onTurn?.(o.kind, o.level, heal);
          if (o.level < stepsTo(o.kind) && o.exposure >= needOf(o)) queue.push(o.kind);
        }
      }
    },
    /** All of it forgotten (a new one is called up). */
    clear() { for (const k of Object.keys(of)) delete of[k]; queue.length = 0; now = null; t = age = gap = jolted = 0; turns = 0; },
  };
  return api;
}
