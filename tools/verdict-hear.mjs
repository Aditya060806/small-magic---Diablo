// THE ASHEN VERDICT's sound (king-sound.js `verdict:*`), written down with no sound card, for ears that are not on the
// team: every cue heard alone, the whole 4.8 s phrase on the spec's frames (king-verdict.js), and the phrase answered
// (an ordinary slip of the palm, a perfect slip of the dive: VERDICT BROKEN), with the feel director off and on. Each
// render is one WAV and a JSON of when each cue was asked for on the sound card's clock; tools/verdict-hear.py reads
// them (levels, timing, the hush, the warnings' registers, spectrograms).
//   node tools/verdict-hear.mjs [--dist dist-audio] [--out <dir>] [--only solo,phrase,...]      Needs CHROME and a build in --dist.
// The world is not stepped (no meadow, no music): only the sound card is advanced, so what is heard is his alone,
// through the game's own mix, compressor and limiter.
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
import { VERDICT } from '../src/king-verdict.js';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const root = resolve(here, flag('dist', 'dist-audio')), out = resolve(flag('out', 'shots/verdict-hear'));
const ONLY = flag('only', '').split(',').filter(Boolean);
mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webp': 'image/webp', '.ttf': 'font/ttf' };

async function open(query, { world = false } = {}) {
  const server = createServer((req, res) => {
    let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 400)));
  // (the meadow's beds, wind and the like, start with the page and loop: everything started before the harness
  // begins is stopped when it does, unless the world is wanted, so that what is measured is his alone)
  if (!world) await page.addInitScript(() => { const was = AudioScheduledSourceNode.prototype.start; window.__boot = []; AudioScheduledSourceNode.prototype.start = function (...a) { if (!window.__harness) window.__boot.push(this); return was.apply(this, a); }; });
  page.on('console', (m) => { if (m.type() === 'error' || /king sound/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&nomusic&fxtest&q=low&${query}`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}

const F = (f) => f / 30;
const EVENTS = VERDICT.events.map(([f, name]) => ({ t: F(f), cue: `verdict:${name}`, name }));
// (the phrase as king.js plays it: on the blow's frame the strike is judged first (a slip said on the feel bus, and
// for the dive slipped perfectly, `broken`), then the blow's own cue)
function phrase(t0, { slipPalm = false, perfectVerdict = false, counterAt = null } = {}) {
  const q = [];
  for (const e of EVENTS) {
    if (e.name === 'hit:palm' && slipPalm) q.push({ t: t0 + e.t, emit: 'slip', hit: 'palm' });
    if (e.name === 'hit:verdict' && perfectVerdict) { q.push({ t: t0 + e.t, emit: 'perfectSlip', hit: 'verdict' }); q.push({ t: t0 + e.t, cue: 'verdict:broken' }); }
    q.push({ t: t0 + e.t, cue: e.cue, name: e.name });
  }
  if (counterAt != null) q.push({ t: t0 + F(94) + counterAt, emit: 'counter' });
  return q.sort((a, b) => a.t - b.t);
}

// (the limiter reads a few dB of reduction at the page's start, a boot transient falling away with its release: every
// plan is laid PRE s later, and the limiter read only after it)
const PRE = 1.2;
async function render(name, { feel = false, world = false, plan, total }) {
  if (ONLY.length && !ONLY.includes(name)) return;
  plan = plan.map((p) => ({ ...p, t: p.t + PRE })); total += PRE;
  const { page, errors, close } = await open(`${feel ? 'feel&' : ''}sound=${total}`, { world });
  try {
    const got = await page.evaluate(async ({ plan, total, feel, pre }) => {
      const L = window.lab, S = L.sound, V = L.THREE.Vector3;
      L.renderer.setAnimationLoop(null); // (the game is not stepped: only the sound card)
      window.__harness = true; for (const s of window.__boot ?? []) { try { s.stop(); } catch { /* not started */ } }
      if (feel) L.director.enable(true);
      const ks = window.__kingSoundTest({ sound: S, camera: L.camera });
      const here = (extra) => ({ at: new V(0, 1, 0), player: new V(0, 0, 0), foe: new V(0, 0, 4), hand: new V(0, 1.2, 3), heavy: true, src: 'body', king: L.kings?.first ?? null, amount: 120, kind: 'blow', ...extra });
      const log = [], trace = []; let limit = 0;
      const step = 1 / 120;
      for (let i = 0; i < Math.round((total - 0.3) / step); i++) {
        const now = i * step;
        while (plan.length && plan[0].t <= now + 1e-6) {
          const p = plan.shift(), at = S.ctx.currentTime;
          if (p.cue) { if (p.cue === 'counter') ks.cue('counter', {}); else ks.cue(p.cue, {}); log.push({ cue: p.cue, label: p.label ?? null, at }); }
          if (p.emit) {
            L.feelBus.emit(p.emit, here({ verdictHit: p.hit }));
            // (with no feel director, king.js plays his own counter cue for a perfect slip)
            if (p.emit === 'perfectSlip' && !L.feelBus.owns('perfectSlip')) ks.cue('counter', {});
            log.push({ emit: p.emit, hit: p.hit ?? null, at });
          }
        }
        await S.advance(step);
        const red = S.stats.limiting ?? 0; if (i % 12 === 0) trace.push(+red.toFixed(2)); if (now > pre + 0.4) limit = Math.min(limit, red);
      }
      const { wav, peak } = await S.finish();
      return { wav, peak, log, limit, trace, rate: S.ctx.sampleRate };
    }, { plan, total, feel, pre: PRE });
    writeFileSync(join(out, `${name}.wav`), Buffer.from(got.wav, 'base64'));
    writeFileSync(join(out, `${name}.json`), JSON.stringify({ name, feel, peak: got.peak, limiterMaxReductionDb: got.limit, limiterTrace: got.trace, rate: got.rate, log: got.log }, null, 1));
    console.log(`${name}: peak ${got.peak.toFixed(3)}  limiter ${got.limit.toFixed(2)} dB  ${got.log.length} cues${errors.length ? `  ERRORS: ${errors.join(' | ')}` : ''}`);
  } finally { await close(); }
}

// ---- 1. each cue alone (spaced so that no tail reaches the next), in the order of the phrase
const SOLO_GAP = { 'verdict:impact': 3.4, 'verdict:hit:verdict': 2.8, 'verdict:rise': 1.8 };
{
  const plan = []; let T = 0.5;
  for (const e of EVENTS) { plan.push({ t: T, cue: e.cue, label: e.name }); T += SOLO_GAP[e.cue] ?? 1.5; }
  await render('solo', { plan, total: Math.ceil(T + 1) });
}
// ---- 2. the phrase, unanswered (every blow lands or misses: no slip said)
await render('phrase', { plan: phrase(0.5), total: 8 });
// ---- 3. the phrase answered, no feel director: the palm slipped (ordinary), the dive slipped perfectly
await render('phrase-answered', { plan: phrase(0.5, { slipPalm: true, perfectVerdict: true }), total: 8 });
// ---- 4. the same with the feel director on (?feel): its own slip, broken and punish recipes over the Verdict
await render('phrase-answered-feel', { feel: true, plan: phrase(0.5, { slipPalm: true, perfectVerdict: true, counterAt: 0.45 }), total: 8 });
// ---- 5. the director on, unanswered (its hush on the peril tell joins the Verdict's own)
await render('phrase-feel', { feel: true, plan: phrase(0.5), total: 8 });
// ---- 6. the phrase in the meadow, its wind and air left playing: how it sits in the world
await render('phrase-meadow', { world: true, plan: phrase(0.5), total: 8 });
