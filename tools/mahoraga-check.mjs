// Plays the Ten Shadows' summoning through, headless, the clock stepped by hand, and says what happened: the words, the
// summoning, the fight (he hunts; spells strike him; he adapts), his fall and subjugation (kept), the tamed summoning,
// his being sent to strike, and the meadow put back. Takes stills along the way (shots/work/mh-*.png).
//   node tools/mahoraga-check.mjs [--stills | --no-render] [--only summon|fight|tame|damage|ai|shrine|jolt|arsenal|voidally|allytime] [--size 1280x720] [--query ""]
// (shrine: the Shrine on him, learned step by step, walked through, turned aside, and broken; jolt: the wheel knocked out
// of what it takes apart; arsenal: what is built torn out and thrown, struck back at him out of stopped time; voidally:
// Unlimited Void spares his own, however far off; allytime: his own comes to move in their stopped time, unhurt)
// Runs dist/ (npm run build first), served here.
import { mkdirSync, createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const stills = args.includes('--stills'), only = flag('only', '');
const noRender = !stills && args.includes('--no-render');
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const root = resolve(here, 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let failed = false;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed = true; };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall|no buildings|WebGPU|powerPreference/i.test(m.text())) problems.push(`${m.type()}: ${m.text().slice(0, 500)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message.slice(0, 400)} ${(e.stack ?? '').split('\n').slice(1, 5).join(' | ').slice(0, 600)}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async (noRender) => {
    const L = window.lab;
    L.begin?.();
    localStorage.removeItem('small-magic.mahoraga');
    L.mahoraga.tamed = false;
    await L.mahoraga.whenReady;
    if (noRender) L.post.render = () => {};
    window.__takes = L.summoner.takes;
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    // (out on open ground, facing along the meadow)
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    L.third = true;
    L.step(1 / 60, 30);
  }, noRender);

  // (for the cases below: a stepped clock, waits, the time spell, the Void, the Shrine, and the Divine General called up)
  await page.evaluate(() => {
    const L = window.lab, S = L.spells, M = L.mahoraga, H = (window.H = {});
    H.inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 };
    H.step = (s, each) => { for (let i = 0, n = Math.max(1, Math.round(s * 60)); i < n; i++) { each?.(); L.step(1 / 60, 1); } };
    H.until = (f, most, each) => { let t = 0; while (!f() && t < most) { each?.(); L.step(1 / 60, 1); t += 1 / 60; } return f() ? +t.toFixed(2) : null; };
    H.fresh = (tamed = false) => { L.setInput(() => H.inp); H.inp.strafe = false; if (L.time.stopped) L.time.toggle(); L.summoner.takes = window.__takes; L.reset(); H.step(1.5); M.tamed = tamed; M.ritual = false; L.third = true; const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); H.step(0.3); L.summoner.takes = () => {}; };
    H.summon = () => { S.select(L.keyIndex('mahoraga')); H.step(0.2); S.press(); H.step(M.tamed && !M.ritual ? 2.6 : 4.3); S.release(); return H.until(() => (M.tamed && !M.ritual ? M.ally.phase === 'ally' : M.wild.phase === 'fight'), 16); };
    H.stop = () => { S.select(L.keyIndex('time')); H.step(0.1); S.press(); H.step(0.05); S.release(); return H.until(() => L.time.phase === 'still', 4); };
    H.void = () => { S.select(L.keyIndex('domain')); H.step(0.2); S.press(); H.step(1.6); S.release(); return H.until(() => L.domain.phase === 'open', 4); };
    H.shrine = (r = 24) => { S.select(L.keyIndex('shrine')); H.step(0.2); S.press(); H.step(0.15); L.shrine.vow(r - L.shrine.size); L.shrine.choose(1); H.step(0.1); S.release(); return H.until(() => L.shrine.phase === 'live', 5); };
    H.ahead = (d) => { const f = L.walker.feet, y = L.walker.yaw; return [f.x + Math.sin(y) * d, f.z + Math.cos(y) * d]; };
  });
  const shot = async (name) => { if (stills) await page.screenshot({ path: resolve(out, `mh-${name}.png`) }); };
  const step = (sec, each = '') => page.evaluate(([sec, each]) => { const L = window.lab; for (let i = 0; i < Math.round(sec * 60); i++) { if (each) (0, eval)(each); L.step(1 / 60, 1); } return { phase: L.mahoraga.phase, life: L.mahoraga.life, felled: L.summoner.felled, turns: L.mahoraga.adapt.turns }; }, [sec, each]);
  const state = () => page.evaluate(() => { const L = window.lab, M = L.mahoraga; return { phase: M.phase, life: +M.life.toFixed(3), felled: L.summoner.felled, turns: M.adapt.turns, known: M.adapt.known.map((k) => `${k.kind}:${k.level}`).join(' '), at: [M.at.x.toFixed(1), M.at.z.toFixed(1)], you: [L.walker.feet.x.toFixed(1), L.walker.feet.z.toFixed(1)], tamed: M.tamed, kept: localStorage.getItem('small-magic.mahoraga'), entities: L.entities.list.map((e) => e.name).join(',') }; });

  if (!only || only === 'summon' || only === 'fight') {
    // ---- the words: let go too soon, and nothing comes ----
    await page.evaluate(() => { const L = window.lab; L.spells.select(11); L.spells.press(); });
    await step(1.5);
    await shot('words');
    await page.evaluate(() => window.lab.spells.release());
    let s = await step(1.5);
    ok(s.phase === 'idle' || s.phase === 'fizzle', `let go after 1.5 s: nothing comes (${s.phase})`);
    await step(1.5);
    // ---- said to the end ----
    await page.evaluate(() => window.lab.spells.press());
    for (const [t2, name] of [[0.6, 'sign'], [1.9, 'words2'], [1.75, 'commit']]) { await step(t2); await shot(name); }
    await page.evaluate(() => window.lab.spells.release());
    s = await state();
    ok(s.phase === 'summon', `said to the end, let go: the summoning goes on (${s.phase})`);
    for (const [t2, name] of [[0.9, 'surge'], [0.9, 'wheel'], [1.6, 'rise1'], [1.3, 'rise2'], [1.0, 'still'], [1.2, 'turn'], [0.5, 'arrive'], [0.5, 'arrive2'], [1.4, 'free']]) { await step(t2); await shot(name); }
    s = await state();
    ok(s.phase === 'fight', `he has come, and hunts (${s.phase}; entities ${s.entities})`);
  }
  if (only === 'look') {
    // ---- his attacks, seen: they strafe about him and cannot be felled; stills every so often ----
    await page.evaluate(() => { const L = window.lab; L.summoner.takes = ((t) => (h) => { if (h.kind !== 'blow') t(h); else t({ ...h, kind: 'shock' }); })(L.summoner.takes); L.spells.select(11); L.spells.press(); });
    await step(4.3);
    await page.evaluate(() => window.lab.spells.release());
    await step(8.4);
    for (let i = 0; i < 28; i++) {
      await page.evaluate((i) => window.lab.setInput(() => ({ move: { x: Math.sin(i * 0.7), y: -0.4 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' })), i);
      const s = await step(0.35);
      const d = await page.evaluate(() => JSON.stringify(window.lab.mahoraga.debug.act));
      console.log(`     ${i} ${s.phase} ${d}`);
      await shot(`look${String(i).padStart(2, '0')}`);
    }
  }
  if (!only || only === 'fight') {
    // ---- he comes for them: they stand still, and are felled ----
    let s;
    for (let i = 0; i < 80; i++) { s = await step(0.5); if (s.felled || s.phase !== 'fight') break; if (i % 6 === 1) await shot(`hunt${i}`); }
    s = await state();
    ok(s.felled, `standing still, they are felled (${JSON.stringify(s)})`);
    await shot('felled');
    s = await step(3);
    ok(s.phase === 'depart' || s.phase === 'idle', `felled: the ritual is void, he goes (${s.phase})`);
    await shot('depart');
    for (let i = 0; i < 40 && (s.phase !== 'idle' || s.felled); i++) s = await step(0.5);
    s = await step(1);
    ok(s.phase === 'idle' && !s.felled, `he is gone, and they are up again (${s.phase}, felled ${s.felled})`);
    // ---- again: and this time he is fought ----
    await page.evaluate(() => { const L = window.lab; L.spells.select(11); L.spells.press(); });
    await step(4.3);
    await page.evaluate(() => window.lab.spells.release());
    for (let i = 0; i < 30 && s.phase !== 'fight'; i++) s = await step(0.5);
    s = await state();
    ok(s.phase === 'fight', `summoned again (${s.phase})`);
    // (fire, again and again, until he has learned it)
    const before = s.life;
    await page.evaluate(() => { const L = window.lab; L.summoner.takes = ((t) => (h) => { if (h.kind !== 'blow') t(h); })(L.summoner.takes); });
    for (let i = 0; i < 26; i++) {
      await page.evaluate(() => { const L = window.lab, M = L.mahoraga; M.entity.takes({ kind: 'fire', amount: 60, dir: new L.THREE.Vector3(1, 0, 0) }); });
      s = await step(0.35);
      if (i === 3) await shot('burnt');
    }
    s = await state();
    ok(s.turns >= 1 && /fire:[1-4]/.test(s.known), `struck with fire over and over, he adapts to it (${s.known}; turns ${s.turns}; life ${before} -> ${s.life})`);
    await shot('adapted');
    // (the Void Lance: a great hit; and the Cleave, and frost)
    await page.evaluate(() => { const L = window.lab, M = L.mahoraga; M.entity.takes({ kind: 'cold', amount: 90 }); M.entity.takes({ kind: 'slash', amount: 480 }); });
    s = await step(4);
    console.log('     after frost and a cut:', (await state()).known);
    // ---- brought down: Nova Within, everywhere, before he knows it ----
    await page.evaluate(() => { const L = window.lab, M = L.mahoraga; M.entity.takes({ kind: 'nova', amount: 2900 }); });
    s = await step(0.2);
    ok(s.phase === 'fall', `annihilation he has not learned brings him down (${s.phase})`);
    for (const [t2, name] of [[1.2, 'fall1'], [1.5, 'kneel'], [1.5, 'halt'], [2, 'gone'], [1.2, 'subjugated']]) { await step(t2); await shot(name); }
    s = await state();
    ok(s.tamed && /"tamed":true/.test(s.kept ?? ''), `subjugated, and kept (${s.kept})`);
    s = await step(7);
    ok(s.phase === 'idle', `he is gone (${s.phase})`);
    await page.evaluate(() => { window.lab.summoner.takes = window.__takes; });
  }
  if (!only || only === 'tame') {
    if (only === 'tame') await page.evaluate(() => { window.lab.mahoraga.tamed = true; });
    // ---- tamed: he comes at their side ----
    await page.evaluate(() => { const L = window.lab; L.spells.select(11); L.spells.press(); });
    await step(2.5);
    await page.evaluate(() => window.lab.spells.release());
    await step(2.6);
    let s = await state();
    ok(s.phase === 'ally', `tamed, he comes up at their side (${s.phase})`);
    await shot('ally');
    // (they walk; he keeps at their side)
    await page.evaluate(() => window.lab.setInput(() => ({ move: { x: 0, y: 1 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0.004, y: 0 }, zoom: 0, device: 'keyboard' })));
    await step(5);
    await page.evaluate(() => window.lab.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' })));
    s = await state();
    const d = Math.hypot(s.at[0] - s.you[0], s.at[1] - s.you[1]);
    ok(d < 14, `he keeps with them as they walk (${d.toFixed(1)} m off)`);
    await shot('ally-walk');
    // (a press sends him where the staff points)
    await page.evaluate(() => { const L = window.lab; L.follow.pitch = 0.25; L.spells.press(); });
    await step(0.15);
    await page.evaluate(() => window.lab.spells.release());
    await step(4);
    await shot('ally-strike');
    // (held, he goes)
    await page.evaluate(() => window.lab.spells.press());
    await step(1.4);
    await page.evaluate(() => window.lab.spells.release());
    s = await step(3);
    ok(s.phase === 'dismiss' || s.phase === 'idle', `held, he goes (${s.phase})`);
    // ---- the ritual again, from Settings, and R puts the meadow back mid-fight ----
    await step(3);
    await page.evaluate(() => { const L = window.lab; L.mahoraga.ritual = true; L.spells.press(); });
    await step(4.3);
    await page.evaluate(() => window.lab.spells.release());
    s = await step(9);
    ok(s.phase === 'fight', `the ritual, untamed, again (${s.phase})`);
    await page.evaluate(() => window.lab.reset());
    s = await step(0.5);
    ok(s.phase === 'idle' && !s.felled, `R: he is gone, and the meadow put back (${s.phase})`);
    s = await state();
    ok(!/Mahoraga/.test(s.entities), `nothing of him is left among what can be struck (${s.entities})`);
  }
  if (!only || only === 'damage') {
    // ---- what is done to him is seen, and only the wheel mends it ----
    await page.evaluate(() => { const L = window.lab; L.mahoraga.clear(); L.mahoraga.tamed = false; L.summoner.takes = () => {}; });
    await step(1.5);
    await page.evaluate(() => { const L = window.lab; L.spells.select(11); L.spells.press(); });
    await step(4.3);
    await page.evaluate(() => window.lab.spells.release());
    for (let i = 0, s = null; i < 30 && s?.phase !== 'fight'; i++) s = await step(0.5);
    const look = () => page.evaluate(() => { const M = window.lab.mahoraga, d = M.debug; return { phase: M.phase, life: M.life, damage: d.damage, out: d.out, armOff: d.armOff, fore: d.fore, mending: d.mending, act: d.act, turns: M.adapt.turns }; });
    const take = (kind, amount) => page.evaluate(([kind, amount]) => { const L = window.lab, M = L.mahoraga; M.entity.takes({ kind, amount, dir: new L.THREE.Vector3(Math.sin(1), 0, Math.cos(1)) }); }, [kind, amount]);
    // (the eye on him, near)
    const near = () => page.evaluate(() => { const L = window.lab, a = L.mahoraga.at, f = L.walker.feet, dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz) || 1; L.view([a.x + dx / d * 10, a.y + 4.2, a.z + dz / d * 10], [a.x, a.y + 3.6, a.z]); });
    let s = await look();
    ok(s.phase === 'fight' && s.damage === 0 && s.out === 0 && !s.armOff, `he comes whole (${JSON.stringify(s)})`);
    await take('slash', 480); await step(0.4);
    s = await look();
    ok(s.armOff && s.fore === 0 && Math.abs(s.damage - (1 - s.life)) < 0.02, `a Cleave takes his forearm off, and he is as broken as his life says (${JSON.stringify(s)})`);
    if (stills) { await near(); await step(0.05); await shot('dmg-torn'); }
    const graze = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, orb = L.purple;
      const point = M.at.clone().add(new L.THREE.Vector3(-2.2, 2.5, 4.7));
      const original = Object.fromEntries(['phase', 'centre', 'radius'].map((key) => [key, Object.getOwnPropertyDescriptor(orb, key)]));
      let phase = 'fly';
      Object.defineProperties(orb, {
        phase: { get: () => phase, configurable: true },
        centre: { get: () => point, configurable: true },
        radius: { get: () => 3.3, configurable: true },
      });
      try {
        const before = M.life;
        L.step(1 / 20);
        const first = M.life;
        point.x += 4.4;
        phase = 'fade';
        L.step(1 / 20);
        return { before, first, after: M.life };
      } finally { Object.defineProperties(orb, original); }
    });
    ok(graze.before === graze.first && graze.after < graze.first, `a grazing Void Lance hits between frames as flight ends (${JSON.stringify(graze)})`);
    await step(0.3);
    s = await look();
    ok(s.out >= 2 && s.damage > 0.4, `more, and pieces are out of him (${JSON.stringify(s)})`);
    if (stills) { await near(); await step(0.05); await shot('dmg-broken'); }
    // (until the wheel turns nothing closes; nor does he punch or throw)
    const was = await page.evaluate(() => { const L = window.lab, M = L.mahoraga, n0 = M.adapt.turns; let least = 1, left = false; for (let i = 0; i < 900 && M.adapt.turns === n0; i++) { L.step(1 / 60, 1); if (M.adapt.turns === n0) { least = Math.min(least, M.debug.damage); left ||= /^(punch|throw)/.test(M.debug.act); } } return { least, left, damage: M.debug.damage, out: M.debug.out, turned: M.adapt.turns > n0 }; });
    ok(was.turned && was.least > 0.4 && !was.left, `until the wheel turns nothing of it closes, and he neither punches nor throws (${JSON.stringify(was)})`);
    if (stills) for (const [t2, name] of [[0, '0'], [0.3, '1'], [0.2, '2'], [0.2, '3'], [0.3, '4'], [0.4, '5']]) { await near(); await step(t2); await shot(`dmg-mend${name}`); }
    else await step(1.4);
    s = await look();
    ok(!s.mending && !s.armOff && s.fore === 1 && s.damage < was.damage && s.out < was.out && Math.abs(s.damage - (1 - s.life)) < 0.03, `it turns: his forearm is back, pieces have closed, and what is left is what his life says (${JSON.stringify(s)})`);
    // (nothing mends him but the wheel)
    for (let i = 0; i < 40 && (i < 12 || (await look()).mending); i++) await step(0.5);
    const quiet = await page.evaluate(() => { const L = window.lab, M = L.mahoraga, n0 = M.adapt.turns, d0 = M.debug.damage, l0 = M.life; for (let i = 0; i < 360; i++) L.step(1 / 60, 1); return { d0, d1: M.debug.damage, l0, l1: M.life, turns: M.adapt.turns - n0 }; });
    ok(quiet.turns > 0 || (quiet.l1 === quiet.l0 && Math.abs(quiet.d1 - quiet.d0) < 1e-3), `left alone, no life comes back to him, and nothing closes (${JSON.stringify(quiet)})`);
    await take('nova', 2900); await take('nova', 2900); await step(5);
    s = await look();
    ok(s.phase === 'fall' && s.damage > 0.99 && !s.mending, `brought down, the wheel spins and he is not mended (${JSON.stringify(s)})`);
    await page.evaluate(() => window.lab.reset()); await step(0.3);
    s = await look();
    ok(s.damage === 0 && s.out === 0 && !s.armOff && s.fore === 1, `R: he is whole for the next time (${JSON.stringify(s)})`);
    await page.evaluate(() => { window.lab.summoner.takes = window.__takes; });
  }
  if (!only || only === 'ai') {
    // ---- how he fights: measured, against someone who does one thing the whole while ----
    const fight = async (name, seconds, script, start = 14) => {
      await page.evaluate(() => { const L = window.lab; L.summoner.takes = window.__takes; L.reset(); L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' })); });
      await step(1.5);
      await page.evaluate(() => { const L = window.lab; L.mahoraga.tamed = false; const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); L.spells.select(11); L.spells.press(); });
      await step(4.3);
      await page.evaluate(() => window.lab.spells.release());
      for (let i = 0, s = null; i < 30 && s?.phase !== 'fight'; i++) s = await step(0.5);
      const r = await page.evaluate(async ([seconds, script, start]) => {
        const L = window.lab, M = L.mahoraga, F = L.walker.feet, S0 = L.world.start, run = (0, eval)(script), dt = 1 / 60;
        // (struck, they are thrown, and counted, and not felled)
        let blows = 0;
        L.summoner.takes = (h) => { if (h.kind === 'blow') blows++; window.__takes({ ...h, kind: 'push', amount: 0 }); };
        const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' };
        L.setInput(() => inp);
        const o = { states: {}, acts: {}, fast: 0, still: 0, mend: 0, held: 0, air: 0 };
        M.at.set(F.x + Math.sin(S0.yaw) * start, 0, F.z + Math.cos(S0.yaw) * start);
        let act = '-', px = M.at.x, pz = M.at.z, t = 0, done = 0;
        for (; t < seconds && M.phase === 'fight'; t += dt) {
          inp.move.x = inp.move.y = 0; inp.sprint = false;
          // (the page let go of now and then: a minute of it drawn in one go, and the card gives the page up)
          if (++done % 120 === 0) await new Promise((next) => setTimeout(next, 0));
          run({ L, M, F, inp, t, aim: (h = 3) => { const dx = M.at.x - F.x, dz = M.at.z - F.z; L.walker.yaw = Math.atan2(dx, dz); L.walker.pitch = Math.atan2(h - 1.6, Math.hypot(dx, dz)); } });
          L.step(dt, 1);
          const d = M.debug, k = d.act.split(' ')[0], v = Math.hypot(M.at.x - px, M.at.z - pz) / dt;
          px = M.at.x; pz = M.at.z;
          o.states[d.state] = (o.states[d.state] ?? 0) + dt;
          if (!['burst', 'leap', 'thrown', 'dodge', 'stagger', 'punch', 'grab', 'swing'].includes(k) && !d.slide && !d.air) { if (v > 3.4) o.fast += dt; if (v < 0.3) o.still += dt; }
          if (k !== act) {
            if (k !== '-') { o.acts[k] = (o.acts[k] ?? 0) + 1; if (['swing', 'chop', 'punch', 'stomp'].includes(k) && d.dist > 9.6) o.air++; }
            act = k;
          }
          if (d.state === 'mend') o.mend += dt;
          if (d.caught) o.held += dt;
        }
        o.t = t; o.blows = blows; o.turns = M.adapt.turns; o.known = M.adapt.known.map((k) => `${k.kind}:${k.level}`).join(' '); o.phase = M.phase; o.life = +M.life.toFixed(2);
        for (const k in o.states) o.states[k] = +o.states[k].toFixed(1);
        for (const k of ['fast', 'still', 'mend', 'held', 't']) o[k] = +o[k].toFixed(1);
        L.summoner.takes = window.__takes;
        return o;
      }, [seconds, script, start]);
      if (seconds) console.log(`     ${name}: ${JSON.stringify(r)}`);
      return r;
    };
    let r = await fight('stands', 25, '(o) => { o.aim(); }');
    ok(r.blows >= 2 && r.fast < 0.3 && r.air === 0 && r.still > 5, 'against one who stands: he strikes them, never runs, strikes at nothing, and is still for much of it');
    r = await fight('kites', 45, '(o) => { o.aim(); o.inp.move.y = -1; o.inp.move.x = 0.75; o.inp.sprint = true; }');
    ok(r.fast < 0.5 && r.air === 0 && (r.acts.burst ?? 0) + (r.acts.leap ?? 0) >= 3 && r.blows >= 1, 'against one who keeps off: he bursts and leaps, does not run, and gets to them');
    r = await fight('backs away', 40, '(o) => { o.aim(); o.inp.move.y = -1; }');
    ok(r.fast < 0.5 && r.blows >= 3 && (r.acts.swing ?? 0) >= 2, 'against one who only walks backward: that is not enough');
    const throws = 'o.aim(); const w = Math.floor(o.t / 0.6); if (w !== window.__w) { window.__w = w; o.L.spells.press(); } else if (o.t % 0.6 > 0.25) o.L.spells.release();';
    r = await fight('one spell', 60, `(o) => { if (o.t < 0.02) o.L.spells.select(0); ${throws} }`, 16);
    ok(/fire:[34]/.test(r.known) && r.blows >= 1 && r.fast < 0.5, 'against one spell over and over: he learns it and keeps attacking');
    r = await fight('many spells', 60, `(o) => { const n = Math.floor(o.t / 4) % 3; if (n !== window.__n || o.t < 0.02) { window.__n = n; o.L.spells.select(n); } ${throws} if (Math.floor(o.t * 2) !== window.__h) { window.__h = Math.floor(o.t * 2); const k = ['slash', 'blast', 'void', 'fire', 'cold', 'wind'][window.__h % 6]; o.M.entity.takes({ kind: k, amount: 60, dir: new o.L.THREE.Vector3(1, 0, 0) }); } }`);
    ok(r.mend <= r.t * 0.26 && r.blows >= 1, 'against many at once: the wheel does not hold him for more than a quarter of it');
    r = await fight('flies', 30, '(o) => { o.aim(0); o.L.walker.flying = true; o.F.y = Math.max(o.F.y, o.L.world.ground(o.F.x, o.F.z) + 9); }');
    ok((r.acts.leap ?? 0) + (r.acts.throw ?? 0) >= 2, 'against one who flies: he leaps and throws');
    // ---- the wheel: a quarter turn for each step ----
    const turn = await page.evaluate(() => { const L = window.lab, M = L.mahoraga, w0 = M.debug.wheelWant, n0 = M.adapt.turns; M.adapt.expose('nova', 2000); for (let i = 0; i < 1200 && M.adapt.level('nova') < 4; i++) { L.step(1 / 60, 1); M.adapt.expose('nova', 5); } L.step(1 / 60, 30); return { by: (M.debug.wheelWant - w0) / (Math.PI / 2), turns: M.adapt.turns - n0 }; });
    ok(Math.abs(turn.by - turn.turns) < 1e-6 && turn.turns >= 4, `a quarter turn for each step (${JSON.stringify(turn)})`);
    // ---- held: and let go of, however it ends ----
    for (const how of ['hurled', 'torn', 'time', 'felled', 'killed', 'reset']) {
      await fight('held', 0, '() => {}', 6);
      const got = await page.evaluate((how) => {
        const L = window.lab, M = L.mahoraga, P = L.summoner, F = L.walker.feet, out = { acts: {} };
        let was = '-';
        // (stood before him until his hand closes)
        for (let i = 0; i < 3600 && !M.debug.caught && M.phase === 'fight'; i++) { const a = M.at, y = +M.debug.yaw; F.set(a.x + Math.sin(y) * 3.2, 0, a.z + Math.cos(y) * 3.2); F.y = L.world.ground(F.x, F.z); P.clear(); L.step(1 / 60, 1); const k = M.debug.act.split(' ')[0]; if (k !== was && k !== '-') out.acts[k] = (out.acts[k] ?? 0) + 1; was = k; }
        out.caught = M.debug.caught; out.held = P.held && P.locked;
        L.step(1 / 60, 22); out.up = +(F.y - L.world.ground(F.x, F.z)).toFixed(1);
        if (how === 'torn') M.entity.takes({ kind: 'slash', amount: 480, dir: new L.THREE.Vector3(1, 0, 0) });
        if (how === 'time') { L.spells.select(L.SPELLS?.findIndex?.((s) => s.key === 'time') ?? 5); const was = Object.getOwnPropertyDescriptor(L.time, 'phase'); Object.defineProperty(L.time, 'phase', { get: () => 'held', configurable: true }); L.step(1 / 60, 4); Object.defineProperty(L.time, 'phase', was); }
        if (how === 'felled') P.takes({ kind: 'blow', amount: 200, dir: new L.THREE.Vector3(1, 0, 0), push: 2, lift: 1, from: M.entity });
        if (how === 'killed') M.entity.takes({ kind: 'nova', amount: 6000 });
        if (how === 'reset') L.reset();
        L.step(1 / 60, how === 'hurled' ? 40 : 4);
        out.after = P.held; out.life = P.life; out.felled = P.felled; out.phase = M.phase;
        return out;
      }, how);
      ok(got.caught && got.held && got.up > 1 && !got.after, `he takes hold of them, lifts them, and lets go: ${how} (${JSON.stringify(got)})`);
      if (how === 'hurled') ok(got.life < 100 && !got.felled, 'the throw damages the player');
      if (how === 'felled') ok(got.felled, 'the fatal blow actually fells the grabbed player');
    }
  }
  if (!only || only === 'shrine') {
    // ---- the Shrine: it takes him apart, and rocks him; he learns it, a step at a time, slowly ----
    let r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H;
      H.fresh(); const summoned = H.summon();
      const [x, z] = H.ahead(9); W.place(x, z);
      const life0 = M.life, live = H.shrine(26);
      let staggers = 0, was = '', least = 1, seen = 0, said = 0;
      const t = H.until(() => L.shrine.phase === 'idle' || M.wild.phase !== 'fight', 14, () => { const a = W.debug.act.split(' ')[0]; if (a !== was && a === 'stagger') staggers++; was = a; least = Math.min(least, M.life); if (W.debug.storm) seen++; });
      return { summoned, live, t, life0, life: +M.life.toFixed(3), least: +least.toFixed(3), staggers, seen, phase: M.wild.phase, known: M.adapt.known.map((k) => `${k.kind}:${k.level}:${k.toward.toFixed(2)}`).join(' '), level: M.adapt.level('shrine'), slash: M.adapt.level('slash'), said };
    });
    console.log(`     shrine, the first: ${JSON.stringify(r)}`);
    ok(r.live !== null && r.seen > 30 && r.least < r.life0 - 0.1, `the Shrine cuts him: he is in its storm, and it takes him apart (${r.life0} -> ${r.least})`);
    ok(r.staggers >= 1, `not yet learned, it rocks him (${r.staggers} times)`);
    ok(/shrine:/.test(r.known) && (r.level >= 1 || r.phase !== 'fight'), `he is shown it as the Shrine, not the Cleave, and learns it, or is ended by it (${r.known}; ${r.phase})`);
    // (learned twice: he walks on through it, leaning into it)
    r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H;
      H.fresh(); H.summon();
      const need = (lv) => { M.adapt.expose('shrine', M.adapt.need('shrine'), 0); H.until(() => M.adapt.level('shrine') >= lv, 8); };
      need(1); need(2);
      H.step(1.6);
      const [x, z] = H.ahead(16); W.place(x, z);
      const life0 = M.life; H.shrine(26);
      const d0 = Math.hypot(W.debug.at.x - L.walker.feet.x, W.debug.at.z - L.walker.feet.z);
      let staggers = 0, was = '', walked = 0, px = W.debug.at.x, pz = W.debug.at.z;
      H.step(3.5, () => { const a = W.debug.act.split(' ')[0]; if (a !== was && a === 'stagger') staggers++; was = a; const p = W.debug.at; walked += Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z; });
      const d1 = Math.hypot(W.debug.at.x - L.walker.feet.x, W.debug.at.z - L.walker.feet.z);
      return { level: M.adapt.level('shrine'), life0: +life0.toFixed(3), life: +M.life.toFixed(3), staggers, d0: +d0.toFixed(1), d1: +d1.toFixed(1), walked: +walked.toFixed(1), storm: W.debug.storm };
    });
    console.log(`     shrine, learned twice: ${JSON.stringify(r)}`);
    ok(r.level >= 2 && r.walked > 3 && r.d1 < r.d0 - 2 && r.staggers <= 1, `learned twice over, he walks on through it, at them (${r.d0} -> ${r.d1} m; staggered ${r.staggers})`);
    // (learned three times: most of its cuts ring off him; and four: he cuts it open from inside, and is mended for it)
    r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H;
      H.fresh(); H.summon();
      for (const lv of [1, 2, 3]) { M.adapt.expose('shrine', M.adapt.need('shrine'), 0); H.until(() => M.adapt.level('shrine') >= lv, 8); }
      H.step(1.6);
      const [x, z] = H.ahead(10); W.place(x, z);
      const life0 = M.life; H.shrine(26);
      let gold = 0; const n0 = W.debug.said.length;
      H.step(2.5, () => { const s = W.debug.said; if (s[s.length - 1] === 'deflect') gold++; });
      const three = { level: M.adapt.level('shrine'), lost: +(life0 - M.life).toFixed(3), gold };
      // (to the end of it, and it is let fall; then the fourth, and the next)
      H.until(() => L.shrine.phase === 'idle', 12);
      M.adapt.expose('shrine', M.adapt.need('shrine'), 0); H.until(() => M.adapt.level('shrine') >= 4, 8); H.step(1.6);
      W.entity.takes({ kind: 'nova', amount: 900 });
      H.step(1.4);
      const before = M.life, [x2, z2] = H.ahead(10); W.place(x2, z2);
      H.shrine(26);
      const t0 = L.shrine.phase;
      let broke = null, cut = false, most = 0;
      const t = H.until(() => L.shrine.phase === 'fall' || L.shrine.phase === 'idle', 8, () => { cut ||= /worldcut/.test(W.debug.act); most = Math.max(most, M.life); });
      broke = { t, phase: L.shrine.phase, cut, before: +before.toFixed(3), most: +Math.max(most, M.life).toFixed(3) };
      return { three, t0, broke, n0 };
    });
    console.log(`     shrine, learned three and four times: ${JSON.stringify(r)}`);
    ok(r.three.level === 3 && r.three.gold >= 2 && r.three.lost < 0.08, `learned three times over, most of its cuts ring off him, gold (${JSON.stringify(r.three)})`);
    ok(r.broke.t !== null && r.broke.t < 6 && r.broke.cut && r.broke.most > r.broke.before + 0.15, `learned through, he cuts the Shrine open from inside before its time, and is mended for it (${JSON.stringify(r.broke)})`);
  }
  if (!only || only === 'jolt') {
    // ---- the wheel knocked out of what it takes apart ----
    const r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H;
      H.fresh(); H.summon();
      M.adapt.expose('fire', 400, 1800);
      const t = H.until(() => M.adapt.analysing?.kind === 'fire', 4);
      H.step(0.6);
      const k0 = M.adapt.analysing?.k ?? -1, n0 = W.debug.said.length, jolts0 = W.debug.jolts;
      W.entity.takes({ kind: 'void', amount: 1000, dir: new L.THREE.Vector3(1, 0, 0) });
      const a = M.adapt.analysing, act = W.debug.act;
      let low = 0; H.step(0.3, () => { low = Math.min(low, W.debug.wheelSpin); });
      const said = W.debug.said.slice(-8);
      // (and not again at once; nor for more of what it is taking apart)
      const k1 = M.adapt.analysing?.k ?? -1;
      W.entity.takes({ kind: 'blast', amount: 600, dir: new L.THREE.Vector3(1, 0, 0) });
      const again = W.debug.jolts - jolts0;
      H.step(1.4);
      W.entity.takes({ kind: 'fire', amount: 300, dir: new L.THREE.Vector3(1, 0, 0) });
      const same = W.debug.jolts - jolts0;
      return { t, k0: +k0.toFixed(3), after: a ? +a.k.toFixed(3) : null, kind: a?.kind ?? null, act, low: +low.toFixed(2), said, again, same, k1 };
    });
    console.log(`     jolt: ${JSON.stringify(r)}`);
    ok(r.t !== null && r.k0 > 0.05 && (r.after === null || r.after < r.k0 - 0.1), `a heavy blow of something else knocks the wheel back out of what it took apart (${r.k0} -> ${r.after})`);
    ok(/^stagger/.test(r.act) && r.low < -2 && r.said.includes('jolt'), `he reels, the wheel spins backward, and it is heard (${r.act}; spin ${r.low}; ${r.said.join(',')})`);
    ok(r.again === 1 && r.same === 1, `not twice at once, nor for more of the same (${r.again}, ${r.same})`);
  }
  if (!only || only === 'arsenal') {
    // ---- in the hamlet, what is built is torn out and thrown; struck in stopped time, it goes back at him ----
    const r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H, R = L.ruin;
      if (!R) return { noRuin: true };
      // (where they stand to be thrown at: 30 m off him, by the keep, with the open air between, nothing built or growing in the way)
      const mx0 = -22, mz0 = 30;
      let best = null;
      for (let a = -1.4; a <= 1.4; a += 0.1) {
        const x = mx0 + Math.sin(a) * 30, z = mz0 + Math.cos(a) * 30;
        let clear = 99;
        for (let u = 0.1; u <= 0.9; u += 0.05) { const px = mx0 + (x - mx0) * u, pz = mz0 + (z - mz0) * u, y = 6.5 + (L.ground(x, z) + 0.8 - 6.5) * u; clear = Math.min(clear, y - Math.max(L.ground(px, pz), L.world.water)); for (const c of L.world.colliders) if (Math.hypot(c.x - px, c.z - pz) < c.r + 2) clear = Math.min(clear, -1); if (R.touches(new L.THREE.Vector3(px, y, pz), 1.6)) clear = -1; }
        if (!best || clear > best.clear) best = { x, z, clear, a };
      }
      H.fresh(); L.teleport(best.x, best.z, mx0, mz0); H.step(0.4); H.summon();
      // (time stopped and let go a moment ago: called again, it stops the sooner)
      H.stop(); L.time.toggle(); H.until(() => !L.time.stopped, 3);
      const base = L.entities.list.length;
      W.place(mx0, mz0, best.a);
      H.step(0.2);
      const b0 = R.broken;
      W.force('throw');
      H.until(() => W.debug.held2, 3);
      const kind = W.debug.rockKind;
      H.until(() => W.debug.rock, 3);
      const held = { kind, broken: R.broken - b0 };
      const rock0 = W.debug.rock, inList = L.entities.list.some((e) => e.name === 'thrown');
      // (time called the moment it flies: it is still in the air when it stops)
      L.spells.select(L.keyIndex('time')); L.time.toggle();
      const trail = [];
      const stopped = H.until(() => L.time.phase === 'still' || !W.debug.rock, 4, () => { const k = W.debug.rock; trail.push(k ? `${L.time.phase[0]}${L.time.calling.toFixed(2)}:${k.p.z.toFixed(1)}/${k.p.y.toFixed(1)}` : 'x'); });
      const hang = W.debug.rock;
      if (!hang) return { held, rock0, inList, stopped, fell: true, base, now: L.entities.list.length, trail: trail.filter((_, i) => i % 3 === 0).join(' '), said: W.debug.said.slice(-6), best };
      // (they come to it in stopped time, look at it, and The World strikes it)
      const p = hang.p, mx = W.debug.at.x, mz = W.debug.at.z, dx = mx - p.x, dz = mz - p.z, dl = Math.hypot(dx, dz) || 1;
      L.third = false;
      L.teleport(p.x - (dx / dl) * 2.6, p.z - (dz / dl) * 2.6, p.x, p.z);
      H.step(0.1);
      const eye = L.camera.position, h = p.y - eye.y, flat = Math.hypot(p.x - eye.x, p.z - eye.z);
      L.walker.pitch = -Math.atan2(h, flat); H.step(0.05);
      const there = H.until(() => L.stand.phase === 'there', 3);
      const aim = { eye: L.camera.position.toArray().map((v) => +v.toFixed(2)), p: [p.x, p.y, p.z].map((v) => +v.toFixed(2)), sel: L.spells.selected, key: L.keyIndex('time'), there, third: L.third, ray: L.entities.ray(L.camera.position, L.camera.getWorldDirection(new L.THREE.Vector3()), 6, { faction: 'player', alive: true }) };
      H.inp.strafe = true; H.step(0.8); H.inp.strafe = false;
      const owed = L.stand.owed, still = W.debug.rock;
      const life0 = M.life;
      L.time.toggle();
      H.until(() => !L.time.stopped, 3);
      H.step(0.05);
      const back = W.debug.rock, toward = back ? back.v.x * (W.debug.at.x - back.p.x) + back.v.z * (W.debug.at.z - back.p.z) : 0;
      H.until(() => !W.debug.rock, 4);
      H.step(0.3);
      L.third = true;
      return { aim, held, rock0: Boolean(rock0), inList, stopped, owed, stillSame: still && Math.abs(still.p.x - hang.p.x) < 1e-6, by: back?.by ?? null, toward: +toward.toFixed(1), life0: +life0.toFixed(3), life: +M.life.toFixed(3), act: W.debug.act, base, now: L.entities.list.length, names: L.entities.list.map((e) => e.name).join(',') };
    });
    console.log(`     arsenal: ${JSON.stringify(r)}`);
    if (r.noRuin) ok(true, 'arsenal: nothing to break here (no WebGPU): left untried');
    else {
      ok(r.held.broken > 0 && (r.held.kind === 'stone' || r.held.kind === 'timber'), `by the keep, what he throws is torn out of it (${JSON.stringify(r.held)})`);
      ok(r.rock0 && r.inList, 'in the air, it is a thing that can be struck');
      ok(!r.fell && r.stillSame && r.owed > 0, `time stopped, it hangs, and The World's fists reach it (${r.owed} blows)`);
      ok(r.by === 'player' && r.toward > 0, `time moves: it goes back at him (${r.by}, ${r.toward})`);
      ok(r.life < r.life0 - 0.08, `and strikes him hard (${r.life0} -> ${r.life}; ${r.act})`);
      ok(r.now === r.base, `nothing of it is left among what can be struck (${r.names})`);
    }
    // (and wound back to before it was thrown, it never was; R, likewise)
    const w = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, W = M.wild, H = window.H;
      if (!L.ruin) return null;
      H.fresh(); L.teleport(-22, 52, -22, 17); H.step(0.4); H.summon();
      W.place(-22, 30, 0); const base = L.entities.list.length;
      W.force('throw'); H.until(() => W.debug.rock, 4);
      const flying = L.entities.list.length;
      L.spells.select(L.keyIndex('time')); L.time.toggle(); H.until(() => L.time.phase === 'still', 4);
      // (wound back: held down on the spell)
      L.spells.press(); H.until(() => !W.debug.rock, 6); L.spells.release();
      const gone = !W.debug.rock, n1 = L.entities.list.length;
      if (L.time.stopped) L.time.toggle(); H.until(() => !L.time.stopped, 4);
      W.force('throw'); H.until(() => W.debug.rock, 4); const n2 = L.entities.list.length;
      L.reset(); H.step(0.3);
      return { base, flying, gone, n1, n2, after: L.entities.list.length, rock: Boolean(W.debug.rock) };
    });
    if (w) {
      console.log(`     arsenal, undone: ${JSON.stringify(w)}`);
      ok(w.flying === w.base + 1 && w.gone && w.n1 === w.base, `wound back to before it was thrown, it never was, and nothing of it is left (${JSON.stringify(w)})`);
      ok(w.n2 === w.base + 1 && !w.rock && w.after <= w.base - 1, 'R: nothing of it is left');
    }
  }
  if (!only || only === 'voidally') {
    // ---- Unlimited Void spares whoever is theirs, however far off in it ----
    const r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, H = window.H;
      H.fresh(true); const a = H.summon();
      M.ritual = true; const w = H.summon(); M.ritual = false;
      const f = L.walker.feet, y = L.walker.yaw;
      M.ally.place(f.x + Math.cos(y) * 16, f.z - Math.sin(y) * 16);
      M.wild.place(f.x + Math.sin(y) * 12, f.z + Math.cos(y) * 12);
      const open = H.void();
      let lost = 0, over = 0, wildOver = 0, far = 0;
      H.step(3, () => { const d = M.ally.debug; lost = Math.max(lost, d.lost); over = Math.max(over, d.overload); wildOver = Math.max(wildOver, M.wild.debug.overload); far = Math.max(far, Math.hypot(d.at.x - L.walker.feet.x, d.at.z - L.walker.feet.z)); });
      const spared = M.ally.entity.spared, trapped = L.domain.trapped.has(M.ally.entity), life = M.ally.life;
      // (let fall: nothing of it is left in him)
      L.spells.select(L.keyIndex('domain')); H.step(0.1); L.spells.press(); H.step(0.1); L.spells.release();
      H.until(() => L.domain.phase === 'idle', 6);
      H.step(0.5, () => { lost = Math.max(lost, M.ally.debug.lost); });
      return { a, w, open, spared, trapped, lost: +lost.toFixed(3), over: +over.toFixed(3), wildOver: +wildOver.toFixed(3), far: +far.toFixed(1), life, phase: M.ally.phase };
    });
    console.log(`     void, his own: ${JSON.stringify(r)}`);
    ok(r.open !== null && r.wildOver > 0.5, `the Void has the wild one (${r.wildOver})`);
    ok(r.far > 10 && r.spared && r.over === 0 && r.lost === 0 && r.phase === 'ally', `and spares his own, ${r.far} m off: nothing poured into him, nothing of him lost to it, after it either (${JSON.stringify(r)})`);
  }
  if (!only || only === 'allytime') {
    // ---- in their stopped time, his own is shown it, unhurt, and comes to move in it, and fights ----
    const r = await page.evaluate(() => {
      const L = window.lab, M = L.mahoraga, H = window.H, A = M.ally;
      H.fresh(true); H.summon();
      M.ritual = true; H.summon(); M.ritual = false;
      const f = L.walker.feet, y = L.walker.yaw;
      M.wild.place(f.x + Math.sin(y) * 14, f.z + Math.cos(y) * 14);
      A.place(f.x + Math.cos(y) * 3, f.z - Math.sin(y) * 3);
      H.step(0.2);
      const t = H.stop();
      const p0 = A.debug.at.clone(), life0 = A.life;
      let first = null, moved = 0, acts = new Set(), px = p0.x, pz = p0.z;
      for (let i = 0; i < 60 * 7; i++) { L.step(1 / 60, 1); const d = A.debug; if (first === null && d.time >= 1) first = +(i / 60).toFixed(2); moved += Math.hypot(d.at.x - px, d.at.z - pz); px = d.at.x; pz = d.at.z; acts.add(d.act.split(' ')[0]); }
      const wildMoved = Math.hypot(M.wild.debug.at.x - (f.x + Math.sin(y) * 14), M.wild.debug.at.z - (f.z + Math.cos(y) * 14));
      const out = { t, first, level: A.adapt.level('time'), moved: +moved.toFixed(2), acts: [...acts].join(','), life0, life: A.life, still: L.time.stopped, wildLevel: M.wild.adapt.level('time') };
      L.time.toggle(); H.until(() => !L.time.stopped, 3);
      return out;
    });
    console.log(`     stopped time, his own: ${JSON.stringify(r)}`);
    ok(r.t !== null && r.still && r.first !== null && r.first < 5 && r.level >= 1, `his wheel turns for their stopped time (${r.first} s; level ${r.level})`);
    ok(r.moved > 1 && r.life === r.life0, `and he moves in it, unhurt by it (${r.moved} m; life ${r.life}; ${r.acts})`);
  }
  const perf = await page.evaluate(() => ({ count: window.lab.fx.count, timings: window.lab.timings }));
  console.log('particles at the end:', perf.count);
  if (problems.length) { console.log('problems:\n' + problems.slice(0, 20).join('\n')); failed = true; }
} finally {
  await browser.close();
  server.close();
}
process.exit(failed ? 1 : 0);
