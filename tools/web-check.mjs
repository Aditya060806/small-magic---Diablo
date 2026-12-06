// What is cut in stopped time hangs there (web.js), headless, the clock stepped by hand: a Cleave made in time The World
// has stopped, with no Shrine, leaves its sheet hung, and it falls as time moves, cutting nothing twice; the Shrine
// standing, time stopped, its cuts are hung one on another (no more than there is room for) while it waits, still, and
// all of it falls as time moves, in a moment, and cuts the stone, and the Divine General caged in it; wound back, none
// of it was ever hung, and nothing falls; R, and the same. And the picture as it hangs: neither black nor white.
//   node tools/web-check.mjs [--dist dist] [--stills] [--no-general]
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
const root = resolve(here, flag('dist', 'dist')), stills = args.includes('--stills'), general = !args.includes('--no-general'), out = resolve(here, 'shots/work');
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
    const G = (window.G = { look: [0, 0] });
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: G.look[0], y: G.look[1] }, zoom: 0, device: 'keyboard', cast: null, spell: 0 }));
    // (every frame, whether what hangs was let fall: none is to be, wound back or put back)
    G.fell = 0; G.step = (s) => { for (let i = 0, n = Math.max(1, Math.round(s * 60)); i < n; i++) { L.step(1 / 60); if (L.web.falling) G.fell++; } };
    G.until = (f, most) => { let t = 0; while (!f() && t < most) { G.step(1 / 60); t += 1 / 60; } return f() ? +t.toFixed(2) : null; };
    G.fresh = () => { L.view(); if (L.time.stopped) L.time.toggle(); L.reset(); G.step(2.5); L.teleport(-22, 38, -22, 17); L.player.pitch = 0.05; G.step(0.4); G.fell = 0; };
    G.stop = () => { S.select(L.keyIndex('time')); G.step(0.1); S.press(); G.step(0.05); S.release(); G.until(() => L.time.phase === 'still' && L.time.going <= 0, 4); G.step(0.3); };
    G.go = () => { L.time.toggle(); };
    G.cleave = () => { S.select(L.keyIndex('cleave')); G.step(0.2); S.press(); G.step(0.05); S.release(); G.step(0.2); G.look = [-0.02, 0]; G.step(0.2); G.look = [0, 0]; S.press(); G.step(0.05); G.look = [0.02, 0]; G.step(0.4); G.look = [0, 0]; S.release(); };
    G.shrine = (r = 24) => { S.select(L.keyIndex('shrine')); G.step(0.2); S.press(); G.step(0.15); L.shrine.vow(r - L.shrine.size); L.shrine.choose(1); G.step(0.1); S.release(); return G.until(() => L.shrine.phase === 'live', 4); };
    G.state = () => ({ count: L.web.count, laid: L.web.laid, falling: L.web.falling, broken: L.ruin?.broken ?? 0, clock: +L.shrine.clock.toFixed(4), time: L.time.phase, shrine: L.shrine.phase });
    G.pix = () => {
      L.step(1 / 60);
      const gl = L.renderer.getContext(); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      let s = 0, red = 0; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const x = Math.floor(((i + 0.5) / 32) * w), y = Math.floor(((j + 0.5) / 32) * h), k = (y * w + x) * 4; s += (0.2126 * a[k] + 0.7152 * a[k + 1] + 0.0722 * a[k + 2]) / 255; }
      for (let k = 0; k < a.length; k += 4 * 7) if (a[k] > 150 && a[k] > a[k + 1] * 1.6 && a[k] > a[k + 2] * 1.6) red++;
      return { mean: +(s / 1024).toFixed(3), red: +(red / (a.length / 28)).toFixed(4) };
    };
  });
  const run = (fn, arg) => p.evaluate(fn, arg);
  const still = async (name) => { if (stills) await p.screenshot({ path: resolve(out, `web-${name}.png`) }); };

  // --- 1. a Cleave in stopped time, no Shrine: its sheet hangs, and falls as time moves, cutting nothing more ---
  await run(() => G.fresh());
  let s = await run(() => { G.stop(); const b0 = G.state(); G.cleave(); G.step(1.2); return { b0, ...G.state() }; });
  check(s.count >= 30 && s.count <= 80 && s.time === 'still', 'a Cleave in stopped time: its sheet hangs, as lines', JSON.stringify(s));
  await still('cleave-sheet');
  // (and from beside it, walked round in stopped time: the sheet, hung, is seen as lines)
  if (stills) { await run(() => { const L = window.lab, c = L.spells.cleave.lastCut, mid = c.e1.clone().multiplyScalar(Math.cos(c.theta / 2)).addScaledVector(c.e2, Math.sin(c.theta / 2)); const at = c.eye.clone().addScaledVector(c.n, 9).addScaledVector(mid, -4); at.y += 3; L.view(at.toArray(), c.eye.clone().addScaledVector(mid, 14).toArray()); G.step(0.1); }); await still('cleave-sheet-side'); await run(() => { window.lab.view(); G.step(0.05); }); }
  s = await run(() => { const a = G.state(); G.step(1.5); const b2 = G.state(); return { hanging: a.broken, after: b2.broken, count: b2.count }; });
  check(s.count > 0, 'and it hangs as long as time stands', JSON.stringify(s));
  s = await run(() => { const b0 = window.lab.ruin?.broken ?? 0; G.go(); const t = G.until(() => window.lab.web.count === 0 && !window.lab.time.stopped, 4); return { t, fell: G.fell, ...G.state(), b0 }; });
  check(s.t !== null && s.fell > 0 && s.count === 0, 'time moves: it falls, all of it', JSON.stringify(s));

  // --- 2. the Shrine standing; time stopped: its cuts are hung, and fall together ---
  await run(() => G.fresh());
  let M = null;
  if (general) {
    // (the Divine General, summoned, and come to them: he is to be caught in it)
    M = await run(() => {
      const L = window.lab; L.summoner.takes = () => {};
      L.spells.select(L.keyIndex('mahoraga')); G.step(0.2); L.spells.press(); G.step(4.3); L.spells.release();
      G.until(() => L.mahoraga.phase === 'fight', 14);
      G.until(() => Math.hypot(L.mahoraga.at.x - L.walker.feet.x, L.mahoraga.at.z - L.walker.feet.z) < 12, 10);
      return { phase: L.mahoraga.phase, d: +Math.hypot(L.mahoraga.at.x - L.walker.feet.x, L.mahoraga.at.z - L.walker.feet.z).toFixed(1) };
    });
    check(M.phase === 'fight', 'the Divine General is summoned, and comes', JSON.stringify(M));
  }
  s = await run(() => { G.shrine(24); G.step(0.4); G.stop(); const L = window.lab; const a = { ...G.state(), life: L.mahoraga.life }; G.step(0.5); const b1 = G.state(); G.step(2.5); return { a, b1, c: G.state() }; });
  check(s.a.shrine === 'live' && s.a.time === 'still', 'the Shrine stands; time is stopped', JSON.stringify(s.a));
  check(s.c.count > s.b1.count && s.b1.count > 0 && s.c.count <= 1024, 'its cuts are hung, more and more of them, no more than there is room for', JSON.stringify({ at: [s.a.count, s.b1.count, s.c.count] }));
  check(s.a.clock === s.c.clock, 'and the Shrine is held still while they are', JSON.stringify({ clock: [s.a.clock, s.c.clock] }));
  const look = await run(() => G.pix()); await still('shrine-web');
  check(look.mean > 0.01 && look.mean < 0.97 && look.red > 0.002, 'seen, in the grey of stopped time: the lines red, neither black nor white', JSON.stringify(look));
  s = await run(() => { const L = window.lab; G.step(3); const full = G.state(); const life0 = L.mahoraga.life, b0 = full.broken; G.fell = 0; G.go(); const t = G.until(() => L.web.count === 0 && !L.time.stopped, 4); const resumed = G.until(() => !L.time.stopped, 4); G.step(0.6); return { full, t, resumed, fell: G.fell, ...G.state(), b0, life0: +life0.toFixed(4), life: +L.mahoraga.life.toFixed(4), mh: L.mahoraga.phase }; });
  check(s.full.count >= 900 && s.full.count <= 1024, 'left long enough, the air is full of them', JSON.stringify({ count: s.full.count }));
  check(s.t !== null && s.count === 0 && s.fell > 0 && s.fell < 60, 'time moves: they fall together, in a moment', JSON.stringify({ t: s.t, fell: s.fell, count: s.count }));
  check(s.broken > s.b0, 'and the stone they crossed is cut', JSON.stringify({ broken: [s.b0, s.broken] }));
  if (general) check(s.life < s.life0 || s.mh !== 'fight', 'and the Divine General, caged in them, is cut', JSON.stringify({ life: [s.life0, s.life], phase: s.mh }));
  await still('after-fall');

  // --- 3. wound back before it moves: none of it was ever hung ---
  await run(() => G.fresh());
  s = await run(() => {
    const L = window.lab; G.shrine(24); G.step(0.3); G.stop(); G.step(1.5); const hung = G.state();
    G.fell = 0; L.spells.select(L.keyIndex('time')); G.step(0.1); L.spells.press(); G.until(() => L.time.phase === 'back', 3); G.step(0.4); const back = G.state(); L.spells.release(); G.step(0.3);
    G.go(); G.until(() => !L.time.stopped, 4); G.step(1); return { hung, back, after: G.state(), fell: G.fell };
  });
  check(s.hung.count > 0 && s.back.count === 0 && s.after.count === 0 && s.fell === 0, 'wound back: none of it was ever hung, and nothing falls', JSON.stringify({ hung: s.hung.count, back: s.back.count, after: s.after.count, fell: s.fell }));

  // --- 4. R while it hangs: none of it is left, and nothing falls ---
  await run(() => G.fresh());
  s = await run(() => { const L = window.lab; G.shrine(24); G.step(0.3); G.stop(); G.step(1.5); const hung = G.state(); G.fell = 0; L.reset(); G.step(0.2); const after = G.state(); G.step(1); return { hung, after, later: G.state(), fell: G.fell, still: L.time.stopped }; });
  check(s.hung.count > 0 && s.after.count === 0 && s.later.count === 0 && s.fell === 0 && !s.still, 'R while it hangs: none of it is left, and nothing falls', JSON.stringify({ hung: s.hung.count, after: s.after.count, fell: s.fell, still: s.still }));
  check(!said.length, 'with no error', said.slice(0, 4).join(' | '));
} finally { await b.close(); server.close(); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
