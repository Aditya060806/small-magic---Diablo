// Every spell cast in time The World has stopped, and then time let go: what it does to the buildings and the meadow
// once time moves is set beside what the same cast does in time that runs. A cast that hangs and then does nothing is caught.
// Time is let go with T (--via key, the default) or by taking up The World again and pressing (--via bar).
//   node tools/stopped-cast-check.mjs [--dist dist] [--only fire,wind] [--via bar]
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
const root = resolve(here, flag('dist', 'dist'));
const only = flag('only', '').split(',').filter(Boolean), via = flag('via', 'key');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
let bad = 0;
const errors = [];
// how each is cast: [spell, seconds held, then a little after]
const CASTS = [
  ['fire', 0.7], ['wind', 0.6], ['frost', 2], ['growth', 2], ['explosion', 3.2], ['singularity', 3], ['tornado', 3],
  ['cleave', 0], ['purple', 2.4], ['atomic', 2.9], ['colossus', 2.2],
].filter(([k]) => !only.length || only.includes(k));
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const L = window.lab;
    const g = (window.G = { look: [0, 0] });
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: g.look[0], y: g.look[1] }, zoom: 0, device: 'keyboard', cast: null, spell: 0 }));
    g.step = (s) => L.step(1 / 60, Math.max(1, Math.round(s * 60)));
    g.state = () => ({ broken: L.ruin.broken, fallen: L.ruin.fallen, erased: L.ruin.erased, bared: L.world.bared, burning: L.world.trees.slice(1).filter((t) => t.burning > 0).length, burnt: +L.world.trees.slice(1).reduce((n, t) => n + t.burnt, 0).toFixed(2), frost: +L.world.trees.slice(1).reduce((n, t) => n + t.frost, 0).toFixed(2) });
    g.cast = (key, hold) => {
      const S = L.spells;
      S.select(L.keyIndex(key)); g.step(0.2);
      if (key === 'cleave') { S.press(); g.step(0.05); S.release(); g.step(0.2); g.look = [-0.02, 0]; g.step(0.2); g.look = [0, 0]; S.press(); g.step(0.05); g.look = [0.02, 0]; g.step(0.4); g.look = [0, 0]; S.release(); return; }
      S.press(); g.step(hold); S.release();
    };
    g.stop = () => { const S = L.spells; S.select(L.keyIndex('time')); g.step(0.1); S.press(); g.step(0.05); S.release(); g.step(2); };
    g.go = (via) => { if (via === 'bar') { const S = L.spells; S.select(L.keyIndex('time')); g.step(0.1); S.press(); g.step(0.05); S.release(); } else L.time.toggle(); };
  });
  const run = (fn, arg) => page.evaluate(fn, arg);
  const fresh = () => run(() => { const L = window.lab; if (L.time.stopped) L.time.toggle(); L.reset(); G.step(2); L.teleport(-4.6, 16, -8, 27.5); L.player.pitch = 0; G.step(0.5); return G.state(); });
  for (const [key, hold] of CASTS) {
    const base = await fresh();
    const normal = await run(([k, h]) => { G.cast(k, h); G.step(8); return G.state(); }, [key, hold]);
    await fresh();
    const stopped = await run(([k, h, v]) => {
      const L = window.lab;
      G.stop();
      const before = { stopped: L.time.stopped };
      G.cast(k, h); G.step(2);
      const during = G.state();
      G.go(v); G.step(8);
      return { before, during, after: G.state(), still: L.time.stopped };
    }, [key, hold, via]);
    const did = (s) => s.broken - base.broken + s.fallen - base.fallen + s.erased - base.erased + s.bared - base.bared + s.burning + s.burnt + s.frost;
    const a = did(normal), b = did(stopped.after);
    const ok = (a === 0 ? true : b >= a * 0.3) && !stopped.still;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'}  ${key.padEnd(12)} running: ${JSON.stringify(normal)}  stopped-then-let-go: ${JSON.stringify(stopped.after)}  (while stopped: ${JSON.stringify(stopped.during)}, was stopped: ${stopped.before.stopped})`);
  }
  if (errors.length) { bad++; console.log('page errors:', errors.slice(0, 5).join(' | ')); }
} finally {
  await browser.close();
  server.close();
}
console.log(bad ? `${bad} failed` : 'all well');
