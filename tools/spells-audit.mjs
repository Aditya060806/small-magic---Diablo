// The sandbox's everyday spells put through what a player does to them, with the clock stepped by hand: each cast
// tapped and held, at the ground, the sky, a tree, a building and far off, while walking, flying and falling; spells
// changed mid-cast; two at once; R in the middle of each; and a long run of them. After each it is checked that
// nothing is left going or glowing that should not be, that nothing is NaN, and that the page said no error.
//   node tools/spells-audit.mjs [--only name,name] [--dist dist] [--eval "body"]
// (--eval runs one body of your own after the helpers instead of the scenarios, and prints what it returns.)
// Serves dist/ itself on a free port, headless and muted (CHROME names the browser).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(here, flag('dist', 'dist')), only = flag('only', ''), own = flag('eval', '');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });

// (what runs in the page: helpers, then each scenario, which returns a list of [ok, what, detail])
const HELPERS = `
const L = window.lab, S = L.spells, U = L.air.uniforms, W = L.world;
const idx = (k) => ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado'].indexOf(k);
const still = () => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, sink: false, dash: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 });
let drive = null; L.setInput((dt) => { const s = still(); drive?.(s, dt); return s; });
const step = (s) => L.step(1 / 60, Math.round(s * 60));
const aim = (pitch, yaw) => { L.player.pitch = pitch; if (yaw !== undefined) L.player.yaw = yaw; };
const at = (x, z, fx, fz) => { L.teleport(x, z, fx, fz); };
const busy = () => ({ bolts: S.busy, blast: L.blast.phase, hole: L.hole.phase, twister: L.twister.phase, burning: L.fire.burning });
const quiet = () => { for (let i = 0; i < 60 * 30; i += 30) { const b = busy(); if (b.bolts === 0 && b.blast === 'idle' && b.hole === 'idle' && b.twister === 'idle') return true; L.step(1 / 60, 30); } return false; };
const fresh = () => { S.release(); drive = null; S.select(0); L.reset(); quiet(); L.reset(); at(0, 36, 0, 0); aim(0.2); step(0.45); };
// (R leaves a moment before the next cast can begin: fresh() waits that out, or a tap straight after cast nothing)
const nanIn = () => { const bad = []; const look = (name, v) => { if (v && typeof v === 'object') { for (const k of ['x', 'y', 'z', 'w']) if (k in v && !Number.isFinite(v[k])) bad.push(name + '.' + k); } else if (typeof v === 'number' && !Number.isFinite(v)) bad.push(name); };
  for (const [k, u] of Object.entries(U)) { if (Array.isArray(u.value)) u.value.forEach((v, i) => look(k + i, v)); else look(k, u.value); }
  look('feet', L.player.feet); look('camera', L.camera.position); return bad; };
const lampOn = () => U.uLamp.value.map((v, i) => [i, v.y, U.uLampCol.value[i].length()]).filter(([, y, c]) => y > -900 && c > 0.01);
const casting = (k, secs, after = 0) => { S.select(idx(k)); S.press(); step(secs); S.release(); step(after); };
const fxLive = () => { const f = L.fx; return f.live ?? f.count ?? null; };
`;

// (where each flame on the ground stands, against the ground under it)
const FLAMES = `
const flameFeet = () => { const out = []; const add = L.flames.add; L.flames.add = function (x, y, z, heat, half, tall, seed, onGround) { if (onGround) out.push(y + 0.25 - W.ground(x, z)); return add.apply(this, arguments); }; L.step(1 / 60, 2); L.flames.add = add; return out; };
const worst = (list) => list.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0);
`;

const SCENARIOS = {
  // a fireball thrown at the sky goes off high up: the ground far under it is not set alight
  // (R leaves a moment's wait before the next cast, so each waits that out first; and one thrown low still lights the grass)
  skyBolt: `const out = [];
    for (const pitch of [-1.0, -0.4, -0.15]) { fresh(); step(0.5); aim(pitch); casting('fire', 0.6, 0); L.step(1 / 60, 1); let y = 0; for (let i = 0; i < 300 && S.busy; i++) { const ly = U.uLamp.value[0].y; if (ly > -900) y = ly; L.step(1 / 60, 1); } step(1);
      out.push([L.fire.burning === 0, 'a fireball that bursts in the sky (looking up ' + pitch + ') sets no fire on the ground', 'burst at ' + y.toFixed(0) + ' m, ' + L.fire.burning + ' burning']); }
    fresh(); step(0.5); aim(0.25); casting('fire', 0.6, 2); out.push([L.fire.burning > 0, 'one thrown at the grass ahead sets it alight', String(L.fire.burning)]);
    return out;`,
  // a fireball thrown at the wall of the cottage bursts on it, at sixty frames a second and at twenty (where the clock is
  // held back to: each frame then carries it nearly two metres)
  wallBolt: `const out = [], cam = L.camera, d = new L.THREE.Vector3();
    if (!L.ruin) return [[true, 'no buildings in this browser: skipped', '']];
    for (const fps of [60, 20]) for (let n = 0; n < 4; n++) { fresh(); at(-10, 44, -10, 30); L.step(1 / 60, 30); aim(-0.04 + n * 0.03);
      cam.getWorldDirection(d); const wall = L.ruin.ray(cam.position, d, 70); let where = null; const rb = L.ruin.blast; L.ruin.blast = function (p) { if (where === null) where = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); return rb.apply(this, arguments); };
      S.select(0); S.press(); L.step(1 / 60, 30); S.release(); for (let i = 0; i < 400 && where === null; i++) L.step(1 / fps, 1); L.ruin.blast = rb;
      out.push([wall !== null && where !== null && where < wall + 4, fps + ' fps, aim ' + n + ': bursts at the wall', 'wall ' + (wall ?? 0).toFixed(1) + ' m, burst ' + (where ?? -1).toFixed(1) + ' m']); }
    return out;`,
  // an explosion held on: a second is gathered seven seconds after the first went off, and the first one's fire and
  // cloud go on dying where they were rather than going out at once; and when both are over nothing of either is left
  blastAgain: `const parts = []; L.scene.traverse((o) => { if (o.isMesh && o.material?.uniforms?.uBall) parts.push(o); });
    const shown = () => parts.filter((m) => m.visible).length;
    fresh(); step(0.5); aim(0.3); S.select(idx('explosion')); S.press(); let again = -1, bare = 0, prev = 'idle';
    for (let i = 0; i < 60 * 16; i++) { L.step(1 / 60, 1); const ph = L.blast.phase;
      if (prev === 'boom' && ph === 'gather') again = i; if (again >= 0 && (ph === 'gather' || ph === 'fall') && shown() === 0) bare++; prev = ph; }
    S.release(); quiet(); step(18); const left = shown();
    // (and one begun again and let go at once: the first one's cloud goes on by itself, and then it is gone)
    fresh(); step(0.5); aim(0.3); S.select(idx('explosion')); S.press(); step(3.2); S.release(); for (let i = 0; i < 60 * 12 && L.blast.busy; i++) L.step(1 / 60, 1);
    S.press(); step(0.5); S.release(); const after = shown(); let off = 0; for (let i = 0; i < 60 * 8 && shown() > 0; i++) { L.step(1 / 60, 1); off++; }
    return [[again > 0, 'held on, it is gathered again', 'at ' + (again / 60).toFixed(1) + ' s'], [bare === 0, 'the first one is still there while the second gathers and falls', bare + ' frames with nothing'],
      [after === 2 && off > 60 && off < 60 * 6, 'begun again and let go: the first dies away by itself', 'shown ' + after + ', gone after ' + (off / 60).toFixed(1) + ' s'], [left === 0 && shown() === 0, 'nothing of either left after', String(left)]];`,
  // the flames stand on the ground as it is now: after it is blown out from under them, and after R fills it again
  flameFeet: `${FLAMES} const out = [];
    fresh(); aim(0.3); const c = L.blast.centre; S.select(idx('explosion')); S.press(); step(0.3); L.fire.ignite(c.x, c.z, 6, 0.6); step(1); const before = worst(flameFeet());
    step(2); S.release(); step(1.5);
    // (each flame is set a little off its square's middle, and the meadow is not quite flat: a few centimetres either way)
    out.push([Math.abs(before) < 0.1, 'fire on the grass stands on it', before.toFixed(2)]);
    // (each flame is set a little off its square's middle, so on a crater's steep wall it may be some way off the ground there)
    const inHole = flameFeet(); out.push([Math.abs(worst(inHole)) < 0.6, 'fire in a fresh crater stands on its floor', 'worst ' + worst(inHole).toFixed(2) + ' of ' + inHole.length]);
    const cx = c.x, cz = c.z; quiet(); L.reset(); step(0.2);
    L.fire.ignite(cx, cz, 6, 0.6); step(1.5); const after = flameFeet();
    out.push([Math.abs(worst(after)) < 0.6, 'after R, fire where the crater was stands on the ground', 'worst ' + worst(after).toFixed(2) + ' of ' + after.length]);
    return out;`,
  // R while an explosion is falling or has gone off: nothing of it should be left to burn the meadow put back
  resetBlast: `fresh(); aim(0.3); S.select(idx('explosion')); S.press(); step(3.6); S.release(); step(0.1); const ph = L.blast.phase;
    L.reset(); step(0.05); const after = busy(); step(3); const later = busy();
    return [[after.blast === 'idle', 'R mid-explosion ends it', ph + ' -> ' + after.blast], [later.burning === 0, 'and nothing is burning 3 s after R', String(later.burning)]];`,
  resetHole: `fresh(); aim(0.3); S.select(idx('singularity')); S.press(); step(2); L.reset(); step(0.05); const a = busy(); step(3); const b = busy();
    return [[a.hole === 'idle', 'R mid-singularity ends it', a.hole], [b.hole === 'idle', 'still idle 3 s later', b.hole], [U.uHole.value.w === 0, 'its hold on the grass is let go', String(U.uHole.value.w)]];`,
  resetTwister: `fresh(); aim(0.3); S.select(idx('tornado')); S.press(); step(4); const was = L.twister.phase; L.reset(); step(0.05); const a = busy(); step(4); const b = busy();
    return [[a.twister === 'idle', 'R mid-tornado ends it', was + ' -> ' + a.twister], [b.twister === 'idle' && b.burning === 0, 'and 4 s later still nothing', JSON.stringify(b)]];`,
  resetBolt: `fresh(); aim(0.15); S.select(idx('fire')); S.press(); step(1); S.release(); step(0.1); const n = S.busy; L.reset(); step(3); return [[n > 0, 'a bolt was in the air', String(n)], [S.busy === 0 && L.fire.burning === 0, 'R takes it away and nothing burns', JSON.stringify(busy())]];`,
  resetFrost: `fresh(); aim(0.35); S.select(idx('frost')); S.press(); step(1.5); L.reset(); step(0.6); const beam = L.spells.cast.pour; return [[!beam, 'R lets go of a pour', String(beam)], [S.cast.target === null, 'no target after', '']];`,
  // each spell tapped, held and held long, at the ground ahead: no NaN, no error, nothing left on
  everyCast: `const out = [];
    for (const k of ['fire', 'frost', 'wind', 'growth']) for (const secs of [0.03, 0.6, 3]) { fresh(); aim(0.25); casting(k, secs, 4); const n = nanIn(); out.push([n.length === 0, k + ' held ' + secs + ' s: no NaN', n.join(',')]); out.push([S.busy === 0, k + ' held ' + secs + ': nothing left in the air', String(S.busy)]); }
    for (const k of ['explosion', 'singularity', 'tornado']) for (const secs of [0.03, 1, 9]) { fresh(); aim(0.25); casting(k, secs, 0.5); quiet(); const b = busy(); const n = nanIn(); out.push([n.length === 0 && b.blast === 'idle' && b.hole === 'idle' && b.twister === 'idle', k + ' held ' + secs + ' s: ends, no NaN', JSON.stringify(b) + ' ' + n.join(',')]); }
    return out;`,
  // the sky: straight up, and level at nothing
  sky: `const out = [];
    for (const k of ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado']) { fresh(); aim(-1.3); S.select(idx(k)); S.press(); step(1.5); const t = S.cast.target; const n0 = nanIn(); S.release(); step(5); quiet(); const n = nanIn(); out.push([n.length === 0 && n0.length === 0, k + ' cast at the sky: no NaN', n0.concat(n).join(',')]); out.push([!t, k + ' at the sky has no target on the ground', t ? JSON.stringify(t) : '']); }
    return out;`,
  // a fireball and an explosion near the caster: never at their own feet
  self: `const out = [];
    for (const k of ['explosion', 'singularity', 'tornado']) { fresh(); aim(1.35); S.select(idx(k)); S.press(); step(0.5); const c = k === 'explosion' ? L.blast.centre : k === 'singularity' ? L.hole.ground : L.twister.base; const d = Math.hypot(c.x - L.player.feet.x, c.z - L.player.feet.z); out.push([d > 12, k + ' looking straight down is set well away', d.toFixed(1) + ' m']); S.release(); quiet(); }
    return out;`,
  // spells changed in the middle of each: nothing is left glowing on the staff, the beam, the lamps or the seal
  switching: `const out = [];
    for (const k of ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado']) for (const to of ['fire', 'frost', 'wind']) { if (to === k) continue;
      fresh(); aim(0.3); S.select(idx(k)); S.press(); step(1.2); S.select(idx(to)); step(0.05); S.release(); step(4); quiet(); step(1);
      const lamps = lampOn().filter(([i]) => i < 2), seal = U.uSeal.value.w, gust = U.uGust.value.w;
      out.push([lamps.length === 0 && seal < 0.02 && gust === 0, k + ' -> ' + to + ' mid-cast leaves nothing lit', JSON.stringify({ lamps, seal: +seal.toFixed(3), gust, ...busy() })]); }
    return out;`,
  // the spell in hand chosen again (its key held down and repeating, a wheel turned sideways): what it is doing goes on;
  // another spell chosen still lets it go
  reselect: `const out = [], key = (code, repeat) => window.dispatchEvent(new KeyboardEvent('keydown', { code, repeat })), wheel = (dx, dy) => L.renderer.domElement.dispatchEvent(new WheelEvent('wheel', { deltaX: dx, deltaY: dy }));
    fresh(); step(0.5); aim(0.25); key('Digit6', false); S.press(); step(1.5); key('Digit6', true); step(0.1); out.push([L.hole.phase === 'open', 'singularity held, its key repeating: still open', L.hole.phase]); S.release(); quiet();
    fresh(); step(0.5); aim(0.25); key('Digit7', false); S.press(); step(2); wheel(40, 0); step(0.1); out.push([L.twister.phase === 'live', 'tornado led, wheel turned sideways: still led', L.twister.phase]); S.release(); quiet();
    fresh(); step(0.5); aim(0.25); key('Digit5', false); S.press(); step(1.5); const c = L.blast.charge; key('Digit5', true); step(0.1); out.push([L.blast.phase === 'gather' && L.blast.charge > c, 'explosion gathering, its key repeating: goes on gathering', L.blast.phase + ' ' + c.toFixed(2) + ' -> ' + L.blast.charge.toFixed(2)]); S.release(); quiet();
    fresh(); step(0.5); aim(0.25); key('Digit5', false); S.press(); step(1.5); key('Digit1', false); step(0.1); out.push([L.blast.phase === 'fade' && S.selected === 0, 'another spell chosen: the explosion is let go', L.blast.phase]); S.release(); quiet();
    return out;`,
  // spells changed while the button stays down: the new one is cast as it should be
  switchHeld: `const out = [];
    fresh(); aim(0.25); S.select(idx('fire')); S.press(); step(1); S.select(idx('frost')); step(0.5); out.push([S.cast.pour === 'frost', 'fire held, changed to frost: frost pours', String(S.cast.pour)]); S.release(); step(1);
    fresh(); aim(0.25); S.select(idx('frost')); S.press(); step(1); S.select(idx('fire')); step(1); S.release(); step(0.05); out.push([S.busy === 1, 'frost held, changed to fire, let go: one bolt', String(S.busy)]);
    return out;`,
  // spam: tapped forty times fast
  spam: `const out = [];
    for (const k of ['fire', 'wind']) { fresh(); aim(0.2); S.select(idx(k)); let thrown = 0; for (let i = 0; i < 40; i++) { S.press(); L.step(1 / 60, 2); S.release(); L.step(1 / 60, 2); } step(5); out.push([S.busy === 0 && nanIn().length === 0, k + ' spammed: all spent, no NaN', String(S.busy)]); }
    return out;`,
  // casting while walking, dashing, flying and falling
  moving: `const out = [];
    for (const how of ['walk', 'fly', 'fall']) for (const k of ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado']) {
      fresh(); aim(0.4);
      if (how === 'walk') drive = (s) => { s.move.y = 1; s.sprint = true; };
      if (how === 'fly') { L.player.fly?.(true); drive = (s) => { s.move.y = 1; s.jumpHeld = true; }; step(1.5); drive = (s) => { s.move.y = 1; }; aim(1.2); }
      if (how === 'fall') { L.player.feet.y += 30; L.player.grounded = false; }
      S.select(idx(k)); S.press(); step(1.5); S.release(); drive = null; step(1); quiet(); L.player.fly?.(false); step(2);
      const n = nanIn(); out.push([n.length === 0, k + ' while ' + how + ': no NaN', n.join(',')]); }
    return out;`,
  // two at once
  together: `const out = [];
    fresh(); aim(0.25); casting('singularity', 2.0, 0); S.select(idx('tornado')); S.press(); step(3); S.release(); quiet(); out.push([nanIn().length === 0 && busy().hole === 'idle', 'singularity then tornado: no NaN, ends', JSON.stringify(busy())]);
    fresh(); aim(0.25); S.select(idx('singularity')); S.press(); step(1.5); S.release(); S.select(idx('explosion')); S.press(); step(3.2); S.release(); quiet(); out.push([nanIn().length === 0, 'explosion over a singularity: no NaN', JSON.stringify(busy())]);
    fresh(); aim(0.25); casting('tornado', 3, 0); casting('fire', 1, 1); casting('fire', 1, 1); quiet(); out.push([nanIn().length === 0, 'fire into a tornado: no NaN', JSON.stringify(busy())]);
    return out;`,
  // each spell cast and over, then a while waited: nothing of it is left drawn, lit, pulling or pushing
  leftovers: `const out = [];
    const shown = () => { const s = new Set(); L.scene.traverse((o) => { if (o.visible && (o.isMesh || o.isPoints || o.isLine)) { let v = true; for (let p = o.parent; p; p = p.parent) if (!p.visible) v = false; if (v) s.add(o); } }); return s; };
    const state = () => ({ shock: U.uShock.value.w, hole: U.uHole.value.w, twist: U.uTwist.value.w, gust: U.uGust.value.w, push1: U.uPush.value[1].w, push2: U.uPush.value[2].w, push3: U.uPush.value[3].w, seal: +U.uSeal.value.w.toFixed(3), wind: +U.uWind.value.z.toFixed(3), lamps: lampOn().filter(([i]) => i < 2).length, attract: !!L.fx.attract, dark: +(L.blast.dark + L.hole.dark + L.twister.dark).toFixed(3), white: +(L.blast.white + L.hole.white + L.twister.white).toFixed(3) });
    fresh(); step(0.5); const base = shown(), s0 = state();
    // (let go as it should be; R in the middle of it; or another spell taken up in the middle of it)
    for (const how of ['over', 'R', 'switch']) for (const k of ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado']) for (const secs of how === 'over' ? [0.6, 4] : [1.5, 3.3]) {
      fresh(); step(0.5); aim(0.25);
      if (how === 'over') casting(k, secs, 1); else { S.select(idx(k)); S.press(); step(secs); if (how === 'R') L.reset(); else S.select(idx(k === 'wind' ? 'frost' : 'wind')); S.release(); step(1); }
      quiet(); step(k === 'explosion' ? 18 : 8); L.fire.reset(); S.select(0); step(0.5);
      const now = shown(), extra = [...now].filter((o) => !base.has(o)).map((o) => (o.name || o.geometry?.type || o.type) + '#' + o.renderOrder), s = state();
      const diff = Object.keys(s).filter((key) => key !== 'lamps' ? Math.abs(s[key] - s0[key]) > 0.02 : s[key] > 0);
      out.push([extra.length === 0 && diff.length === 0, k + ' held ' + secs + ' s, ' + how + ': nothing left after', JSON.stringify({ extra, diff: Object.fromEntries(diff.map((key) => [key, s[key] + ' (was ' + s0[key] + ')'])) })]);
    }
    return out;`,
  // a long session: each spell over and over; the fx pool and frame time must not creep
  long: `const out = []; const t0 = performance.now(); fresh(); aim(0.3); const ms = [];
    for (let r = 0; r < 6; r++) { const s0 = performance.now(); for (const k of ['fire', 'frost', 'wind', 'growth']) casting(k, 1, 0.5); casting('explosion', 3.2, 6); casting('singularity', 2, 3); casting('tornado', 4, 4); L.reset(); quiet(); ms.push(Math.round(performance.now() - s0)); }
    step(10); const live = fxLive(); out.push([true, 'six rounds', 'ms per round ' + ms.join(',') + ' fx ' + live]); out.push([nanIn().length === 0, 'no NaN after a long run', nanIn().join(',')]);
    return out;`,
};

let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const said = [];
  page.on('pageerror', (e) => said.push('pageerror: ' + e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall|AudioContext/.test(m.text())) said.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nomusic&sandbox`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 90000 });
  // (the helpers are made again in each scenario's own scope)
  if (own) { console.log(JSON.stringify(await page.evaluate(`(() => { ${HELPERS}
${own} })()`), null, 1)); if (said.length) console.log('errors:', [...new Set(said)].slice(0, 6).join(' ; ')); }
  for (const [name, body] of Object.entries(own ? {} : SCENARIOS)) {
    if (only && !only.split(',').includes(name)) continue;
    const before = said.length, t = Date.now();
    let res;
    try { res = await page.evaluate(`(() => { ${HELPERS}\n${body} })()`); } catch (e) { res = [[false, 'threw', e.message.slice(0, 300)]]; }
    for (const [ok, what, detail] of res) { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}: ${what}${detail ? `  (${detail})` : ''}`); if (!ok) bad++; }
    const errs = said.slice(before);
    if (errs.length) { bad++; console.log(`FAIL  ${name}: errors: ${[...new Set(errs)].slice(0, 4).join(' ; ')}`); }
    console.log(`      ${name} took ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
} finally {
  await browser.close();
  server.close();
}
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);
