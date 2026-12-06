// The duels from the main menu, against Patch's own rooms: run `pch dev oddava/small-magic dist --port 5674 --no-push`
// first (it serves dist/ with window.patch, test players at ?test=1 and ?test=2), then
//   CHROME=... node tools/duel-quick-check.mjs [http://localhost:5674/]
// Two pages, two test players, each from a plain load's main menu: Play a friend and Quick match can be chosen (Patch's
// rooms are there); both choose Quick match; each goes to the duel's load and looks for a rival; they find each other,
// and the duel begins on both, at the plain address. Stills in shots/work/dq-*.png.
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const here = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(here, 'shots/work'); mkdirSync(out, { recursive: true });
const base = process.argv[2] ?? 'http://localhost:5674/';
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? `  ${more}` : ''}`); if (!c) bad++; };
const errors = [];
try {
  const pages = [];
  for (const n of [1, 2]) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    ctx.setDefaultTimeout(240000);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${n} pageerror: ${e.message.slice(0, 200)}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/404|WebGPU/i.test(m.text())) errors.push(`${n} console: ${m.text().slice(0, 200)}`); });
    await p.goto(`${base}?nopad&nomusic&q=low&test=${n}`);
    await p.waitForFunction(() => window.lab?.ready && document.body.classList.contains('covered'));
    pages.push(p);
  }
  const lines = await pages[0].evaluate(() => [...document.querySelectorAll('#lobby button')].map((x) => `${x.dataset.do}${x.disabled ? '-' : ''}`));
  ok(lines.includes('friend') && lines.includes('quick') && lines.includes('practise'), 'on Patch, the main menu\'s duels can all be chosen', lines.join(' '));
  await pages[0].screenshot({ path: resolve(out, 'dq-menu.png') });
  for (const p of pages) { await Promise.all([p.waitForNavigation(), p.evaluate(() => document.querySelector('#lobby button[data-do="quick"]').click())]); await p.waitForFunction(() => window.lab?.ready); }
  const playing = await Promise.all(pages.map((p) => p.waitForFunction(() => window.lab.net?.state.phase === 'playing', null, { timeout: 90000 }).then(() => true).catch(() => false)));
  const st = await Promise.all(pages.map((p) => p.evaluate(() => ({ phase: window.lab.net.state.phase, rival: window.lab.net.state.rival, mode: window.lab.net.state.mode, search: location.search }))));
  console.log('     ', JSON.stringify(st));
  ok(playing.every(Boolean), 'Quick match on both: they find each other', JSON.stringify(st.map((x) => x.rival)));
  const fight = await Promise.all(pages.map((p) => p.waitForFunction(() => window.lab.duel.game.phase === 'fight', null, { timeout: 30000 }).then(() => true).catch(() => false)));
  ok(fight.every(Boolean), 'and the duel begins on both');
  ok(st.every((x) => !/duel|then/.test(x.search)), 'at the plain address', st.map((x) => x.search).join(' | '));
  await pages[0].screenshot({ path: resolve(out, 'dq-duel.png') });
  ok(errors.length === 0, 'no errors', errors.slice(0, 3).join(' | '));
} finally { await browser.close(); }
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);
