// The rim a foe wears in stopped time (src/boss-outline.js), looked at: in Boss Mode, each boss in his fight, whoever
// plays put about 11 m from him and facing him, The World cast, and a still taken once time stands (shots/work/rim-*.png),
// with one just before it for comparison.
//   CHROME=... node tools/rim-stills.mjs [--port 5676]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2), at = args.indexOf('--port'), port = at >= 0 ? Number(args[at + 1]) : 5676;
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
let code = 0;
try {
  for (const boss of ['orvane', 'mahoraga']) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(240000);
    await p.goto(`http://127.0.0.1:${port}/?boss=${boss}&nopad&nomusic`);
    await p.waitForFunction(() => window.lab?.ready);
    await p.waitForTimeout(800); await p.mouse.click(640, 360);
    await p.waitForFunction(() => window.lab.bossFight.phase === 'fight', null, { timeout: 120000 });
    await p.waitForTimeout(2500);
    const face = () => p.evaluate((boss) => {
      const L = window.lab, e = boss === 'orvane' ? L.kings.first.entity : L.mahoraga.wild.entity, f = L.walker.feet;
      const dx = f.x - e.pos.x, dz = f.z - e.pos.z, d = Math.hypot(dx, dz) || 1, x = e.pos.x + (dx / d) * 11, z = e.pos.z + (dz / d) * 11;
      L.teleport(x, z, e.pos.x, e.pos.z); if (L.walker.pitch != null) L.walker.pitch = -0.08;
    }, boss);
    await face(); await p.waitForTimeout(300);
    await p.screenshot({ path: resolve(out, `rim-${boss}-before.png`) });
    await p.evaluate(() => { const L = window.lab; L.spells.select(L.keyIndex('time')); L.spells.press(); setTimeout(() => L.spells.release(), 150); });
    await p.waitForFunction(() => window.lab.time.stopped, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await face(); await p.waitForTimeout(400);
    const s = await p.evaluate((boss) => { const L = window.lab, m = boss === 'orvane' ? L.kings.first.bodyMesh : L.mahoraga.wild.bodyMesh, h = m?.children.find((c) => c.isSkinnedMesh); return { stopped: L.time.stopped, rim: Boolean(h?.visible) }; }, boss);
    console.log(boss, JSON.stringify(s));
    await p.screenshot({ path: resolve(out, `rim-${boss}.png`) });
    if (!s.stopped || !s.rim) code = 1;
    await p.close();
  }
} finally { await browser.close(); server.close(); }
process.exit(code);
