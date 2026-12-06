// The Ten Shadows played in real time, headless: how long frames take before, during the summoning and in the fight.
//   node tools/mahoraga-perf.mjs [--seconds 30] [--query ""]
// Runs dist/ (npm run build first), served here.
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
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?nopad&q=high&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const report = await page.evaluate(async (seconds) => {
    const L = window.lab, M = L.mahoraga;
    L.begin(); localStorage.removeItem('small-magic.mahoraga'); M.tamed = false;
    await M.whenReady;
    L.summoner.takes = () => {};
    const frames = [];
    let last = performance.now(), on = true;
    const t0 = performance.now(), long = [];
    const tick = () => { const now = performance.now(); frames.push([now - last, M.phase]); if (now - last > 100) long.push(`${((now - t0) / 1000).toFixed(1)}s:${Math.round(now - last)}${M.phase[0]}`); last = now; if (on) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    await new Promise((r) => setTimeout(r, 3000));
    L.spells.select(11); L.spells.press();
    await new Promise((r) => setTimeout(r, 4400));
    L.spells.release();
    await new Promise((r) => setTimeout(r, seconds * 1000));
    on = false;
    const by = {};
    for (const [ms, ph] of frames.slice(5)) (by[ph] ??= []).push(ms);
    const out = {};
    for (const [ph, list] of Object.entries(by)) { list.sort((a, b) => a - b); out[ph] = { frames: list.length, median: +list[list.length >> 1].toFixed(1), p95: +list[Math.floor(list.length * 0.95)].toFixed(1), worst: +list[list.length - 1].toFixed(1) }; }
    return { out, grade: L.grade.name, long: long.join(' ') };
  }, Number(flag('seconds', 30)));
  console.log(JSON.stringify(report, null, 1));
  if (errors.length) console.log('errors:', errors.slice(0, 5));
} finally { await browser.close(); server.close(); }
