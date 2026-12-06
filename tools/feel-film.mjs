// A drill of the Feel Gym filmed frame by frame around its moment, with the director's clocks and the camera measured
// on every frame, and a contact sheet made of the frames (ffmpeg's tile filter).
//   node tools/feel-film.mjs [--drill hung] [--hz 60] [--before 6] [--after 40] [--every 1] [--counter] [--sheet]
//                            [--variant perfect=ring] [--out shots/feel] [--secs 14] [--nofilm]
// --counter: the scripted player casts fire the instant a perfect slip lands (the counter drill's exchange).
// --nofilm: measure only (fast): the hung blow's hold and snap-back in real game time, at --hz.
// Prints, for the moment: world pace, his clock, her figure's clock, the field of view, the camera's distance from her
// head, the guard; and checks the camera never went inside her figure.
import { mkdirSync, writeFileSync, readdirSync, rmSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const drill = flag('drill', 'hung'), hz = Number(flag('hz', 60)), before = Number(flag('before', 6)), after = Number(flag('after', 40));
const every = Number(flag('every', 1)), secs = Number(flag('secs', 14)), counter = args.includes('--counter'), film = !args.includes('--nofilm');
const want = flag('moment', 'perfectSlip');
const variants = Object.fromEntries(flag('variant', '').split(',').filter(Boolean).map((s) => s.split('=')));
const out = resolve(flag('out', `shots/feel/${drill}-${hz}`));
mkdirSync(out, { recursive: true });
if (film) { for (const f of readdirSync(out)) rmSync(resolve(out, f)); }

const { page, errors, close } = await openLab({ query: 'q=low&gym', width: 960, height: 540 });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
try {
  await page.evaluate(({ variants, counter, hz }) => {
    const L = window.lab;
    for (const [m, v] of Object.entries(variants)) L.director.variant(m, v);
    L.director.settings.replay = false;
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
    L.third = true;
    const B = window.BOT = { t: 0, dashAt: [], fired: [], cast: null, castCool: 1, rows: [], counterNow: false };
    L.feelBus.on('tell', (p) => { if (p.kind === 'parry' && p.eta != null) B.dashAt.push(B.t + Math.max(0, p.eta - 0.09)); else if (p.kind === 'peril') B.dashAt.push(B.t + Math.max(0, (p.eta ?? 0.5) - 0.25)); });
    L.feelBus.on('feel:fired', (f) => { B.fired.push({ t: B.t, n: B.rows.length, ...f }); if (counter && f.event === 'perfectSlip') B.counterNow = true; });
    const head = new L.THREE.Vector3();
    B.frame = () => {
      const dt = 1 / hz;
      B.t += dt;
      const K = L.kings.first, f = L.walker.feet;
      if (K?.entity) L.walker.yaw = Math.atan2(K.entity.pos.x - f.x, K.entity.pos.z - f.z);
      while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); inp.dash = true; inp.move.y = -1; inp.move.x = Math.random() < 0.5 ? 0.6 : -0.6; B.release = B.t + 0.15; }
      if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
      const d = L.gym.drill;
      B.castCool -= dt;
      if (B.cast) { B.cast.t += dt; if (B.cast.t >= B.cast.hold) { L.spells.release(); B.cast = null; } }
      else if ((B.counterNow || (!counter && B.castCool <= 0)) && K?.phase === 'fight') {
        const key = d.id === 'reaction' ? (K.chill > 0.6 ? 'fire' : 'frost') : d.id === 'impact' ? 'purple' : d.id === 'intercept' ? 'wind' : 'fire';
        L.spells.select(L.keyIndex(key)); L.spells.press();
        B.cast = { t: 0, hold: key === 'frost' ? 1.1 : key === 'purple' ? 2.0 : key === 'wind' ? 0.4 : 0.12 };
        B.castCool = 1.6; B.counterNow = false;
      }
      L.step(dt);
      const D = L.director, o = D.out, c = L.camera.position;
      head.set(f.x, f.y + 1.75, f.z);
      B.rows.push({ t: +B.t.toFixed(4), pace: +D.pace.toFixed(3), his: +Math.min(o.foeAbs, o.pace).toFixed(3), her: +o.player.toFixed(3), fov: +L.camera.fov.toFixed(2), desat: +D.desat.toFixed(2), eye: +c.distanceTo(head).toFixed(2), ink: D.inkShown, warned: D.guard.live ? 1 : 0, bias: +D.rig.biasW.toFixed(2), live: D.live.join(' ') });
    };
  }, { variants, counter, hz });
  const drills = await page.evaluate(() => window.lab.gym.DRILLS.map((d) => d.id));
  const n = drills.indexOf(drill);
  await page.evaluate((n) => { const L = window.lab; while (L.gym.index !== n) L.gym.step(1); }, n);
  // (run until the moment fires, keeping the last `before` frames as pictures)
  let found = null, shot = 0;
  const shots = [];
  for (let s = 0; s < secs * hz && !found; s++) {
    const r = await page.evaluate((want) => { const B = window.BOT; B.frame(); const f = B.fired.find((x) => x.event === want); return f ? { ...f, at: B.rows.length - 1 } : null; }, want);
    if (film) { const p = resolve(out, `f${String(shot).padStart(4, '0')}.png`); await page.screenshot({ path: p }); shots.push(p); shot++; if (shots.length > before + 1) { rmSync(shots.shift()); } }
    if (r) found = r;
  }
  if (!found) { check(false, `${want} fired in ${secs} s`); throw new Error('no moment'); }
  for (let i = 0; i < after; i++) {
    await page.evaluate(() => window.BOT.frame());
    if (film && i % every === 0) { const p = resolve(out, `f${String(shot).padStart(4, '0')}.png`); await page.screenshot({ path: p }); shot++; }
  }
  const { rows, fired } = await page.evaluate(() => ({ rows: window.BOT.rows, fired: window.BOT.fired }));
  const k = found.at, from = Math.max(0, k - Math.max(before, 12)), span = rows.slice(from, k + after + 1);
  console.log(`${want} fired at frame ${k} (t ${rows[k].t}s) — ${hz} Hz`);
  console.log('frame   t(ms)   world  his    her    fov    grey  eye(m) ink warn bias live');
  span.forEach((r, i) => console.log(`${String(from + i - k).padStart(4)}  ${String(Math.round((r.t - rows[k].t) * 1000)).padStart(6)}  ${r.pace.toFixed(3)}  ${r.his.toFixed(3)}  ${r.her.toFixed(3)}  ${r.fov.toFixed(1).padStart(5)}  ${r.desat.toFixed(2)}  ${r.eye.toFixed(2)}   ${String(r.ink).padStart(2)}  ${r.warned}    ${r.bias.toFixed(2)}  ${r.live}`));
  console.log('fired:', fired.filter((f) => f.n >= from && f.n <= k + after).map((f) => `${f.event}:${f.variant}@${f.n - k}`).join(', '));
  const minEye = Math.min(...rows.map((r) => r.eye));
  check(minEye >= 0.6, `the eye never inside her figure (closest to her head: ${minEye.toFixed(2)} m)`);
  writeFileSync(resolve(out, '..', `${drill}-${hz}${counter ? '-counter' : ''}.json`), JSON.stringify({ hz, k, rows, fired }, null, 0));
  if (film && args.includes('--sheet')) {
    // (numbered from 0 again: the frames kept from before the moment start wherever the ring was)
    readdirSync(out).filter((f) => f.startsWith('f')).sort().forEach((f, i) => renameSync(resolve(out, f), resolve(out, `s${String(i).padStart(4, '0')}.png`)));
    const cnt = readdirSync(out).length, cols = 6, rowsN = Math.ceil(cnt / cols);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', resolve(out, 's%04d.png'), '-vf', `scale=480:-1,tile=${cols}x${rowsN}`, '-frames:v', '1', resolve(out, '..', `${drill}-${hz}${counter ? '-counter' : ''}-sheet.jpg`)]);
    console.log(`sheet: ${resolve(out, '..', `${drill}-${hz}${counter ? '-counter' : ''}-sheet.jpg`)} (frame ${before} is the moment)`);
  }
  check(errors.length === 0, `no page errors (${errors.slice(0, 3).join(' | ')})`);
} finally { await close(); }
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);
