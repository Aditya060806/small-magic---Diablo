import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

function castAll() {
  const L = window.lab, spells = L.spells;
  if (!L.ruin || !L.sound) throw new Error('Spell check requires destruction and audio');
  // Step the simulation quickly between rendered samples of each cast.
  const render = L.renderer.render;
  const sample = () => { L.renderer.render = render; L.step(1 / 60); L.renderer.render = () => {}; };
  L.renderer.render = () => {};
  const results = {};
  for (const key of ['gather', 'zenith', 'doom', 'gaze', 'smite', 'ward', 'constellation', 'earth', 'vermilion']) {
    L.reset();
    L.teleport(-12, 29, -20, 18);
    L.walker.pitch = 0.23;
    const spellIndex = L.keyIndex(key);
    L.book.open(spells.selected);
    L.book.show(spellIndex);
    if (L.book.at !== spellIndex) throw new Error(`Book could not show ${key}`);
    L.book.key(0);
    L.book.drop();
    spells.select(spells.bar[0]);
    L.step(1 / 30, 22);
    const start = L.walker.feet.y;
    spells.press();
    L.step(1 / 30, key === 'gather' || key === 'zenith' ? 210 : 35);
    sample();
    const spell = L[key];
    results[key] = { cast: spells.cast.key, phase: spell.phase ?? spell.left };
    if (key === 'zenith') results[key].lift = L.walker.feet.y - start;
    if (key === 'earth') {
      // Give the pillar a destination beyond its first circle.
      L.walker.yaw += 0.6;
      L.step(1 / 30, 3);
    }
    spells.release();
    if (key === 'earth' || key === 'ward') {
      let segments = 0;
      for (let i = 0; i < 35; i++) {
        L.step(1 / 30);
        if (key === 'earth') segments = Math.max(segments, ...spell.pillars.map(p => p.segs));
      }
      if (key === 'earth') results[key].segments = segments;
      else results[key].standing = spell.standing;
    }
    L.step(1 / 30, key === 'doom' ? 1500 : 240);
    sample();
    if (key === 'doom') results[key].after = spell.phase;
  }
  L.renderer.render = render;
  return results;
}

const output = execFileSync(process.execPath, ['tools/probe.mjs', '--console-errors', '--query', 'q=low&sound=60&nomusic', '--size', '480x320', '--eval', `return (${castAll})()`], { encoding: 'utf8', timeout: 240000 });
const results = JSON.parse(output.trim().split('\n').at(-1));
assert.doesNotMatch(output, /pageerror|consoleerror/);
for (const [key, result] of Object.entries(results)) {
  assert.equal(result.cast, key);
  assert.notEqual(result.phase, 'idle', key);
}
assert.ok(results.zenith.lift > 1);
assert.equal(results.doom.after, 'idle');
assert.ok(results.earth.segments > 0);
assert.ok(results.ward.standing > 0);
assert.equal(results.vermilion.phase, 10);
console.log(results);
