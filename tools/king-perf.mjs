// What The Ashen King costs a frame: real frames of the built page, each waited for (a pixel read back, so the card's
// part is counted), with the eye on him: the meadow alone; him fighting; his shrine open; and the hamlet coming down.
//   node tools/king-perf.mjs [--frames 240] [--size 1600x900] [--query q=medium]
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
const frames = Number(flag('frames', 240)), [W, H] = flag('size', '1600x900').split('x').map(Number);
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
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const L = window.lab;
    L.begin?.();
    await L.kings.whenReady;
    L.renderer.setAnimationLoop(null);
    L.summoner.takes = () => {};
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    L.third = true;
    L.step(1 / 60, 60);
  });
  const measure = (name, setup) => page.evaluate(async ([name, setup, frames]) => {
    const L = window.lab, gl = L.renderer.getContext(), px = new Uint8Array(4);
    (0, eval)(setup);
    // (settled first: what is built the first time it is drawn is not counted)
    for (let i = 0; i < 90; i++) { L.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    const t = [];
    for (let i = 0; i < frames; i++) { const a = performance.now(); L.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); }
    t.sort((x, y) => x - y);
    const info = L.renderer.info.render;
    return { scene: name, mean: (t.reduce((s, x) => s + x, 0) / t.length).toFixed(2), p50: t[Math.floor(t.length / 2)].toFixed(2), p95: t[Math.floor(t.length * 0.95)].toFixed(2), worst: t[t.length - 1].toFixed(1), calls: info.calls, tris: info.triangles, king: L.kings.debug.act };
  }, [name, setup, frames]);
  // (the eye behind them, looking at where he stands)
  const face = "{ const L = window.lab, p = L.kings.first.entity.pos, f = L.walker.feet; L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z) + Math.PI; }";
  console.log(JSON.stringify(await measure('meadow alone', 'window.lab.kings.clear()')));
  console.log(JSON.stringify(await measure('the King fighting', `window.lab.kings.summon(window.lab.walker.feet, window.lab.walker.yaw, { skip: true, mood: 0.8 }); ${face}`)));
  console.log(JSON.stringify(await measure('his shrine open', `window.lab.kings.clear(); window.lab.kings.summon(window.lab.walker.feet, window.lab.walker.yaw, { skip: true, mood: 0.9 }); window.lab.kings.first.test.openDomain(false); ${face}`)));
  console.log(JSON.stringify(await measure('the hamlet coming down', `window.lab.kings.clear(); window.lab.resetMeadow(); window.lab.kings.summon(window.lab.walker.feet, window.lab.walker.yaw, { skip: true, mood: 0.6 }); const M = window.lab.kings.first.mind; M.queue({ move: 'great', hamlet: true }); M.queue({ move: 'fault', hamlet: true }); M.queue({ move: 'pyre', hamlet: true }); for (let i = 0; i < 60 * 6.5; i++) window.lab.step(1 / 60); ${face}`)));
} finally {
  await browser.close();
  server.close();
}
