// The Ashen King, played headless a while, his state printed as he goes: a quick look that he fights at all.
//   node tools/king-smoke.mjs [--secs 30] [--query king=fight] [--every 1] [--script "js run each second"]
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
const secs = Number(flag('secs', 30)), every = Number(flag('every', 1)), setup = flag('setup', ''), each = flag('script', '');
const root = resolve(here, flag('dist', 'dist'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&q=low&${flag('query', 'king=fight')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async (setup) => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.step(1 / 60, 30);
    if (setup) (0, eval)(setup);
  }, setup);
  for (let t = 0; t < secs; t += every) {
    const r = await page.evaluate(([every, each]) => {
      const L = window.lab; if (each) (0, eval)(each);
      L.step(1 / 60, Math.round(60 * every));
      const d = L.kings.debug, p = L.summoner;
      return { ...d, you: Math.round(p.life), felled: p.felled, dist: L.kings.entity.alive ? Math.hypot(L.kings.entity.pos.x - L.walker.feet.x, L.kings.entity.pos.z - L.walker.feet.z).toFixed(1) : '-' };
    }, [every, each]);
    console.log(`${String(t + every).padStart(4)}s`, JSON.stringify(r));
  }
} finally {
  if (errors.length) console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 12).join('\n'));
  await browser.close(); server.close();
}
