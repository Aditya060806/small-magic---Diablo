// Play-test a normal and a fully charged Void Lance against the cottage corner.
// Build first, then run with CHROME pointing at a WebGPU-capable browser.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { openLab } from './serve-lab.mjs';

const { page, errors, close } = await openLab('?capture&nopad&nosound', { size: [960, 540] });
try {
  const shots = [];
  for (const full of [false, true]) {
    const shot = await page.evaluate(async (full) => {
      const L = window.lab, R = L.ruin, W = R.world, dt = 1 / 30;
      L.reset();
      L.setInput(() => ({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, cast: null }));
      L.third = full;
      L.teleport(4, 44, -16, 16);
      L.player.pitch = 0.04;
      L.walker.fly(full);
      if (full) L.walker.feet.y += 3.5;
      L.step(dt, 20);
      await W.device.queue.onSubmittedWorkDone();
      L.spells.select(9);
      L.spells.press();
      L.step(dt, full ? 144 : 64);
      L.spells.release();

      const cottage = R.structure.pieces.filter((p) => !p.fixed && p.pos[0] > -15 && p.pos[0] < -5 && -p.pos[1] > 25 && -p.pos[1] < 34)
        .map((p) => ({ p, b: R.structure.bodies[p.id] }));
      const Body = Object.getPrototypeOf(cottage[0].b);
      const push = Body.applyImpulse, hollow = R.hollow;
      let shove = 0, lift = 0;
      R.hollow = (...args) => {
        Body.applyImpulse = function (impulse, point) {
          const mass = R.structure.mass[R.structure.pieceAt.get(this.index)];
          if (mass) {
            shove = Math.max(shove, Math.hypot(...impulse) / mass);
            lift = Math.max(lift, impulse[2] / mass);
          }
          return push.call(this, impulse, point);
        };
        try { return hollow(...args); } finally { Body.applyImpulse = push; }
      };
      let scatter = 0;
      try {
        for (let i = 0; i < 360; i++) {
          L.step(dt);
          await W.device.queue.onSubmittedWorkDone();
          if (i % 15 === 0) {
            scatter = Math.max(scatter, cottage.filter(({ p, b }) => {
              if (b.fixed) return false;
              const at = b.position;
              return Math.hypot(at[0] - p.pos[0], at[1] - p.pos[1]) > 8;
            }).length);
          }
        }
      } finally { R.hollow = hollow; }
      const moving = cottage.filter(({ b }) => !b.fixed && Math.hypot(...b.velocity) > 0.5)
        .map(({ p, b }) => ({ role: p.role, at: b.position, velocity: b.velocity }));
      return { ...L.purple.stats, phase: L.purple.phase, shove, lift, scatter, moving };
    }, full);
    console.log(full ? 'charged corner' : 'normal corner', shot);
    if (process.env.VOID_STILLS) await page.screenshot({ path: join(process.env.VOID_STILLS, full ? 'void-charged.png' : 'void-normal.png') });
    shots.push(shot);
  }
  for (const shot of shots) {
    assert.ok(shot.gone > 0 && shot.torn > 0 && shot.phase === 'idle', 'the cast takes the corner and loosens its edge');
    assert.ok(shot.shove <= 3.01 && shot.lift <= 0.01, 'the edge nudges debris inward without launching it');
    assert.deepEqual(shot.moving, [], 'the remaining cottage rubble settles');
  }
  assert.deepEqual(errors, []);
} finally {
  await close();
}
