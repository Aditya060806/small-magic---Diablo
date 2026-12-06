// The Shrine (pmar's, from blendi/small-magic), cast and looked over in real time: held and let go untold it comes to
// nothing; both of its kinds run from the hush to the day put back and leave nothing behind (no water, no dome, the
// grass up again); the key that says which kind takes up no other spell; R in the middle of it takes it all back; time
// stopped by The World holds it still, and it goes on when time moves; Unlimited Void opened over it clashes with it
// (clash.js); while it waits the wheel vows it wider or narrower, 2 m a notch, between 10 and 60, and takes up no other
// spell; a pad says which kind by its shoulders and its d-pad, and how wide by the d-pad's up and down; and how long its
// frames take.
//   node tools/shrine-check.mjs [--dist dist]
// Serves dist/ itself on a free port, headless and muted (CHROME names the browser).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const root = resolve(here, flag('dist', 'dist'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.ogg': 'audio/ogg', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
const open = async (pad = false) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.said = []; p.on('pageerror', (e) => p.said.push(e.message.slice(0, 240))); p.on('console', (m) => { if (m.type() === 'error') p.said.push(m.text().slice(0, 240)); });
  if (pad) await p.addInitScript(() => {
    const pad = { id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.pretend = pad; navigator.getGamepads = () => [pad, null, null, null];
  });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic${pad ? '' : '&nopad'}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.evaluate(() => window.lab.begin?.());
  await p.waitForTimeout(1500);
  // (frames: how long each took, kept while asked)
  await p.evaluate(() => { const F = (window.F = { on: false, t: [] }); let last = performance.now(); const tick = (now) => { if (F.on) F.t.push(now - last); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  return p;
};
const state = (p) => p.evaluate(() => { const L = window.lab, d = L.shrine, U = L.air.uniforms; return { phase: d.phase, kind: d.kind, hand: L.spells.cast.key, wet: d.wet, flood: U.uFlood.value.w, made: d.made, grade: d.grade, black: d.black, ring: U.uRing.value[0].w, cleave: L.spells.cleave.phase, time: L.time.phase, void: L.domain?.phase, tip: document.getElementById('cut-tip')?.hidden ? '' : document.getElementById('cut-tip')?.textContent ?? '', size: d.size, selected: L.spells.selected, clash: L.clash?.phase, mode: L.clash?.mode, underfoot: L.world.flooded?.(L.walker.feet.x, L.walker.feet.z) ?? false }; });
const settle = async (p, s) => { if (!s) return s; await p.waitForTimeout(150); return state(p); };
const until = async (p, f, ms) => { const t0 = Date.now(); for (;;) { const s = await state(p); if (f(s)) return s; if (Date.now() - t0 > ms) return null; await p.waitForTimeout(100); } };
const whole = (s) => s && s.phase === 'idle' && !s.wet && s.flood === 0 && s.grade === 0 && s.black === 0 && s.ring === 0;
const take = (p, key) => p.evaluate((k) => { const L = window.lab; L.spells.select(L.keyIndex(k)); }, key);
const down = (p, v) => p.evaluate((v) => (v ? window.lab.spells.press() : window.lab.spells.release()), v);
const B = { l1: 4, r1: 5, r2: 7, up: 12, down: 13, left: 14, right: 15 };
const hold = (p, name, d = true) => p.evaluate(([i, d]) => { const x = window.pretend.buttons[i]; x.pressed = d; x.touched = d; x.value = d ? 1 : 0; }, [B[name], d]);
const tap = async (p, name) => { await hold(p, name, true); await p.waitForTimeout(90); await hold(p, name, false); await p.waitForTimeout(90); };
const frames = async (p) => { const t = await p.evaluate(() => { const t = window.F.t.slice(); window.F.t.length = 0; return t; }); t.sort((a, c) => a - c); const avg = t.reduce((a, c) => a + c, 0) / Math.max(1, t.length); return { n: t.length, fps: +(1000 / avg).toFixed(0), low1: +(1000 / (t[Math.floor(t.length * 0.99)] ?? 1)).toFixed(0), worst: +(t[t.length - 1] ?? 0).toFixed(1) }; };
try {
  let p = await open();
  await p.evaluate(() => window.lab.teleport(-22, 35, -22, 17));
  await take(p, 'shrine'); await p.waitForTimeout(300);
  let s = await state(p);
  check(s.hand === 'shrine' && whole(s), 'taken up: nothing of it is there yet', JSON.stringify({ hand: s.hand, phase: s.phase }));
  await down(p, true); s = await settle(p, await until(p, (x) => x.phase === 'choose', 2000));
  check(Boolean(s) && /Slow/.test(s?.tip ?? '') && /Fast/.test(s?.tip ?? ''), 'held: it waits to be told which, and says how', s?.tip);
  await down(p, false); await p.waitForTimeout(500); s = await state(p);
  check(whole(s), 'let go untold: it comes to nothing', s.phase);
  // (the vow, while it waits: the wheel, 2 m a notch, up wider; between 10 and 60; no other spell taken up for it)
  await down(p, true); s = await until(p, (x) => x.phase === 'choose', 2000);
  const size0 = s.size, sel0 = s.selected;
  await p.mouse.move(640, 400);
  await p.mouse.wheel(0, -100); await p.waitForTimeout(120); const up1 = (await state(p)).size;
  await p.mouse.wheel(0, 100); await p.waitForTimeout(60); await p.mouse.wheel(0, 100); await p.waitForTimeout(120); const down2 = (await state(p)).size;
  check(up1 === size0 + 2 && down2 === size0 - 2, 'while it waits, the wheel vows it wider and narrower, 2 m a notch', JSON.stringify({ size0, up1, down2 }));
  for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(20); }
  await p.waitForTimeout(120); const most = await state(p);
  for (let i = 0; i < 30; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(20); }
  await p.waitForTimeout(150); const least = await state(p);
  check(most.size === 60 && least.size === 10, 'no wider than 60 m, no narrower than 10', JSON.stringify({ most: most.size, least: least.size }));
  check(least.selected === sel0 && least.hand === 'shrine' && least.phase === 'choose', 'and the wheel took up no other spell', JSON.stringify({ selected: [sel0, least.selected], hand: least.hand }));
  check(/10 m/.test(least.tip), 'and the tip says how wide', least.tip);
  await p.evaluate((r) => window.lab.shrine.vow(r - window.lab.shrine.size), size0);
  await down(p, false); await p.waitForTimeout(500); s = await state(p);
  check(whole(s) && s.size === size0, 'let go untold again: nothing, and as wide as it was', JSON.stringify({ phase: s.phase, size: s.size }));
  // (the fast one, timed)
  await p.evaluate(() => { window.F.on = true; window.F.t.length = 0; });
  await down(p, true); await until(p, (x) => x.phase === 'choose', 2000);
  await p.keyboard.press('Digit2'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'shrine' && s.hand === 'shrine', 'told 2: the fast one stands, and the key took up no other spell', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await down(p, false); await p.waitForTimeout(1200); s = await state(p);
  check(s.wet && s.flood === 1 && s.underfoot && s.made > 800, 'while it stands: its floor of water lies there, whoever stands in it wades, and its cuts fall', JSON.stringify({ wet: s.wet, flood: s.flood, underfoot: s.underfoot, made: s.made }));
  s = await until(p, (x) => x.phase === 'finale', 9000); check(Boolean(s), 'it comes to its end: the fan');
  s = await until(p, (x) => x.phase === 'fall', 4000); check(Boolean(s), 'and it breaks');
  s = await until(p, (x) => x.phase === 'idle', 4000); await p.waitForTimeout(400); s = await state(p);
  check(whole(s), 'and nothing of it is left: no water, no dome, the grass up again', JSON.stringify(s));
  console.log('      frames through the fast one:', JSON.stringify(await frames(p)));
  await p.evaluate(() => { window.F.on = false; });
  // (the slow one; R in the middle of it)
  await p.keyboard.press('KeyR'); await p.waitForTimeout(2500); await p.evaluate(() => window.lab.teleport(-22, 35, -22, 17));
  await down(p, true); await until(p, (x) => x.phase === 'choose', 3000);
  await p.keyboard.press('Digit1'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'classic', 'told 1: the slow one stands', s?.kind);
  await down(p, false);
  check(Boolean(await until(p, (x) => x.cleave !== 'idle', 3000)), 'and its great Cleaves fall, red');
  await p.waitForTimeout(1500); await p.keyboard.press('KeyR'); await p.waitForTimeout(1200); s = await state(p);
  check(whole(s), 'R in the middle of it: all of it is taken back', JSON.stringify(s));
  // (The World in the middle of it: it is held still, and goes on when time moves)
  await p.waitForTimeout(1500);
  await down(p, true); await until(p, (x) => x.phase === 'choose', 3000); await p.keyboard.press('Digit2'); await until(p, (x) => x.phase === 'live', 4000); await down(p, false);
  await p.waitForTimeout(800);
  await p.evaluate(() => window.lab.time.toggle()); await until(p, (x) => x.time === 'still', 4000);
  const m0 = (await state(p)).made; await p.waitForTimeout(1500); s = await state(p);
  check(s.time === 'still' && s.made === m0 && s.phase !== 'idle', 'time stopped: the Shrine is held still, cuts and all', JSON.stringify({ time: s.time, made: [m0, s.made], phase: s.phase }));
  await p.evaluate(() => window.lab.time.toggle()); s = await until(p, (x) => x.time === 'idle' && x.made > m0, 5000);
  check(Boolean(s), 'time let go: it goes on', JSON.stringify(s && { made: s.made }));
  s = await until(p, (x) => x.phase === 'idle', 20000); await p.waitForTimeout(500); s = await state(p);
  check(whole(s), 'and it ends whole after', JSON.stringify(s));
  // (Unlimited Void opened over it: the two clash, clash.js)
  await p.waitForTimeout(1600);
  await down(p, true); await until(p, (x) => x.phase === 'choose', 3000); await p.keyboard.press('Digit2'); await until(p, (x) => x.phase === 'live', 4000); await down(p, false);
  await take(p, 'domain'); await p.waitForTimeout(200); await down(p, true); await p.waitForTimeout(1600); await down(p, false);
  s = await until(p, (x) => x.clash !== 'none', 5000);
  check(Boolean(s) && s.void !== 'idle' && s.mode === 'inner', 'Unlimited Void opened while it stands: the two clash, the Shrine inside it', JSON.stringify(s && { void: s.void, shrine: s.phase, clash: s.clash, mode: s.mode }));
  await p.keyboard.press('KeyR'); await p.waitForTimeout(1500);
  check(!p.said.length, 'with no error', p.said.join(' | '));
  await p.close();

  // --- by a pad ---
  p = await open(true);
  await p.evaluate(() => window.lab.teleport(-22, 35, -22, 17)); await take(p, 'shrine'); await p.waitForTimeout(300);
  await hold(p, 'r2'); s = await settle(p, await until(p, (x) => x.phase === 'choose', 3000));
  check(Boolean(s) && /Slow/.test(s?.tip ?? ''), 'a pad: the trigger held, it waits, and says how', s?.tip);
  // (the d-pad up and down: how wide; struck, a notch; held, on)
  const pz0 = s?.size ?? 24;
  await tap(p, 'up'); await p.waitForTimeout(100); const pz1 = (await state(p)).size;
  await hold(p, 'down'); await p.waitForTimeout(1000); await hold(p, 'down', false); await p.waitForTimeout(100); s = await state(p);
  check(pz1 === pz0 + 2 && s.size < pz1 - 6 && s.phase === 'choose', "a pad: the d-pad's up vows it a notch wider; its down, held, narrower and on", JSON.stringify({ pz0, pz1, held: s.size }));
  check(new RegExp(`${Math.round(s.size)} m`).test(s.tip), 'and the tip says how wide', s.tip);
  await p.evaluate((r) => window.lab.shrine.vow(r - window.lab.shrine.size), pz0);
  await tap(p, 'l1'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'classic' && s.hand === 'shrine', 'the left shoulder: the slow one, and the shoulder took up no other spell', JSON.stringify(s && { kind: s.kind, hand: s.hand }));
  await hold(p, 'r2', false); await p.evaluate(() => window.lab.spells.reset()); await p.waitForTimeout(2500);
  await hold(p, 'r2'); await until(p, (x) => x.phase === 'choose', 3000);
  await tap(p, 'right'); s = await until(p, (x) => x.phase === 'live', 4000);
  check(Boolean(s) && s.kind === 'shrine', 'the d-pad, right: the fast one', s?.kind);
  await hold(p, 'r2', false);
  s = await until(p, (x) => x.phase === 'idle', 14000); await p.waitForTimeout(400); s = await state(p);
  check(whole(s), 'and by a pad too it ends whole', JSON.stringify(s));
  check(!p.said.length, 'with no error', p.said.join(' | '));
  await p.close();
} finally { await b.close(); server.close(); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
