// The Ashen King, filmed frame by frame from whoever plays' own view, the clock stepped by hand so that every frame is
// whole whatever the machine: an MP4 (shots/reel/<name>.mp4) and contact sheets of it (<name>-sheet-<n>.png), to be
// watched, not counted.
//   node tools/king-reel.mjs [--scene entrance|fight|phase|court|void|nova|dodge] [--secs 14] [--fps 30] [--size 1280x720]
//                            [--name reel] [--every 6] [--query ""] [--first] [--sheet-cols 6]
//                            [--sound] [--lead 0] [--fade 0,0] [--jpeg] [--clean]
// --sound: what would have been heard is worked out alongside (never played) and put on the film. --lead: seconds of the
// day as it was before he is called (the entrance). --fade "in,out": seconds from and to black, sound with it.
// Scenes:
//   entrance  the seal broken, and his coming, from where they stand (the default)
//   fight     a fight against a scripted player who circles, dashes on his cues and casts now and then
//   phase     summoned two-thirds hurt, struck into his second way of fighting, and on
//   court     his Court opened on them
//   void      Unlimited Void on him
//   nova      Nova Within at him
//   dodge     his blows met with perfect dodges, to see the counter window
import { mkdirSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';

const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const scene = flag('scene', 'entrance'), secs = Number(flag('secs', 14)), fps = Number(flag('fps', 30));
const [W, H] = flag('size', '1280x720').split('x').map(Number);
const cam = flag('cam', scene === 'entrance' ? 'eye' : 'side'), name = flag('name', scene), every = Number(flag('every', 6)), cols = Number(flag('sheet-cols', 6));
const withSound = args.includes('--sound'), lead = Number(flag('lead', 0)), [fadeIn, fadeOut] = flag('fade', '0,0').split(',').map(Number);
const jpeg = args.includes('--jpeg'), ext = jpeg ? 'jpg' : 'png';
const outDir = resolve(here, 'shots/reel'), frames = resolve(outDir, `${name}-frames`);
mkdirSync(outDir, { recursive: true }); rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const { page, errors, close } = await openLab(`?capture&nopad&nomusic&${withSound ? `sound=${secs + 2}&` : ''}${flag('query', '')}`, { size: [W, H] });
try {
  // --clean: their own HUD put away (spells, aim, life, tips), so that only he and what he says are on the film
  if (args.includes('--clean')) await page.addStyleTag({ content: '#spells,#aim,#life,#hurt,#prompt,#dev-stack{display:none!important}' });
  await page.evaluate(async ([scene, first, lead]) => {
    const L = window.lab;
    L.begin?.();
    await Promise.all([L.kings.whenReady, L.mahoraga?.whenReady]);
    L.renderer.setAnimationLoop(null);
    const P = L.summoner, orig = P.takes.bind(P);
    P.takes = (h) => { orig(h); if (P.life < 25) P.clear(); };
    L.third = !first;
    // a place in the open, looking out over the meadow toward the hamlet
    const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw));
    // (fights out in the open meadow, away from the hamlet, unless asked)
    if (scene !== 'entrance' && !window.__inHamlet) { const w = L.world.way, q = w[Math.floor(w.length * 0.55)], q2 = w[Math.floor(w.length * 0.55) + 3]; L.teleport(q[0], q[1], q2[0], q2[1]); }
    window.__reel = { t: 0, scene, plan: {}, lead };
    window.__stick = { x: 0, y: 0 };
    window.__look = { x: 0, y: 0 };
    window.__btn = { dash: false, jump: false };
    L.setInput(() => ({ move: { x: window.__stick.x, y: window.__stick.y }, walk: false, sprint: false, strafe: false, jump: window.__btn.jump, jumpHeld: window.__btn.jump, dash: window.__btn.dash, look: { x: window.__look.x, y: window.__look.y }, zoom: 0, device: 'keyboard' }));
    L.step(1 / 60, 30);
    const K = L.kings.first;
    if (scene === 'entrance') { if (!lead) { K.summon(L.walker.feet, L.walker.yaw); window.__reel.called = true; } }
    else if (scene === 'phase') K.summon(L.walker.feet, L.walker.yaw, { skip: true, life: 0.36, mood: 0.9 });
    else if (scene === 'defeat') { K.summon(L.walker.feet, L.walker.yaw, { skip: true, life: 0.05, mood: 0.9 }); K.test.set({ phase: 2 }); }
    else K.summon(L.walker.feet, L.walker.yaw, { skip: true, mood: 0.85 });
  }, [scene, args.includes('--first'), lead]);

  const total = Math.round(secs * fps);
  for (let f = 0; f < total; f++) {
    await page.evaluate(async ([fps, scene, withSound]) => {
      const L = window.lab, K = L.kings.first, R = window.__reel, W = L.walker, p = K.entity.pos;
      const sub = Math.ceil(60 / fps), dt = 1 / fps / sub;
      for (let i = 0; i < sub; i++) {
        R.t += dt;
        if (scene === 'entrance' && !R.called && R.t >= R.lead) { R.called = true; K.summon(W.feet, W.yaw); }
        const f = W.feet, dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1;
        // whoever plays keeps their eye on him (as a player would), unless the scene has its own way
        const want = Math.atan2(dx, dz); let dy = want - W.yaw; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        const watch = scene !== 'entrance' || R.t > 9.5 + R.lead;
        window.__look.x = watch ? -Math.max(-1, Math.min(1, dy * 3)) * 0.6 : 0;
        window.__stick.x = 0; window.__stick.y = 0; window.__btn.dash = false;
        if (scene === 'fight' || scene === 'dodge' || scene === 'phase' || scene === 'defeat') {
          // circle him at a middling distance; dash away from what he cues
          const ring = d < 7 ? -1 : d > 13 ? 1 : 0;
          window.__stick.x = Math.sign(Math.sin(R.t * 0.4)) * 0.8; window.__stick.y = ring * 0.8;
          const cues = K.cues ?? [], cue = cues[cues.length - 1];
          if (cue && cue.t !== R.lastCue) { R.lastCue = cue.t; R.dashAt = cue.t + Math.max(0.05, (cue.eta ?? 0.4) - 0.16); }
          if (R.dashAt != null && K.myClock >= R.dashAt) { window.__btn.dash = true; R.dashAt = null; }
          if (scene === 'defeat' && R.t > 4.0 && !R.struck) { R.struck = true; K.entity.takes?.({ kind: 'blast', amount: 9999, at: p.clone(), dir: new L.THREE.Vector3(0, 0, 1), from: L.summoner }); }
          if (scene === 'phase' && R.t > 4.0 && !R.struck) { R.struck = true; K.entity.takes?.({ kind: 'blast', amount: 260, at: p.clone(), dir: new L.THREE.Vector3(0, 0, 1), from: L.summoner }); }
          // now and then a spell at him
          if (scene !== 'dodge' && scene !== 'defeat' && Math.floor(R.t / 3.2) !== R.lastCast) { R.lastCast = Math.floor(R.t / 3.2); R.cast = 0.35; L.spells.select(L.keyIndex(['fire', 'lightning', 'frost'][R.lastCast % 3] ?? 'fire')); L.spells.press(); }
          if (R.cast > 0) { R.cast -= dt; if (R.cast <= 0) L.spells.release(); }
        }
        if (withSound) await L.stepSound(dt); else L.step(dt);
      }
    }, [fps, scene, withSound]);
    if (cam === 'side') await page.evaluate(() => {
      // a watcher's eye: three-quarters on to him, a little off the line to whoever plays, at a distance that keeps both
      // in view when they are close; eased, so that it does not jerk
      const L = window.lab, K = L.kings.first, p = K.entity.pos, f = L.walker.feet, R = window.__reel;
      const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + 0.85, back = d < 14 ? Math.min(10, Math.max(6.5, d * 0.7)) : 7.5;
      const ex = p.x + Math.sin(a) * back, ez = p.z + Math.cos(a) * back, ey = Math.max(L.ground(ex, ez) + 1.3, p.y + 1.6);
      const hd = K.entity.head?.(new L.THREE.Vector3()) ?? { y: p.y + 2.4 }, up = Math.min(20, Math.max(0, hd.y - p.y - 2.4));
      R.dbg = { hd: hd.y?.toFixed?.(1), py: p.y.toFixed(1), up: up.toFixed(1) };
      const w = d < 14 && up < 1 ? 0.2 : 0, tx = p.x * (1 - w) + f.x * w, tz = p.z * (1 - w) + f.z * w, ty = p.y + 1.7 + up;
      const E = R.eye ??= [ex, ey, ez], T = R.tgt ??= [tx, ty, tz], k = 0.25;
      for (const [o, v] of [[E, [ex, ey, ez]], [T, [tx, ty, tz]]]) for (let i = 0; i < 3; i++) o[i] += (v[i] - o[i]) * k;
      L.view(E.slice(), T.slice()); L.step(0, 1);
    });
    await page.screenshot({ path: resolve(frames, `${String(f).padStart(5, '0')}.${ext}`), ...(jpeg ? { type: 'jpeg', quality: 95 } : {}) });
    if (cam === 'side') await page.evaluate(() => window.lab.view(null));
    if (f % Math.round(fps / 2) === 0) {
      const info = await page.evaluate(() => { const K = window.lab.kings.first; const L = window.lab, p = K.entity.pos, c = L.camera.position, b = L.scene.getObjectsByProperty?.('isSkinnedMesh', true)?.find((m) => m.userData.body)?.parent?.parent; const w = L.walker.feet; return { dbg: window.__reel.dbg, me: [w.x, w.z].map((v) => v.toFixed(1)).join(','), yaw: L.walker.yaw.toFixed(2), lock: L.lockOn, phase: K.phase, act: K.debug?.act, life: Math.round(K.life * 100), at: [p.x, p.y, p.z].map((v) => v.toFixed(1)).join(','), eye: [c.x, c.y, c.z].map((v) => v.toFixed(1)).join(','), shown: b?.visible }; });
      console.log(`${(f / fps).toFixed(1)}s`, JSON.stringify(info));
    }
  }
  if (errors.length) console.log('errors:\n' + errors.slice(0, 12).join('\n'));
  if (withSound) {
    const { wav, peak } = await page.evaluate(() => window.lab.sound.finish());
    writeFileSync(resolve(outDir, `${name}.wav`), Buffer.from(wav, 'base64'));
    console.log(`sound: peak ${peak.toFixed(3)}`);
  }
} finally { await close(); }

const mp4 = resolve(outDir, `${name}.mp4`);
const vf = [fadeIn && `fade=t=in:st=0:d=${fadeIn}`, fadeOut && `fade=t=out:st=${secs - fadeOut}:d=${fadeOut}`].filter(Boolean).join(',');
const af = [fadeIn && `afade=t=in:st=0:d=${Math.min(fadeIn, 0.3)}`, fadeOut && `afade=t=out:st=${secs - fadeOut}:d=${fadeOut}`].filter(Boolean).join(',');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', resolve(frames, `%05d.${ext}`),
  ...(withSound ? ['-i', resolve(outDir, `${name}.wav`)] : []), ...(vf ? ['-vf', vf] : []), ...(withSound && af ? ['-af', af] : []),
  '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-crf', '16', ...(withSound ? ['-c:a', 'aac', '-b:a', '320k', '-t', String(secs)] : []), '-movflags', '+faststart', mp4]);
// contact sheets: every `every`th frame, `cols` across, several sheets of 4 rows
const list = readdirSync(frames).filter((f) => f.endsWith(`.${ext}`)).sort().filter((_, i) => i % every === 0);
const per = cols * 4;
for (let s = 0; s * per < list.length; s++) {
  const part = list.slice(s * per, (s + 1) * per).map((f) => resolve(frames, f).replace(/\\/g, '/'));
  execFileSync('python', ['-c', `
from PIL import Image, ImageDraw
files=${JSON.stringify(part)}
w,h=480,270
cols=${cols}; rows=(len(files)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h))
for i,f in enumerate(files):
  im=Image.open(f).convert('RGB').resize((w,h))
  d=ImageDraw.Draw(im); n=int(f.rsplit('/',1)[1][:5]); d.text((6,4),'%.2fs'%(n/${fps}),fill=(255,255,0))
  sheet.paste(im,((i%cols)*w,(i//cols)*h))
sheet.save(r'${resolve(outDir, `${name}-sheet-${s}.png`).replace(/\\/g, '/')}')
`]);
}
console.log(`film: ${mp4}`);
