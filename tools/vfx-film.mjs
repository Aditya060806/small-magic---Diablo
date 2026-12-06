// The Feel Gym filmed frame by frame around one moment, for looking at what it is SEEN as (src/feel/vfx.js): a
// scripted player in a drill, a picture every frame from just before the moment to a while after, and a contact
// sheet of them (ffmpeg's tile).
//   node tools/vfx-film.mjs --scene hung [--variant perfect=witch] [--look line:filament,ghost:teal] [--frames 48]
//        [--every 1] [--out shots/feel] [--width 960 --height 540]
// Scenes: slip (a plain slip), hung (a perfect slip, then a counter), nocounter (a perfect slip, no counter),
// break, impact, reaction, counter, sever, turn, hurt.
// It shows what is drawn. Whether it feels good is for people (BRIEF.md §11).
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const scene = flag('scene', 'hung'), frames = Number(flag('frames', 48)), every = Number(flag('every', 1));
const variants = Object.fromEntries(flag('variant', '').split(',').filter(Boolean).map((s) => s.split('=')));
const looks = Object.fromEntries(flag('look', '').split(',').filter(Boolean).map((s) => s.split(':')));
const tag = flag('tag', [scene, ...Object.values(variants), ...Object.values(looks), flag('view', 'play')].join('-'));
const out = resolve(flag('out', 'shots/feel'), tag);
const W = Number(flag('width', 960)), Hh = Number(flag('height', 540));
if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });

const DRILL = { slip: 'slip', hung: 'hung', nocounter: 'hung', counter: 'counter', break: 'break', impact: 'impact', reaction: 'reaction', sever: 'intercept', turn: 'intercept', hurt: 'slip' }[scene] ?? 'hung';
const { page, errors, close } = await openLab({ query: 'q=low&gym', width: W, height: Hh });
try {
  await page.evaluate(({ variants, looks, DRILL, scene }) => {
    const L = window.lab;
    for (const [m, v] of Object.entries(variants)) L.director.variant(m, v);
    for (const [k, v] of Object.entries(looks)) if (L.vfx?.looks) L.vfx.looks[k] = v;
    while (L.gym.drill.id !== DRILL) L.gym.step(1);
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
    const B = window.BOT = { t: 0, dashAt: [], fired: [], rec: -1, recN: 0, done: false, cast: null, castAt: -1, moment: null };
    const K = () => L.kings.first;
    // (when to dash before a warning: a plain slip comes well before the blow, a perfect one just before; for 'hurt', never)
    const lead = scene === 'slip' ? 0.24 : 0.08;
    L.feelBus.on('tell', (p) => { if (scene === 'hurt' || !B.armed) return; if (p.kind === 'parry' && p.eta != null && B.rec < 0) B.dashAt.push(B.t + Math.max(0, p.eta - lead)); });
    L.feelBus.on('feel:fired', (f) => { B.fired.push({ t: +B.t.toFixed(3), event: f.event, variant: f.variant }); });
    const want = { slip: 'slip', hung: 'perfectSlip', nocounter: 'perfectSlip', counter: 'perfectSlip', hurt: 'hurt' }[scene];
    if (want) L.feelBus.on(want, () => { if (!B.armed) return; if (!B.moment) B.moment = B.t; if (scene === 'hung' || scene === 'counter') B.castAt = B.t + 0.14; }); // (round 2: once the eye has come round onto him)
    B.frame = (dt = 1 / 60) => {
      B.t += dt;
      const k = K(), f = L.walker.feet;
      // (the eye on his chest, as a player keeps it (tools/gym-bot.mjs): the view's own line brought onto him, so that
      // what is cast lands on him, not on the ground at her feet; round 2)
      if (k?.entity) {
        const c = L.camera.position, dv = B.dv ??= new L.THREE.Vector3(), p = k.entity.pos; L.camera.getWorldDirection(dv);
        const tx = p.x - c.x, ty = p.y + 1.2 - c.y, tz = p.z - c.z, h = Math.hypot(tx, tz);
        let dy = Math.atan2(tx, tz) - Math.atan2(dv.x, dv.z); dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        L.walker.yaw += 0.6 * dy;
        if (L.walker.pitch != null) L.walker.pitch = Math.max(-0.6, Math.min(0.6, L.walker.pitch + 0.6 * (Math.atan2(-ty, h) + Math.asin(Math.max(-1, Math.min(1, dv.y))))));
      }
      void f;
      while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); inp.dash = true; inp.move.y = scene === 'slip' ? 0.5 : 0; inp.move.x = scene === 'slip' ? 0.3 : 1; B.release = B.t + 0.15; if (B.rec < 0) B.rec = B.t - 3 / 60; }
      if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
      // (a plain slip needs his blow to reach you mid-dash; in this build the dash mostly carries you out of reach, so the
      // film says it happened when his blow lands, for the look of it)
      if (scene === 'slip' && B.armed && B.slipAt == null && B.rec >= 0) B.slipAt = B.t + 0.2;
      if (B.slipAt && B.t >= B.slipAt) { B.slipAt = Infinity; const k3 = K(); L.feelBus.emit('slip', { at: L.walker.feet.clone().setY(L.walker.feet.y + 1.1), foe: k3.entity.pos.clone(), player: L.walker.feet.clone(), move: 'jab' }); }
      // (seen from beside, a spell would go where the eye looks: the counter is made to land instead)
      if (B.side && B.castAt > 0 && B.t >= B.castAt + 0.2) { B.castAt = -1; const k2 = K(), c2 = k2.entity.pos.clone(); c2.y += 1.3; L.feelBus.emit('counter', { at: c2, foe: k2.entity.pos.clone(), player: L.walker.feet.clone(), amount: 30, kind: 'fire', king: k2 }); }
      if (!B.side && B.castAt > 0 && B.t >= B.castAt) { B.castAt = -1; const i = L.keyIndex('fire'); L.spells.select(i); L.spells.press(); B.cast = { t: 0 }; }
      if (B.cast) { B.cast.t += dt; if (B.cast.t > 0.1) { L.spells.release(); B.cast = null; } }
      L.step(dt);
    };
    // the moments that are made to happen at once: he is put where they can be seen, then it is done
    B.make = () => {
      const k = K(), c = k.entity.pos.clone(); c.y += 1.3;
      const ctx = { at: c, foe: k.entity.pos.clone(), player: L.walker.feet.clone(), king: k };
      if (scene === 'break') k.test.breakNow();
      else if (scene === 'impact') L.feelBus.emit('impact', { ...ctx, kind: 'void', amount: 400 });
      else if (scene === 'reaction') L.feelBus.emit('thermalShock', ctx);
      else if (scene === 'sever' || scene === 'turn') { L.director.variant('intercept', scene === 'sever' ? 'sever' : 'turn'); const m = c.clone().lerp(L.walker.feet.clone().setY(c.y), 0.5); L.feelBus.emit('deflect', { ...ctx, at: m }); }
      B.moment = B.t;
    };
  }, { variants, looks, DRILL, scene });
  // (let him come and the drill settle)
  for (let s = 0; s < 4; s++) await page.evaluate(() => { for (let i = 0; i < 60; i++) window.BOT.frame(); });
  await page.evaluate(() => { const B = window.BOT; B.armed = true; B.fired.length = 0; B.dashAt.length = 0; });
  const made = ['break', 'impact', 'reaction', 'sever', 'turn'].includes(scene);
  if (made) await page.evaluate(() => { const B = window.BOT; B.rec = B.t; });
  // wait for the recording to start (a dash before his blow), at most 12 s
  for (let s = 0; s < 12 * 60 && !(await page.evaluate(() => window.BOT.rec >= 0)); s += 10) await page.evaluate(() => { for (let i = 0; i < 10; i++) { window.BOT.frame(); if (window.BOT.rec >= 0) break; } });
  // (--view side: a still eye from beside the two of them, so what is drawn between them is seen whole)
  if (flag('view', 'play') === 'side') await page.evaluate((sg) => {
    const L = window.lab, k = L.kings.first.entity.pos, f = L.walker.feet, dx = k.x - f.x, dz = k.z - f.z, d = Math.hypot(dx, dz) || 1;
    const mx = (k.x + f.x) / 2, mz = (k.z + f.z) / 2, px = (sg * dz) / d, pz = (-sg * dx) / d, y = Math.max(k.y, f.y);
    const e = Math.max(5.2, d * 0.75); L.view([mx + px * e, y + 1.9, mz + pz * e], [mx, y + 1.15, mz]); window.BOT.side = true;
  }, args.includes('--flip') ? -1 : 1);
  let n = 0;
  for (let f = 0; f < frames * every; f++) {
    if (made && f === 3) await page.evaluate(() => window.BOT.make());
    await page.evaluate(() => window.BOT.frame());
    if (f % every === 0) await page.screenshot({ path: join(out, `f${String(n++).padStart(3, '0')}.jpg`), quality: 82 });
  }
  const B = await page.evaluate(() => ({ fired: window.BOT.fired, moment: window.BOT.moment, rec: window.BOT.rec, live: window.lab.director.live, prot: window.lab.vfx?.protectedN }));
  console.log(JSON.stringify(B));
  // the contact sheet: numbered, 6 across
  const cols = 6, rows = Math.ceil(n / cols);
  const font = 'C\\:/Windows/Fonts/consola.ttf';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '60', '-i', join(out, 'f%03d.jpg'), '-vf', `scale=480:-1,drawtext=fontfile='${font}':text='%{frame_num}':start_number=0:x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=${cols}x${rows}`, '-frames:v', '1', '-update', '1', resolve(out, '..', `${tag}-sheet.jpg`)]);
  console.log('sheet', resolve(out, '..', `${tag}-sheet.jpg`));
  if (errors.length) console.log('errors', errors.slice(0, 4).join(' | '));
} finally { await close(); }
