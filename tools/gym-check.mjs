// The Feel Gym played through headless, stepped by hand: each drill in turn, with a scripted player (tools/gym-bot.mjs)
// who dashes on his warnings, turns and wards what he throws, and casts what the drill asks for. For each drill it
// checks that its moment fires, that he keeps a rhythm (exchanges come at the drill's cadence), and that the page stays
// whole; then the interception paths one by one (turn, ward, sever), the meadow's reset (R) with the Gym calling him
// up again, and that the arena does not burn. With --stills, a picture a few frames after each moment (shots/gym/).
//   node tools/gym-check.mjs [--secs 14] [--stills] [--variant perfect=ring,break=dark] [--only hung,break] [--tempo normal]
// It proves the moments fire and the page stays whole. Whether they feel good is for people (BRIEF.md §11).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { openLab } from './king-harness.mjs';
import { GYM_BOT } from './gym-bot.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const secs = Number(flag('secs', 14)), stills = args.includes('--stills'), only = flag('only', '').split(',').filter(Boolean), tempo = flag('tempo', 'normal');
const variants = Object.fromEntries(flag('variant', '').split(',').filter(Boolean).map((s) => s.split('=')));
const out = resolve(flag('out', 'shots/gym'));
if (stills) mkdirSync(out, { recursive: true });

const { page, errors, close } = await openLab({ query: 'q=low&gym', width: 960, height: 540 });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
// what each drill must produce with the scripted player
const WANT = {
  slip: { events: ['dash', 'slip', 'perfectSlip'] },
  hung: { events: ['perfectSlip'], fired: ['perfectSlip'] },
  counter: { events: ['perfectSlip', 'counter'], fired: ['counter'] },
  reaction: { events: ['thermalShock'], fired: ['thermalShock'] },
  intercept: { deflect: ['turn', 'ward'], fired: ['deflect'] },
  break: { events: ['break'], fired: ['break'] },
  impact: { events: ['impact'], fired: ['impact'] },
  weight: { events: ['heavyWindup', 'perfectSlip'], fired: ['heavyWindup'] },
  spar: {},
};
// (exchanges he must deliver in `secs`: a reliable rhythm, not one blow in ten seconds)
const RHYTHM = { slip: 4, hung: 4, counter: 4, reaction: 2, intercept: 4, break: 3, weight: 4 };
// a picture: drawn this once (the world is stepped undrawn in between, for speed); where he is on it
async function still(name) {
  const onScreen = await page.evaluate(() => {
    const L = window.lab; L.skipDraw = false; L.step(1 / 60); L.skipDraw = true;
    const K = L.kings.first; if (!K?.entity) return null;
    const p = K.entity.pos.clone(); p.y += 1.4; p.project(L.camera);
    return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1;
  });
  if (name) await page.screenshot({ path: resolve(out, `${name}.jpg`), quality: 80 });
  return onScreen;
}
try {
  await page.evaluate(GYM_BOT, {});
  await page.evaluate(([variants, tempo]) => {
    const L = window.lab;
    for (const [m, v] of Object.entries(variants)) L.director.variant(m, v);
    L.gym.tempo = tempo; L.skipDraw = true;
  }, [variants, tempo]);
  // (the Gym calls him up, out in its arena)
  await page.evaluate(() => { for (let i = 0; i < 120; i++) window.BOT.frame(); });
  await page.waitForFunction(() => window.lab.kings.first?.phase === 'fight' && window.lab.gym.exchange, null, { timeout: 30000 });
  // (the camera's and time's own checks, feel/camera: the world's pace as the moment fires, the snap on a counter,
  // the inversions shown, and how near the eye came to her head; laid over the scripted player's frame)
  await page.evaluate(() => {
    const L = window.lab, B = window.BOT;
    const C = B.cam = { slips: [], counters: [], inks: [], worstInk: 0, nearest: 99, lastInk: 0 };
    L.feelBus.on('feel:fired', (f) => {
      const D = L.director;
      if (f.event === 'perfectSlip') C.slips.push({ variant: f.variant, k: f.k, pace: D.pace, his: Math.min(D.out.foeAbs, D.out.pace) });
      if (f.event === 'counter') C.counters.push({ variant: f.variant, pace: D.out.pace, snapped: D.live.some((x) => x.startsWith('perfectSlip')) });
    });
    const head = new L.THREE.Vector3();
    B.after = () => {
      const ink = L.director.inkShown;
      if (ink && ink !== C.lastInk) { C.inks.push(B.t); while (C.inks.length && B.t - C.inks[0] > 1) C.inks.shift(); C.worstInk = Math.max(C.worstInk, C.inks.length); }
      C.lastInk = ink;
      const f = L.walker.feet; head.set(f.x, f.y + 1.75, f.z);
      if (L.third) C.nearest = Math.min(C.nearest, L.camera.position.distanceTo(head));
    };
    const f0 = B.frame; B.frame = (...a) => { const r = f0(...a); B.after(); return r; };
  });
  const drills = await page.evaluate(() => window.lab.gym.DRILLS.map((d) => d.id));
  const seen = { on: 0, n: 0 };
  for (let n = 0; n < drills.length; n++) {
    const id = drills[n];
    if (only.length && !only.includes(id)) continue;
    await page.evaluate((n) => { const L = window.lab; let g = 0; while (L.gym.index !== n && g++ < 20) L.gym.step(1); }, n);
    // (between drills the meadow is put back and he is called again: waited for)
    await page.evaluate(() => { for (let i = 0; i < 20; i++) window.BOT.frame(); });
    await page.evaluate(() => { for (let i = 0; i < 1800 && window.lab.kings.first?.phase !== 'fight'; i++) window.BOT.frame(); }); // (stepped while waiting: nothing moves unless stepped)
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => { const B = window.BOT; B.fired.length = 0; B.events = {}; B.log.length = 0; B.plan.length = 0; B.shotAt.length = 0; B.slipN = 0; B.cutN = 0; });
    let shots = 0;
    for (let s = 0; s < secs * 60; s += 30) {
      const due = await page.evaluate(() => { const B = window.BOT; for (let k = 0; k < 30; k++) B.frame(); const d = B.shotAt.filter((x) => x.at <= B.t); B.shotAt = B.shotAt.filter((x) => x.at > B.t); return d.map((x) => x.name); });
      if (due.length && shots < 4) { shots++; const on = await still(stills ? `${id}-${shots}-${due[0]}` : null); if (on !== null) { seen.n++; if (on) seen.on++; } }
    }
    const r = await page.evaluate(() => ({ fired: window.BOT.fired, events: window.BOT.events, log: window.BOT.log, ex: window.lab.gym.exchange, st: window.lab.intercept?.stats }));
    const by = {}; for (const f of r.fired) by[`${f.event}:${f.variant}`] = (by[`${f.event}:${f.variant}`] ?? 0) + 1;
    const ev = Object.fromEntries(Object.entries(r.events).filter(([k]) => !k.startsWith('feel:') && k !== 'tell'));
    console.log(`${id.padEnd(10)} exchanges ${r.ex.n}  events ${JSON.stringify(ev)}\n           fired ${JSON.stringify(by)}`);
    const w = WANT[id] ?? {};
    for (const e of w.events ?? []) check((r.events[e] ?? 0) > 0, `${id}: ${e} happened`);
    for (const e of w.fired ?? []) check(r.fired.some((f) => f.event === e), `${id}: the director fired ${e}`);
    for (const how of w.deflect ?? []) check(r.log.some((x) => x.type === 'deflect' && x.how === how), `${id}: deflect by ${how} (${r.log.filter((x) => x.type === 'deflect').map((x) => `${x.how}/${x.shot}${x.returned ? '/back' : ''}`).join(' ') || 'none'})`);
    if (RHYTHM[id]) check(r.ex.n >= RHYTHM[id], `${id}: rhythm, ${r.ex.n} exchanges in ${secs} s (at least ${RHYTHM[id]})`);
    const C = await page.evaluate(() => { const C = window.BOT.cam; const o = JSON.parse(JSON.stringify(C)); C.slips.length = 0; C.counters.length = 0; C.worstInk = 0; C.nearest = 99; return o; });
    // (fatigue: a perfect slip again within 4 s drops time less, 1 - 0.85 k)
    for (const s of C.slips) if (s.variant === 'hung' || s.variant === 'witch') check(s.pace <= 1 - 0.84 * Math.min(1, s.k) && s.his <= 1 - 0.84 * Math.min(1, s.k), `${id}: perfect slip (${s.variant}, k ${s.k.toFixed(2)}) drops time on its own frame (world ${s.pace.toFixed(2)}, his ${s.his.toFixed(2)})`);
    for (const c of C.counters) if (c.variant === 'snap') check(c.pace >= 0.55, `${id}: counter: the world snaps back on the contact frame (pace ${c.pace.toFixed(2)})`);
    check(C.worstInk <= 3, `${id}: at most 3 inversions in any second (${C.worstInk})`);
    if (C.nearest < 99) check(C.nearest >= 0.6, `${id}: the eye never inside her figure (nearest ${C.nearest.toFixed(2)} m)`);
  }
  // Sever: the Cleave's line across a shard in flight, between it and you (its line drawn by hand: a cut as the Cleave makes one)
  if (!only.length || only.includes('intercept')) {
    const sev = await page.evaluate(() => {
      const L = window.lab, B = window.BOT, K = L.kings.first, T = L.THREE;
      let g = 0; while (L.gym.drill.id !== 'intercept' && g++ < 20) L.gym.step(1);
      return new Promise((done) => {
        const go = () => {
          // (stepped meanwhile: nothing moves here unless it is stepped, and the Gym must call him up again)
          // (and the drill set up: it is, 0.3 s of the page's time after he is called, and what it sets up would end the barrage)
          if (K.phase !== 'fight' || L.gym.ready === false) { for (let i = 0; i < 10; i++) B.frame(); return setTimeout(go, 50); }
          K.test.begin({ move: 'barrage', n: 3 });
          let s = null;
          for (let i = 0; i < 90 && !s; i++) { L.step(1 / 60); s = K.shots.list().find((x) => x.kind === 'shard'); }
          if (!s) return done({ ok: false, why: 'no shard flew' });
          const me = L.walker.feet.clone().setY(L.walker.feet.y + 1.1), mid = s.pos.clone().lerp(me, 0.5), n = me.clone().sub(s.pos).normalize();
          const e1 = new T.Vector3(0, 1, 0).cross(n).normalize(), e2 = n.clone().cross(e1).normalize();
          let got = null; const off = L.feelBus.on('deflect', (p) => { got = p; });
          L.intercept.sever({ eye: mid.clone().addScaledVector(e1, -3), n, e1, e2, theta: 0.6, reach: 8 });
          off();
          done({ ok: Boolean(got && got.how === 'sever'), how: got?.how ?? null });
        };
        go();
      });
    });
    check(sev.ok, `intercept: sever (the Cleave's line across a shard) ${JSON.stringify(sev)}`);
  }
  // R: the meadow put back; the Gym calls him up again, and the exchanges go on
  {
    await page.evaluate(() => { const L = window.lab; let g = 0; while (L.gym.drill.id !== 'slip' && g++ < 20) L.gym.step(1); });
    await page.evaluate(() => { for (let i = 0; i < 60; i++) window.BOT.frame(); });
    await page.evaluate(() => { for (let i = 0; i < 1800 && window.lab.kings.first?.phase !== 'fight'; i++) window.BOT.frame(); }); // (stepped while waiting: nothing moves unless stepped)
    await new Promise((r) => setTimeout(r, 400));
    await page.evaluate(() => { const L = window.lab; L.resetMeadow(); for (let i = 0; i < 30; i++) window.BOT.frame(); });
    await page.evaluate(() => { for (let i = 0; i < 1800 && window.lab.kings.first?.phase !== 'fight'; i++) window.BOT.frame(); }); // (stepped while waiting: nothing moves unless stepped)
    await new Promise((r) => setTimeout(r, 400));
    const r = await page.evaluate(() => { const B = window.BOT, L = window.lab, n0 = L.gym.exchange.n; for (let i = 0; i < 6 * 60; i++) B.frame(); return { n0, n1: L.gym.exchange.n, phase: L.kings.first.phase }; });
    check(r.phase === 'fight' && r.n1 > r.n0, `R resets the meadow; the Gym calls him up again and the exchanges go on (${r.n0} → ${r.n1})`);
  }
  // the arena: fire there is tame; it burns out and does not spread
  {
    const r = await page.evaluate(() => {
      const L = window.lab, f = L.walker.feet;
      L.fire.ignite(f.x + 4, f.z, 2.5);
      for (let i = 0; i < 2 * 60; i++) L.step(1 / 60);
      const a = L.fire.burning;
      for (let i = 0; i < 6 * 60; i++) L.step(1 / 60);
      return { tame: L.fire.tame, at2: a, at8: L.fire.burning };
    });
    check(r.tame && r.at8 === 0, `the arena's fire is tame: alight ${r.at2} squares after 2 s, ${r.at8} after 8 s`);
  }
  if (seen.n) check(seen.on / seen.n >= 0.8, `clarity: he is on screen in ${seen.on}/${seen.n} of the moments' frames`);
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
} finally { await close(); }
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);
