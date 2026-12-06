// One drill of the Feel Gym filmed frame by frame from whoever plays' own (gameplay) camera, with the scripted player
// of tools/gym-bot.mjs: an MP4 (shots/reel/gym-<drill>.mp4) and contact sheets (gym-<drill>-sheet-<n>.png), for the
// team to look at frame by frame. The clock is stepped by hand, so every frame is whole whatever the machine.
//   node tools/gym-reel.mjs --drill hung [--secs 10] [--fps 30] [--size 1280x720] [--variant perfect=ring]
//                           [--tempo normal] [--every 3] [--sheet-cols 6] [--name gym-hung] [--clean] [--warm 2]
// --every: one frame in so many on the sheets (3 at 30 fps: a frame each 0.1 s). --warm: seconds of the drill played
// (undrawn) before filming begins, so the film starts in its rhythm. --clean: the page's own HUD hidden (spells, tips).
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';
import { GYM_BOT } from './gym-bot.mjs';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const drill = flag('drill', 'hung'), secs = Number(flag('secs', 10)), fps = Number(flag('fps', 30)), warm = Number(flag('warm', 2));
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const name = flag('name', `gym-${drill}`), every = Number(flag('every', 3)), cols = Number(flag('sheet-cols', 6)), tempo = flag('tempo', 'normal');
const variants = Object.fromEntries(flag('variant', '').split(',').filter(Boolean).map((s) => s.split('=')));
const outDir = resolve(here, 'shots/reel'), frames = resolve(outDir, `${name}-frames`);
mkdirSync(outDir, { recursive: true }); rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const { page, errors, close } = await openLab('?capture&nopad&nomusic&gym&q=high', { size: [W, H] });
const marks = [];
try {
  if (args.includes('--clean')) await page.addStyleTag({ content: '#spells,#prompt,#dev-stack{display:none!important}' });
  await page.evaluate(async () => { const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null); L.step(1 / 60, 10); });
  await page.evaluate(GYM_BOT, {});
  await page.evaluate(([variants, tempo]) => { const L = window.lab; for (const [m, v] of Object.entries(variants)) L.director.variant(m, v); L.gym.tempo = tempo; L.skipDraw = true; for (let i = 0; i < 90; i++) window.BOT.frame(); }, [variants, tempo]);
  await page.waitForFunction(() => window.lab.kings.first?.phase === 'fight', null, { timeout: 30000 });
  await page.evaluate((drill) => { const L = window.lab; let g = 0; while (L.gym.drill.id !== drill && g++ < 20) L.gym.step(1); for (let i = 0; i < 20; i++) window.BOT.frame(); }, drill);
  await page.waitForFunction(() => window.lab.kings.first?.phase === 'fight', null, { timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  await page.evaluate((warm) => { const B = window.BOT; for (let i = 0; i < warm * 60; i++) B.frame(); B.log.length = 0; B.t0 = B.t; window.lab.skipDraw = false; }, warm);
  const total = Math.round(secs * fps), sub = Math.max(1, Math.round(60 / fps));
  for (let f = 0; f < total; f++) {
    const got = await page.evaluate(([sub, fps]) => {
      const B = window.BOT, L = window.lab, n = B.log.length;
      const dt = 1 / (fps * sub);
      L.skipDraw = true; for (let i = 0; i < sub - 1; i++) B.frame(dt);
      L.skipDraw = false; B.frame(dt);
      return B.log.slice(n).map((x) => `${x.type}${x.how ? ':' + x.how : ''}`);
    }, [sub, fps]);
    for (const g of got) marks.push({ f, what: g });
    await page.screenshot({ path: resolve(frames, `${String(f).padStart(5, '0')}.png`) });
  }
  if (errors.length) console.log('errors:\n' + errors.slice(0, 12).join('\n'));
} finally { await close(); }

console.log('moments (frame: what):', marks.map((m) => `${m.f} (${(m.f / fps).toFixed(2)}s): ${m.what}`).join(' | ') || 'none');
const mp4 = resolve(outDir, `${name}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', resolve(frames, '%05d.png'), '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-crf', '16', '-movflags', '+faststart', mp4]);
// contact sheets: every `every`th frame, `cols` across, 4 rows each; a frame where a moment happened is marked in red
const list = readdirSync(frames).filter((f) => f.endsWith('.png')).sort().filter((_, i) => i % every === 0);
const per = cols * 4, tagged = Object.fromEntries(marks.map((m) => [m.f, m.what]));
for (let s = 0; s * per < list.length; s++) {
  const part = list.slice(s * per, (s + 1) * per).map((f) => resolve(frames, f).replace(/\\/g, '/'));
  const tags = Object.fromEntries(part.map((p) => { const n = Number(p.slice(-9, -4)); const near = Object.keys(tagged).map(Number).filter((k) => k >= n && k < n + every); return [p, near.map((k) => tagged[k]).join(',')]; }));
  execFileSync('python', ['-c', `
from PIL import Image, ImageDraw
import json
files=${JSON.stringify(part)}
tags=json.loads(${JSON.stringify(JSON.stringify(tags))})
w,h=480,270
cols=${cols}; rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h))
for i,f in enumerate(files):
  im=Image.open(f).convert('RGB').resize((w,h))
  d=ImageDraw.Draw(im); n=int(f.rsplit('/',1)[1][:5]); d.text((6,4),'%.2fs  f%d'%(n/${fps},n),fill=(255,255,0))
  if tags.get(f): d.rectangle([0,0,w-1,h-1],outline=(255,40,40),width=3); d.text((6,18),tags[f],fill=(255,90,90))
  sheet.paste(im,((i%cols)*w,(i//cols)*h))
sheet.save(r'${resolve(outDir, `${name}-sheet-${s}.png`).replace(/\\/g, '/')}')
`]);
}
console.log(`film: ${mp4}\nsheets: ${resolve(outDir, `${name}-sheet-*.png`)}`);
