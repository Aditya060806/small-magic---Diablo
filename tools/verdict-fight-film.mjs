// The Ashen Verdict as it comes in an ordinary fight (?king=fight: no practice, no feel director): Orvane fights a
// scripted player who keeps about 8 m off him, eye on him, and slips each warned blow plainly (a dash aside a little
// before it lands); he is put in earnest (as being hurt would put him) and left to choose his moves. When he chooses
// the Verdict it is filmed from the gameplay camera: the run at real speed from the start, and, from his regard to its
// end, every frame of the page stepped at 120 a second as well (a 0.25x film). Its events are printed with their times.
//   CHROME=... node tools/verdict-fight-film.mjs [--dist dist] [--out <dir>] [--size 1280x720] [--most 90] [--name fight]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const dist = flag('dist', 'dist'), outDir = resolve(flag('out', 'shots/verdict-fight')), name = flag('name', 'fight'), most = Number(flag('most', 90));
const [W, H] = flag('size', '1280x720').split('x').map(Number);
// (ffmpeg's drawtext finds no fonts by itself on Windows)
const FONT = process.platform === 'win32' ? "fontfile='C\\:/Windows/Fonts/arial.ttf':" : '';
const HZ = 120, EVERY = HZ / 30;
const frames = resolve(outDir, `${name}-frames`);
mkdirSync(outDir, { recursive: true }); rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const { page, errors, close } = await openLab('?capture&nopad&nomusic&king=fight', { dist, size: [W, H] });
const shots = [];
let ev = [];
try {
  await page.evaluate(async (HZ) => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; inp.jump = false; return o; });
    const B = window.FB = { t: 0, ev: [], dashAt: [], rel: 0, regard: -1, end: -1, n: 0, side: 1 };
    const log = (type, o = {}) => B.ev.push({ t: +B.t.toFixed(3), type, ...o });
    L.feelBus.on('verdict', (p) => { log('v:' + p.name, { f: p.frame, result: p.result ?? undefined }); if (p.name === 'regard' && B.regard < 0) B.regard = B.t; if (p.name === 'end' && B.regard >= 0 && B.end < 0) B.end = B.t; });
    L.feelBus.on('tell', (p) => { log('tell', { kind: p.kind, eta: +(p.eta ?? 0).toFixed(2), move: p.move }); if (p.eta != null) B.dashAt.push(B.t + Math.max(0, p.eta - 0.14)); });
    for (const k of ['perfectSlip', 'slip', 'hurt', 'dash']) L.feelBus.on(k, () => log(k));
    B.frame = (dt) => {
      B.t += dt; B.n++;
      const K = L.kings.first, f = L.walker.feet;
      if (K?.entity) {
        const p = K.entity.pos, c = L.camera.position, dv = B.dv ??= new L.THREE.Vector3(); L.camera.getWorldDirection(dv);
        let dy = Math.atan2(p.x - c.x, p.z - c.z) - Math.atan2(dv.x, dv.z); dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        inp.look.x = -0.5 * dy;
        const want = -Math.atan2(p.y + 1.4 - c.y, Math.hypot(p.x - c.x, p.z - c.z)); inp.look.y = 0.4 * (want - (L.walker.pitch ?? 0));
        // (in earnest after the first two seconds, as being hurt would make him; what he does is his own)
        if (B.t > 2 && !B.earnest) { B.earnest = true; K.test.setMood(0.95); log('earnest'); }
        // (about 8 m off him: in if far, back if close; aside on each warned blow, a little before it lands)
        const d = Math.hypot(p.x - f.x, p.z - f.z);
        while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); if (!L.walker.hang) { inp.dash = true; B.side = -B.side; inp.move.x = B.side; inp.move.y = d < 5 ? -0.6 : 0; B.rel = B.t + 0.15; log('ask:dash'); } }
        if (B.rel && B.t > B.rel) { inp.move.x = inp.move.y = 0; B.rel = 0; }
        if (!B.rel) { inp.move.x = 0; inp.move.y = d > 9.5 ? 1 : d < 6.5 ? -1 : 0; }
      }
      L.step(dt);
    };
  }, HZ);
  let n = 0, done = false;
  for (let s = 0; s < most * HZ && !done; s++) {
    const st = await page.evaluate((dt) => { const B = window.FB; B.frame(dt); return { t: B.t, regard: B.regard, end: B.end }; }, 1 / HZ);
    const inV = st.regard >= 0 && (st.end < 0 || st.t < st.end + 0.4);
    const real = s % EVERY === 0;
    if (real || inV) {
      const file = resolve(frames, `${String(n++).padStart(6, '0')}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
      shots.push({ t: st.t, file, real, inV });
    }
    if (st.end >= 0 && st.t > st.end + 1.5) done = true;
    if (s % (HZ * 5) === 0) console.log(`${st.t.toFixed(1)} s${st.regard >= 0 ? ` (the Verdict from ${st.regard.toFixed(2)} s)` : ''}`);
  }
  ev = await page.evaluate(() => window.FB.ev);
  const R = ev.find((e) => e.type === 'v:regard');
  if (!R) console.log(`no Verdict in ${most} s`);
  else {
    const t0 = R.t;
    console.log(`he chose the Verdict at ${t0.toFixed(2)} s:\n` + ev.filter((e) => e.t >= t0 - 0.5).map((e) => `${String(Math.round((e.t - t0) * 1000)).padStart(6)} ms  ${e.type}${e.f != null ? ` f${e.f}` : ''}${e.result ? ` → ${e.result}` : ''}${e.kind ? ` ${e.kind} eta ${e.eta} (${e.move})` : ''}`).join('\n'));
    const ahead = [['warn:palm', 'hit:palm'], ['line', 'hit:crescent'], ['warn:crescent', 'hit:crescent'], ['mark', 'hit:verdict'], ['dive', 'hit:verdict']];
    const E = ev.filter((e) => e.t >= t0);
    console.log('sound laid ahead vs the blow seen (ms, + = blow later than its sound): ' + ahead.map(([a, b]) => { const A = E.find((e) => e.type === `v:${a}`), Bv = E.find((e) => e.type === `v:${b}`); return A && Bv ? `${a}→${b} ${Math.round((Bv.t - A.t - (Bv.f - A.f) / 30) * 1000)}` : null; }).filter(Boolean).join(' · '));
  }
  console.log(errors.length ? `page errors:\n${errors.slice(0, 6).join('\n')}` : 'no page errors');
} finally { await close(); }

writeFileSync(resolve(outDir, `${name}.json`), JSON.stringify({ ev, shots: shots.map(({ t, real, inV }) => ({ t, real, inV })) }));
const R = ev.find((e) => e.type === 'v:regard');
const cut = (list, file) => {
  const txt = resolve(frames, `${file}.txt`);
  writeFileSync(txt, list.map((x) => `file '${x.file.replace(/\\/g, '/')}'\nduration ${1 / 30}`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', txt, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', resolve(outDir, `${file}.mp4`)]);
  console.log(`film: ${resolve(outDir, `${file}.mp4`)}`);
};
// (real speed: from 4 s before his regard (or the start) to the end; slowed: his regard to the end, every frame)
const from = R ? R.t - 4 : 0;
cut(shots.filter((x) => x.real && x.t >= from), `${name}-1x`);
if (R) {
  cut(shots.filter((x) => x.inV), `${name}-0.25x`);
  const V = shots.filter((x) => x.real && x.inV), pick = Array.from({ length: 24 }, (_, k) => V[Math.floor((k * (V.length - 1)) / 23)]);
  const a = ['-y', '-loglevel', 'error']; for (const x of pick) a.push('-i', x.file);
  const pos = (k) => `${k % 6 ? Array.from({ length: k % 6 }, () => 'w0').join('+') : '0'}_${Math.floor(k / 6) ? Array.from({ length: Math.floor(k / 6) }, () => 'h0').join('+') : '0'}`;
  a.push('-filter_complex', `${pick.map((x, k) => `[${k}:v]scale=400:-1,drawtext=${FONT}text='${Math.round((x.t - R.t) * 1000)} ms':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.5[s${k}]`).join(';')};${pick.map((_, k) => `[s${k}]`).join('')}xstack=inputs=24:layout=${pick.map((_, k) => pos(k)).join('|')}[o]`, '-map', '[o]', '-frames:v', '1', '-update', '1', resolve(outDir, `overview-${name}.jpg`));
  execFileSync('ffmpeg', a); console.log(`overview: ${resolve(outDir, `overview-${name}.jpg`)}`);
}
if (!args.includes('--keep')) rmSync(frames, { recursive: true, force: true });
