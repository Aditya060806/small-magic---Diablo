// THE ASHEN VERDICT, checked (src/king-verdict.js is the contract; king.js `verdict` the executor).
//   mind      (no page) he chooses it as his signature: from 5–10 m, in earnest; no oftener than ~9 s; never twice running
//   page      ?verdict, the practice, at each frame rate (30, 60, 144 Hz), a scripted player answering it four ways:
//     a    stands still: the palm lands; the crescent, 0.567 s later, passes through the 0.6 s grace after a hit; the
//          Verdict lands
//     a2   slips the palm perfectly, comes back in for the counter it gives (to 4.5 m), then stands: the crescent lands
//     d    slips the palm perfectly ASIDE, then does nothing: he glides in on the coil (warp.coil), the crescent lands
//     e    slips the palm perfectly aside, the jump pressed inside the dash (buffered): the crescent is jumped in reach
//     f    slips the palm perfectly aside, then keeps running away: the crescent does not reach them
//     g    slips the palm perfectly BACK, then does nothing: the crescent lands
//     (and in a: his body never passes through theirs (the dive lands short of them and throws them clear; afterwards
//     he is kept off them), measured between his head, his Root and their feet to 1 s after the Verdict)
//     b    slips all three perfectly: VERDICT BROKEN (the opening longer)
//     c    runs out of the palm's reach on its warning, jumps the crescent, dashes out of the ring early
//   and, each time: every warning leads its blow by >= 0.34 s (world time); each blow lands within one frame of the
//   spec; the named events fire once each, in the spec's order, at their frames; the opening's posture x1.6 (and only
//   in it); a perfect slip says which blow it was on the feel bus; no errors.
//   node tools/verdict-check.mjs [--dist dist-combat] [--hz 30,60,144] [--only a,a2,b,c] [--nomind] [--nopage]
import { createMind } from '../src/king-mind.js';
import { VERDICT, FPS } from '../src/king-verdict.js';
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const dist = flag('dist', 'dist-combat'), rates = flag('hz', '30,60,144').split(',').map(Number), only = flag('only', '').split(',').filter(Boolean);
// (--coil keep,max,speed,letGo: the coil's glide tried with other numbers, in the page, for tuning warp.coil)
const coilTry = flag('coil', null)?.split(',').map(Number) ?? null;
let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };

// ------------------------------------------------------------------------------------------------- the mind
if (!args.includes('--nomind')) {
  const seeded = (n) => () => { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; };
  const self = { pos: { x: 0, y: 0, z: 0 }, life: 1, ce: 100, strain: 0, hands: 2, legs: 1, burnt: 0, mend: 1, overload: false, airborne: false, free: true, cancelable: false, domainUp: false, domainR: 48, domainFor: 0, ampUp: false, wardUp: false, resetUsed: false, canAmp: true, canWard: true, canDomain: true, canRift: true, runSpeed: 8.5, dashSpeed: 19 };
  const foe = (dist) => ({ id: 1, kind: 'player', pos: { x: 0, y: 0, z: dist }, vel: { x: 0, z: 0 }, dist, height: 1.8, alive: true, felled: false, guarding: false, airborne: false, casting: null, adapt: null, crowd: 0, nearStructure: null, inHamlet: false });
  const run = (secs, dist, mood, seed) => {
    const m = createMind({ random: seeded(seed) }), out = [];
    if (mood) m.interest(mood);
    let busy = 0;
    for (let t = 0; t < secs; t += 1 / 60) {
      const v = { self: { ...self, free: busy <= 0 }, foes: [foe(dist)], hazards: [], now: t };
      busy -= 1 / 60;
      m.observe(v, 1 / 60);
      const o = m.decide(v, 1 / 60);
      if (o) { out.push({ t, move: o.move }); busy = o.move === 'verdict' ? 4.8 + 0.85 : o.move === 'stalk' || o.move === 'idle' ? 0.5 : 0.8; }
    }
    return { out, mood: m.mood };
  };
  let n = 0, minGap = Infinity, twice = false;
  for (let seed = 1; seed <= 6; seed++) {
    const { out, mood } = run(90, 8, 0.6, seed);
    const at = out.filter((o) => o.move === 'verdict').map((o) => o.t);
    n += at.length;
    for (let i = 1; i < at.length; i++) minGap = Math.min(minGap, at[i] - at[i - 1]);
    for (let i = 1; i < out.length; i++) if (out[i].move === 'verdict' && out[i - 1].move === 'verdict') twice = true;
    if (seed === 1) console.log(`     (seed 1, ${mood}: Verdicts at ${at.map((t) => t.toFixed(1)).join(', ')} s)`);
  }
  ok(n >= 6, `mind: in earnest at 8 m, he gives the Verdict (${n} in 6 × 90 s)`);
  ok(minGap >= 8.9, `mind: no oftener than ~9 s (closest two ${minGap.toFixed(1)} s apart)`);
  ok(!twice, 'mind: never twice running');
  const near = [1, 2, 3].reduce((s, seed) => s + run(60, 3, 0.6, seed).out.filter((o) => o.move === 'verdict').length, 0);
  const far = [1, 2, 3].reduce((s, seed) => s + run(60, 14, 0.6, seed).out.filter((o) => o.move === 'verdict').length, 0);
  const bored = [1, 2, 3].reduce((s, seed) => s + run(60, 8, 0, seed).out.filter((o) => o.move === 'verdict').length, 0);
  ok(near === 0 && far === 0 && bored === 0, `mind: never from 3 m or 14 m, nor in contempt (${near}, ${far}, ${bored})`);
}

// ------------------------------------------------------------------------------------------------- the page
// One Verdict, answered by the plan: for each blow, 'stand', 'perfect' (a dash 0.08 s before it lands, by his own clock,
// to where it leaves them in play), 'run' (away from where his burst stops, from its warning), 'jump' (to be in the air
// over its edge as it passes) or 'out' (a plain dash out, early). Everything is done in the page, a step at a time at `hz`.
function oneVerdict({ hz, plan, jumpAt, dashLen, stopShort }) {
  const L = window.lab, K = L.kings.first, T = K.test, W = L.walker, G = L.guard, P = L.summoner;
  const dt = 1 / hz, rec = window.__rec;
  const H = { palm: 46, crescent: 63, verdict: 94 }, FPS = 30;
  // (wait for him to begin one, the player put back on its feet, whole, square to him)
  let n = 0;
  while (T.verdict?.live && n++ < hz * 8) L.step(dt);
  // (each answered from the same open ground: the practice's own, open meadow; he takes his 8 m from them again)
  rec.events.length = rec.tells.length = rec.slips.length = rec.hurt.length = 0;
  const s0 = T.drill ?? L.world.start, k0 = K.entity.pos; L.teleport(s0.x, s0.z, k0.x, k0.z);
  while (!T.verdict?.live && n++ < hz * 12) L.step(dt);
  if (!T.verdict?.live) return { error: `no Verdict began (${K.debug.act})` };
  P.clear(); W.yaw = Math.atan2(K.entity.pos.x - W.feet.x, K.entity.pos.z - W.feet.z);
  // (begun clean: his balance as fresh as the first's, and no fire left burning about the practice's ground)
  const clean = { posture: T.posture, burning: T.drill && L.fire?.near ? L.fire.near(T.drill.x, T.drill.z, 30) : null };
  const startClock = G.clock, startDist = Math.hypot(K.entity.pos.x - W.feet.x, K.entity.pos.z - W.feet.z);
  const fx0 = { drawn: L.dashFx?.drawn ?? 0, held: L.dashFx?.held ?? 0 };
  const inp = window.__inp, did = {}, posture = {}, log = [];
  // (a world direction for the dash that leaves them `want` m from him, never through him)
  const dashTo = (want, k = K.entity.pos) => {
    const f = W.feet; let best = null, bs = Infinity;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      const ex = f.x + dx * dashLen - k.x, ez = f.z + dz * dashLen - k.z, rx = f.x - k.x, rz = f.z - k.z;
      const along = -(rx * dx + rz * dz), pass = along > 0 && along < dashLen ? Math.abs(rx * dz - rz * dx) : 9;
      if (pass < 1.7) continue;
      const s = Math.abs(Math.hypot(ex, ez) - want);
      if (s < bs) { bs = s; best = [dx, dz]; }
    }
    // (the input's move, in their own frame, for that way)
    const sy = Math.sin(W.yaw), cy = Math.cos(W.yaw);
    return { y: best[0] * sy + best[1] * cy, x: -best[0] * cy + best[1] * sy };
  };
  // (and straight away from a point)
  const dashFrom = (p) => {
    const w = [W.feet.x - p.x, W.feet.z - p.z], l = Math.hypot(...w) || 1, sy = Math.sin(W.yaw), cy = Math.cos(W.yaw);
    return { y: (w[0] * sy + w[1] * cy) / l, x: (-w[0] * cy + w[1] * sy) / l };
  };
  const want = { palm: 5, crescent: 4, verdict: 10 };
  let stop = null; const feet = {}, apart = { root: Infinity, head: Infinity };
  // (aside: square across the line from him; back: straight away from him)
  const aside = () => { const k = K.entity.pos, w = [W.feet.x - k.x, W.feet.z - k.z], l = Math.hypot(...w) || 1, sy = Math.sin(W.yaw), cy = Math.cos(W.yaw), x = -w[1] / l, z = w[0] / l; return { y: x * sy + z * cy, x: -x * cy + z * sy }; };
  for (let i = 0; i < hz * 6.5; i++) {
    const v = T.verdict; if (!v?.live) break;
    const f = v.frame;
    // (where his burst will stop: `stopShort` m short of where they stood as it began; what a player reads off it)
    if (f >= 30 && !stop) { const k = K.entity.pos, d = Math.hypot(W.feet.x - k.x, W.feet.z - k.z); stop = { x: W.feet.x + (k.x - W.feet.x) / d * stopShort, z: W.feet.z + (k.z - W.feet.z) / d * stopShort }; }
    // (his feet as the clip blends out, its last 0.15 s: they should stay where the clip set them down)
    if (v.clip && v.t >= v.dur - 0.15) {
      const now = [T.bone('LFoot'), T.bone('RFoot')];
      feet.from ??= now;
      feet.slide = Math.max(feet.slide ?? 0, ...now.map((p, i) => Math.hypot(p.x - feet.from[i].x, p.z - feet.from[i].z)));
    }
    for (const [id, what] of Object.entries(plan)) {
      if (!(id in H)) continue;
      const left = (H[id] - f) / FPS;
      if (what === 'perfect' && !did[id] && left <= 0.08) { did[id] = true; inp.move = dashTo(want[id]); inp.dash = true; log.push(`${id}: dash at ${f.toFixed(2)}`); }
      if ((what === 'aside' || what === 'back') && !did[id] && left <= 0.08) { did[id] = true; did.dashF = f; inp.move = what === 'aside' ? aside() : dashFrom(K.entity.pos); inp.dash = true; log.push(`${id}: dash ${what} at ${f.toFixed(2)}`); }
      // (buffered: the jump pressed 0.25 s into the palm's dash, kept, and made as the dash lets go; held to the blow)
      if (what === 'buffered' && did.palm && !did[id] && f >= did.dashF + 7.5) { did[id] = true; inp.jump = true; inp.jumpHeld = true; log.push(`${id}: jump pressed in the dash at ${f.toFixed(2)}`); }
      // (runs: on away from him, from the end of the palm's dash until the crescent has gone by)
      if (what === 'runs' && did.palm && f >= did.dashF + 9 && f < H[id] + 2) { inp.move = dashFrom(K.entity.pos); inp.sprint = true; if (!did[id]) { did[id] = true; log.push(`${id}: runs on from ${f.toFixed(2)}`); } }
      if (what === 'out' && !did[id] && f >= 80) { did[id] = true; inp.move = dashFrom(v.mark); inp.dash = true; log.push(`${id}: dash out at ${f.toFixed(2)} (${W.grounded ? 'on the ground' : 'in the air'}, ${inp.jumpHeld ? 'jump held' : ''})`); }
      // (run: straight away from where his burst will stop, from its warning until it lands; a player reading the burst)
      if (what === 'run' && stop && f >= H[id] - 12 && f < H[id]) { inp.move = dashFrom(stop); inp.sprint = true; if (!did[id]) { did[id] = true; log.push(`${id}: run from ${f.toFixed(2)}`); } }
      if (what === 'jump' && !did[id] && left <= jumpAt) { did[id] = true; inp.jump = true; inp.jumpHeld = true; log.push(`${id}: jump at ${f.toFixed(2)}`); }
    }
    // (back in for the counter a slipped palm gives them, until within 4.5 m of him; then they stand)
    if (plan.after === 'return' && did.palm && f >= 50 && f < H.crescent) {
      const k = K.entity.pos, m = dashFrom(k);
      if (Math.hypot(W.feet.x - k.x, W.feet.z - k.z) > 4.5) { inp.move = { x: -m.x, y: -m.y }; inp.sprint = true; if (!did.back) { did.back = true; log.push(`back in from ${f.toFixed(2)}`); } }
    }
    for (const id of Object.keys(H)) if (f >= H[id] && !did[`at${id}`]) { did[`at${id}`] = true; log.push(`@${id} ${Math.hypot(K.entity.pos.x - W.feet.x, K.entity.pos.z - W.feet.z).toFixed(2)} m${W.grounded ? '' : `, feet ${(W.feet.y - L.ground(W.feet.x, W.feet.z)).toFixed(2)} m up`}`); }
    for (const at of [48, 53, 58]) if (f >= at && !did[`d${at}`] && v.coilFrom) { did[`d${at}`] = true; log.push(`${at}: ${Math.hypot(v.coilFrom.x - W.feet.x, v.coilFrom.z - W.feet.z).toFixed(2)} m off where the coil began`); }
    // (what a blow of theirs throws him off balance by: before, in and after the opening)
    if (f >= 10 && posture.before == null) {
      posture.before = T.postureOf(10);
      if (plan.palm === 'stand') { const was = T.posture; T.take({ kind: 'blast', amount: 30, from: P, dir: new L.THREE.Vector3(0, 0, 1) }); posture.realBefore = T.posture - was; }
    }
    if (v.t * FPS >= 100 && posture.inside == null) {
      posture.inside = T.postureOf(10);
      if (plan.palm === 'stand') { const was = T.posture; T.take({ kind: 'blast', amount: 30, from: P, dir: new L.THREE.Vector3(0, 0, 1) }); posture.real = T.posture - was; }
    }
    if (v.t * FPS >= 134 && posture.late == null) posture.late = T.postureOf(10);
    L.step(dt);
    for (const e of (L.why.entries ?? []).slice(-3)) if (e.type === 'dash' && !e.__seen) { e.__seen = true; log.push(`why:${f.toFixed(1)} ${e.ok ? 'dashed' : 'refused ' + e.why} n=${e.n}`); }
    inp.move = { x: 0, y: 0 }; inp.sprint = false; inp.jump = false; if (!did.crescent || (plan.crescent !== 'jump' && plan.crescent !== 'buffered') || (plan.crescent === 'jump' ? W.grounded : f > H.crescent + 1)) inp.jumpHeld = false;
    rec.maxUp = Math.max(rec.maxUp ?? 0, W.feet.y - L.ground(W.feet.x, W.feet.z));
    if (f >= 80) measureApart();
  }
  // (his body and theirs: from the dive to 1 s after the Verdict, as he goes back to his distance)
  function measureApart() {
    const k = K.entity.pos, h = T.bone('Head'), w = W.feet;
    apart.root = Math.min(apart.root, Math.hypot(k.x - w.x, k.z - w.z));
    if (h.y - w.y < 2.0) apart.head = Math.min(apart.head, Math.hypot(h.x - w.x, h.z - w.z));
  }
  const v = T.verdict;
  if (plan.palm === 'stand') for (let i = 0; i < hz * 1.0; i++) { L.step(dt); inp.move = { x: 0, y: 0 }; measureApart(); }
  const dashFx = { drawn: (L.dashFx?.drawn ?? 0) - fx0.drawn, held: (L.dashFx?.held ?? 0) - fx0.held };
  // (and what it leaves behind, for the next to begin clean of: their balance taken, the grass set alight about them)
  if (plan.after === 'dirty') { T.take({ kind: 'blast', amount: 25, from: P, dir: new L.THREE.Vector3(0, 0, 1) }); const k = K.entity.pos; L.fire?.ignite?.((W.feet.x + k.x) / 2, (W.feet.z + k.z) / 2, 3, 1); for (let i = 0; i < hz * 0.3; i++) L.step(dt); clean.lit = L.fire?.near?.(T.drill.x, T.drill.z, 30); }
  return { clean, v, startClock, startDist: +startDist.toFixed(2), events: rec.events.slice(), tells: rec.tells.slice(), slips: rec.slips.slice(), hurt: rec.hurt.slice(), posture, log, life: P.life, feet, apart, dashFx };
}

if (!args.includes('--nopage')) {
  const CASES = {
    a: { plan: { palm: 'stand', crescent: 'stand', verdict: 'stand' }, expect: { palm: 'hit', crescent: 'spared', verdict: 'hit' }, broken: false },
    a2: { plan: { palm: 'perfect', crescent: 'stand', verdict: 'stand', after: 'return' }, expect: { palm: 'perfectDodge', crescent: 'hit', verdict: 'hit' }, broken: false },
    b: { plan: { palm: 'perfect', crescent: 'perfect', verdict: 'perfect', after: 'dirty' }, expect: { palm: 'perfectDodge', crescent: 'perfectDodge', verdict: 'perfectDodge' }, broken: true },
    c: { plan: { palm: 'run', crescent: 'jump', verdict: 'out' }, expect: { palm: 'whiff', crescent: 'jumped', verdict: 'whiff' }, broken: false },
    d: { plan: { palm: 'aside', crescent: 'stand', verdict: 'out' }, expect: { palm: 'perfectDodge', crescent: 'hit', verdict: 'whiff' }, broken: false },
    e: { plan: { palm: 'aside', crescent: 'buffered', verdict: 'out' }, expect: { palm: 'perfectDodge', crescent: 'jumped', verdict: 'whiff' }, broken: false },
    f: { plan: { palm: 'aside', crescent: 'runs', verdict: 'out' }, expect: { palm: 'perfectDodge', crescent: 'whiff', verdict: 'whiff' }, broken: false },
    g: { plan: { palm: 'back', crescent: 'stand', verdict: 'out' }, expect: { palm: 'perfectDodge', crescent: 'hit', verdict: 'whiff' }, broken: false },
  };
  const names = VERDICT.events.map(([, n]) => n), frameOf = Object.fromEntries(VERDICT.events.map(([f, n]) => [n, f]));
  for (const hz of rates) {
    const { page, errors, close } = await openLab('?capture&nopad&nomusic&verdict', { dist }).catch(() => openLab('?capture&nopad&nomusic&verdict', { dist }));
    try {
      await page.evaluate(async (coilTry) => {
        const L = window.lab;
        L.begin?.();
        await L.kings.whenReady;
        L.post.render = () => {};
        const inp = window.__inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
        L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
        const rec = window.__rec = { events: [], tells: [], slips: [], hurt: [] };
        const T = L.kings.first.test;
        if (coilTry) Object.assign(T.verdictSpec.warp.coil, Object.fromEntries(['keep', 'max', 'speed', 'letGo'].map((k, i) => [k, coilTry[i]]).filter(([, x]) => Number.isFinite(x))));
        L.feelBus.on('verdict', (d) => rec.events.push({ name: d.name, frame: d.frame, at: d.elapsedFrame, clock: L.guard.clock, result: d.result, hand: Boolean(d.hand?.L && d.hand?.R), target: Boolean(d.target), mark: Boolean(d.mark), yaw: typeof d.yaw === 'number' }));
        L.feelBus.on('tell', (d) => { if (d.move === 'verdict') rec.tells.push({ kind: d.kind, eta: d.eta, clock: L.guard.clock, frame: T.verdict?.frame }); });
        L.feelBus.on('perfectSlip', (d) => rec.slips.push({ move: d.move, hit: d.verdictHit, heavy: d.heavy }));
        const P = L.summoner, orig = P.takes.bind(P);
        P.takes = (h) => { rec.hurt.push({ move: h.move, amount: +h.amount.toFixed(1), frame: T.verdict?.frame }); orig(h); };
     }, coilTry);
      // (how long a jump takes to put their feet over the crescent's lower edge: measured, while he regards them)
      const jumpAt = await page.evaluate((hz) => {
        const L = window.lab, W = L.walker, inp = window.__inp, dt = 1 / hz, ys = [];
        for (let i = 0; i < hz * 0.3; i++) L.step(dt);
        inp.jump = true; inp.jumpHeld = true;
        for (let i = 0; i < hz * 1.2; i++) { L.step(dt); inp.jump = false; ys.push(W.feet.y - L.ground(W.feet.x, W.feet.z)); }
        inp.jumpHeld = false;
        const over = ys.map((y, i) => [y, (i + 1) * dt]).filter(([y]) => y > 0.6);
        return over.length ? (over[0][1] + over[over.length - 1][1]) / 2 : 0.3;
      }, hz);
      // (and how far a dash carries them, at this rate)
      const dashLen = await page.evaluate((hz) => {
        const L = window.lab, W = L.walker, inp = window.__inp, dt = 1 / hz;
        for (let i = 0; i < hz * 0.6; i++) L.step(dt);
        const a = { ...W.feet }; inp.move = { x: 1, y: 0 }; inp.dash = true;
        for (let i = 0; i < hz * 0.8; i++) { L.step(dt); inp.move = { x: 0, y: 0 }; }
        return Math.hypot(W.feet.x - a.x, W.feet.z - a.z);
      }, hz);
      // (the practice's ground: open meadow, nothing built or grown within 18 m of it)
      const ground = await page.evaluate(() => { const L = window.lab, d = L.kings.first.test.drill; if (!d) return null; const trees = Math.min(...L.world.colliders.filter((c) => !c.tree?.down).map((c) => Math.hypot(c.x - d.x, c.z - d.z) - c.r)); let built = 0; for (let r = 0; r <= 18; r += 3) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r; if (L.ruin?.touches?.(new L.THREE.Vector3(x, L.ground(x, z) + 1.2, z), 0.5)) built++; } return { trees, built }; });
      ok(ground && ground.trees >= 18 && ground.built === 0, `${hz} Hz: the practice is on open meadow (nearest tree or post ${ground?.trees.toFixed(1)} m; ${ground?.built} of 112 points within 18 m in a building)`);
      console.log(`--- ${hz} Hz (a jump is over the edge ${jumpAt.toFixed(2)} s after it begins; a dash carries ${dashLen.toFixed(2)} m)`);
      let lastStart = null, prevId = null, prevLit = null;
      for (const [id, c] of Object.entries(CASES)) {
        if (only.length && !only.includes(id)) continue;
        const r = await page.evaluate(oneVerdict, { hz, plan: c.plan, jumpAt, dashLen, stopShort: VERDICT.warp.cross.stopShort });
        if (r.error) { ok(false, `${hz} Hz ${id}: ${r.error}`); continue; }
        const tag = `${hz} Hz ${id}`, res = r.v.results;
        if (prevId === 'b') ok(r.clean.posture < 1e-6 && r.clean.burning === 0, `${tag}: begun clean after the last left him off balance and the grass alight (posture ${r.clean.posture.toFixed(2)}, ${r.clean.burning} squares burning; ${prevLit} were, 0.3 s after it ended)`);
        prevId = id; prevLit = r.clean.lit;
        if (lastStart != null) ok(r.startClock - lastStart > 5.5 && r.startClock - lastStart < 9, `${tag}: the practice comes round again (${(r.startClock - lastStart).toFixed(2)} s after the last; begun ${r.startDist} m off)`);
        lastStart = r.startClock;
        ok(['palm', 'crescent', 'verdict'].every((h) => res[h] === c.expect[h]), `${tag}: answered ${JSON.stringify(c.plan)} -> ${JSON.stringify(res)} ${r.log.join('; ')}`);
        // (the named events: once each, in order, each at its frame within one step of this rate; and what they carry)
        const ev = r.events.filter((e) => e.name !== 'broken' && e.name !== 'cancel');
        ok(ev.map((e) => e.name).join() === names.join(), `${tag}: the events fire once each, in order (${ev.length} of ${names.length})`);
        // (a broken Verdict's clock stands still in the landing for the opening's extra frames: what comes after, later)
        const due = (e) => frameOf[e.name] + (c.broken && frameOf[e.name] >= VERDICT.beats.rise[0] ? VERDICT.opening.brokenExtra : 0);
        const late = Math.max(...ev.map((e) => (e.at - due(e)) / FPS)), early = Math.min(...ev.map((e) => (e.at - due(e)) / FPS));
        ok(early >= -1e-6 && late <= 1 / hz + 1e-6, `${tag}: each event on its frame (${(early * 1000).toFixed(1)}–${(late * 1000).toFixed(1)} ms after; one step is ${(1000 / hz).toFixed(1)} ms)`);
        ok(ev.every((e) => e.hand && e.target && typeof e.yaw === 'boolean' && e.yaw) && ev.filter((e) => e.frame >= 76).every((e) => e.mark), `${tag}: each event carries his hands, the target, his facing; the mark from 76`);
        // (the blows: each within one frame of the spec; each warned >= 0.34 s ahead in the world's time)
        const hitEv = Object.fromEntries(ev.filter((e) => e.name.startsWith('hit:')).map((e) => [e.name.slice(4), e]));
        const off = VERDICT.hits.map((h) => (hitEv[h.id].at - h.frame));
        ok(off.every((x) => x >= -1e-6 && x <= 1 && x / FPS <= 1 / hz + 1e-6), `${tag}: the blows land on their frames (${off.map((x) => x.toFixed(2)).join(', ')} frames late)`);
        const leads = VERDICT.hits.map((h, i) => hitEv[h.id].clock - (r.tells[i]?.clock ?? Infinity));
        ok(r.tells.length === 3 && leads.every((x) => x >= 0.34 - 1e-6), `${tag}: every blow warned ahead (${leads.map((x) => x.toFixed(3)).join(', ')} s; ${r.tells.map((t) => t.kind).join(', ')})`);
        // (the slips: said on the feel bus, by which blow)
        const want = Object.entries(c.expect).filter(([, x]) => x === 'perfectDodge').map(([h]) => h);
        ok(r.slips.length === want.length && r.slips.every((s, i) => s.move === 'verdict' && s.hit === want[i]), `${tag}: perfect slips said, by blow (${r.slips.map((s) => s.hit).join(', ') || 'none'})`);
        const broke = r.events.filter((e) => e.name === 'broken');
        ok(c.broken ? broke.length === 1 && r.v.broken && Math.abs(r.v.dur * FPS - VERDICT.frames - VERDICT.opening.brokenExtra) < 1e-6 : broke.length === 0 && !r.v.broken, `${tag}: ${c.broken ? 'VERDICT BROKEN: said once, the opening 15 frames longer' : 'not broken'}`);
        // (the opening: x1.6 in it, x1 before it; after 124 only when broken; a real blow in it takes what it says)
        const pk = r.posture.inside / r.posture.before, lk = r.posture.late / r.posture.before;
        ok(Math.abs(pk - VERDICT.opening.posture) < 1e-6 && Math.abs(lk - (c.broken ? VERDICT.opening.posture : 1)) < 1e-6, `${tag}: the opening's posture x${pk.toFixed(2)} (at 134: x${lk.toFixed(2)})`);
        if (r.posture.real != null) ok(Math.abs(r.posture.real / r.posture.realBefore - VERDICT.opening.posture) < 0.01, `${tag}: the same blow, in the opening and before it: x${(r.posture.real / r.posture.realBefore).toFixed(3)} (${r.posture.realBefore.toFixed(2)} -> ${r.posture.real.toFixed(2)})`);
        if (r.v.clip) ok(r.feet.slide != null && r.feet.slide < 0.05, `${tag}: his feet stay put as the clip blends out (${((r.feet.slide ?? NaN) * 100).toFixed(1)} cm)`);
        const hurt = r.hurt.map((h) => `${Math.round(h.frame)}:${h.amount}`).join(' ');
        // (her dashes' afterimages, wisps and motes, while a warning of his was up: held back wherever they would have lain
        // over him on the screen (main.js coversHim); a perfect slip is made in front of him, so some are)
        if (id === 'b') ok(r.dashFx.held > 0, `${tag}: her dash's effects stood down over him while his warnings were up (${r.dashFx.held} frames held back, ${r.dashFx.drawn} drawn clear of him)`);
        if (id === 'a') ok(r.hurt.length === 3 && r.life < 100, `${tag}: what reached them (frame:amount ${hurt}; the crescent's met the grace)`);
        // (bodies do not pass through each other: his Root never nearer their feet than both bodies (0.55 + 0.38 m), his
        // head, below 2 m over their feet, never inside their figure)
        if (id === 'a') ok(r.apart.root >= 0.9 && r.apart.head >= 0.45, `${tag}: his body never through theirs, from the dive to 1 s after (Root ${r.apart.root.toFixed(2)} m, head ${r.apart.head.toFixed(2)} m)`);
      }
      const bad = errors.filter((e) => !/404|GPU stall|no buildings|WebGPU|powerPreference|preloaded using link preload/i.test(e));
      ok(!bad.length, `${hz} Hz: no errors${bad.length ? `: ${bad.slice(0, 3).join(' | ')}` : ''}`);
    } finally { await close(); }
  }
}
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
