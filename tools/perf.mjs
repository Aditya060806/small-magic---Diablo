// How long a frame takes, in the built page (dist/), headless with the card: each frame run by hand and waited for
// (a pixel read back, so that the card's part is counted), over a few scenes, and where the processor's time goes.
//   node tools/perf.mjs [--size 1600x900] [--frames 180] [--scenes village,high,spell] [--profile] [--query ""]
//   [--each "js"] runs in the page before each scene (e.g. to turn a thing off and see what it cost)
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
const root = resolve(here, 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
const [width, height] = flag('size', '1600x900').split('x').map(Number);
const frames = Number(flag('frames', 180));
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  const cdp = flag('profile') !== undefined || args.includes('--profile') ? await page.context().newCDPSession(page) : null;
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); }
  const scenes = flag('scenes', 'village,high,spell').split(',');
  for (const scene of scenes) {
    if (cdp) await cdp.send('Profiler.start');
    const r = await page.evaluate(async ([scene, frames, each]) => {
      const L = window.lab, gl = L.renderer.getContext(), px = new Uint8Array(4);
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      L.third = true;
      if (each) (0, eval)(each);
      let i = 0, down = false;
      const s = L.world.start;
      L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
      L.setInput(() => ({ move: { x: 0, y: scene === 'high' ? 1 : 0.6 }, walk: false, sprint: scene === 'high', strafe: false, jump: false, jumpHeld: false, look: { x: 0.004, y: 0 }, zoom: 0, device: 'keyboard', cast: scene === 'spell' ? i % 120 < 40 : null, spell: 0 }));
      if (scene === 'high') { L.player.fly(true); L.player.feet.y = L.ground(L.player.feet.x, L.player.feet.z) + 30; L.player.pitch = 0.45; }
      for (let w = 0; w < 30; w++) { L.step(1 / 60); if (scene === 'high') { L.player.vel.y = 0; } }
      sync();
      const t = [], cpu = [];
      for (i = 0; i < frames; i++) {
        const a = performance.now();
        L.step(1 / 60);
        const b = performance.now();
        sync();
        t.push(performance.now() - a); cpu.push(b - a);
        if (scene === 'high') L.player.vel.y = 0;
      }
      void down;
      const q = (arr, p) => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
      const mean = (arr) => arr.reduce((x, y) => x + y, 0) / arr.length;
      const info = L.renderer.info;
      return { scene, mean: mean(t).toFixed(2), p50: q(t, 0.5).toFixed(2), p95: q(t, 0.95).toFixed(2), cpuMean: mean(cpu).toFixed(2), calls: info.render.calls, tris: info.render.triangles };
    }, [scene, frames, flag('each', '')]);
    console.log(JSON.stringify(r));
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
      const dts = profile.timeDeltas; let total = 0;
      profile.samples.forEach((id, k) => { const n = byId.get(id), f = n.callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; self.set(key, (self.get(key) ?? 0) + (dts[k] ?? 0)); total += dts[k] ?? 0; });
      const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, Number(flag('top', 25)));
      for (const [k, v] of top) console.log(`  ${((100 * v) / total).toFixed(1).padStart(5)}%  ${(v / 1000 / frames).toFixed(2)} ms/f  ${k}`);
    }
  }
  if (problems.length) console.log('problems:', problems.slice(0, 5));
} finally {
  await browser.close();
  server.close();
}
