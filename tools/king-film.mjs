// The Ashen King, filmed: a fight played headless, and every so often a still from over whoever plays' shoulder and one
// from the side of the two of them, in the meadow (shots/work/kf-<n>-<eye|side>.png); a contact sheet of them (kf-sheet.png).
//   node tools/king-film.mjs [--secs 30] [--every 1.5] [--mood 0.8] [--query ""] [--general] [--hold "js"]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const secs = Number(flag('secs', 30)), every = Number(flag('every', 1.5)), mood = Number(flag('mood', 0.8)), general = args.includes('--general');
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
const shots = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nomusic&${flag('query', '')}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async ([mood, general]) => {
    const L = window.lab; L.begin?.(); await Promise.all([L.kings.whenReady, L.mahoraga.whenReady]); L.renderer.setAnimationLoop(null);
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard' }));
    const P = L.summoner, orig = P.takes.bind(P); P.takes = (h) => { orig(h); if (P.life < 30) P.clear(); };
    L.third = true; L.step(1 / 60, 20);
    const K = L.kings.first;
    K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood });
    if (general) { L.spells.select(L.keyIndex('mahoraga')); L.step(1 / 60, 12); L.spells.press(); for (let i = 0; i < 260; i++) L.step(1 / 60); L.spells.release(); for (let i = 0; i < 300; i++) L.step(1 / 60); }
  }, [mood, general]);
  for (let t = 0, n = 0; t < secs; t += every, n++) {
    const info = await page.evaluate((every) => {
      const L = window.lab, K = L.kings.first, W = L.walker;
      // (whoever plays wanders a little, side to side, keeping some distance)
      for (let i = 0; i < Math.round(every * 60); i++) {
        const p = K.entity.pos, f = W.feet, d = Math.hypot(p.x - f.x, p.z - f.z) || 1, s = Math.sin(L.clock?.elapsedTime ?? i * 0.05);
        if (!L.summoner.held && !L.summoner.felled) { f.x += (-(p.z - f.z) / d * 3 * Math.sign(Math.sin(i / 50)) + (d < 8 ? -(p.x - f.x) / d * 4 : 0)) / 60; f.z += ((p.x - f.x) / d * 3 * Math.sign(Math.sin(i / 50)) + (d < 8 ? -(p.z - f.z) / d * 4 : 0)) / 60; f.y = L.ground(f.x, f.z); }
        L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z); void s;
        L.step(1 / 60);
      }
      return { act: K.debug.act, life: K.life.toFixed(2), mood: K.mood };
    }, every);
    await page.screenshot({ path: resolve(out, `kf-${n}-eye.png`) });
    // the side: from off the line between them, low, both in view
    await page.evaluate(() => {
      const L = window.lab, K = L.kings.first, p = K.entity.pos, f = L.walker.feet;
      const mx = (p.x + f.x) / 2, mz = (p.z + f.z) / 2, dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1, sx = -dz / d, sz = dx / d, back = Math.max(7, d * 0.9);
      const ex = mx + sx * back, ez = mz + sz * back;
      L.view([ex, L.ground(ex, ez) + 2.2, ez], [p.x * 0.65 + f.x * 0.35, p.y + 1.6, p.z * 0.65 + f.z * 0.35]);
      L.step(0, 1);
    });
    await page.screenshot({ path: resolve(out, `kf-${n}-side.png`) });
    shots.push(n);
    console.log(`${(t + every).toFixed(1)}s`, JSON.stringify(info));
  }
} finally { await browser.close(); server.close(); }
try {
  execFileSync('python', ['-c', `
from PIL import Image
n=${shots.length}
ims=[]
for i in range(n):
  for v in ['eye','side']:
    ims.append(Image.open(r'${out.replace(/\\/g, '/')}/kf-%d-%s.png'%(i,v)).convert('RGB').resize((480,270)))
cols=4; rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(cols*480,rows*270))
for i,im in enumerate(ims): sheet.paste(im,((i%cols)*480,(i//cols)*270))
sheet.save(r'${out.replace(/\\/g, '/')}/kf-sheet.png')
`]);
  console.log('kf-sheet.png written');
} catch (e) { console.log('no sheet:', e.message); }
