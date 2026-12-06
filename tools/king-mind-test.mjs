// Orvane's mind, tried alone (no page): what he notices and when, what he does about it, and what he never does.
//   node tools/king-mind-test.mjs
import assert from 'node:assert/strict';
import { createMind, REACT, MELEE } from '../src/king-mind.js';
import { PHENOMENA } from '../src/adaptation.js';

const seeded = (n) => () => { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; };
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log(`ok   ${name}`); };

const self = (o = {}) => ({ pos: { x: 0, y: 0, z: 0 }, life: 1, ce: 100, strain: 0, hands: 2, legs: 1, burnt: 0, mend: 1, overload: false, airborne: false, free: true, cancelable: false, domainUp: false, domainR: 48, domainFor: 0, ampUp: false, wardUp: false, resetUsed: false, canAmp: true, canWard: true, canDomain: true, canRift: true, runSpeed: 8.5, dashSpeed: 19, ...o });
const foe = (o = {}) => ({ id: 1, kind: 'player', pos: { x: 0, y: 0, z: o.dist ?? 12 }, vel: { x: 0, z: 0 }, dist: 12, height: 1.8, alive: true, felled: false, guarding: false, airborne: false, casting: null, adapt: null, crowd: 0, nearStructure: null, inHamlet: false, ...o });
/** Runs the mind `secs` s, the view made fresh each frame by `view(t)`; what it decides, with when. */
function run(secs, view, { seed = 1, mood = 0, each = null, free = false } = {}) {
  const m = createMind({ random: seeded(seed) }), out = [];
  if (mood) m.interest(mood);
  let busy = 0;
  for (let t = 0; t < secs; t += 1 / 60) {
    const v = view(t, m); v.now = t;
    v.self.free = free || busy <= 0; busy -= 1 / 60;
    m.observe(v, 1 / 60);
    const o = m.decide(v, 1 / 60);
    if (o) { out.push({ t, ...o }); busy = o.move === 'stalk' || o.move === 'idle' ? 0.5 : 0.8; each?.(o, m); }
  }
  return { out, mind: m };
}
const moves = (out) => out.map((x) => x.move);

test('his phenomena are there to be learned', () => { for (const k of ['rend', 'sunder', 'rift', 'court', 'fire', 'shrine']) assert.ok(PHENOMENA[k], k); });

test('the opening: a word and a gesture, and then he fights at once: no long stretch of nothing', () => {
  const { out, mind } = run(8, () => ({ self: self(), foes: [foe({ dist: 12 })], hazards: [] }));
  assert.equal(out[0].move, 'taunt'); assert.equal(out[0].line, 'wager');
  const first = out.find((o) => !['taunt', 'stalk', 'idle', 'observe'].includes(o.move));
  assert.ok(first && first.t < 2.5, `first real move at ${first?.t?.toFixed(2)} (${moves(out).slice(0, 6).join(',')})`);
  assert.ok(!moves(out).some((m) => ['domain', 'rift', 'courtesy', 'blades', 'sigils', 'plunge'].includes(m)), moves(out).join(','));
  assert.ok(mind.output >= 0.7, `output ${mind.output}`);
});

test('landing a blow on him ends the wager and raises his interest', () => {
  const { mind } = run(4, () => ({ self: self(), foes: [foe()], hazards: [] }), { each: () => {} });
  const before = mind.respect; mind.hurt({ from: 1, k: 0.05, kind: 'fire', big: false });
  assert.ok(!mind.wager && mind.respect > before);
});

test(`what comes at him is not answered before his reaction time (${REACT} s), and is soon after`, () => {
  const lance = (t) => (t > 3 ? [{ id: 'lance1', kind: 'lance', pos: { x: 0, y: 1, z: 12 }, dir: { x: 0, z: -1 }, eta: 0.6, technique: true, power: 0.4, from: 1 }] : []);
  const { out } = run(4, (t) => ({ self: self(), foes: [foe()], hazards: lance(t) }), { mood: 0.6, free: true });
  const ev = out.find((o) => o.move === 'evade' || o.move === 'veil');
  assert.ok(ev, moves(out).join(','));
  assert.ok(ev.t - 3 >= REACT - 1e-6 && ev.t - 3 < REACT + 0.35, `answered after ${(ev.t - 3).toFixed(3)} s`);
  if (ev.move === 'evade') assert.ok(Math.abs(ev.dir.z) < 0.2, 'across the line of it, not along it');
});

test('something new, he stops to look at (an opening), once', () => {
  const { out } = run(8, (t) => ({ self: self(), foes: [foe({ casting: t > 1 && t < 3 ? { key: 'purple', k: 0.5 } : null })], hazards: [] }), { mood: 0.4 });
  assert.equal(moves(out).filter((m) => m === 'observe').length, 1, moves(out).join(','));
});

test('Sunder only near: from afar he never Sunders', () => {
  const { out } = run(60, () => ({ self: self(), foes: [foe({ dist: 30, pos: { x: 0, y: 0, z: 30 } })], hazards: [] }), { mood: 0.7 });
  assert.ok(!moves(out).includes('sunder'), moves(out).join(','));
  assert.ok(moves(out).includes('rend'), 'he cuts from afar');
});

test('no domain without two hands, burnt out or with his brain hurt; no Rift without both hands', () => {
  for (const s of [self({ hands: 1, canDomain: false, canRift: false }), self({ burnt: 5, canDomain: false, canRift: false })]) {
    const { out } = run(60, () => ({ self: s, foes: [foe({ dist: 15 })], hazards: [] }), { mood: 0.95 });
    assert.ok(!moves(out).some((m) => m === 'domain' || m === 'rift' || m === 'warn'), moves(out).join(','));
  }
  const { out } = run(60, () => ({ self: self({ hands: 1, canRift: false }), foes: [foe({ dist: 15 })], hazards: [] }), { mood: 0.95 });
  assert.ok(!moves(out).some((m) => m === 'rift' || m === 'warn'));
});

test('the Pyre outside his Court only on one foe alone, opened by both his edges', () => {
  let landed = false;
  const view = () => ({ self: self(), foes: [foe({ dist: 20, pos: { x: 0, y: 0, z: 20 } })], hazards: [] });
  const a = run(50, view, { mood: 0.8 });
  assert.ok(!moves(a.out).includes('pyre'), 'unprepared: never');
  const b = run(50, view, { mood: 0.8, each: (o, m) => { if (!landed) { m.landed({ id: 1, kind: 'rend' }); m.landed({ id: 1, kind: 'sunder' }); landed = true; } } });
  assert.ok(moves(b.out).includes('pyre'), moves(b.out).join(','));
  landed = false;
  const c = run(50, () => ({ self: self(), foes: [foe({ dist: 20, crowd: 1 }), foe({ id: 2, dist: 22, crowd: 1 })], hazards: [] }), { mood: 0.8, each: (o, m) => { m.landed({ id: 1, kind: 'rend' }); m.landed({ id: 1, kind: 'sunder' }); } });
  assert.ok(!c.out.some((o) => o.move === 'pyre' && !o.inDomain), 'not on one of several');
});

test('the wheel: what it is taking apart he stops giving it, and knocks it back with something else', () => {
  const g = (k) => foe({ id: 9, kind: 'general', dist: 7, pos: { x: 0, y: 0, z: 7 }, height: 5.9, adapt: { analysing: 'rend', k, turns: 1 } });
  const { out } = run(30, () => ({ self: self(), foes: [g(0.4)], hazards: [] }), { mood: 0.7, seed: 4 });
  const strikes = out.filter((o) => ['rend', 'sunder', 'combo', 'great'].includes(o.move));
  assert.ok(strikes.filter((o) => o.move === 'rend').length <= strikes.length * 0.25, moves(out).join(','));
  assert.ok(out.some((o) => o.counter), 'he knocks the wheel back');
});

test('Nova Within gathering: near its caster he goes for them; far, he gets out; caught, he braces', () => {
  const nova = (d, eta) => ({ id: 'n1', kind: 'nova', pos: { x: 0, y: 0, z: d }, radius: 46, eta, power: 0.9, from: 1 });
  const near = run(1, () => ({ self: self(), foes: [foe({ dist: 6, pos: { x: 0, y: 0, z: 6 } })], hazards: [nova(6, 2)] }), { mood: 0.5 });
  assert.equal(near.out.find((o) => o.move !== 'taunt' && o.move !== 'stalk')?.move, 'rush');
  const far = run(1, () => ({ self: self(), foes: [foe({ dist: 44, pos: { x: 0, y: 0, z: 44 } })], hazards: [nova(44, 1.2)] }), { mood: 0.5 });
  assert.equal(far.out.find((o) => o.move !== 'taunt' && o.move !== 'stalk')?.move, 'escape');
  const shock = run(1, () => ({ self: self(), foes: [foe({ dist: 30 })], hazards: [{ id: 's1', kind: 'shock', pos: { x: 0, y: 0, z: 30 }, radius: 95, eta: 0.2, technique: true, power: 1, from: 1 }] }), { mood: 0.5 });
  assert.equal(shock.out.find((o) => o.move !== 'taunt')?.move, 'veil');
});

test('Unlimited Void made over him: his Court if it can be up in time; else the caster struck mid-sign, or out of it; never a ward', () => {
  const dom = { id: 'd1', kind: 'domain', pos: { x: 0, y: 0, z: 5 }, radius: 34, eta: 0.9, power: 1, from: 1 };
  const a = run(1.2, () => ({ self: self(), foes: [foe({ dist: 5 })], hazards: [dom] }), { mood: 0.6 });
  assert.ok(a.out.some((o) => o.move === 'domain' && o.answer), moves(a.out).join(','));
  const b = run(1.2, () => ({ self: self({ canDomain: false }), foes: [foe({ dist: 5 })], hazards: [dom] }), { mood: 0.6 });
  assert.ok(b.out.some((o) => o.move === 'blink' || o.move === 'escape'), moves(b.out).join(','));
  const c = run(1.2, () => ({ self: self(), foes: [foe({ dist: 5 })], hazards: [{ ...dom, eta: 0.3 }] }), { mood: 0.6 });
  assert.ok(!c.out.some((o) => o.move === 'ward'), 'no ward against Unlimited Void');
});

test('serious, close: he varies what he does; nothing is more than half of it', () => {
  const { out } = run(90, (t) => ({ self: self(), foes: [foe({ dist: 2 + 8 * Math.abs(Math.sin(t * 0.4)), pos: { x: 0, y: 0, z: 5 } })], hazards: [] }), { mood: 0.9, seed: 7 });
  const act = moves(out).filter((m) => !['stalk', 'idle'].includes(m)), n = {};
  for (const m of act) n[m] = (n[m] ?? 0) + 1;
  assert.ok(Object.keys(n).length >= 4, JSON.stringify(n));
  for (const [m, c] of Object.entries(n)) assert.ok(c <= act.length * 0.5, `${m} ${c} of ${act.length}`);
});

test('he heals when he can afford it, not under pressure', () => {
  const close = run(30, () => ({ self: self({ life: 0.4 }), foes: [foe({ dist: 3, casting: { key: 'fire', k: 0.6 } })], hazards: [] }), { mood: 0.8 });
  const far = run(30, () => ({ self: self({ life: 0.4 }), foes: [foe({ dist: 40, pos: { x: 0, y: 0, z: 40 } })], hazards: [] }), { mood: 0.8 });
  const n = (o) => moves(o.out).filter((m) => m === 'heal').length;
  assert.ok(n(far) > n(close), `far ${n(far)}, close ${n(close)}`);
});

test('in reach of a blow he uses his body; not only his technique', () => {
  const { out } = run(40, () => ({ self: self(), foes: [foe({ dist: MELEE - 0.5, pos: { x: 0, y: 0, z: 2.9 } })], hazards: [] }), { mood: 0.7 });
  assert.ok(moves(out).filter((m) => m === 'combo').length >= 5, moves(out).join(','));
});

test('a fire bolt coming at him: he bats it aside, often, once he has seen it', () => {
  let n = 0, k = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const bolt = (t) => (t > 1 && t < 1.5 ? [{ id: `bolt${seed}`, kind: 'bolt', ref: {}, pos: { x: 0, y: 1, z: 6 }, dir: { x: 0, z: -1 }, eta: 0.45, power: 0.12, from: 1, technique: true }] : []);
    const { out } = run(2, (t) => ({ self: self(), foes: [foe({ dist: 12 })], hazards: bolt(t) }), { mood: 0.8, seed, free: true });
    n++; if (out.some((o) => o.move === 'deflect')) k++;
  }
  assert.ok(k >= 6 && k <= 27, `${k} of ${n}`);
});

test('his newer craft waits for his later ways of fighting: none of it in the first, all of it by the last', () => {
  const view = (t) => ({ self: self({ phase: 1 }), foes: [foe({ dist: 8 + 10 * Math.abs(Math.sin(t * 0.3)), pos: { x: 0, y: 0, z: 10 } })], hazards: [] });
  const a = run(60, view, { mood: 0.9, seed: 3 });
  assert.ok(!moves(a.out).some((m) => ['blades', 'sigils', 'plunge', 'barrage', 'wave', 'ashfall'].includes(m)), moves(a.out).join(','));
  const b = run(80, view, { mood: 0.9, seed: 3, each: (o, m) => { if (m.phase < 3) m.setPhase(3); } });
  const seen = new Set(moves(b.out));
  for (const k of ['blades', 'sigils', 'blink']) assert.ok(seen.has(k), `${k} in ${[...seen].join(',')}`);
});

test('one who slips every blow perfectly: he holds his blows back (late), and baits', () => {
  const view = () => ({ self: self(), foes: [foe({ dist: 6, pos: { x: 0, y: 0, z: 6 } })], hazards: [] });
  const { out, mind } = run(40, view, { mood: 0.9, seed: 5, each: (o, m) => { m.met('perfectDodge', 'parry'); m.met('perfectDodge', 'parry'); } });
  assert.ok(out.some((o) => o.late), moves(out).slice(-12).join(','));
  assert.ok(['bait', 'zone'].includes(mind.strategy), mind.strategy);
});

test('one who keeps to the air: he hunts them', () => {
  const { out, mind } = run(40, () => ({ self: self(), foes: [foe({ dist: 8, airborne: true, pos: { x: 0, y: 4, z: 8 } })], hazards: [] }), { mood: 0.9, seed: 2 });
  assert.equal(mind.strategy, 'hunt');
  assert.ok(moves(out).includes('talon'), moves(out).join(','));
});

test('Unlimited Void drowns what he had read of them', () => {
  const { mind } = run(10, () => ({ self: self(), foes: [foe({ dist: 6 })], hazards: [] }), { mood: 0.9, each: (o, m) => m.met('perfectDodge', 'parry') });
  const before = mind.habits(1).parry; mind.scramble();
  assert.ok(mind.habits(1).parry < before * 0.5, `${before} -> ${mind.habits(1).parry}`);
});

console.log(`\n${passed} passed`);
