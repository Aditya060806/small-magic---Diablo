// The Ashen King against everything, headless and stepped by hand, to see that his power is his skill and not his
// numbers. Each spell is cast at him at each charge, twice: once with him standing still (`passive`: what it does to
// him when it lands) and once with him fighting (`live`: what he lets it do). Then he fights a wild Divine General,
// another of himself, and a scripted player who plays well (kites, punishes his casts, answers his domain); the
// outcomes are counted, not assumed.
//   node tools/king-balance.mjs [--only spells,general,mirror,player] [--runs 4] [--secs 150]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const only = new Set(flag('only', 'spells,general,mirror,player').split(','));
const runs = Number(flag('runs', 4)), secs = Number(flag('secs', 150));
const root = resolve(here, 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.ttf': 'font/ttf' };
const server = createServer((req, res) => {
  let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!file.startsWith(root) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const launch = () => chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let browser = await launch(), kept = null;
const errors = [];
// (one page for all of it: between each, the meadow put back (R) and he called again, rather than a page loaded afresh,
// which is slow, and which the GPU does not always give its contexts back from)
const fresh = async () => {
  if (kept) {
    await kept.evaluate(() => { const L = window.lab; L.resetMeadow(); L.kings.clear(); L.mahoraga.clear?.(); window.__P?.restore?.(); L.step(1 / 60, 20); });
    return kept;
  }
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(String(e.stack ?? e).slice(0, 400)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?capture&nopad&q=low&nomusic`);
  await page.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await page.evaluate(async () => {
    const L = window.lab; L.begin?.(); await L.kings.whenReady; L.renderer.setAnimationLoop(null);
    const H = window.H = { look: 0 };
    L.setInput(() => ({ move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, look: { x: H.look, y: 0 }, zoom: 0, device: 'keyboard' }));
    L.step(1 / 60, 30);
    const K = () => L.kings.first;
    // (rendering skipped for most frames: the world is stepped, the picture is not wanted)
    H.step = (s) => { const n = Math.round(s * 60); for (let i = 0; i < n; i++) L.step(1 / 60); };
    // (the eye on him: on his chest for what flies, at his feet for what is laid on the ground)
    H.low = false;
    H.face = () => {
      const p = K().entity.pos, f = L.walker.feet, T = L.THREE, d = new T.Vector3();
      L.follow.yaw = Math.atan2(p.x - f.x, p.z - f.z);
      // (the eye follows its aim a little late: aimed, looked along, and aimed again until what it looks at is him)
      for (let i = 0; i < 6; i++) {
        L.step(1 / 60, 1);
        const c = L.camera.position, ty = p.y + (H.low ? 0.2 : 1.6);
        L.camera.getWorldDirection(d);
        const want = Math.atan2(c.y - ty, Math.hypot(p.x - c.x, p.z - c.z)), now = -Math.asin(Math.max(-1, Math.min(1, d.y)));
        L.follow.pitch += want - now;
        if (Math.abs(want - now) < 0.004) break;
      }
      // (laid on the ground: the pitch found by halves, until the ground looked at is where he stands)
      if (H.low) {
        let lo = 0, hi = 0.9;
        for (let i = 0; i < 12; i++) {
          L.follow.pitch = (lo + hi) / 2; L.step(1 / 60, 1);
          const c = L.camera.position; L.camera.getWorldDirection(d);
          const h = L.world.aim(c, d, 90), far = h.none ? 999 : Math.hypot(h.point.x - c.x, h.point.z - c.z), want = Math.hypot(p.x - c.x, p.z - c.z);
          if (far > want) lo = L.follow.pitch; else hi = L.follow.pitch;
        }
      }
    };
    H.place = (d = 16) => { const s = L.world.start; L.teleport(s.x, s.z, s.x + Math.sin(s.yaw), s.z + Math.cos(s.yaw)); L.step(1 / 60, 5); K().summon(L.walker.feet, L.walker.yaw, { skip: true }); const p = K().entity.pos, f = L.walker.feet, a = Math.atan2(p.x - f.x, p.z - f.z); p.set(f.x + Math.sin(a) * d, p.y, f.z + Math.cos(a) * d); H.face(); };
    // (the Cleave: its line drawn across the view, through him, as it is held)
    H.sweep = () => { H.low = false; L.spells.select(L.keyIndex('cleave')); H.step(0.2); H.face(); L.spells.press(); H.step(0.05); L.spells.release(); H.step(0.2); H.look = -0.02; H.step(0.2); H.look = 0; L.spells.press(); H.step(0.05); H.look = 0.02; H.step(0.4); H.look = 0; L.spells.release(); H.step(0.3); };
    // (whoever plays, as they were made: each case may change how they are struck, and it is put back)
    { const P = L.summoner, t0 = P.takes; window.__P = { restore: () => { P.takes = t0; } }; }
    H.cast = (key, hold, after = 0) => { H.low = ['explosion', 'singularity', 'tornado', 'frost', 'fire'].includes(key); L.spells.select(L.keyIndex(key)); H.step(0.15); H.face(); L.spells.press(); for (let t = 0; t < hold; t += 0.1) { H.step(0.1); H.face(); } L.spells.release(); H.step(after); };
  });
  kept = page;
  return page;
};

const report = (title, rows) => { console.log(`\n== ${title}`); for (const r of rows) console.log('  ' + r); };
try {
  if (only.has('spells')) {
    // each: [name, how it is cast (in the page), how long after to watch]
    const SPELLS = [
      ['fire, tapped', "H.cast('fire', 0.05)", 2], ['fire, charged', "H.cast('fire', 1.4)", 2],
      ['frost, poured 1.5 s', "H.cast('frost', 1.5)", 1.5, 10], ['frost, poured 4 s', "H.cast('frost', 4)", 1.5, 10],
      ['explosion', "H.cast('explosion', 3.0)", 3],
      ['singularity, held 2 s', "H.cast('singularity', 2)", 4], ['singularity, held 5 s', "H.cast('singularity', 5)", 4],
      ['tornado, held 4 s', "H.cast('tornado', 4)", 2], ['tornado, held 8 s', "H.cast('tornado', 8)", 2],
      ['the Cleave', 'H.sweep()', 2],
      ['Hollow Purple, quick', "H.cast('purple', 1.2)", 3], ['Hollow Purple, full', "H.cast('purple', 3.2)", 3],
      ['Nova Within, least', "H.cast('atomic', 2.7)", 6], ['Nova Within, all', "H.cast('atomic', 5.4)", 7],
      ['Unlimited Void, tapped', "H.cast('domain', 0.2)", 6], ['Unlimited Void, full', "H.cast('domain', 1.7)", 8],
      ['the Shrine, slow', "(() => { L.spells.select(L.keyIndex('shrine')); H.step(0.2); L.spells.press(); H.step(0.15); L.shrine.choose(0); H.step(0.1); L.spells.release(); })()", 10],
      ['the Shrine, fast', "(() => { L.spells.select(L.keyIndex('shrine')); H.step(0.2); L.spells.press(); H.step(0.15); L.shrine.choose(1); H.step(0.1); L.spells.release(); })()", 10],
      ['The World, then Purple', "(() => { H.cast('time', 0.05, 0.4); H.cast('purple', 1.8, 0.2); H.cast('time', 0.05); })()", 4],
      ['The World, then Nova (all)', "(() => { H.cast('time', 0.05, 0.4); H.cast('atomic', 5.4, 0.2); H.cast('time', 0.05); })()", 7],
      ['Void, then Purple', "(() => { H.cast('domain', 1.7, 0.6); H.cast('purple', 1.8); })()", 5],
      ['Void, then Nova (least)', "(() => { H.cast('domain', 1.7, 0.6); H.cast('atomic', 2.7); })()", 7],
      ['singularity, then explosion', "(() => { H.cast('singularity', 2); H.cast('explosion', 3.0); })()", 4],
      ['Cleave, then Purple', "(() => { H.sweep(); H.cast('purple', 1.8); })()", 3],
    ];
    const rows = [];
    const which = flag('which', '').split(',').filter(Boolean);
    for (const [name, how, watch, far = 16] of SPELLS) {
      if (which.length && !which.includes(name)) continue;
      const res = {};
      for (const mode of ['passive', 'live']) {
        const page = await fresh();
        res[mode] = await page.evaluate(([how, watch, mode, far]) => {
          const L = window.lab, H = window.H, K = L.kings.first;
          // (whoever plays is struck as ever, so that a blow breaks their casting; but never felled)
          { const P = L.summoner, orig = P.takes.bind(P); P.takes = (h) => { orig(h); if (P.life < 40) P.clear(); }; }
          H.place(mode === 'live' ? Math.max(far, 20) : far);
          K.passive = mode === 'passive';
          const was = K.life; K.log.length = 0;
          (0, eval)(`(() => { const L = window.lab, H = window.H; ${how}; })()`);
          H.step(watch);
          const moves = [...new Set(K.log.map((x) => x.move))];
          return { lost: was - K.life, dead: !K.entity.alive || K.phase !== 'fight', moves, amp: K.log.some((x) => x.move === 'veil'), hands: Object.values(K.hands).filter((v) => v > 0.9).length };
        }, [how, watch, mode, far]);
      }
      const p = res.passive, l = res.live;
      rows.push(`${name.padEnd(28)} passive ${(p.lost * 100).toFixed(0).padStart(3)}%${p.dead ? ' DEAD' : ''}${p.hands < 4 ? ` (hands ${p.hands})` : ''}   live ${(l.lost * 100).toFixed(0).padStart(3)}%${l.dead ? ' DEAD' : ''}   he: ${l.moves.filter((m) => !['stalk', 'idle'].includes(m)).join(', ') || '-'}`);
      console.log(rows[rows.length - 1]);
    }
    report('each spell, standing (passive) and fighting (live): of his life', rows);
  }

  const duel = async (kind, i) => {
    const page = await fresh();
    const r = await page.evaluate(async ([kind, secs, i]) => {
      const L = window.lab, H = window.H, K = L.kings.first;
      L.summoner.takes = () => {};
      H.place(24);
      let other = null;
      if (kind === 'general') {
        // the General, wild, called in front of him; whoever plays goes far off and is not part of it
        H.face(); L.spells.select(L.keyIndex('mahoraga')); H.step(0.2); L.spells.press(); H.step(4.3); L.spells.release();
        for (let t = 0; t < 12 && !(L.mahoraga.wild?.phase === 'fight'); t += 0.5) H.step(0.5);
        other = L.mahoraga.wild?.entity ?? L.entities.list.find((e) => e.adaptation);
      } else if (kind === 'mirror') {
        const R = L.kings.rival(); await R.whenReady; R.summon(L.walker.feet, L.walker.yaw + 2.4, { skip: true, mood: 0.5 }); K.test.setMood(0.5); other = R.entity;
        const p = R.entity.pos, q = K.entity.pos; p.set(q.x + 18, p.y, q.z + 4);
      }
      const s = L.world.start; L.teleport(s.x + 90 * Math.sin(s.yaw + 2), s.z + 90 * Math.cos(s.yaw + 2), s.x, s.z);
      const sum = { winner: null, t: 0, moves: {} };
      for (let t = 0; t < secs; t += 0.5) {
        H.step(0.5); sum.t = t;
        if (!K.entity.alive || K.phase !== 'fight') { sum.winner = kind; break; }
        if (!other?.alive) { sum.winner = 'the King'; break; }
        // (kept to each other: whoever plays is out of it)
        if (Math.hypot(L.walker.feet.x - K.entity.pos.x, L.walker.feet.z - K.entity.pos.z) < 70) L.teleport(K.entity.pos.x + 90, K.entity.pos.z + 40, K.entity.pos.x, K.entity.pos.z);
      }
      for (const x of K.log) sum.moves[x.move] = (sum.moves[x.move] ?? 0) + 1;
      sum.life = K.life; sum.otherLife = kind === 'general' ? (L.mahoraga.wild?.life ?? other?.alive) : L.kings.second?.life;
      sum.adapt = other?.adaptation ? Object.fromEntries(['rend', 'sunder', 'impact', 'court', 'fire', 'rift'].map((k) => [k, other.adaptation.level(k)])) : null;
      return sum;
    }, [kind, secs, i]);
    return r;
  };
  for (const kind of ['general', 'mirror']) {
    if (!only.has(kind)) continue;
    const rows = [], wins = {};
    for (let i = 0; i < runs; i++) {
      const r = await duel(kind, i);
      wins[r.winner ?? 'none'] = (wins[r.winner ?? 'none'] ?? 0) + 1;
      const top = Object.entries(r.moves).filter(([m]) => !['stalk', 'idle'].includes(m)).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([m, n]) => `${m}×${n}`).join(' ');
      rows.push(`run ${i + 1}: ${r.winner ?? 'none'} at ${r.t.toFixed(0)} s; him ${(r.life * 100).toFixed(0)}%, it ${typeof r.otherLife === 'number' ? (r.otherLife * 100).toFixed(0) + '%' : r.otherLife}; ${r.adapt ? 'wheel ' + JSON.stringify(r.adapt) + '; ' : ''}${top}`);
      console.log(rows[rows.length - 1]);
    }
    report(`against ${kind === 'general' ? 'a wild Divine General' : 'another of himself'}: ${JSON.stringify(wins)}`, rows);
  }

  if (only.has('player')) {
    // a player who plays well: keeps their distance and jinks, punishes his signs and draws, answers his domain with
    // the Void, and spends Nova Within when he is held (overloaded, dazed, burnt out far off)
    const rows = [], wins = {};
    for (let i = 0; i < runs; i++) {
      const page = await fresh();
      const r = await page.evaluate(([secs, seed]) => {
        const L = window.lab, H = window.H, K = L.kings.first, P = L.summoner, W = L.walker;
        let n = seed * 7919 + 13; const R = () => { n = (Math.imul(1664525, n) + 1013904223) >>> 0; return n / 4294967296; };
        H.place(22);
        const beaten0 = K.kept.beaten ?? 0;
        const sum = { winner: null, t: 0, casts: {}, downs: 0, moves: {} };
        let jink = 1, jinkT = 0, cool = 0, wasFelled = false;
        const cast = (key, hold) => { sum.casts[key] = (sum.casts[key] ?? 0) + 1; H.cast(key, hold); };
        for (let t = 0; t < secs; t += 0.1) {
          sum.t = t;
          if (!K.entity.alive || (K.phase !== 'fight' && K.phase !== 'leave')) { sum.winner = (K.kept.beaten ?? 0) > beaten0 ? 'player' : 'he left (they were felled thrice: bored)'; break; }
          if (K.phase === 'leave' && K.seq === 'leave') { /* his going: the last window */ }
          if (P.felled && !wasFelled) sum.downs++;
          wasFelled = P.felled;
          const p = K.entity.pos, f = W.feet, d = Math.hypot(p.x - f.x, p.z - f.z), a = K.test.act?.kind;
          // moving: away when he is close, in when far, always across his line, changing sides now and then
          jinkT -= 0.1; if (jinkT <= 0) { jink = R() < 0.5 ? -1 : 1; jinkT = 0.4 + R() * 1.2; }
          const away = d < 13 ? 1 : d > 26 ? -1 : 0, ux = (f.x - p.x) / (d || 1), uz = (f.z - p.z) / (d || 1);
          const vx = (ux * away + -uz * jink * 0.9) * 7, vz = (uz * away + ux * jink * 0.9) * 7;
          if (!P.felled && !P.held) { f.x += vx * 0.1; f.z += vz * 0.1; f.y = L.ground(f.x, f.z); }
          // out of his domain: it has no wall
          if (K.court) { const c = K.entity.pos; if (Math.hypot(f.x - c.x, f.z - c.z) < 55) { f.x += ux * 1.2; f.z += uz * 1.2; f.y = L.ground(f.x, f.z); } }
          cool -= 0.1;
          if (!P.felled && cool <= 0) {
            if (a === 'domain' && L.domain.phase === 'idle') { cast('domain', 1.7); cool = 1; }
            else if (a === 'pyre' || a === 'rift' || a === 'heal' || a === 'regrow' || a === 'reset') { cast(d < 20 ? 'explosion' : 'purple', d < 20 ? 2.6 : 1.8); cool = 0.6; }
            else if ((K.debug.burnt > 2 || L.domain.phase === 'open') && d > 30) { cast('atomic', 2.7); cool = 2; }
            else if (d > 14) { if (R() < 0.6) cast('purple', 1.8); else { sum.casts.cleave = (sum.casts.cleave ?? 0) + 1; H.sweep(); } cool = 0.8 + R(); }
            else { cast('explosion', 2.6); cool = 1.2; }
          } else H.step(0.1);
        }
        for (const x of K.log) sum.moves[x.move] = (sum.moves[x.move] ?? 0) + 1;
        sum.life = K.life; sum.beaten = K.kept.beaten ?? 0; sum.end = { phase: K.phase, seq: K.seq, alive: K.entity.alive, last: K.log.slice(-5).map((x) => `${x.move}@${x.t}`), downs: sum.downs, kept: K.kept };
        return sum;
      }, [secs, i + 1]);
        wins[r.winner ?? 'none'] = (wins[r.winner ?? 'none'] ?? 0) + 1;
      const top = Object.entries(r.moves).filter(([m]) => !['stalk', 'idle'].includes(m)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([m, n]) => `${m}×${n}`).join(' ');
      rows.push(`run ${i + 1}: ${r.winner ?? 'none'} at ${r.t.toFixed(0)} s; him ${(r.life * 100).toFixed(0)}%; end ${JSON.stringify(r.end)}; felled them ${r.downs}×; they cast ${JSON.stringify(r.casts)}; he ${top}`);
      console.log(rows[rows.length - 1]);
    }
    report(`against a player who plays well: ${JSON.stringify(wins)}`, rows);
  }
} finally {
  if (errors.length) console.log('\nERRORS:\n' + [...new Set(errors)].slice(0, 10).join('\n'));
  await browser.close(); server.close();
}
