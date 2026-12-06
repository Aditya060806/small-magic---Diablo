// Runs the summoning in the built page and prints, every so often, what the Ten Shadows are doing to the eye and the
// world: for finding out why something looks as it does.
//   node tools/mahoraga-probe.mjs [--every 0.5] [--until 12] [--eval "js before"]
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const root = resolve(here, 'dist');
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const rows = await page.evaluate(async ([every, until, pre]) => {
    const L = window.lab, M = L.mahoraga;
    L.begin?.(); localStorage.removeItem('small-magic.mahoraga'); M.tamed = false;
    await M.whenReady;
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); L.third = true; L.step(1 / 60, 20);
    if (pre) (0, eval)(pre);
    L.spells.select(11); L.spells.press();
    const out = [], f = (v) => v ? `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}` : '-';
    for (let i = 0, n = Math.round(until * 60); i < n; i++) {
      if (i === 260) L.spells.release();
      L.step(1 / 60, 1);
      window.__each?.(i);
      if (i % Math.round(every * 60) === 0) out.push((window.__report?.() ?? '') + ` ${(i / 60).toFixed(1)} ${M.phase} ${JSON.stringify(M.debug)} felled ${L.summoner.felled} dark ${M.dark.toFixed(2)} hush ${M.hush.toFixed(2)} view ${M.view.k.toFixed(2)} eye ${f(M.view.eye)} tgt ${f(M.view.target)} cam ${f(L.camera.position)} him ${f(M.at)} you ${f(L.walker.feet)} locked ${M.locked} doom ${L.post.doom ?? '?'}`);
    }
    return out;
  }, [Number(flag('every', 0.5)), Number(flag('until', 12)), flag('eval', '')]);
  console.log(rows.join('\n'));
} finally { await browser.close(); server.close(); }
