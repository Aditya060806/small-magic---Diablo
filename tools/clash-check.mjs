// Unlimited Void and the Shrine open at once (clash.js), headless, the clock stepped by hand: the Shrine vowed wide over
// the Void pushes on its shell from outside and breaks it; vowed narrow inside it, it has the place; vowed wide inside
// it, the Void holds and the Shrine breaks; the Shrine first and the Void after clashes too, its burst drawn over the
// dome; a tapped Void does not clash; a press pushes. At each, the picture is read back from inside the Void, inside the
// Shrine only, and from outside both: neither black nor white, and steady from one frame to the next. Then R, and
// nothing of either is left.
//   node tools/clash-check.mjs [--dist dist] [--stills]
// Serves dist/ itself on a free port (npm run build first), headless and muted (CHROME names the browser).
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const root = resolve(here, flag('dist', 'dist')), stills = args.includes('--stills'), out = resolve(here, 'shots/work');
if (stills) mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const said = [];
  p.on('pageerror', (e) => said.push(e.message.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') said.push(m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(() => {
    const L = window.lab, S = L.spells;
    const G = (window.G = {});
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', cast: null, spell: 0 }));
    G.step = (s) => L.step(1 / 60, Math.max(1, Math.round(s * 60)));
    G.until = (f, most) => { let t = 0; while (!f() && t < most) { L.step(1 / 60); t += 1 / 60; } return f() ? +t.toFixed(2) : null; };
    G.fresh = () => { L.view(); if (L.time.stopped) L.time.toggle(); L.reset(); G.step(2.5); L.teleport(-22, 38, -22, 17); L.player.pitch = 0.05; G.step(0.4); };
    G.void = (full = true) => { S.select(L.keyIndex('domain')); G.step(0.2); S.press(); G.step(full ? 1.6 : 0.25); S.release(); return G.until(() => L.domain.phase === 'open' || L.domain.phase === 'fall', 4); };
    G.shrine = (r, which = 1) => { S.select(L.keyIndex('shrine')); G.step(0.2); S.press(); G.step(0.15); const chose = L.shrine.phase === 'choose'; L.shrine.vow(r - L.shrine.size); const size = L.shrine.size; L.shrine.choose(which); G.step(0.1); S.release(); return { chose, size }; };
    G.state = () => { const c = L.clash; return { clash: c.phase, mode: c.mode, balance: +c.balance.toFixed(3), shell: +c.shell.toFixed(1), won: c.won, own: +c.shrineOwn.toFixed(2), void: L.domain.phase, shrine: L.shrine.phase, size: L.shrine.size }; };
    // the picture, read back: a grid of 32 by 32 of it, as light (0 to 1)
    G.pix = () => {
      L.step(1 / 60);
      const gl = L.renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      const l = [];
      for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const x = Math.floor(((i + 0.5) / 32) * w), y = Math.floor(((j + 0.5) / 32) * h), k = (y * w + x) * 4; l.push((0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2]) / 255); }
      return l;
    };
    G.look = () => {
      const a = G.pix(), c = G.pix(), mean = (v) => v.reduce((s, x) => s + x, 0) / v.length, m = mean(a), m2 = mean(c);
      let jump = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - c[i]) > 0.35) jump++;
      return { mean: +m.toFixed(3), drift: +Math.abs(m - m2).toFixed(3), jump: +(jump / a.length).toFixed(3), nan: !(m === m) };
    };
  });
  const run = (fn, arg) => p.evaluate(fn, arg);
  const still = async (name) => { if (stills) await p.screenshot({ path: resolve(out, `clash-${name}.png`) }); };
  /** From inside the Void (their own eyes), from inside the Shrine only (if it is wider), and from outside both. */
  const looks = async (name, shrineOnly) => {
    const seen = {};
    seen.void = await run(() => { window.lab.view(); G.step(0.05); return G.look(); }); await still(`${name}-void`);
    if (shrineOnly) { seen.shrine = await run(() => { const L = window.lab, C = L.domain.centre; L.view([C.x - 31, C.y + 14, C.z + 31], [C.x, C.y + 8, C.z]); G.step(0.05); return G.look(); }); await still(`${name}-shrine`); }
    seen.out = await run(() => { const L = window.lab, C = L.domain.centre, R = L.shrine.size; L.view([C.x + R + 40, C.y + 22, C.z + 20], [C.x, C.y + 4, C.z]); G.step(0.05); return G.look(); }); await still(`${name}-out`);
    await run(() => { window.lab.view(); G.step(0.05); });
    for (const [where, s] of Object.entries(seen)) check(!s.nan && s.mean > 0.01 && s.mean < 0.97 && s.drift < 0.04 && s.jump < 0.12, `${name}, seen from ${where}: neither black nor white, and steady`, JSON.stringify(s));
  };

  // --- 1. the Void first; the Shrine vowed wide over it: outside, on its shell, and it breaks ---
  await run(() => G.fresh());
  let s = await run(() => { const t = G.void(); return { t, ...G.state(), full: window.lab.domain.full }; });
  check(s.void === 'open' && s.full, 'Unlimited Void opened, whole', JSON.stringify(s));
  s = await run(() => { const o = G.shrine(54); G.until(() => window.lab.clash.phase === 'clash', 4); return { ...o, ...G.state(), tip: document.querySelector('#prompt .say')?.textContent }; });
  check(s.chose && s.size === 54, 'the Shrine waits over it, and is vowed to 54 m', JSON.stringify(s));
  check(s.clash === 'clash' && s.mode === 'outer', 'it rises over the Void: they clash, the Shrine outside', JSON.stringify(s));
  s = await run(() => { G.step(1.4); const L = window.lab, sc = L.domain.own.uScars.value.reduce((m, v) => Math.max(m, v.w), 0); return { ...G.state(), scar: +sc.toFixed(2), sure: L.domain.trapped.size, cuts: L.shrine.made }; });
  check(s.shell < 100 && s.scar > 0.05, 'its cuts fall on the shell, and scar it', JSON.stringify(s));
  await looks('outer', true);
  s = await run(() => { const t = G.until(() => window.lab.domain.phase !== 'open', 14); return { t, ...G.state() }; });
  check(s.void === 'fall' && s.won === 'shrine' && s.shell <= 0, 'and the shell breaks: the Shrine has the place', JSON.stringify(s));
  s = await run(() => { G.until(() => window.lab.clash.phase === 'none', 6); return { ...G.state(), contest: window.lab.shrine.contest }; });
  check(s.clash === 'none' && s.void === 'idle' && s.contest === null && (s.shrine === 'live' || s.shrine === 'finale' || s.shrine === 'fall'), 'the Void gone, the Shrine goes on with the whole of it', JSON.stringify(s));

  // --- 2. the Void first; the Shrine vowed narrow inside it: it has the place ---
  await run(() => G.fresh());
  s = await run(() => { G.void(); G.shrine(12); G.until(() => window.lab.clash.phase === 'clash', 4); return G.state(); });
  check(s.clash === 'clash' && s.mode === 'inner', 'vowed to 12 m, inside the Void: they clash, inside', JSON.stringify(s));
  s = await run(() => { G.step(1.0); return { ...G.state(), ownU: window.lab.shrine.clashU.uOwn.value.toArray().map((x) => +x.toFixed(2)) }; });
  check(s.balance < 0 && s.ownU[0] === 1, 'narrow, the Shrine is the stronger: the balance goes its way, and the Void eats into its dome', JSON.stringify(s));
  await looks('inner12', false);
  s = await run(() => { const t = G.until(() => window.lab.domain.phase !== 'open', 10); return { t, ...G.state() }; });
  check(s.void === 'fall' && s.won === 'shrine', 'and the Void breaks', JSON.stringify(s));

  // --- 3. the Void first; the Shrine vowed wide, still inside it: the Void holds ---
  await run(() => G.fresh());
  s = await run(() => { G.void(); G.shrine(30); G.until(() => window.lab.clash.phase === 'clash', 4); return G.state(); });
  check(s.clash === 'clash' && s.mode === 'inner', 'vowed to 30 m, inside the Void: they clash, inside', JSON.stringify(s));
  s = await run(() => { const L = window.lab, b0 = L.clash.balance; L.spells.select(L.keyIndex('domain')); G.step(0.1); L.spells.press(); G.step(0.1); L.spells.release(); G.step(0.05); return { before: +b0.toFixed(3), after: +L.clash.balance.toFixed(3), void: L.domain.phase }; });
  check(s.after > s.before + 0.04 && s.void === 'open', 'a press of the Void pushes, and lets nothing go', JSON.stringify(s));
  await looks('inner30', false);
  s = await run(() => { const t = G.until(() => window.lab.shrine.phase === 'fall' || window.lab.domain.phase !== 'open', 10); return { t, ...G.state() }; });
  check(s.shrine === 'fall' && s.void === 'open' && s.won === 'void', 'wide, the Shrine is the weaker: it breaks, and the Void stands', JSON.stringify(s));
  s = await run(() => { G.step(0.5); const L = window.lab; return { trapped: L.domain.trapped.size, clash: L.clash.phase }; });

  // --- 4. the Shrine first, the Void after: they clash, and the Void's burst is drawn over the dome ---
  await run(() => G.fresh());
  s = await run(() => { G.shrine(14); G.until(() => window.lab.shrine.phase === 'live', 4); G.step(0.3); const L = window.lab; L.spells.select(L.keyIndex('domain')); G.step(0.2); L.spells.press(); G.until(() => L.domain.phase === 'burst', 3); return { ...G.state(), order: L.domain.burst.renderOrder, burst: L.domain.burst.visible }; });
  check(s.void === 'burst' && s.burst && s.order > 12, 'the Shrine standing, the Void is made in it: its burst over the dome', JSON.stringify(s));
  await run(() => G.step(0.1)); await still('burst-over-dome');
  s = await run(() => { window.lab.spells.release(); G.until(() => window.lab.clash.phase === 'clash', 3); return G.state(); });
  check(s.clash === 'clash' && s.mode === 'inner', 'and as it opens, they clash', JSON.stringify(s));
  s = await run(() => { const t = G.until(() => window.lab.clash.phase !== 'clash', 9); return { t, ...G.state() }; });
  check(s.won === 'shrine' && s.void === 'fall', 'narrowed to 14 m, the Shrine has it', JSON.stringify(s));

  // --- 5. a tapped Void, in the Shrine: no clash; it opens, and falls ---
  await run(() => G.fresh());
  s = await run(() => { G.shrine(24); G.until(() => window.lab.shrine.phase === 'live', 4); let saw = false; const L = window.lab; G.void(false); for (let i = 0; i < 120; i++) { L.step(1 / 60); saw ||= L.clash.phase !== 'none'; } return { saw, ...G.state() }; });
  check(!s.saw && s.void !== 'open', 'a Void tapped in the Shrine: no clash, it opens and falls', JSON.stringify(s));

  // --- 6. R in the middle of one, and nothing is left ---
  await run(() => G.fresh());
  s = await run(() => {
    G.void(); G.shrine(54); G.until(() => window.lab.clash.phase === 'clash', 4); G.step(1);
    const L = window.lab, U = L.air.uniforms; const was = L.clash.phase;
    L.reset(); G.step(0.5);
    return { was, clash: L.clash.phase, group: L.world.group.visible, colliders: L.world.colliders.length, uVoid: U.uVoid.value, grade: L.shrine.grade, rings: [3, 4, 5].map((i) => U.uRing.value[i].w), scars: L.domain.own.uScars.value.reduce((m, v) => Math.max(m, v.w), 0), own: L.shrine.clashU.uOwn.value.toArray().slice(0, 2), contest: L.shrine.contest, web: L.web.count, void: L.domain.phase, shrine: L.shrine.phase };
  });
  check(s.was === 'clash' && s.clash === 'none' && s.group && s.colliders > 0 && s.uVoid === 0 && s.grade === 0 && s.rings.every((w) => w === 0) && s.scars === 0 && s.own.every((x) => x === 0) && s.contest === null && s.void === 'idle' && s.shrine === 'idle', 'R in the middle of a clash: all of it is put back', JSON.stringify(s));
  check(!said.length, 'with no error', said.slice(0, 4).join(' | '));
} finally { await b.close(); server.close(); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
