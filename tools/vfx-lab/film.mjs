// Films the Verdict's VFX lab (tools/vfx-lab/): built, served, opened headless in Chrome, moved a fixed step at a time
// and photographed every step; then an MP4 and contact sheets (frame numbers of the clip on every picture).
//   CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe" node tools/vfx-lab/film.mjs [--out dir] [--no-build]
//     [--stills 30,46,63,94 --cams play,side]   (just those frames, one sheet per eye: for quick looks while working)
//     [--only play-1x,side-4x]                    (just those films)
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, execSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const repo = resolve(fileURLToPath(import.meta.url), '..', '..', '..');
const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const OUT = resolve(flag('out', 'C:/Users/Oddava/Projects/wizard-game-design/presence/verdict/vfx'));
const W = Number(flag('w', 1280)), H = Number(flag('h', 720));
mkdirSync(OUT, { recursive: true });
if (!args.includes('--no-build')) execSync('npx vite build --config tools/vfx-lab/vite.config.mjs --logLevel warn', { cwd: repo, stdio: 'inherit' });

const root = join(repo, 'dist-vfx');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--force_high_performance_gpu'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
async function open(q) {
  await page.goto(`http://127.0.0.1:${server.address().port}/?film&w=${W}&h=${H}&${q}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 60000 });
}
// (headless Chrome's screenshots stall now and then on a long film: try again before giving up)
async function shot(file) {
  for (let i = 0; ; i++) {
    try { return await page.screenshot({ path: file, type: 'png', timeout: 20000 }); } catch (e) { if (i >= 2) throw e; }
  }
}
const py = (code, ...a) => execFileSync('python', ['-c', code, ...a], { stdio: 'inherit' });
// a contact sheet: pictures in a grid, each with its clip frame
const SHEET = `
import sys, json
from PIL import Image, ImageDraw
files, out, cols, w = json.loads(sys.argv[1]), sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
ims = [Image.open(f).convert('RGB') for f, _ in files]
h = int(ims[0].height * w / ims[0].width); rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * w, rows * h), (0, 0, 0)); d = ImageDraw.Draw(S)
for i, (im, (_, label)) in enumerate(zip(ims, files)):
    x, y = (i % cols) * w, (i // cols) * h
    S.paste(im.resize((w, h), Image.LANCZOS), (x, y)); d.rectangle([x, y, x + w - 1, y + h - 1], outline=(40, 40, 40))
    d.text((x + 6, y + h - 16), label, fill=(255, 200, 120))
S.save(out, quality=88)
`;

const stills = flag('stills', null);
const t0 = Date.now();
if (stills) {
  const frames = stills.split(',').map(Number), cams = flag('cams', 'play,side').split(','), q = flag('q', '');
  const dir = join(OUT, 'stills'); mkdirSync(dir, { recursive: true });
  for (const cam of cams) {
    await open(`cam=${cam}&${q}`);
    const files = [];
    for (const f of frames) {
      await page.evaluate((f) => window.lab.seek(f, 1 / 120), f);
      const file = join(dir, `${cam}-${String(f).replace('.', '_')}.png`); await shot(file); files.push([file, `f ${f}`]);
    }
    py(SHEET, JSON.stringify(files), join(OUT, `stills-${cam}${q ? '-' + q.replace(/[^a-z0-9]+/gi, '') : ''}.jpg`), String(Math.min(4, frames.length)), '480');
  }
} else {
  // the films: [name, eye, slowed, query, from frame, to frame]
  const FILMS = [
    ['play-1x', 'play', 1, '', -6, 210],
    ['side-1x', 'side', 1, '', -6, 210],
    ['wide-1x', 'wide', 1, '', -6, 210],
    ['play-4x', 'play', 4, '', 0, 150],
    ['side-4x', 'side', 4, '', 0, 150],
    ['day-1x', 'play', 1, 'day', -6, 170],
    ['stale-side-1x', 'side', 1, 'stale', -6, 170],
  ];
  const only = flag('only', null)?.split(',');
  const made = [];
  for (const [name, cam, slow, q, from, to] of FILMS) {
    if (only && !only.includes(name)) continue;
    const dir = join(OUT, 'frames', name); if (existsSync(dir)) rmSync(dir, { recursive: true }); mkdirSync(dir, { recursive: true });
    await open(`cam=${cam}&${q}`);
    await page.evaluate((f) => window.lab.seek(f, 1 / 120), from);
    const dt = 1 / 30 / slow, files = [];
    let n = 0;
    for (;;) {
      const f = await page.evaluate(() => window.lab.frame());
      if (f > to) break;
      const file = join(dir, `${String(n).padStart(4, '0')}.png`); await shot(file); files.push([file, `f ${f.toFixed(slow > 1 ? 2 : 0)}`]); n++;
      await page.evaluate((dt) => window.lab.step(dt), dt);
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'slow', join(OUT, `${name}.mp4`)]);
    // the sheet: at 1x every second frame of the clip; at 4x every second frame from the palm to the Verdict
    const pick = slow > 1 ? files.filter((_, i) => i % 4 === 0 && i / 4 >= 28 && i / 4 <= 104) : files.filter((_, i) => i % 2 === 0 && i / 1 <= 170);
    py(SHEET, JSON.stringify(pick.slice(0, 96)), join(OUT, `${name}-sheet.jpg`), '8', '320');
    const perf = await page.evaluate(() => window.lab.perf);
    made.push({ name, frames: n, perf });
    console.log(name, n, 'frames', JSON.stringify(perf));
  }
  // one film of them all
  const list = made.filter((m) => !m.name.startsWith('stale')).map((m) => `file '${join(OUT, m.name + '.mp4').replace(/\\/g, '/')}'`).join('\n');
  writeFileSync(join(OUT, 'films.txt'), list);
  if (made.length > 1) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(OUT, 'films.txt'), '-c', 'copy', join(OUT, 'verdict-vfx.mp4')]);
  writeFileSync(join(OUT, 'perf.json'), JSON.stringify(made, null, 2));
}
console.log(errors.length ? `console:\n  ${[...new Set(errors)].join('\n  ')}` : 'console: clean', `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
await browser.close(); server.close();
