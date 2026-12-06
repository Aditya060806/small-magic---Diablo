// The feel lab's sound kit (src/feel/sfx.js), written down with no sound card and nothing played, for ears that are
// not on the team: one WAV per answer heard alone, one per Gym drill heard in its fight, a picture of each (wave over
// spectrum, low notes at the bottom), and their numbers: peak, RMS, loudness (EBU R128 momentary max and integrated),
// where each layer begins against when it was asked for (transient, sub), and how many voices it took.
//   node tools/feel-hear.mjs [--alone] [--drills] [--normal] [--out <dir>] [--secs 9] [--only hung,break]
//   (none of --alone/--drills/--normal: all three)  Needs CHROME (MEMORY: headless tools) and ffmpeg.
// --normal: the world's own sound (an explosion cast, the meadow) with the master limiter's gain reduction watched,
// to show the limiter leaves ordinary play alone.
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const out = resolve(flag('out', 'shots/feel-hear'));
const secs = Number(flag('secs', 9)), only = flag('only', '').split(',').filter(Boolean);
const all = !args.includes('--alone') && !args.includes('--drills') && !args.includes('--normal');
mkdirSync(out, { recursive: true });

// ---- what is heard alone: each recipe's sound track (its kit cues at their offsets), the world muted
const ALONE = [
  { name: 'dash', fire: [['dash']], what: 'feelWhoosh' },
  { name: 'slip', fire: [['slip']], what: 'feelSlip' },
  { name: 'perfect-witch', set: { perfect: 'witch' }, fire: [['perfectSlip']], len: 2.2, what: 'feelTick witch + feelDuck' },
  { name: 'perfect-hung', set: { perfect: 'hung' }, fire: [['perfectSlip']], what: 'feelTick hung + feelDuck' },
  { name: 'perfect-ring', set: { perfect: 'ring' }, fire: [['perfectSlip']], what: 'feelTick ring + feelDuck' },
  { name: 'counter-snap', set: { counter: 'snap' }, fire: [['counter']], what: 'feelCounter' },
  { name: 'counter-surge', set: { counter: 'surge' }, fire: [['counter']], what: 'feelCounter big + feelDuck' },
  { name: 'hung-then-counter', set: { perfect: 'hung', counter: 'snap' }, fire: [['perfectSlip'], ['counter', 0.25]], len: 2.4, what: 'feelTick hung, then feelCounter 0.25 s later (time snaps back)' },
  { name: 'quench', set: { reaction: 'quench' }, fire: [['thermalShock']], what: 'feelQuench' },
  { name: 'quench-burst', set: { reaction: 'burst' }, fire: [['thermalShock']], what: 'feelQuench big' },
  { name: 'shatter', fire: [['shatter']], what: 'feelShatter' },
  { name: 'turn', set: { intercept: 'turn' }, fire: [['deflect']], what: 'feelTurn' },
  { name: 'sever', set: { intercept: 'sever' }, fire: [['deflect']], what: 'feelSever' },
  { name: 'break-ink', set: { break: 'ink' }, fire: [['break']], len: 3, what: 'feelDuck + feelRing, feelBreak at +0.22 s' },
  { name: 'break-dark', set: { break: 'dark' }, fire: [['break']], len: 3, what: 'feelDuck + feelRing, feelBreak at +0.24 s' },
  { name: 'impact-consequence', set: { impact: 'consequence' }, fire: [['impact']], len: 4.5, what: 'feelDuck + feelGlint, feelBoom at +0.17 s' },
  { name: 'impact-blast', set: { impact: 'blast' }, fire: [['impact']], len: 4.5, what: 'feelBoom at 0' },
  { name: 'unmake', kit: 'feelUnmake', what: 'feelUnmake (no event yet: the kit cue alone)' },
];
// (when each is meant to begin: the first layer's offset in its recipe, s)
const INTENT = { 'break-ink': 0.22, 'break-dark': 0.24, 'impact-consequence': 0.17 };

const DRILLS = ['slip', 'hung', 'counter', 'reaction', 'intercept', 'break', 'impact', 'spar'];
// (each drill's own answer, the moment cut out of it; how long each is played; whether the scripted player casts in
// it (in slip and hung it only dodges, so his blows and your slips are heard, not your fire))
const KEY = { slip: ['slip', 'dash'], hung: ['perfectSlip'], counter: ['counter'], reaction: ['thermalShock'], intercept: ['deflect', 'perfectSlip'], break: ['break'], impact: ['impact'], spar: ['break', 'perfectSlip', 'counter'] };
const LONG = { counter: 1.6, reaction: 1.6 };
const CASTS = new Set(['counter', 'reaction', 'intercept', 'break', 'impact', 'spar']);

// ---- reading what was written down
function readWav(file) {
  const b = readFileSync(file), ch = b.readUInt16LE(22), rate = b.readUInt32LE(24);
  let o = 12; while (b.toString('ascii', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const n = b.readUInt32LE(o + 4) / (2 * ch), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = b.readInt16LE(o + 8 + i * 2 * ch) / 32768; R[i] = ch > 1 ? b.readInt16LE(o + 10 + i * 2 * ch) / 32768 : L[i]; }
  return { rate, L, R };
}
function writeWav(file, rate, L, R) {
  const n = L.length, d = Buffer.alloc(44 + n * 4);
  d.write('RIFF', 0); d.writeUInt32LE(36 + n * 4, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(2, 22);
  d.writeUInt32LE(rate, 24); d.writeUInt32LE(rate * 4, 28); d.writeUInt16LE(4, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); }
  writeFileSync(file, d);
}
/** RBJ biquad over a mono signal. */
function biquad(x, rate, type, f, q = 0.707) {
  const w = 2 * Math.PI * f / rate, c = Math.cos(w), a = Math.sin(w) / (2 * q);
  let b0, b1, b2; if (type === 'low') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a, y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
const db = (v) => (v > 0 ? 20 * Math.log10(v) : -120);
/** The numbers of a stretch: peak, RMS over its loudest 400 ms, and where the whole, its sub and its top begin (ms after `t0`). */
function measure(w, a, b, t0) {
  const i0 = Math.floor(a * w.rate), i1 = Math.min(w.L.length, Math.floor(b * w.rate));
  const mono = new Float32Array(i1 - i0); for (let i = i0; i < i1; i++) mono[i - i0] = 0.5 * (w.L[i] + w.R[i]);
  let peak = 0; for (let i = i0; i < i1; i++) peak = Math.max(peak, Math.abs(w.L[i]), Math.abs(w.R[i]));
  const win = Math.floor(0.4 * w.rate); let best = 0, acc = 0;
  for (let i = 0; i < mono.length; i++) { acc += mono[i] * mono[i]; if (i >= win) acc -= mono[i - win] * mono[i - win]; if (i >= win - 1) best = Math.max(best, acc / win); }
  const onset = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); if (p < 1e-4) return null; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > 0.1 * p) return ((i0 + i) / w.rate - t0) * 1000; return null; };
  const lowB = biquad(biquad(mono, w.rate, 'low', 100), w.rate, 'low', 100), highB = biquad(biquad(mono, w.rate, 'high', 3000), w.rate, 'high', 3000);
  let lowPk = 0; for (const v of lowB) lowPk = Math.max(lowPk, Math.abs(v));
  let highPk = 0; for (const v of highB) highPk = Math.max(highPk, Math.abs(v));
  return { peak: +db(peak).toFixed(1), rms400: +(10 * Math.log10(best || 1e-12)).toFixed(1), onset: onset(mono), subOn: onset(lowB), topOn: onset(highB), subPeak: +db(lowPk).toFixed(1), topPeak: +db(highPk).toFixed(1) };
}
function loudness(file) {
  const said = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  let mMax = -120; for (const m of said.matchAll(/ M:\s*(-?[\d.]+)/g)) mMax = Math.max(mMax, Number(m[1]));
  const I = /I:\s+(-?[\d.]+) LUFS/.exec(said.split('Summary:')[1] ?? '')?.[1], tp = /Peak:\s+(-?[\d.]+) dBFS/.exec(said.split('Summary:')[1] ?? '')?.[1];
  return { lufsI: I != null ? Number(I) : null, lufsMmax: +mMax.toFixed(1), truePeak: tp != null ? Number(tp) : null };
}
function picture(file) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-filter_complex', '[0]aformat=channel_layouts=mono,asplit[a][b];[a]showwavespic=s=1600x200:colors=white|scale=lin[w];[b]showspectrumpic=s=1600x420:legend=0:scale=log:fscale=log[s];[w][s]vstack', file.replace(/\.wav$/, '.png')]);
}
function cut(w, a, b, file) { const i0 = Math.max(0, Math.floor(a * w.rate)), i1 = Math.min(w.L.length, Math.floor(b * w.rate)); writeWav(file, w.rate, w.L.slice(i0, i1), w.R.slice(i0, i1)); }

const results = [];

// ---- alone
if (all || args.includes('--alone')) {
  const list = ALONE.filter((x) => !only.length || only.includes(x.name));
  const GAP = 0.6, starts = []; let T = 1.5;
  for (const x of list) { starts.push(T); T += (x.len ?? 1.6) + GAP + 3.0; } // (3 s more: no recipe's fatigue reaches the next)
  const total = Math.ceil(T + 1);
  const { page, errors, close } = await openLab({ query: `q=low&feel&sound=${total}`, width: 480, height: 270 });
  try {
    const plan = list.map((x, i) => ({ ...x, at: starts[i] }));
    const got = await page.evaluate(async ({ plan, total }) => {
      const L = window.lab, S = L.sound, dir = L.director;
      dir.enable(true);
      S.mix.gain.value = 0; // (the world muted: the kit alone; ducks and stopped time act on the world, so are not heard here)
      const here = () => ({ at: L.walker.feet.clone(), player: L.walker.feet.clone(), foe: L.walker.feet.clone().add(new L.THREE.Vector3(0, 0, 4)), king: L.kings?.first ?? null, amount: 300, kind: 'void', eta: 0.6 });
      const log = []; let f = 0, maxV = {};
      const queue = plan.flatMap((x) => (x.kit ? [{ name: x.name, t: x.at, kit: x.kit }] : x.fire.map(([ev, dt = 0]) => ({ name: x.name, t: x.at + dt, ev, set: x.set }))));
      for (let fr = 0; fr < Math.round((total - 0.5) * 60); fr++) {
        const now = fr / 60;
        while (queue.length && queue[0].t <= now + 1e-6) {
          const q = queue.shift();
          for (const [m, v] of Object.entries(q.set ?? {})) dir.variant(m, v);
          const v0 = S.stats.voices;
          if (q.kit) L.feelSfx.kit[q.kit]({ k: 1, delay: 0 }); else dir.fire(q.ev, here());
          log.push({ name: q.name, ev: q.ev ?? q.kit, audioT: S.ctx.currentTime, v0, vNow: S.stats.voices });
        }
        // (voices: the most at once while each sounds, above what was there before it)
        const cur = plan.find((x) => now >= x.at && now < x.at + (x.len ?? 1.6) + 0.6);
        if (cur) { const base = log.find((l) => l.name === cur.name)?.v0 ?? 0; maxV[cur.name] = Math.max(maxV[cur.name] ?? 0, S.stats.voices - base); }
        await L.stepSound(1 / 60);
        f++;
      }
      const { wav } = await S.finish();
      return { wav, log, maxV };
    }, { plan, total });
    const file = join(out, '_alone-all.wav');
    writeFileSync(file, Buffer.from(got.wav, 'base64'));
    const w = readWav(file);
    for (const x of plan) {
      const first = got.log.find((l) => l.name === x.name);
      const t0 = first?.audioT ?? x.at, len = x.len ?? 1.6;
      const f = join(out, `cue-${x.name}.wav`);
      cut(w, t0 - 0.25, t0 + len + 0.6, f);
      picture(f);
      const m = measure(w, t0 - 0.05, t0 + len + 0.6, t0), l = loudness(f);
      results.push({ kind: 'cue', name: x.name, what: x.what, file: `cue-${x.name}.wav`, starts: 0.25, intentMs: (INTENT[x.name] ?? 0) * 1000, voices: got.maxV[x.name] ?? null, ...m, ...l });
    }
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
  } finally { await close(); }
}

// ---- drills, in their fight
if (all || args.includes('--drills')) {
  const list = DRILLS.filter((d) => !only.length || only.includes(d));
  const total = Math.ceil(list.reduce((a, d) => a + secs * (LONG[d] ?? 1) + 1, 0) + 6);
  const { page, errors, close } = await openLab({ query: `q=low&gym&sound=${total}`, width: 480, height: 270 });
  try {
    const got = await page.evaluate(async ({ list, secs, LONG, CASTS }) => {
      const L = window.lab, S = L.sound;
      const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
      L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
      // (the scripted player of gym-check: a dash just before each warning lands, perfect if ≤ 0.17 s before; what
      // the drill hands, cast now and then)
      const B = { t: 0, dashAt: [], fired: [], cast: null, castCool: 1, lim: 0, maxV: 0, laneMax: 0 };
      L.feelBus.on('tell', (p) => { if (p.kind === 'parry' && p.eta != null) B.dashAt.push(B.t + Math.max(0, p.eta - 0.09)); else if (p.kind === 'peril') B.dashAt.push(B.t + Math.max(0, (p.eta ?? 0.5) - 0.25)); B.fired.push({ t: B.t, audioT: S.ctx.currentTime, event: 'tell', variant: p.kind, tier: -1, drill: L.gym.drill.id }); });
      L.feelBus.on('feel:fired', (f) => B.fired.push({ t: B.t, audioT: S.ctx.currentTime, event: f.event, variant: f.variant, tier: f.tier, drill: L.gym.drill.id }));
      const frame = (dt) => {
        B.t += dt;
        const K = L.kings.first, f = L.walker.feet;
        if (K?.entity) L.walker.yaw = Math.atan2(K.entity.pos.x - f.x, K.entity.pos.z - f.z);
        while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); inp.dash = true; inp.move.y = -1; inp.move.x = Math.random() < 0.5 ? 0.6 : -0.6; B.release = B.t + 0.15; }
        if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
        const d = L.gym.drill;
        B.castCool -= dt;
        if (B.cast) { B.cast.t += dt; if (B.cast.t >= B.cast.hold) { L.spells.release(); B.cast = null; } }
        else if (B.castCool <= 0 && K?.phase === 'fight' && CASTS.includes(d.id)) {
          const key = d.id === 'reaction' ? (K.chill > 0.6 ? 'fire' : 'frost') : d.id === 'impact' ? 'purple' : d.id === 'intercept' ? 'wind' : 'fire';
          const i = L.keyIndex(key); L.spells.select(i); L.spells.press();
          B.cast = { t: 0, hold: key === 'frost' ? 1.1 : key === 'purple' ? 2.0 : key === 'wind' ? 0.4 : 0.35 };
          B.castCool = d.id === 'reaction' ? 0.3 : 1.6;
        }
      };
      const marks = [];
      // (the Gym summons him first)
      for (let i = 0; i < 240 && !(L.kings.first?.phase === 'fight'); i++) await L.stepSound(1 / 60);
      for (const id of list) {
        const n = L.gym.DRILLS.findIndex((d) => d.id === id);
        while (L.gym.index !== n) L.gym.step(1);
        marks.push({ id, audioT: S.ctx.currentTime });
        for (let fr = 0; fr < Math.round(secs * (LONG[id] ?? 1) * 60); fr++) {
          frame(1 / 60);
          await L.stepSound(1 / 60);
          if (S.ctx.currentTime > 1) B.lim = Math.min(B.lim, S.stats.limiting); B.maxV = Math.max(B.maxV, S.stats.voices); B.laneMax = Math.max(B.laneMax, S.stats.lanes);
        }
      }
      const { wav } = await S.finish();
      return { wav, fired: B.fired, marks, lim: B.lim, maxV: B.maxV, laneMax: B.laneMax };
    }, { list, secs, LONG, CASTS: [...CASTS] });
    const file = join(out, '_drills-all.wav');
    writeFileSync(file, Buffer.from(got.wav, 'base64'));
    const w = readWav(file);
    console.log(`drills: limiter most reduction ${got.lim.toFixed(2)} dB, most voices ${got.maxV}, most lanes ${got.laneMax}`);
    for (let i = 0; i < got.marks.length; i++) {
      const m = got.marks[i], end = got.marks[i + 1]?.audioT ?? m.audioT + secs;
      const fired = got.fired.filter((f) => f.audioT >= m.audioT && f.audioT < end);
      const by = {}; for (const f of fired) if (f.tier >= 0) by[`${f.event}:${f.variant}`] = (by[`${f.event}:${f.variant}`] ?? 0) + 1;
      const f = join(out, `drill-${m.id}.wav`);
      cut(w, m.audioT, end, f); picture(f);
      // (the moment the drill is about: its first answer of tier 1 or more, heard from 1 s before to 2.5 s after)
      const key = (KEY[m.id] ?? []).map((e) => fired.find((x) => x.event === e)).find(Boolean) ?? fired.find((x) => x.tier >= 1) ?? fired.find((x) => x.tier >= 0);
      let moment = null;
      if (key) {
        const fm = join(out, `moment-${m.id}.wav`), a = key.audioT - 1.0, b = Math.min(end, key.audioT + (key.event === 'impact' ? 3.5 : 2.5));
        cut(w, a, b, fm); picture(fm);
        moment = { file: `moment-${m.id}.wav`, event: `${key.event}:${key.variant}`, at: +(key.audioT - a).toFixed(3), ...measure(w, key.audioT - 0.05, b, key.audioT), ...loudness(fm) };
      }
      const all1 = measure(w, m.audioT, end, m.audioT);
      results.push({ kind: 'drill', name: m.id, file: `drill-${m.id}.wav`, fired: by, tells: fired.filter((x) => x.tier < 0).length, peak: all1.peak, rms400: all1.rms400, ...loudness(f), moment });
    }
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
  } finally { await close(); }
}

// ---- the world's own sound, with the limiter watched
if (all || args.includes('--normal')) {
  const { page, errors, close } = await openLab({ query: 'q=low&sound=16', width: 480, height: 270 });
  try {
    const got = await page.evaluate(async () => {
      const L = window.lab, S = L.sound; let lim = 0, at = null;
      L.spells.select(L.keyIndex('explosion'));
      for (let fr = 0; fr < 15 * 60; fr++) {
        const now = fr / 60;
        if (Math.abs(now - 0.5) < 1e-6) L.spells.press();
        if (Math.abs(now - 3.7) < 0.5 / 60) L.spells.release();
        await L.stepSound(1 / 60);
        const r = S.stats.limiting; if (now > 1 && r < lim) { lim = r; at = now; }
      }
      const { wav, peak } = await S.finish();
      return { wav, peak, lim, at };
    });
    const file = join(out, 'normal-explosion.wav');
    writeFileSync(file, Buffer.from(got.wav, 'base64')); picture(file);
    console.log(`normal play (an explosion): peak ${db(got.peak).toFixed(2)} dBFS, limiter most reduction ${got.lim.toFixed(3)} dB${got.at != null ? ` at ${got.at.toFixed(2)} s` : ''}`);
    results.push({ kind: 'normal', name: 'explosion', file: 'normal-explosion.wav', peak: +db(got.peak).toFixed(2), limiterDb: +got.lim.toFixed(3), ...loudness(file) });
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
  } finally { await close(); }
}

// (merged with what earlier runs wrote, each by kind and name)
let before = []; try { before = JSON.parse(readFileSync(join(out, 'numbers.json'), 'utf8')); } catch { /* none yet */ }
const merged = [...before.filter((b) => !results.some((r) => r.kind === b.kind && r.name === b.name)), ...results];
writeFileSync(join(out, 'numbers.json'), JSON.stringify(merged, null, 1));
for (const r of results) {
  if (r.kind === 'cue') console.log(`${r.name.padEnd(20)} peak ${String(r.peak).padStart(6)} dBFS  rms400 ${String(r.rms400).padStart(6)}  M-max ${String(r.lufsMmax).padStart(6)} LUFS  onset ${r.onset?.toFixed(1)} ms (want ${r.intentMs})  sub ${r.subOn?.toFixed(1)} ms @${r.subPeak}  top ${r.topOn?.toFixed(1)} ms @${r.topPeak}  voices ${r.voices}`);
  else if (r.kind === 'drill') console.log(`${r.name.padEnd(10)} ${JSON.stringify(r.fired)} tells ${r.tells}  peak ${r.peak}  M-max ${r.lufsMmax}  I ${r.lufsI}${r.moment ? `  moment ${r.moment.event} peak ${r.moment.peak} M-max ${r.moment.lufsMmax} onset ${r.moment.onset?.toFixed(1)} sub ${r.moment.subOn?.toFixed(1)}` : ''}`);
}
