// A shared harness for the Ashen King's headless tools: the built page (dist/) served, one page opened with the
// meadow ready and stepped by hand, and helpers (window.H) for aiming and casting the player's spells at him.
//   import { openLab } from './king-harness.mjs'; const { page, close, errors } = await openLab();
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const root = resolve(here, process.env.LAB_DIST || 'dist'); // (LAB_DIST=dist-int: another build)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ttf': 'font/ttf' };

export async function openLab({ query = 'q=low', width = 640, height = 360 } = {}) {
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
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nomusic&${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(HELPERS);
  const fresh = () => page.evaluate(() => { const L = window.lab; L.resetMeadow(); L.kings.clear(); L.mahoraga.clear?.(); window.__P?.restore?.(); L.step(1 / 60, 20); });
  return { page, errors, fresh, close: async () => { await browser.close(); server.close(); } };
}

// (the helpers, put on the page as window.H)
const HELPERS = async () => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const H = window.H = { look: 0 };
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: H.look, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.step(1 / 60, 30);
    const K = () => L.kings.first;
    // (rendering skipped for most frames: the world is stepped, the picture is not wanted)
    H.step = (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) L.step(1 / 60); };
    // (the eye on him: on his chest for what flies, at his feet for what is laid on the ground)
    H.low = false;
    H.face = () => {
      const p = K().entity.pos, f = L.walker.feet, T = L.THREE, d = new T.Vector3();
      L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z);
      // (the eye follows its aim a little late: aimed, looked along, and aimed again until what it looks at is him)
      for (let i = 0; i < 6; i++) {
        L.step(1 / 60, 1);
        const c = L.camera.position, ty = p.y + (H.low ? 0.2 : 1.6);
        L.camera.getWorldDirection(d);
        const want = Math.atan2(c.y - ty, Math.hypot(p.x - c.x, p.z - c.z)), now = -Math.asin(Math.max(-1, Math.min(1, d.y)));
        L.follow.pitch += want - now;
        if (Math.abs(want - now) < 0.004) break;
      }
      // (laid on the ground: the pitch found by halves, until the ground looked at is where he stands)
      if (H.low) {
        let lo = 0, hi = 0.9;
        for (let i = 0; i < 12; i++) {
          L.follow.pitch = (lo + hi) / 2; L.step(1 / 60, 1);
          const c = L.camera.position; L.camera.getWorldDirection(d);
          const h = L.world.aim(c, d, 90), far = h.none ? 999 : Math.hypot(h.point.x - c.x, h.point.z - c.z), want = Math.hypot(p.x - c.x, p.z - c.z);
          if (far > want) lo = L.follow.pitch; else hi = L.follow.pitch;
        }
      }
    };
    H.place = (d = 16) => { const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); L.step(1 / 60, 5); K().summon(L.walker.feet, L.walker.yaw, { skip: true }); const p = K().entity.pos, f = L.walker.feet, a = Math.atan2(p.x - f.x, p.z - f.z); p.set(f.x + Math.sin(a) * d, p.y, f.z + Math.cos(a) * d); H.face(); };
    // (the Cleave: its line drawn across the view, through him, as it is held)
    H.sweep = () => { H.low = false; L.spells.select(L.keyIndex('cleave')); H.step(0.2); H.face(); L.spells.press(); H.step(0.05); L.spells.release(); H.step(0.2); H.look = -0.02; H.step(0.2); H.look = 0; L.spells.press(); H.step(0.05); H.look = 0.02; H.step(0.4); H.look = 0; L.spells.release(); H.step(0.3); };
    // (whoever plays, as they were made: each case may change how they are struck, and it is put back)
    { const P = L.summoner, t0 = P.takes; window.__P = { restore: () => { P.takes = t0; } }; }
    H.cast = (key, hold, after = 0) => { H.low = ['explosion', 'singularity', 'tornado', 'frost', 'fire'].includes(key); L.spells.select(L.keyIndex(key)); H.step(0.15); H.face(); L.spells.press(); for (let t = 0; t < hold; t += 0.1) { H.step(0.1); H.face(); } L.spells.release(); H.step(after); };
};
