// Boss Mode's balance, played: one fight in real time in the built page (dist/), by a bot, through the game's own
// inputs (so Boss Mode's limits, its rail and the grade all apply as they do to a player). Says how it ended: the
// time, the result and the grade, or that nothing was cleared in --most seconds.
//   CHROME=... node tools/boss-balance.mjs --boss orvane|mahoraga --bot skilled|spam [--most 390] [--port 5675]
// skilled  slips his blows (Orvane: on the glint, from his warnings; Mahoraga: as his blow is due), counters with fire
//          after a perfect slip, keeps its distance, and varies its magic: frost then fire, wind, Cleave when it is
//          ready, the resting great spells as they come back, and the opening-gated one in an opening.
// spam     only the strongest he can be hit with, on cooldown, and nothing else: no dodging, no other spell
//          (Orvane: Unlimited Void, Cleave, Explosion; Mahoraga: the Shrine and Cleave).
// Neither is kept from falling. Stills in shots/work/bal-<boss>-<bot>-*.png.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const boss = flag('boss', 'orvane'), bot = flag('bot', 'skilled'), most = Number(flag('most', 390)), port = Number(flag('port', 5675));
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const root = resolve(here, 'dist');
const types = { '.webp': 'image/webp', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ogg': 'audio/ogg', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] });
const errors = [];
let code = 0;
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?boss=${boss}&nopad&nomusic`);
  await p.waitForFunction(() => window.lab?.ready);
  await p.waitForTimeout(800);
  await p.mouse.click(640, 360);
  await p.waitForFunction(() => window.lab.bossFight.phase === 'fight', null, { timeout: 120000 });
  await p.evaluate(({ boss, bot }) => {
    const L = window.lab, T = L.THREE, F = L.bossFight;
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
    const B = window.BOT = { t: 0, plan: [], cast: null, cool: 1.5, counterAt: 0, i: 0, side: 1, sideT: 0, dashAt: -9, log: {}, casts: 0, refused: 0 };
    const skilled = bot === 'skilled';
    const foe = () => (boss === 'orvane' ? (L.kings.first.phase === 'fight' ? L.kings.first.entity : null) : (L.mahoraga.wild.entity.alive ? L.mahoraga.wild.entity : null));
    const dash = (x, y) => { if (B.t - B.dashAt < 0.5) return; inp.dash = true; inp.move.x = x; inp.move.y = y; B.release = B.t + 0.15; B.dashAt = B.t; };
    if (skilled && boss === 'orvane') {
      L.feelBus.on('tell', (e) => { const eta = e.eta ?? 0.5; B.plan.push({ t: B.t + Math.max(0, eta - (e.kind === 'peril' ? 0.3 : 0.09)), peril: e.kind === 'peril' }); B.plan.sort((a, b) => a.t - b.t); });
      L.feelBus.on('perfectSlip', () => { B.counterAt = B.t + 0.12; });
    }
    const can = (k) => F.status(k).ok;
    const cast = (k, hold) => { if (!can(k)) { B.refused++; return false; } if (B.cast) L.spells.release(); L.spells.select(L.keyIndex(k)); L.spells.press(); B.cast = { k, t: 0, hold }; B.casts++; B.log[k] = (B.log[k] ?? 0) + 1; return true; };
    // (what each does next, when it is free to cast)
    const ROT = boss === 'orvane' ? [['frost', 1.6], ['fire', 0.3], ['wind', 0.06], ['fire', 0.3], ['fire', 0.12]] : [['fire', 0.3], ['frost', 1.2], ['wind', 0.06], ['fire', 0.3], ['frost', 1.0], ['fire', 0.12]];
    function next(f) {
      if (!skilled) {
        // (the strongest, on cooldown, and nothing else; the opening-gated one pressed regardless, as a spammer would)
        const order = boss === 'orvane' ? [['domain', 0.25], ['cleave', 0], ['explosion', 4.6]] : [['shrine', 0], ['cleave', 0]];
        for (const [k, h] of order) if (cast(k, h)) return 0.6;
        L.spells.select(L.keyIndex(order[0][0])); L.spells.press(); L.spells.release(); B.refused++;
        return 1.0;
      }
      B.i++;
      if (B.counterAt && B.t >= B.counterAt) { B.counterAt = 0; cast('fire', 0.12); return 0.8; }
      const d = Math.hypot(f.pos.x - L.walker.feet.x, f.pos.z - L.walker.feet.z);
      if (boss === 'orvane') {
        if (cast('domain', 0.25)) return 1.5;
        if (F.opening > 0 && cast('explosion', 4.6)) return 0.5;
        if ((L.kings.first.chill ?? 0) > 0.45 && cast('fire', 0.3)) return 0.6;
        if (d < 30 && cast('cleave', 0)) return 0.8;
        if (B.i % 7 === 3 && cast('singularity', 2.2)) return 0.8;
        if (B.i % 7 === 5 && cast('tornado', 2.5)) return 0.8;
      } else {
        if (cast('shrine', 0)) return 1.5;
        // (the wheel turning for one thing: jam it with a heavy blow of another, as the brief has it)
        const an = L.mahoraga.wild.adapt.analysing?.kind;
        if (an) {
          if (an !== 'slash' && d < 30 && cast('cleave', 0)) return 0.8;
          if (an !== 'void' && cast('purple', 3.2)) return 0.8;
          if (an !== 'blast' && cast('explosion', 4.6)) return 0.5;
          if (an !== 'fire' && cast('fire', 1.1)) return 0.6;
          if (an !== 'cold' && cast('frost', 1.2)) return 0.3;
        }
        if (d < 30 && cast('cleave', 0)) return 0.8;
        if (B.i % 5 === 2 && cast('purple', 3.2)) return 0.8;
        if (B.i % 6 === 4 && cast('explosion', 4.6)) return 0.5;
        if (B.i % 7 === 5 && cast('singularity', 2.2)) return 0.8;
      }
      const [k, h] = ROT[B.i % ROT.length];
      cast(k, h);
      return k === 'frost' ? 0.3 : 0.9;
    }
    let last = performance.now();
    const frame = () => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; B.t += dt;
      const f = foe(), drawing = B.cast?.k === 'cleave' && B.cast.t > 0.04;
      if (f && !drawing) {
        const c = L.camera.position, dv = new T.Vector3(); L.camera.getWorldDirection(dv);
        const tx = f.pos.x - c.x, ty = f.pos.y + (f.height ?? 2) * 0.5 - c.y, tz = f.pos.z - c.z, h = Math.hypot(tx, tz);
        let dy = Math.atan2(tx, tz) - Math.atan2(dv.x, dv.z); dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        L.walker.yaw += 0.5 * dy;
        if (L.walker.pitch != null) L.walker.pitch = Math.max(-0.6, Math.min(0.6, L.walker.pitch + 0.5 * (Math.atan2(-ty, h) + Math.asin(Math.max(-1, Math.min(1, dv.y))))));
      }
      // (dodging, and keeping its distance: the skilled one only)
      if (skilled && f) {
        while (B.plan.length && B.plan[0].t <= B.t) { const pl = B.plan.shift(); dash(B.side, pl.peril ? -1 : -0.6); }
        if (boss === 'mahoraga') { const s = L.mahoraga.wild.entity.strikeIn?.eta; if (s > 0 && s < 0.22) dash(B.side, -0.5); }
        if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
        if (!B.release) {
          const d = Math.hypot(f.pos.x - L.walker.feet.x, f.pos.z - L.walker.feet.z);
          B.sideT -= dt; if (B.sideT <= 0) { B.side = -B.side; B.sideT = 2.5 + Math.random() * 2; }
          inp.move.y = d < 7 ? -1 : d > 16 ? 1 : 0; inp.move.x = 0.5 * B.side;
        }
      } else if (!skilled && f) {
        // (the spammer walks up to within the Cleave's reach and stands there)
        const d = Math.hypot(f.pos.x - L.walker.feet.x, f.pos.z - L.walker.feet.z); inp.move.y = d > 14 ? 1 : 0; inp.move.x = 0;
      }
      // casting what was begun
      B.cool -= dt; inp.look.x = 0; inp.look.y = 0;
      if (B.cast) {
        B.cast.t += dt; const C = B.cast;
        if (C.k === 'cleave') {
          // (a click stops time and takes up the brush; then pressed again and dragged across him, and let go: the cut.
          // Counted in frames, not seconds: each step must be a frame the game sees, however slow its frames are)
          C.f = (C.f ?? 0) + 1;
          if (C.f === 3) L.spells.release();
          if (C.f === 6) L.spells.press();
          if (C.f > 7 && C.f < 22) inp.look.x = 0.035;
          if (C.f >= 23) { L.spells.release(); B.cast = null; }
        }
        else if (C.k === 'shrine') { if (L.shrine.phase === 'choose') { L.shrine.choose(1); L.spells.release(); B.cast = null; } else if (C.t > 3) { L.spells.release(); B.cast = null; } }
        else if (C.t >= C.hold) { L.spells.release(); B.cast = null; }
      } else if (f && B.cool <= 0) B.cool = next(f);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, { boss, bot });
  const t0 = Date.now(); let shots = 0, r = null;
  while ((Date.now() - t0) / 1000 < most + 20) {
    await p.waitForTimeout(5000);
    const s = await p.evaluate(() => { const L = window.lab, F = L.bossFight; return { phase: F.phase, clock: +F.clock.toFixed(1), boss: +(F.id === 'orvane' ? L.kings.first.life : L.mahoraga.wild.life).toFixed(3), you: +(L.summoner.life / L.summoner.most).toFixed(2), page: document.getElementById('lobby').dataset.page, shown: !document.getElementById('lobby').hidden, casts: window.BOT.casts, refused: window.BOT.refused }; });
    if ((Date.now() - t0) / 1000 > 30 * (shots + 1) && shots < 6) { shots++; await p.screenshot({ path: resolve(out, `bal-${boss}-${bot}-${shots}.png`) }); console.log(`  t ${s.clock}s  ${boss} ${(s.boss * 100).toFixed(0)}%  you ${(s.you * 100).toFixed(0)}%  casts ${s.casts} refused ${s.refused}`); }
    if (s.page === 'result' && s.shown) { r = await p.evaluate(() => window.lab.bossUi.last); break; }
    if (s.phase === 'fight' && s.clock > most) break;
  }
  const bl = await p.evaluate(() => window.BOT.log);
  if (r) {
    console.log(`RESULT ${boss} ${bot}: ${r.won ? 'WON' : 'LOST'} in ${r.time.toFixed(1)} s, grade ${r.grade ?? '-'} score ${r.score ?? '-'} answers ${r.answers}; damage ${r.damage}, hits ${r.hits}, perfect ${r.perfect}, counters ${r.counters}, breaks ${r.breaks}, VB ${r.verdictBroken}, thermal ${r.thermal}, slips ${r.slips}, cuts ${r.cuts}, jams ${r.jams}, adaptations ${r.adaptations}, held at a floor ${r.held}, openings ${r.opened}`);
    console.log(`  casts ${JSON.stringify(r.casts)}  bot asked ${JSON.stringify(bl)}`);
    await p.screenshot({ path: resolve(out, `bal-${boss}-${bot}-result.png`) });
  } else {
    const s = await p.evaluate(() => { const L = window.lab, F = L.bossFight, T = F.tally; return { clock: F.clock, boss: F.id === 'orvane' ? L.kings.first.life : L.mahoraga.wild.life, held: F.rail.held, casts: T.casts, cuts: T.cuts, jams: L.mahoraga.wild.jolts, turns: L.mahoraga.wild.adapt.turns, breaks: T.breaks, perfect: T.perfect, damage: Math.round(T.damage) }; });
    console.log(`RESULT ${boss} ${bot}: NO CLEAR in ${s.clock.toFixed(1)} s (boss at ${(s.boss * 100).toFixed(0)}%, held at a floor ${s.held}); ${JSON.stringify(s)}; bot asked ${JSON.stringify(bl)}`);
  }
  if (errors.length) { console.log('errors:', errors.slice(0, 3).join(' | ')); code = 1; }
} finally { await browser.close(); server.close(); }
process.exit(code);
