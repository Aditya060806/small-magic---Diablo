// Proof A, "Presence", filmed: Orvane before he strikes. Standing in contempt at a distance (the look, the weight going
// from foot to foot), turning as whoever plays steps round him, walking to them, taking his stance; then, in earnest,
// the burst that crosses the ground, and the stance again. Filmed frame by frame from whoever plays' own view (`eye`,
// the gameplay camera) or a watcher's (`side`), the clock stepped by hand. HUD put away; no spells cast.
//   CHROME=... node tools/presence-film.mjs [--dist dist] [--cam eye|side] [--name presence] [--fps 30] [--secs 16]
//                                           [--size 1280x720] [--every 5] [--out <dir>] [--slow 1]
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const dist = flag('dist', 'dist'), cam = flag('cam', 'eye'), name = flag('name', `presence-${cam}`), fps = Number(flag('fps', 30));
const secs = Number(flag('secs', 16)), every = Number(flag('every', 5)), slow = Number(flag('slow', 1));
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const outDir = resolve(flag('out', resolve(here, 'shots/presence'))), frames = resolve(outDir, `${name}-frames`);
mkdirSync(outDir, { recursive: true }); rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const { page, errors, close } = await openLab('?capture&nopad&nomusic', { dist, size: [W, H] });
try {
  await page.addStyleTag({ content: '#spells,#aim,#life,#hurt,#reset-tip,#book-tip,#grade-note,#fps,#hint{display:none!important}' });
  if (args.includes('--nograss')) await page.evaluate(() => { window.__nograss = true; });
  await page.evaluate(async () => {
    const L = window.lab; L.begin?.();
    await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const w = L.world.way, q = w[Math.floor(w.length * 0.55)], q2 = w[Math.floor(w.length * 0.55) + 3]; L.teleport(q[0], q[1], q2[0], q2[1]);
    window.__stick = { x: 0, y: 0 }; window.__look = { x: 0, y: 0 };
    L.setInput(() => ({ move: { x: window.__stick.x, y: window.__stick.y }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, dash: false, look: { x: window.__look.x, y: window.__look.y }, zoom: 0, device: 'keyboard' }));
    // (--nograss: the meadow's grass put away, so that his feet can be seen on the ground; analysis films only)
    if (window.__nograss) L.scene.traverse((o) => { if (o.isInstancedMesh && o.count > 4000) o.visible = false; });
    L.step(1 / 60, 30);
    const K = L.kings.first, f = L.walker.feet, yw = L.walker.yaw;
    K.summon(f, yw, { skip: true, mood: 0 }); K.passive = true;
    // (22 m before them, facing them)
    const e = K.entity, ya = yw + 0.42; e.pos.x = f.x + Math.sin(ya) * 22; e.pos.z = f.z + Math.cos(ya) * 22; e.pos.y = L.ground(e.pos.x, e.pos.z);
    L.step(1 / 60, 2);
    window.__p = { t: 0, beat: '' };
  });
  const total = Math.round(secs * fps);
  for (let n = 0; n < total; n++) {
    await page.evaluate(([fps, slow]) => {
      const L = window.lab, K = L.kings.first, T = K.test, R = window.__p, Wk = L.walker, p = K.entity.pos;
      const sub = Math.ceil(60 / fps), dt = 1 / fps / sub / slow;
      const stalk = (orbit = 0) => { let a = T.act; if (!a || a.kind === 'idle') { T.begin({ move: 'stalk' }); a = T.act; } if (a && a.kind === 'stalk') { a.dur = 1e9; a.orbit = orbit; } };
      for (let i = 0; i < sub; i++) {
        R.t += dt; const t = R.t;
        // whoever plays keeps their eye on him
        const f = Wk.feet, dx = p.x - f.x, dz = p.z - f.z;
        let dy = Math.atan2(dx, dz) - 0.2 - Wk.yaw; // (him a little to the right of their figure, as one plays) dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        window.__look.x = -Math.max(-1, Math.min(1, dy * 3)) * 0.6; window.__stick.x = 0; window.__stick.y = 0;
        // 0–3.5 s: he stands; 3.5–6 s: they step round to his left (he turns); 6–10 s: he walks to them in contempt;
        // 10 s: interest (he takes his stance); 11 s: they back off; 12.2 s: in earnest (the burst); after: the stance
        if (t > 3.5 && t < 6) { window.__stick.x = 0.9; R.beat = 'they step round'; }
        else if (t >= 6 && t < 10) { stalk(); R.beat = 'he walks (contempt)'; }
        else if (t >= 10 && t < 11) { if (!R.mood1) { R.mood1 = true; T.setMood(0.55); T.begin({ move: 'idle' }); } R.beat = 'interest: his stance'; }
        else if (t >= 11 && t < 12.2) { window.__stick.y = -1; R.beat = 'they back off'; }
        else if (t >= 12.2) { if (!R.mood2) { R.mood2 = true; T.setMood(0.95); } stalk(); R.beat = 'in earnest'; }
        else R.beat = 'he stands';
        L.step(dt);
      }
    }, [fps, slow]);
    if (cam === 'side') await page.evaluate(() => {
      const L = window.lab, K = L.kings.first, p = K.entity.pos, f = L.walker.feet, R = window.__p;
      const dx = f.x - p.x, dz = f.z - p.z, a = Math.atan2(dx, dz) + 1.35, back = 6.2;
      const ex = p.x + Math.sin(a) * back, ez = p.z + Math.cos(a) * back, ey = Math.max(L.ground(ex, ez) + 0.9, p.y + 1.25);
      const E = R.eye ??= [ex, ey, ez], T = R.tgt ??= [p.x, p.y + 1.4, p.z], k = 0.2;
      for (const [o, v] of [[E, [ex, ey, ez]], [T, [p.x, p.y + 1.25, p.z]]]) for (let i = 0; i < 3; i++) o[i] += (v[i] - o[i]) * k;
      L.view(E.slice(), T.slice()); L.step(1e-6, 1);
    });
    await page.screenshot({ path: resolve(frames, `${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (cam === 'side') await page.evaluate(() => window.lab.view(null));
    if (n % fps === 0) console.log(`${(n / fps).toFixed(1)}s`, await page.evaluate(() => { const K = window.lab.kings.first; return `${window.__p.beat} | ${K.debug.act} | ${K.mind.mood}`; }));
  }
  if (errors.length) console.log('errors:\n' + errors.slice(0, 8).join('\n'));
} finally { await close(); }

const mp4 = resolve(outDir, `${name}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', resolve(frames, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', mp4]);
const list = readdirSync(frames).filter((f) => f.endsWith('.jpg')).sort().filter((_, i) => i % every === 0);
const per = 24;
for (let s = 0; s * per < list.length; s++) {
  const part = list.slice(s * per, (s + 1) * per).map((f) => resolve(frames, f).replace(/\\/g, '/'));
  execFileSync('python', ['-c', `
from PIL import Image, ImageDraw
files=${JSON.stringify(part)}
w,h=427,240
cols=6; rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h))
for i,f in enumerate(files):
  im=Image.open(f).convert('RGB').resize((w,h))
  d=ImageDraw.Draw(im); n=int(f.rsplit('/',1)[1][:5]); d.text((6,4),'%.2fs'%(n/${fps}/${slow}),fill=(255,255,0))
  sheet.paste(im,((i%cols)*w,(i//cols)*h))
sheet.save(r'${resolve(outDir, `${name}-sheet-${s + 1}.jpg`).replace(/\\/g, '/')}', quality=88)
`]);
}
console.log(`film: ${mp4}`);
