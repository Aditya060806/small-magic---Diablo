// The feel director's clocks and camera, measured without a browser: stepped at 30, 60 and 144 Hz, the same moment
// must hold as long and snap back as fast at each (AUDIOVISUAL-LANGUAGE.md §4, the Hung Blow), the tiers must keep to
// their own tools, the guard must hold back what hides a warning, and no more than 3 inversions may show in a second.
//   node tools/feel-time-check.mjs
import { createDirector } from '../src/feel/director.js';
import { feelBus } from '../src/feel/bus.js';
import { RECIPES } from '../src/feel/recipes.js';

let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
const foe = { x: 0, y: 0, z: 4 }, player = { x: 0, y: 0, z: 0 };
const ctx = { foe, player, at: { x: 0, y: 1.5, z: 3 } };

/** One run of the Hung Blow at `hz`: a counter at `counterAt` s (or none). The pace each frame, by real time. */
function hung(hz, counterAt = null, variant = 'hung') {
  const d = createDirector(); d.enable(true); d.variant('perfect', variant); d.settings.guard = false;
  const dt = 1 / hz, rows = [];
  let t = 0, fired = false, countered = false, atCounter = null;
  d.update(dt, { foe, player });
  d.fire('perfectSlip', ctx); fired = true;
  rows.push({ t: 0, pace: d.pace, desat: d.desat, foe: d.foe });
  while (t < 1.6) {
    t += dt;
    d.update(dt, { foe, player });
    if (counterAt != null && !countered && t >= counterAt - 1e-9) {
      countered = true;
      d.fire('counter', ctx); // (fired mid-frame, as the fight does: the snap shows on this same frame)
      atCounter = { t, pace: d.pace, desat: d.desat, foe: d.foe };
    }
    rows.push({ t, pace: d.pace, desat: d.desat, foe: d.foe, foeAbs: d.out.foeAbs });
  }
  void fired;
  d.enable(false);
  return { rows, atCounter };
}
const firstAbove = (rows, k, after = 0) => rows.find((r) => r.t >= after && r.pace >= k)?.t ?? null;

console.log('— the Hung Blow, no counter');
const res = {};
for (const hz of [30, 60, 144]) {
  const { rows } = hung(hz);
  const held = rows.filter((r) => r.pace <= 0.151).at(-1)?.t ?? 0;
  const back = firstAbove(rows, 0.999);
  res[hz] = { first: rows[0].pace, held, back, foe0: rows[0].foe * rows[0].pace };
  console.log(`  ${String(hz).padStart(3)} Hz: first frame pace ${rows[0].pace.toFixed(3)} (his ${(rows[0].foe * rows[0].pace).toFixed(3)}), held to ${held.toFixed(3)} s, whole by ${back?.toFixed(3)} s`);
}
for (const hz of [30, 60, 144]) check(Math.abs(res[hz].first - 0.15) < 1e-6, `${hz} Hz: one-frame switch into 0.15 (no ease-in)`);
for (const hz of [30, 144]) check(Math.abs(res[hz].held - res[60].held) <= 1 / 30 + 1e-6, `${hz} Hz: hold ends within a frame of 60 Hz (${res[hz].held.toFixed(3)} vs ${res[60].held.toFixed(3)})`);
for (const hz of [30, 144]) check(Math.abs(res[hz].back - res[60].back) <= 1 / 30 + 1e-6, `${hz} Hz: whole again within a frame of 60 Hz`);
check(res[60].back <= 0.58, `no counter: time is whole by 0.58 s (${res[60].back.toFixed(3)})`);
check(Math.abs(res[60].foe0 - 0.12) < 1e-6, 'his own clock is absolute: 0.12 (not 0.12 × the world)');

console.log('— the Hung Blow, countered at 0.2 s');
const cres = {};
for (const hz of [30, 60, 144]) {
  const at = Math.ceil(0.2 * hz) / hz;
  const { rows, atCounter } = hung(hz, at);
  const before = rows.filter((r) => r.t < at - 1e-9).at(-1);
  const whole = firstAbove(rows, 0.995, at);
  const grey = rows.find((r) => r.t > at && r.desat <= 0.01)?.t ?? null;
  cres[hz] = { at, before: before.pace, on: atCounter.pace, whole: whole - at, grey: grey - at, desatOn: atCounter.desat };
  console.log(`  ${String(hz).padStart(3)} Hz: before ${before.pace.toFixed(3)} → on the contact frame ${atCounter.pace.toFixed(3)} (grey ${atCounter.desat.toFixed(2)}), time whole ${(whole - at).toFixed(3)} s after, colour back ${(grey - at).toFixed(3)} s after`);
}
for (const hz of [30, 60, 144]) {
  check(cres[hz].before <= 0.151, `${hz} Hz: still held the frame before the counter`);
  check(cres[hz].on >= 0.55, `${hz} Hz: the world snaps back on the counter's own frame (pace ${cres[hz].on.toFixed(3)} ≥ 0.55)`);
  // (feel/vfx2, critique round 1 item 3: the grey goes on the contact frame itself; the eased return is now the
  // counter's over-saturation (its gloom < 0) easing out, not the grey)
  check(cres[hz].grey <= 1 / hz + 1e-6, `${hz} Hz: the grey is gone on the counter's contact frame (${cres[hz].grey.toFixed(3)} s)`);
}
for (const hz of [30, 144]) check(Math.abs(cres[hz].whole - cres[60].whole) <= 1 / 30 + 1e-6, `${hz} Hz: snap-back as long as at 60 Hz (${cres[hz].whole.toFixed(3)} vs ${cres[60].whole.toFixed(3)})`);

console.log('— pair and world hit-stops');
{
  const d = createDirector(); d.enable(true); d.settings.guard = false;
  d.variant('counter', 'snap'); d.update(1 / 60, { foe, player }); d.fire('counter', ctx);
  check(d.pace >= 0.59 && d.out.player < 0.05 && d.out.foeAbs < 0.05, `pair: world keeps life (${d.pace.toFixed(2)}), he and she held (${d.out.foeAbs.toFixed(2)}, ${d.out.player.toFixed(2)})`);
  check(Math.abs(d.poseRate(1, 1) - d.out.player) < 1e-9, 'pair: standing, her pose holds with the pair');
  d.update(0, { foe, player, moving: 1 });
  check(Math.abs(d.poseRate(1, 1) - 1) < 1e-9, 'moving, her pose keeps her walker\'s clock (no frozen pose slid)');
  d.enable(false);
  const w = createDirector(); w.enable(true); w.settings.guard = false;
  w.variant('counter', 'surge'); w.update(1 / 60, { foe, player }); w.fire('counter', ctx);
  check(w.pace < 0.05, `world: everything held (${w.pace.toFixed(2)})`);
  w.variant('counter', 'snap'); w.enable(false);
}

console.log('— tiers own their tools');
{
  const d = createDirector(); d.enable(true); d.settings.guard = false;
  const keep = RECIPES.dash.clean;
  RECIPES.dash.clean = { ...keep, time: [{ scope: 'world', v: 0.1, hold: 0.2 }], post: [{ ch: 'desat', v: 0.8, hold: 0.2 }], camera: { ...keep.camera, kick: { dir: 'toFoe' } } };
  d.update(1 / 60, { foe, player }); d.fire('dash', { ...ctx, way: [1, 0] });
  check(d.pace === 1 && d.desat === 0, 'tier 0 given time and grey: both left out');
  check(d.guardLog.some((e) => e.what === 'tier'), 'and it is logged');
  RECIPES.dash.clean = keep;
  d.clear(); d.fire('hurt', ctx);
  check(d.pace >= 0.84 && d.out.player <= 0.16, `tier 1 (hurt): a pair hit-stop, the world going on (${d.pace.toFixed(2)})`);
  let t = 0; while (d.out.player < 0.99 && t < 1) { t += 1 / 60; d.update(1 / 60, { foe, player }); }
  check(t <= 0.1 + 0.08 + 1 / 60, `tier 1 hit-stop ≤ 6 frames plus its ease (${t.toFixed(3)} s)`);
  d.enable(false);
}

console.log('— fatigue');
{
  const d = createDirector(); d.enable(true);
  d.update(1 / 60, { foe, player });
  const a = d.fire('perfectSlip', ctx).k;
  for (let i = 0; i < 60; i++) d.update(1 / 60, { foe, player });
  const b = d.fire('perfectSlip', ctx).k;
  for (let i = 0; i < 300; i++) d.update(1 / 60, { foe, player });
  const c = d.fire('perfectSlip', ctx).k;
  check(a === 1 && Math.abs(b - 0.6) < 1e-6, `tier 2 again within 4 s: 60% (${b})`);
  check(c > 0.59, `after 5 s it has recovered most of it (${c.toFixed(2)})`);
  d.enable(false);
}

console.log('— the clarity guard');
{
  const d = createDirector(); d.enable(true);
  d.update(1 / 60, { foe, player });
  feelBus.emit('tell', { kind: 'parry', eta: 0.35, move: 'hook' });
  d.variant('break', 'dark'); d.fire('break', ctx);
  check(d.dark <= 0.25, `a blow on its way: darkness held to ${d.dark.toFixed(2)}`);
  check(d.guardLog.some((e) => e.what === 'dark'), 'and the suppression is logged');
  check(d.guardLog.some((e) => e.what === 'stop'), 'and the hit-stop is held to 0.15 s');
  // (his blow is timed on his clock, which the break all but stops: the warning counts down with it)
  while (d.guard.eta > 0.1) d.update(1 / 60, { foe, player });
  check(d.guard.live, 'the warning is still live as its blow comes');
  feelBus.emit('hurt', { ...ctx }); // (the blow met: the warning is over)
  for (let i = 0; i < 3; i++) d.update(1 / 60, { foe, player });
  check(!d.guard.live, 'the warning is let go of once its blow is met');
  d.enable(false);
}

{
  const d = createDirector(); d.enable(true); d.variant('perfect', 'hung');
  d.update(1 / 60, { foe, player });
  feelBus.emit('tell', { kind: 'parry', eta: 0.02, move: 'cross' });
  d.update(1 / 60, { foe, player });
  feelBus.emit('perfectSlip', { ...ctx });
  check(d.desat > 0.8, `the blow it warned of, slipped: the answer is not held back on its own frame (grey ${d.desat.toFixed(2)})`);
  d.enable(false);
}

console.log('— inversions: at most 3 in any second, from every source');
{
  const d = createDirector(); d.enable(true); d.settings.guard = false;
  const shown = [];
  let t = 0;
  for (let i = 0; i < 240; i++) { t += 1 / 60; d.update(1 / 60, { foe, player }); const v = d.gateInk(i % 3 === 0 ? 1 : i % 3 === 1 ? -1 : 0); if (v) shown.push({ t, v }); }
  const onsets = shown.filter((s, i) => i === 0 || shown[i - 1].v !== s.v || s.t - shown[i - 1].t > 1.5 / 60).map((s) => s.t);
  let worst = 0; for (const a of onsets) worst = Math.max(worst, onsets.filter((b) => b >= a && b < a + 1).length);
  check(worst <= 3, `ink every frame for 4 s: at most ${worst} shown in any second`);
  d.settings.reduceFlashing = true; d.update(1.1, { foe, player });
  check(d.gateInk(1) === 0, 'reduce flashing: no ink at all');
  check(d.gateWhite(0.9) <= 0.25, 'reduce flashing: white ≤ 0.25');
  d.enable(false);
}

console.log('— the camera: kicks the same at any rate, the framing let go of on look');
{
  const sample = (hz) => {
    const d = createDirector(); d.enable(true); d.settings.guard = false;
    d.update(1 / hz, { foe, player });
    const cam = { quaternion: { x: 0, y: 0, z: 0, w: 1, clone() { return this; } } };
    void cam;
    d.rig.kick(0.01, 0, 0, 0.05, 0, 0, 6, 0.5);
    const at = [];
    for (let t = 0; t < 0.3 - 1e-9; t += 1 / hz) { d.update(1 / hz, { foe, player }); at.push({ t: t + 1 / hz, x: d.rig.offset[3] }); }
    return at;
  };
  const a = sample(30), b = sample(144);
  const near = (rows, t) => rows.reduce((m, r) => (Math.abs(r.t - t) < Math.abs(m.t - t) ? r : m));
  const ta = near(a, 0.04), tb = near(b, ta.t);
  check(Math.abs(ta.x - tb.x) < 2e-3 && Math.abs(ta.x) > 0.02, `kick at ${ta.t.toFixed(3)} s: ${ta.x.toFixed(4)} m at 30 Hz, ${tb.x.toFixed(4)} m at 144 Hz`);
  const d = createDirector(); d.enable(true);
  d.rig.lookAt({ x: 1, y: 1, z: -5 }, { hold: 1 });
  for (let i = 0; i < 6; i++) d.update(1 / 60, { foe, player });
  const w0 = d.rig.biasW;
  for (let i = 0; i < 6; i++) d.update(1 / 60, { foe, player, look: 0.01 });
  check(w0 > 0.9 && d.rig.biasW < 0.15, `framing ${w0.toFixed(2)} → ${d.rig.biasW.toFixed(2)} within 0.1 s of a look`);
  d.enable(false);
}

console.log('— the still eye of the Hung Blow (feel/motion2): as long at any rate; let go of on the snap and on a look');
{
  const run = (hz, { snapAt = null, lookAt = null } = {}) => {
    const d = createDirector(); d.enable(true);
    d.rig.hold({ x: 0, y: 1.5, z: 4 }, { len: 0.45, fall: 0.2 });
    const rows = [];
    const at = (s) => (s == null ? -1 : Math.round(s * hz));
    for (let i = 1; i <= Math.round(0.9 * hz); i++) {
      const now = i / hz;
      if (i === at(snapAt)) d.rig.releaseHold();
      d.update(1 / hz, { foe, player, look: i === at(lookAt) ? 0.01 : 0 });
      rows.push({ t: now, w: lookAt != null ? d.rig.holdTurnW : d.rig.holdW });
    }
    d.enable(false);
    return rows;
  };
  const until = (rows, k) => rows.find((r) => r.w < k)?.t ?? 9;
  const r = [30, 60, 144].map((hz) => ({ hz, free: until(run(hz), 0.99), snap: until(run(hz, { snapAt: 0.2 }), 0.2), look: until(run(hz, { lookAt: 0.2 }), 0.5) }));
  for (const x of r) console.log(`      ${String(x.hz).padStart(3)} Hz: held to ${x.free.toFixed(3)} s; snap at 0.2 → under 0.2 by ${x.snap.toFixed(3)} s; look at 0.2 → its turn let go of by ${x.look.toFixed(3)} s`);
  check(r.every((x) => Math.abs(x.free - 0.45) < 1 / 25), 'the hold lasts 0.45 s at 30, 60 and 144 Hz');
  check(r.every((x) => x.snap - 0.2 < 0.16), 'the counter\'s snap lets go of it within ~0.15 s at every rate');
  check(r.every((x) => x.look - 0.2 < 0.5 / 144), 'a look input takes the turn of the view back on its own frame, at every rate');
}

console.log('— rumble: by tier, the triggers for tier 2+, gated by the setting');
{
  const played = [];
  const pad = { vibrationActuator: { effects: ['dual-rumble', 'trigger-rumble'], playEffect: (fx, p) => { played.push({ fx, ...p }); return Promise.resolve('complete'); } } };
  const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad, null] }, configurable: true });
  const d = createDirector(); d.enable(true); d.settings.guard = false; d.update(1 / 60, { foe, player });
  d.fire('hurt', ctx); d.fire('perfectSlip', ctx);
  check(played[0]?.fx === 'dual-rumble' && Math.abs(played[0].weakMagnitude - 0.36) < 1e-6, `tier 1 (hurt): dual-rumble at 60% (${played[0]?.weakMagnitude})`);
  check(played[1]?.fx === 'trigger-rumble' && played[1].rightTrigger > 0, `tier 2 (perfect slip): trigger-rumble, right trigger ${played[1]?.rightTrigger}`);
  d.settings.haptics = false; d.fire('counter', ctx);
  check(played.length === 2, 'rumble off: nothing');
  d.enable(false);
  if (was) Object.defineProperty(globalThis, 'navigator', was);
}

console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);
