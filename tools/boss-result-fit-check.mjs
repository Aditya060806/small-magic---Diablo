// Does a fight's graded result fit, with no scrollbar, at ordinary short windows? Run a server of the game first
// (`node node_modules/vite/bin/vite.js --port 5691`, or `pch dev`), then
//   CHROME=... node tools/boss-result-fit-check.mjs [http://127.0.0.1:5691/]
// A result is handed to the page as a fight's end hands it (lab.bossUi.ended), at several window sizes: at 16:9 and at
// the short ~850x450 of a game in a window, its details are whole (the panel does not scroll) and Retry, Back to
// Bosses and Leaderboard are on screen above the foot; at a very small height the details may scroll, but stay
// reachable (scrolling them shows their end), as they must where a narrow window wraps them. Stills in shots/work/brf-*.png.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const base = process.argv[2] ?? 'http://127.0.0.1:5691/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? `  ${more}` : ''}`); if (!c) bad++; };
const loadout = ['fire', 'frost', 'wind', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'domain'];
// (as the still that was sent: Mahoraga, a B, a new best, a tip; and the longest a won result is: capped, the longest tip)
const mahoraga = { v: 1, boss: 'mahoraga', name: 'Mahoraga', won: true, time: 150.6, hits: 15, damage: 200, most: { move: 'shock', name: 'Shockwave', n: 8 }, perfect: 0, slips: 4, counters: 0, breaks: 0, verdictBroken: 0, thermal: 0, deflects: 0, cuts: 1, jams: 2, adaptations: 20, answers: 4, casts: { fire: 28, frost: 7, explosion: 2, singularity: 3, tornado: 3, time: 5, cleave: 2 }, loadout, points: 0, parts: { won: 150, answers: 225, unhurt: 167, time: 120 }, score: 661, grade: 'B', best: true, tip: 'Staying unhurt lifted it &middot; Next time: Cut him apart with the Cleave: it opens him for the Shrine' };
const longest = { ...mahoraga, grade: 'A', capped: true, score: 790, tip: 'Staying unhurt lifted it &middot; Next time: Spend each opening: great spells hit hardest after a break' };
const lost = { ...mahoraga, won: false, grade: null, best: false, tip: 'Next time: Cut him apart with the Cleave: it opens him for the Shrine' };
const sizes = [[850, 450, true], [800, 450, true], [960, 540, true], [1280, 720, true], [1920, 1080, true], [1024, 768, true], [640, 320, false], [700, 260, false], [600, 520, false], [420, 640, false]];
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/404|WebGPU|leaderboard|patch/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
  // (Patch's leaderboard stood in for, so the result has its third choice and its posted line, as on Patch)
  await p.addInitScript(() => {
    const me = { id: 'p1', name: 'Tester' };
    window.patch = { ready() {}, getPlayer: async () => me, score: async () => true, leaderboard: async () => [{ rank: 1, player: me, value: 661 }] };
  });
  await p.goto(`${base}?boss=mahoraga&nopad&nomusic`);
  await p.waitForFunction(() => window.lab?.ready && window.lab.bossUi, null, { timeout: 240000 });
  // (begun, as a player begins: the fight is called; each result is then handed in as a fight's end hands it)
  await p.mouse.click(640, 360); await p.waitForTimeout(800);
  const measure = () => p.evaluate(() => {
    const t = document.querySelector('#lobby .body > .text'), foot = document.querySelector('#lobby .foot').getBoundingClientRect();
    const btns = [...document.querySelectorAll('#lobby .list button')].map((b) => b.getBoundingClientRect());
    const last = document.querySelector('#lobby .br-casts')?.getBoundingClientRect();
    return { scroll: t.scrollHeight - t.clientHeight, over: t.classList.contains('over'), bar: t.offsetWidth - t.clientWidth, btnBottom: Math.max(...btns.map((b) => b.bottom)), n: btns.length, footTop: foot.top, vh: innerHeight, textBottom: t.getBoundingClientRect().bottom, castsBottom: last?.bottom ?? 0 };
  });
  for (const [name, r] of [['won', mahoraga], ['longest', longest], ['lost', lost]]) {
    for (const [w, h, fits] of sizes) {
      if (name !== 'won' && !fits) continue;
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate((x) => window.lab.bossUi.ended(x), r);
      await p.waitForFunction(() => /Posted|Felled/.test(document.querySelector('#lobby .body')?.innerText ?? ''), null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(400);
      const m = await measure();
      const tag = `${name} ${w}x${h}`;
      if (fits) {
        ok(m.scroll <= 2 && !m.over, `${tag}: the details are whole, no scrollbar`, `(overflow ${m.scroll}px)`);
        ok(m.n >= 3 && m.btnBottom <= m.footTop + 1, `${tag}: Retry, Back to Bosses, Leaderboard above the foot`, `(buttons end ${m.btnBottom.toFixed(0)}, foot ${m.footTop.toFixed(0)})`);
      } else {
        // (very small: it may scroll, but its end can be reached and the choices stay on screen)
        await p.evaluate(() => { const t = document.querySelector('#lobby .body > .text'); t.scrollTop = t.scrollHeight; });
        await p.waitForTimeout(150);
        const e = await measure();
        ok(e.castsBottom <= e.textBottom + 1, `${tag}: scrolled to its end, the spells cast are reachable`, `(overflow ${m.scroll}px)`);
        ok(e.btnBottom <= e.vh, `${tag}: the choices stay on screen`);
        await p.evaluate(() => { document.querySelector('#lobby .body > .text').scrollTop = 0; });
      }
      await p.screenshot({ path: resolve(out, `brf-${name}-${w}x${h}.png`) });
    }
  }
  ok(!errors.length, 'no page errors', errors.join(' | '));
} finally { await browser.close(); }
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
