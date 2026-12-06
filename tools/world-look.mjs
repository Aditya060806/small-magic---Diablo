// The World and the domain, looked at: steps the built page by hand through a list of what is done, with stills.
//   node tools/world-look.mjs --name x --at "x,z,fx,fz" --do "0:select:time;0.1:press;0.2:release;2:shot" [--size 1280x720] [--query ""] [--view "ex,ey,ez,tx,ty,tz"] [--pitch p]
// What can be done at a time (s): select:<key>, press, release, shot, key:<KeyT>, move:x:y, look:x:y, view:ex,ey,ez,tx,ty,tz, noview, stand:dx,dy,dz,ty (the eye set about The World, as whoever plays faces), me:... (about them), eval:<js>, strafe:1
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, flag('dist', 'dist')), [width, height] = flag('size', '1280x720').split('x').map(Number);
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/powerPreference/.test(m.text()))) problems.push(`${m.type()}: ${m.text().slice(0, 1500)}`); });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}\n${(e.stack ?? '').slice(0, 900)}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 120000 });
  const name = flag('name', 'look'), at = flag('at') ? flag('at').split(',').map(Number) : null;
  await page.evaluate(async ([at, pitch]) => {
    const L = window.lab;
    window.__in = { x: 0, y: 0, lx: 0, ly: 0, strafe: false, jump: false, dash: false, sprint: false, key: false };
    L.setInput(() => { const I = window.__in, r = { move: { x: I.x, y: I.y }, walk: false, sprint: I.sprint, strafe: I.strafe, jump: I.jump, jumpHeld: false, dash: I.dash, look: { x: I.lx, y: I.ly }, zoom: 0, device: 'keyboard', timeKey: I.key, cast: null, spell: 0 }; I.jump = I.dash = I.key = false; return r; });
    if (at) L.teleport(...at); if (pitch !== null) L.follow.pitch = pitch;
    await Promise.race([L.stand?.whenReady, new Promise((r) => setTimeout(r, 30000))]);
    if (L.mahoraga) await Promise.race([L.mahoraga.whenReady, new Promise((r) => setTimeout(r, 30000))]);
    L.step(1 / 60, 20);
  }, [at, flag('pitch') ? Number(flag('pitch')) : null]);
  const events = flag('do', '').split(';').filter(Boolean).map((e) => { const i = e.indexOf(':'); return [Number(e.slice(0, i)), e.slice(i + 1)]; }).sort((a, b) => a[0] - b[0]);
  let e = 0, shot = 0; const last = events.length ? events[events.length - 1][0] : 0;
  for (let f = 0; f <= Math.round(last * 60) + 1; f++) {
    while (e < events.length && events[e][0] <= f / 60 + 1e-6) {
      const [when, what] = events[e++], [op, ...rest] = what.split(':'), arg = rest.join(':');
      if (op === 'shot') { const p = join(out, `${name}-${++shot}.png`); await page.screenshot({ path: p }); console.log(`shot ${name}-${shot} at ${when}`); }
      else if (op === 'log') console.log(`${when}: ${JSON.stringify(await page.evaluate(`(() => (${arg}))()`))}`);
      else await page.evaluate(([op, arg]) => {
        const L = window.lab, I = window.__in;
        if (op === 'select') L.spells.select(L.keyIndex(arg)); else if (op === 'press') L.spells.press(); else if (op === 'release') L.spells.release();
        else if (op === 'key') I.key = true; else if (op === 'move') { const [x, y] = arg.split(':').map(Number); I.x = x; I.y = y; }
        else if (op === 'strafe') I.strafe = arg === '1'; else if (op === 'dash') I.dash = true; else if (op === 'sprint') I.sprint = arg === '1';
        else if (op === 'view') { const v = arg.split(',').map(Number); L.view(v.slice(0, 3), v.slice(3)); } else if (op === 'noview') L.view(null);
        else if (op === 'turn') L.follow.yaw += Number(arg); else if (op === 'pitch') L.follow.pitch = Number(arg);
        else if (op === 'stand' || op === 'me') { const [dx, dy, dz, ty = 1.2] = arg.split(',').map(Number), p0 = L.walker.feet, y = L.walker.yaw, sn = Math.sin(y), cs = Math.cos(y); L.view([p0.x + sn * dz + cs * dx, p0.y + dy, p0.z + cs * dz - sn * dx], [p0.x, p0.y + ty, p0.z]); }
        else if (op === 'eval') (0, eval)(arg);
      }, [op, arg]);
    }
    await page.evaluate(() => window.lab.step(1 / 60, 1));
  }
} catch (err) { problems.push(`tool: ${err.message}`); }
console.log(problems.length ? `problems:\n${[...new Set(problems)].join('\n')}` : 'no problems');
await browser.close(); server.close();
