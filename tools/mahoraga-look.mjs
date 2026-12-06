// Stills of the Divine General, to check him by eye: from about him, near and far, in a pose, or in the fight.
//   node tools/mahoraga-look.mjs [--views front,right,back,left,face,low,high,wheel] [--size 900x900] [--name look] [--eval "js run in the page first"]
// Builds nothing: runs dist/ (npm run build first), served here, headless and muted, the clock stepped by hand.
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
const [W, H] = flag('size', '900x900').split('x').map(Number), name = flag('name', 'mahoraga');
const views = flag('views', 'front,right,back,left,face,low,wheel').split(',');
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
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const problems = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/404|GPU stall/.test(m.text())) problems.push(m.text().slice(0, 400)); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message.slice(0, 300) + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' | ').slice(0, 400)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&shot&nostaff&first&${flag('query', 'noruin')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  const told = await page.evaluate(async (pre) => {
    const L = window.lab;
    L.begin?.();
    if (pre) await (0, eval)(pre);
    return window.__look ?? 'ok';
  }, flag('eval', `(async () => {
      const L = window.lab, T = L.THREE, s = L.world.start, b = L.lookMahoraga();
      const x = s.x + Math.sin(s.yaw) * 12, z = s.z + Math.cos(s.yaw) * 12, y = L.world.ground(x, z), yaw = s.yaw + Math.PI;
      const S = 3.0, sy = Math.sin(yaw), cy = Math.cos(yaw), foot = (k) => new T.Vector3(x + cy * 0.15 * k * S, y + 0.095 * S, z - sy * 0.15 * k * S);
      b.pose({ at: { x, y, z }, yaw, hips: [0, -0.03, 0], spine: [5, 0, 0], chest: [5, 0, 0], upper: [7, 0, 0], neck: [14, 0, 0], head: [-10, 0, 0],
        armL: { at: [0.4, 0.86, 0.12], bend: [0.4, 0, -1] }, armR: { at: [-0.4, 0.86, 0.14], bend: [-0.4, 0, -1] }, legL: { at: foot(1) }, legR: { at: foot(-1) } });
      b.wheelPivot.position.copy(b.at('HeadEnd')).add(new T.Vector3(0, 1.0, 0)); b.wheelPivot.rotation.set(0.18, 0, 0);
      window.__M = { x, y, z, yaw, b };
      window.__look = 'sculpt ' + Math.round(b.sculpted) + ' ms, ' + b.triangles + ' triangles';
    })()`));
  console.log(told);
  for (const v of views) {
    await page.evaluate((v) => {
      const L = window.lab, M = window.__M, a0 = M.yaw;
      const ring = { front: 0, right: -Math.PI / 2, back: Math.PI, left: Math.PI / 2, three: 0.6 }[v];
      if (ring !== undefined) { const a = a0 + ring; L.view([M.x + Math.sin(a) * 11, M.y + 3.2, M.z + Math.cos(a) * 11], [M.x, M.y + 2.7, M.z]); }
      else if (v === 'face') L.view([M.x + Math.sin(a0 + 0.4) * 3.2, M.y + 5.2, M.z + Math.cos(a0 + 0.4) * 3.2], [M.x, M.y + 4.85, M.z]);
      else if (v === 'low') L.view([M.x + Math.sin(a0 + 0.3) * 6, M.y + 0.4, M.z + Math.cos(a0 + 0.3) * 6], [M.x, M.y + 4.2, M.z]);
      else if (v === 'wheel') L.view([M.x + Math.sin(a0 + 0.5) * 4.5, M.y + 7.5, M.z + Math.cos(a0 + 0.5) * 4.5], [M.x, M.y + 5.8, M.z]);
      else if (v === 'hand') L.view([M.x + Math.sin(a0 - 0.9) * 3.2, M.y + 2.6, M.z + Math.cos(a0 - 0.9) * 3.2], [M.x, M.y + 2.2, M.z]);
      L.step(1 / 60, 2);
    }, v);
    await page.screenshot({ path: resolve(out, `${name}-${v}.png`) });
  }
  if (problems.length) console.log('problems:\n' + problems.join('\n'));
} finally {
  await browser.close();
  server.close();
}
