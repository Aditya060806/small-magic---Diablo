// The Divine General's mind, tried alone (no page): that he is still when he should be, begins nothing that would not
// land, does nothing about what he has not been shown, and is never kept in one state for good.
//   node tools/mahoraga-mind-test.mjs
import assert from 'node:assert/strict';
import { createMind, createSenses, MOVES, BURST, NEAR, CHAIN } from '../src/mahoraga-mind.js';
import { createAdaptation, PHENOMENA } from '../src/adaptation.js';

const seeded = (n) => () => { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; };
const LENGTH = { swing: 1.5, chop: 1.9, punch: 1.15, stomp: 1.3, grab: 2.2, throw: 2.3, worldcut: 2.4, guard: 1.25, dodge: 0.75, burst: 0.9, leap: 2 };
/** Plays so many seconds of it: `each` sets what is sensed; he walks and bursts toward it, and does nothing else. */
function play(seconds, seed, each, o = {}) {
  const mind = createMind({ random: seeded(seed) }), s = createSenses(), log = [], dt = 1 / 60;
  let act = null, dist = o.dist ?? 12, states = {};
  mind.clear();
  for (let t = 0; t < seconds; t += dt) {
    Object.assign(s, { any: true, player: true, dist, tx: 0, tz: dist, vx: 0, vz: 0, face: 0, busy: Boolean(act) });
    each?.(s, t, mind, act);
    if (o.still === undefined) dist = s.dist;
    let order = mind.update(dt, s);
    if (order && act) assert.fail('an order while he is busy');
    if (order) { log.push({ t, move: order.move, dist: s.dist, second: order.second, state: mind.state }); act = { kind: order.move, t: 0, after: log.length > 1 && log[log.length - 2].move === 'burst' }; mind.began(order.move); }
    if (act) {
      act.t += dt;
      if (act.kind === 'burst' && act.t > BURST.coil) dist = Math.max(NEAR, dist - 22 * dt);
      if (act.t >= LENGTH[act.kind]) { const a = act; act = null; log.push({ t, end: a.kind }); const n = mind.ended(a.kind, Boolean(o.hits), s, a.after); if (n) { log.push({ t, move: n.move, dist: s.dist, second: true }); act = { kind: n.move, t: 0 }; mind.began(n.move); } }
    } else if (mind.walks) dist = Math.max(NEAR, dist - 2.6 * dt);
    states[mind.state] = (states[mind.state] ?? 0) + dt;
  }
  return { log, states, moves: log.filter((l) => l.move), dist };
}
let n = 0;
const ok = (what, f) => { f(); n++; console.log(`ok   ${what}`); };

ok('he strikes what is before him, and is still at least half a second after', () => {
  for (let seed = 1; seed < 20; seed++) {
    const { log, moves } = play(40, seed, null, { dist: 4 });
    assert.ok(moves.length > 6, `only ${moves.length} in 40 s`);
    for (let i = 1; i < log.length; i++) if (log[i].move && log[i - 1].end && !log[i].second && log[i - 1].end !== 'burst') assert.ok(log[i].t - log[i - 1].t > 0.45, `${log[i - 1].end} then ${log[i].move} after ${(log[i].t - log[i - 1].t).toFixed(2)}`);
  }
});
ok('nothing is begun that would not reach', () => {
  for (let seed = 1; seed < 20; seed++) for (const l of play(60, seed, (s, t) => { s.vz = 3 * Math.sin(t); s.tz = s.dist; }).moves) if (MOVES[l.move]) assert.ok(l.dist <= MOVES[l.move].reach + 1.5, `${l.move} at ${l.dist}`);
});
ok('never two bursts without being planted between, nor sooner than it may be', () => {
  for (let seed = 1; seed < 20; seed++) {
    const b = play(60, seed, (s) => { s.dist = s.tz = 12; s.casting = true; }, {}).moves.filter((l) => l.move === 'burst');
    assert.ok(b.length >= 3);
    for (let i = 1; i < b.length; i++) assert.ok(b[i].t - b[i - 1].t >= BURST.every, `${b[i].t - b[i - 1].t}`);
  }
});
ok('without his forearm, nothing of his left hand', () => {
  for (let seed = 1; seed < 20; seed++) for (const l of play(60, seed, (s) => { s.armOff = true; }, { dist: 4 }).moves) assert.ok(!MOVES[l.move]?.left, l.move);
});
ok('what he has not been shown he does nothing about; what he has, he does', () => {
  const bolt = () => ({});
  const run = (level) => { let cur = bolt(); return play(60, 7, (s, t) => { if (t % 2 < 0.02) cur = bolt(); s.threat = cur; s.threatIn = 0.4; s.threatLevel = level; s.dist = s.tz = 14; s.face = 2; }).moves.filter((l) => l.move === 'guard' || l.move === 'dodge'); };
  assert.equal(run(0).length, 0);
  assert.ok(run(1).length > 3);
  assert.ok(run(3).filter((l) => l.move === 'guard').length > 5);
  assert.equal(run(4).length, 0);
});
ok('he stands for the wheel, and at most a quarter of the time when it turns over and over', () => {
  const one = play(1.15, 3, (s, t, m) => { if (t === 0) m.mend(false); }, { dist: 4 });
  assert.equal(one.moves.length, 0);
  let next = 0; const many = play(60, 3, (s, t, m) => { if (t >= next) { next += 1.35; m.mend(false); } }, { dist: 4 });
  assert.ok((many.states.mend ?? 0) < 60 * 0.26, `${many.states.mend}`); assert.ok(many.moves.length > 5, `${many.moves.length}`);
});
ok('after he is mended, and after a spell he has learned, they answer for it', () => {
  const a = play(4, 5, (s, t, m) => { if (t === 0) m.punish('fire'); s.dist = s.tz = 10; });
  assert.ok(a.moves.some((l) => l.move === 'burst'), JSON.stringify(a.moves));
});
ok('out of a burst the blade comes at once at one who backs away', () => {
  const r = play(20, 5, (s) => { if (s.dist > 5) s.casting = true; s.fleeing = true; s.vz = 4; });
  const i = r.moves.findIndex((l) => l.move === 'burst');
  assert.ok(i >= 0 && r.moves[i + 1]?.move === 'swing', JSON.stringify(r.moves.slice(0, 4)));
  assert.ok(r.moves[i + 1].t - r.moves[i].t < 1.1);
});
ok('spells he has learned, thrown over and over, do not keep him from standing still', () => {
  const r = play(60, 5, (s, t, m) => { if (t % 0.6 < 0.02) m.punish('fire'); }, { dist: 4 });
  assert.ok((r.states.read ?? 0) > 5, JSON.stringify(r.states));
});
ok('the world is cut only for the Cleave, learned to the end', () => {
  for (const [kind, slash, want] of [['fire', 4, 0], ['slash', 3, 0], ['slash', 4, 1]]) assert.equal(play(19, 5, (s, t, m) => { s.slash = slash; s.dist = s.tz = 16; if (t < 12) m.punish(kind); }).moves.filter((l) => l.move === 'worldcut').length, want, `${kind} ${slash}`);
});
ok('kept off, he closes; far, he leaps; overhead, he leaps or throws', () => {
  assert.ok(play(20, 9, (s) => { s.dist = s.tz = 11; s.fleeing = true; }).moves.some((l) => l.move === 'burst'));
  assert.ok(play(20, 9, (s) => { s.dist = s.tz = 30; s.fleeing = true; }).moves.some((l) => l.move === 'leap'));
  assert.ok(play(20, 9, (s) => { s.dist = s.tz = 10; s.up = 9; }).moves.some((l) => l.move === 'leap'));
  assert.ok(play(30, 9, (s) => { s.dist = s.tz = 10; s.up = 25; }).moves.some((l) => l.move === 'throw'));
});
ok('every state is left again', () => {
  for (let seed = 1; seed < 10; seed++) { const r = play(60, seed, (s, t, m) => { s.dist = s.tz = 8 + 7 * Math.sin(t * 0.4); if (Math.abs(t % 9) < 0.01) m.mend(false); }); for (const [k, v] of Object.entries(r.states)) assert.ok(v < 45, `${k} ${v}`); assert.ok(r.moves.length > 8); }
});
ok('a thing shown again while it is taken apart is had sooner, and never in under 0.9 s; alone, never all the way', () => {
  const time = (again) => { const a = createAdaptation(); a.expose('fire', 200, 1500); let t = 0; for (; a.level('fire') < 1 && t < 9; t += 0.05) { if (again) a.expose('fire', 60, 0); a.update(0.05); } return t; };
  const slow = time(false), fast = time(true);
  assert.ok(fast < slow && fast >= 0.89, `${fast} ${slow}`);
  const b = createAdaptation(); b.expose('cold', 10, 10); for (let i = 0; i < 4000; i++) b.update(0.05); assert.equal(b.level('cold'), 0); assert.ok(b.known[0].toward > 0.35 && b.known[0].toward <= 0.6, `${b.known[0].toward}`);
});
ok('different things one after another make a chain, soon after one another; the same over and over is counted apart; clear forgets it', () => {
  const m = createMind({ random: seeded(3) });
  m.clear();
  m.saw('fire'); assert.equal(m.chain, 0, 'one thing is no chain');
  m.tick(1); m.saw('void'); assert.equal(m.chain, 1);
  m.tick(1); m.saw('blast'); assert.equal(m.chain, 2);
  m.tick(1); m.saw('cold'); m.tick(1); m.saw('wind'); m.tick(0.5); m.saw('slash'); assert.equal(m.chain, 4, 'counted to four at most');
  m.tick(1); m.saw('slash'); assert.equal(m.repeat, 1); assert.equal(m.chain, 3, 'the same again takes from the chain');
  m.tick(1); m.saw('slash'); m.tick(1); m.saw('slash'); m.tick(1); m.saw('slash'); assert.equal(m.repeat, 3, 'counted to three at most');
  m.tick(CHAIN + 0.1); assert.equal(m.chain, 0, 'gone cold'); assert.equal(m.repeat, 0);
  m.saw('fire'); assert.equal(m.chain, 0, 'too long after the last: a new beginning');
  m.tick(1); m.saw('void'); assert.equal(m.chain, 1);
  m.clear(); assert.equal(m.chain, 0); assert.equal(m.repeat, 0); assert.deepEqual(m.recent, ['', '']);
  m.saw('fire'); m.tick(0.5); m.saw('fire'); assert.equal(m.repeat, 1);
});
ok('the Shrine is learned slower than anything else, step by step', () => {
  assert.ok(PHENOMENA.shrine?.name, 'the Shrine is a phenomenon');
  const a = createAdaptation();
  assert.equal(a.need('shrine'), 800); assert.equal(a.need('fire'), 140);
  a.expose('shrine', 799, 0); for (let i = 0; i < 20; i++) a.update(0.05); assert.equal(a.analysing, null, 'not enough shown');
  a.expose('shrine', 2, 100); a.update(0.05); assert.equal(a.analysing?.kind, 'shrine');
  for (let i = 0; i < 200 && a.level('shrine') < 1; i++) a.update(0.05);
  assert.equal(a.level('shrine'), 1); assert.equal(a.need('shrine'), 1800);
  assert.equal(a.resist('shrine'), 0.5);
});
ok('a heavy blow of something else knocks the wheel back; past nothing, it loses it and takes it up first again; not for the same thing, nor twice at once', () => {
  const a = createAdaptation();
  a.expose('fire', 200, 1900); a.update(0.05);
  assert.equal(a.analysing?.kind, 'fire');
  for (let i = 0; i < 40; i++) a.update(0.05);
  const k0 = a.analysing.k;
  assert.equal(a.interrupt('fire', 0.5), null, 'the same thing is only more of it');
  const j = a.interrupt('void', 0.2);
  assert.ok(j && j.kind === 'fire' && !j.lost && j.k < k0 && Math.abs(j.was - k0) < 1e-9, JSON.stringify(j));
  assert.ok(a.analysing.k < k0, 'knocked back');
  assert.ok(a.jolted); assert.equal(a.interrupt('blast', 0.9), null, 'not again so soon');
  for (let i = 0; i < 26; i++) a.update(0.05);
  assert.ok(!a.jolted);
  a.expose('cold', 200, 0);
  const lost = a.interrupt('void', 1);
  assert.ok(lost?.lost && lost.kind === 'fire', JSON.stringify(lost));
  assert.equal(a.analysing, null);
  for (let i = 0; i < 30 && !a.analysing; i++) a.update(0.05);
  assert.equal(a.analysing?.kind, 'fire', 'taken up again first, before what waited behind it');
  assert.equal(a.interrupt('void', 0), null);
  a.clear(); assert.ok(!a.jolted); assert.equal(a.analysing, null);
  assert.equal(createAdaptation().interrupt('void', 0.5), null, 'nothing taken apart: nothing to knock back');
});
ok('by what is built, kept off, he tears it out and throws it; in the open, not so soon', () => {
  const throws = (arsenal) => play(20, 4, (s) => { s.dist = s.tz = 14; s.arsenal = arsenal; }).moves.filter((l) => l.move === 'throw').length;
  assert.ok(throws(true) >= 2, `${throws(true)}`); assert.equal(throws(false), 0);
});
console.log(`${n} passed`);
