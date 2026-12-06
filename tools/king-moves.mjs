// The Ashen King's moves, photographed: each held at its telling moment, from three-quarters in front and from the
// side, in the meadow (shots/work/km-<move>-<view>.png); and a contact sheet of them all (km-sheet.png, with --sheet).
//   node tools/king-moves.mjs [--only stand,fight,jab,...] [--dist dist]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, flag('dist', 'dist'));
// [name, anim (or null: his stance), moment (s), mood (respect)]
const ALL = [['stand', null, 0, 0], ['fight', null, 0, 0.9], ['jab', 'jab', 0.11, 0.9], ['cross', 'cross', 0.15, 0.9], ['hook', 'hook', 0.17, 0.9], ['piston', 'piston', 0.21, 0.9],
  ['kick', 'kick', 0.26, 0.9], ['axe', 'axe', 0.3, 0.9], ['hammer', 'hammer', 0.3, 0.9], ['pin', 'pin', 0.6, 0.9], ['flick', 'flick', 0.2, 0.5], ['great', 'great', 0.56, 0.9],
  ['sunder', 'sunder', 0.45, 0.9], ['fault', 'fault', 0.7, 0.9], ['sign', 'sign', 0.6, 0.9], ['palm', 'palm', 0.4, 0.9], ['pyre-kindle', 'pyre', 0.7, 0.9], ['pyre-draw', 'pyre', 2.2, 0.9],
  ['guard', 'guard', 0.3, 0.9], ['ward', 'ward', 0.4, 0.9], ['heal', 'heal', 0.6, 0.6], ['taunt', 'taunt', 0.6, 0.1], ['observe', 'observe', 0.5, 0.4], ['stagger', 'stagger', 0.15, 0.6], ['kneel', 'kneel', 1.2, 0.6]];
const only = flag('only', '').split(',').filter(Boolean);
const moves = ALL.filter(([n]) => !only.length || only.includes(n));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ttf': 'font/ttf' };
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
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&shot&noruin&nomusic`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady;
    document.body.classList.add('shot');
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.third = false; L.step(1 / 60, 10); L.renderer.setAnimationLoop(null);
    const s = L.world.start, K = L.kings.first;
    K.summon(L.walker.feet, L.walker.yaw, { skip: true });
    const p = L.walker.feet.clone(); p.x += Math.sin(s.yaw) * 30; p.z += Math.cos(s.yaw) * 30; p.y = L.ground(p.x, p.z);
    K.entity.pos.copy(p); K.passive = true;
    // (whoever plays, far behind the eye)
    L.teleport(p.x - Math.sin(s.yaw) * 80, p.z - Math.cos(s.yaw) * 80, p.x, p.z);
    window.__p = p; window.__yaw = s.yaw + Math.PI;
  });
  for (const [name, anim, t, mood] of moves) {
    for (const [vname, eye] of [['three', [1.5, 2.0, 2.7]], ['side', [3.2, 1.9, 0.2]]]) {
      await page.evaluate(([anim, t, mood, eye]) => {
        const L = window.lab, K = L.kings.first, p = window.__p, yaw = window.__yaw;
        K.mind.clear(); if (mood) K.test.setMood(mood);
        K.entity.pos.copy(p);
        K.test.hold(anim, t); K.show(p, yaw);
        // (let the springs settle onto it)
        for (let i = 0; i < 50; i++) L.step(1 / 60);
        const toW = (q) => [p.x + q[0] * Math.cos(yaw) + q[2] * Math.sin(yaw), p.y + q[1], p.z - q[0] * Math.sin(yaw) + q[2] * Math.cos(yaw)];
        L.view(toW(eye), toW([0, 1.45, 0]));
        L.step(0, 1);
      }, [anim, t, mood, eye]);
      await page.screenshot({ path: resolve(out, `km-${name}-${vname}.png`) });
    }
  }
  console.log(`km-*.png written: ${moves.map(([n]) => n).join(' ')}`);
} finally { await browser.close(); server.close(); }
