// What The World and Unlimited Void cost, in real time, in the built page: frames, 1% lows, the worst, the card's time,
// draw calls, and what is kept, for each: idle (from the first, The World being sculpted meanwhile), time called and
// stopped, casting in it, its going, the domain opened, stood in, and fallen; then both over and over, for what is left behind.
//   node tools/world-perf.mjs [--dist dist] [--size 1920x1080] [--query ""]      CHROME names the browser.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..'), args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const root = resolve(here, flag('dist', 'dist')), [width, height] = flag('size', '1920x1080').split('x').map(Number);
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const server = createServer((req, res) => { let f = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname))); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!f.startsWith(root) || !existsSync(f)) return void res.writeHead(404).end(); res.writeHead(200, { 'Content-Type': types[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu', '--js-flags=--expose-gc', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }), problems = [];
page.on('pageerror', (e) => problems.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${server.address().port}/?sandbox&nopad&nomusic&q=high&sharp=1&${flag('query', '')}`);
await page.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
await page.mouse.click(width / 2, height / 2);
const out = await page.evaluate(async () => {
  const L = window.lab, R = L.renderer, gl = R.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info'), card = String(gl.getParameter(named.UNMASKED_RENDERER_WEBGL)), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), rows = {};
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), I = { x: 0, y: 0, strafe: false, key: false };
  L.setInput(() => { const r = { move: { x: I.x, y: I.y }, look: { x: 0, y: 0 }, strafe: I.strafe, timeKey: I.key, jump: false, jumpHeld: false, dash: false, sprint: false, cast: null, spell: 0, zoom: 0 }; I.key = false; return r; });
  let on = null, last = 0; const open = []; let cur = null;
  const rnd = L.post.render; L.post.render = function (...a) { if (!on || cur || open.length > 8) return rnd.apply(this, a); const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); cur = q; try { return rnd.apply(this, a); } finally { gl.endQuery(ext.TIME_ELAPSED_EXT); open.push([q, on]); cur = null; } };
  R.info.autoReset = false;
  const tick = () => { requestAnimationFrame(tick); const now = performance.now(); while (open.length && gl.getQueryParameter(open[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, o] = open.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) o.gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } if (on && last) { on.ms.push(now - last); on.calls.push(R.info.render.calls); on.tris.push(R.info.render.triangles); } R.info.reset(); last = now; };
  requestAnimationFrame(tick);
  const meas = async (name, fn) => { on = { ms: [], gpu: [], calls: [], tris: [] }; last = 0; const mine = on; await fn(); on = null; await wait(0.15); const s = [...mine.ms].sort((a, b) => a - b), g = [...mine.gpu].sort((a, b) => a - b), n = s.length, av = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); rows[name] = { fps: +(1000 / av(s)).toFixed(0), low1: +(1000 / av(s.slice(Math.floor(n * 0.99)))).toFixed(0), p95: +s[Math.floor(n * 0.95)].toFixed(1), max: +s[n - 1].toFixed(1), over33: s.filter((v) => v > 33).length, gpu50: +(g[Math.floor(g.length / 2)] ?? 0).toFixed(2), gpu95: +(g[Math.floor(g.length * 0.95)] ?? 0).toFixed(2), calls: Math.round(av(mine.calls)), ktris: Math.round(av(mine.tris) / 1000) }; };
  const pick = (k) => L.spells.select(L.keyIndex ? L.keyIndex(k) : 7), press = async (s) => { L.spells.press(); await wait(s); L.spells.release(); };
  await meas('idle, The World being made', () => wait(9));
  await meas('idle', () => wait(4));
  pick('time'); await meas('time called and stopped', async () => { await press(0.1); await wait(3.2); });
  await meas('stopped, walking', async () => { I.y = 1; await wait(3); I.y = 0; });
  pick('fire'); await meas('stopped, casting fire', async () => { for (let i = 0; i < 12; i++) { await press(0.35); L.follow.yaw += 0.12; await wait(0.1); } });
  pick('time'); await meas('stopped, The World striking', async () => { I.strafe = true; await wait(2); I.strafe = false; });
  await meas('time moves again', async () => { I.key = true; await wait(3.5); });
  pick('domain'); await meas('the sign, the burst, opened', async () => { await press(2.3); await wait(1.5); });
  await meas('in the domain', async () => { I.y = 0.5; await wait(5); I.y = 0; });
  await meas('the domain falls', async () => { await press(0.1); await wait(3.2); });
  await meas('a fifth of a second', async () => { await press(0.1); await wait(5); });
  await meas('idle after', () => wait(3));
  const kept = () => { window.gc?.(); window.gc?.(); return { heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs.length }; };
  const k0 = kept();
  for (let i = 0; i < 4; i++) { pick('time'); await press(0.1); await wait(2.6); I.key = true; await wait(1.4); pick('domain'); await press(0.1); await wait(5); }
  return { card, rows, kept: [k0, kept()] };
});
console.log(out.card);
for (const [k, v] of Object.entries(out.rows)) console.log(k.padEnd(28), JSON.stringify(v));
console.log('kept', JSON.stringify(out.kept)); console.log(problems.length ? problems.join('\n') : 'no errors');
await browser.close(); server.close();
