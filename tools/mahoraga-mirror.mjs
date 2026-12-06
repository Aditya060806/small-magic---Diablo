import assert from 'node:assert/strict';
import { openLab } from './serve-lab.mjs';

// Run the production combatants on the meadow, advancing their clocks without drawing each step.
const { page, errors, close } = await openLab('?sandbox&capture&noruin&nopad&nomusic&nosound&q=low', { size: [640, 360] });
try {
  await page.evaluate(() => window.lab.mahoraga.whenReady.then(() => true));
  for (const [hz, distance, learned, seed] of [[30, 3, 0, 13], [60, 14, 0, 31], [90, 36, 0, 79], [60, 5, 4, 97], [30, 28, 2, 43], [60, 8, 0, 59]]) {
    const report = await page.evaluate(({ hz, distance, learned, seed }) => {
      const L = window.lab, M = L.mahoraga, fighters = [M.ally, M.wild], dt = 1 / hz;
      const random = Math.random, seedAtStart = seed;
      Math.random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
      try {
        M.clear(); M.tamed = true;
        L.entities.remove(L.summoner);
        let { x, z } = L.world.start;
        if (seedAtStart === 59) {
          // Find a riverbank so the fighters have different elevations and wet footing.
          for (let i = -60; i <= 60; i += 2) {
            if (L.ground(i, 0) < L.world.water && L.ground(i + 5, 0) > L.world.water) { x = i; z = 0; break; }
          }
        }
        for (const fighter of fighters) {
          fighter.update(1, 1);
          fighter.hold(true, 5, 5, L.walker.feet, 0);
          for (let i = 0; i < 600 && !['fight', 'ally'].includes(fighter.phase); i++) fighter.update(1 / 30, 1 / 30);
        }
        for (const [i, fighter] of fighters.entries()) {
          const px = x + (i - 0.5) * distance;
          fighter.at.set(px, L.ground(px, z), z);
          for (const kind of ['impact','slash']) {
            for (let j = 0; j < learned; j++) {
              fighter.adapt.expose(kind, [140,260,420,600][j]);
              fighter.adapt.update(7);
            }
          }
        }
        if (fighters.some(f => !f.entity.alive)) throw new Error('Both summons must enter the arena');
        const moves = new Set(), damage = [0,0];
        let seconds = 0, maxHit = 0, longestGap = 0, gap = 0;
        for (; seconds < 240 && fighters.every(f => f.entity.alive); seconds += dt) {
          const before = fighters.map(f => f.life);
          M.update(dt, dt);
          let hit = false;
          fighters.forEach((f, i) => {
            const loss = before[i] - f.life;
            if (loss > 0) { damage[i]++; hit = true; maxHit = Math.max(maxHit, loss); }
            moves.add(f.debug.act.split(' ')[0]);
          });
          gap = hit ? 0 : gap + dt; longestGap = Math.max(longestGap, gap);
        }
        return { hz, distance, learned, seconds: Math.round(seconds), hitsTaken: damage, maxHit, longestGap: Math.round(longestGap), moves: [...moves], winner: fighters.filter(f => f.entity.alive).map(f => f.role).join(',') };
      } finally { Math.random = random; M.clear(); }
    }, { hz, distance, learned, seed });
    console.log(JSON.stringify(report));
    assert.ok(['wild', 'ally'].includes(report.winner) && report.seconds < 240 && report.seconds > 6 && report.maxHit < 0.45 && report.hitsTaken.every(n => n >= 2) && report.longestGap < 45);
  }
  assert.deepEqual(errors.filter(e => !e.includes('404')), []);
} finally { await close(); }
