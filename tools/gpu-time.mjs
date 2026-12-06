// What the card spends a frame on, pass by pass (timer queries), in the built page (dist/), headless on the fast card.
//   node tools/gpu-time.mjs [--size 2560x1440] [--frames 90] [--scenes village,high,spell] [--variants "name=js@@name=js"]
// Each variant's js runs in the page (window.lab as L) before its scenes; the page is loaded afresh for each.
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
const [width, height] = flag('size', '2560x1440').split('x').map(Number);
const frames = Number(flag('frames', 90));
const variants = (flag('variants', 'base=') || 'base=').split('@@').filter(Boolean).map((v) => { const i = v.indexOf('='); return [v.slice(0, i), v.slice(i + 1)]; });
try {
  for (const [vname, vjs] of variants) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)); });
    await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
    await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
    for (const scene of flag('scenes', 'village,high,spell').split(',')) {
      const r = await page.evaluate(async ([scene, frames, vjs]) => {
        const L = window.lab, R = L.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        // (segments: at each boundary the running query ends and the next begins; they never nest)
        if (!L._timed) {
          L._timed = { stack: [], cur: null, open: null, pending: [], sums: new Map(), on: false };
          const T = L._timed;
          T.to = (label) => {
            if (!T.on) return;
            if (T.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); T.pending.push([T.cur, T.open]); T.open = null; }
            T.cur = label;
            if (label) { T.open = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, T.open); }
          };
          const wrap = (obj, key, labelOf) => { const f = obj[key].bind(obj); obj[key] = (...a) => { const l = labelOf(...a), back = T.cur; T.to(l); try { return f(...a); } finally { T.to(back); } }; };
          wrap(R.shadowMap, 'render', () => 'shadow');
          wrap(R, 'render', (s) => (s === L.scene ? 'main' : s.isScene && s.children.length === 1 && s.children[0].material?.uniforms?.tDrawn ? 'post' : `other:${s.name || s.children.length}`));
          T.collect = () => { T.pending = T.pending.filter(([l, q]) => { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true; const ns = gl.getQueryParameter(q, gl.QUERY_RESULT); T.sums.set(l, (T.sums.get(l) ?? 0) + ns); gl.deleteQuery(q); return false; }); };
        }
        const T = L._timed;
        L.third = true;
        if (vjs) (0, eval)('{ const L = window.lab; ' + vjs + ' }');
        let i = 0;
        const s = L.world.start;
        L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
        L.setInput(() => ({ move: { x: 0, y: scene === 'high' ? 1 : 0.6 }, walk: false, sprint: scene === 'high', strafe: false, jump: false, jumpHeld: false, look: { x: 0.004, y: 0 }, zoom: 0, device: 'keyboard', cast: scene === 'spell' ? i % 120 < 40 : null, spell: 0 }));
        if (scene === 'high') { L.player.fly(true); L.player.feet.y = L.ground(L.player.feet.x, L.player.feet.z) + 30; L.player.pitch = 0.45; }
        for (let w = 0; w < 30; w++) { L.step(1 / 60); if (scene === 'high') L.player.vel.y = 0; }
        T.sums.clear(); T.on = true;
        const px = new Uint8Array(4), t0 = performance.now();
        for (i = 0; i < frames; i++) {
          T.to('misc'); L.step(1 / 60); T.to(null);
          if (scene === 'high') L.player.vel.y = 0;
          if (i % 10 === 9) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); T.collect(); }
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const wall = (performance.now() - t0) / frames;
        T.on = false;
        for (let k = 0; k < 50 && T.pending.length; k++) { await new Promise((r) => setTimeout(r, 20)); T.collect(); }
        const out = { scene, wallMs: +wall.toFixed(2) };
        let total = 0;
        for (const [l, ns] of T.sums) { out[l] = +(ns / 1e6 / frames).toFixed(2); total += ns; }
        out.gpuMs = +(total / 1e6 / frames).toFixed(2);
        return out;
      }, [scene, frames, vjs]);
      console.log(vname.padEnd(14), JSON.stringify(r));
      if (flag('shot')) await page.screenshot({ path: resolve(here, 'shots/work', `${flag('shot')}-${vname}-${scene}.png`) });
    }
    if (problems.length) console.log('problems:', problems.slice(0, 5));
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
