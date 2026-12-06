// Orvane's book art, from his own model: renders of the Ashen King in the meadow, each made twice (with him, and the
// same view without him) so that tools/king-ink.py can tell him from the meadow and draw him in the wizard's ink: the
// whole of him, crown to hem, and his face under the crown.
//   node tools/king-portrait.mjs [--dist dist]        (then: python tools/king-ink.py)
// Runs dist/ (npm run build first; or another build, `--dist dir`). Writes shots/work/kp-*.png.
import { mkdirSync, createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(here, 'shots/work');
mkdirSync(out, { recursive: true });
const args = process.argv.slice(2), di = args.indexOf('--dist');
const root = resolve(here, di >= 0 ? args[di + 1] : 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1050 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&shot&noruin`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const L = window.lab;
    L.begin?.();
    await L.kings.whenReady;
    document.body.classList.add('shot');
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.third = false;
    L.step(1 / 60, 10);
    // (the page's own loop stopped: each view is drawn by hand, the world's clock held, so the two of it differ only by him)
    L.renderer.setAnimationLoop(null);
  });
  // (in his own measures: x to his left, z before him; the eye and what it looks at)
  const views = { body: { eye: [1.25, 1.7, 3.7], at: [0, 1.36, 0] }, face: { eye: [0.2, 2.52, 0.72], at: [0, 2.5, 0] } };
  for (const [name, v] of Object.entries(views)) {
    for (const on of [true, false]) {
      await page.evaluate(([v, on]) => {
        const L = window.lab, T = L.THREE, s = L.world.start;
        const p = new T.Vector3(s.x + Math.sin(s.yaw) * 14, 0, s.z + Math.cos(s.yaw) * 14); p.y = L.world.ground(p.x, p.z);
        const yaw = s.yaw + Math.PI;
        L.kings.show(p, yaw);
        L.kings.entity.pos.copy(p);
        const toW = (q) => [p.x + q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), p.y + q[1], p.z - q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)];
        L.view(toW(v.eye), toW(v.at));
        if (on) L.step(1 / 60, 3);
        L.scene.traverse((o) => { if (o.isSkinnedMesh && o.material?.customProgramCacheKey?.() === 'king') o.visible = on; });
        L.step(0, 1);
      }, [v, on]);
      await page.screenshot({ path: resolve(out, `kp-${name}-${on ? 'a' : 'b'}.png`) });
    }
  }
  console.log('kp-body-a/b, kp-face-a/b written');
} finally {
  await browser.close();
  server.close();
}
